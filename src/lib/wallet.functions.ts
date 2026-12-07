import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { verifyInitData } from "./telegram.server";
import { depositQuote, isWalletGems, MIN_WITHDRAW_GEMS, withdrawQuote } from "@/game/core/walletRules";
import { normalizeTonAddress } from "@/game/core/walletAddress";
import { GAME_HOT_WALLET_ADDRESS } from "./ton";

async function player(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("Telegram not configured");
  const user = await verifyInitData(initData, token);
  if (!user) throw new Error("Invalid Telegram session");
  return user;
}
const newRef = (prefix: string) => `IM-${prefix}-${crypto.randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase()}`;
const DEPOSIT_TTL_MS = 30 * 60 * 1000;
const gemsSchema = z.number().refine(isWalletGems);
const domainSchema = z.string().min(3).max(255).regex(/^[a-z0-9.-]+(?::\d+)?$/i);
const proofSchema = z.object({
  address: z.string().min(40).max(80),
  network: z.string().regex(/^-239$/),
  publicKey: z.string().regex(/^[0-9a-fA-F]{64}$/).optional(),
  proof: z.object({
    timestamp: z.number().int().nonnegative(),
    domain: z.object({ lengthBytes: z.number().int().min(1).max(128), value: domainSchema }),
    payload: z.string().length(64).regex(/^[0-9a-f]{64}$/),
    signature: z.string().min(80).max(100),
    stateInit: z.string().min(1).max(8192),
  }),
});

type Row = { id: string; kind: string; status: string; reference: string; created_at: string };

/** Verifies pending deposits on-chain. Withdrawals now stay reserved for manual admin review. */
async function settle(telegramId: number) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { hotWalletTxs, findDeposit } = await import("./wallet.server");
  const { data: pending } = await supabaseAdmin.from("wallet_transactions").select("id,kind,status,reference,created_at").eq("telegram_id", telegramId).eq("kind", "deposit").eq("status", "pending");
  const rows = (pending ?? []) as Row[];
  if (rows.length) {
    let txs: Awaited<ReturnType<typeof hotWalletTxs>> = [];
    try { txs = await hotWalletTxs(100); } catch (e) { console.error("wallet scan", e); }
    for (const r of rows) {
      const hit = findDeposit(txs, r.reference);
      if (hit?.in_msg) {
        const { error } = await supabaseAdmin.rpc("wallet_confirm_deposit", { p_reference: r.reference, p_tx_hash: hit.transaction_id.hash, p_received_nano: Number(hit.in_msg.value) });
        if (error) {
          console.error("deposit confirm", error.message);
          if (/AMOUNT_TOO_LOW|TX_ALREADY_USED/.test(error.message)) await supabaseAdmin.from("wallet_transactions").update({ status: "failed", error: error.message.slice(0, 120), updated_at: new Date().toISOString() }).eq("id", r.id).eq("status", "pending");
        }
      } else if (Date.now() - Date.parse(r.created_at) > DEPOSIT_TTL_MS + 10 * 60 * 1000) {
        await supabaseAdmin.from("wallet_transactions").update({ status: "failed", error: "EXPIRED", updated_at: new Date().toISOString() }).eq("id", r.id).eq("status", "pending");
      }
    }
  }
  const [{ data: history }, { data: save }] = await Promise.all([
    supabaseAdmin.from("wallet_transactions").select("id,request_number,kind,status,gems,gross_nano,fee_nano,net_nano,reference,tx_hash,created_at,paid_at,destination,network,address_valid").eq("telegram_id", telegramId).order("created_at", { ascending: false }).limit(50),
    supabaseAdmin.from("game_saves").select("data").eq("telegram_id", telegramId).maybeSingle(),
  ]);
  const d = (save?.data ?? {}) as Record<string, unknown>;
  return { history: history ?? [], diamonds: Number(d["diamonds"] ?? 0), walletNet: Number(d["walletNet"] ?? 0) };
}

export const createWalletProof = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: z.string().min(1).max(4096), domain: domainSchema }).parse(d))
  .handler(async ({ data }) => {
    const user = await player(data.initData);
    const request = getRequest();
    const requestHost = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
    if (data.domain.toLowerCase() !== requestHost.toLowerCase()) throw new Error("WALLET_PROOF_DOMAIN");
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const payload = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("wallet_proof_challenges").insert({ payload, telegram_id: user.id, domain: data.domain, expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString() });
    if (error) throw new Error("WALLET_PROOF_UNAVAILABLE");
    return { payload };
  });

export const createDeposit = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: z.string().min(1).max(4096), gems: gemsSchema, requestId: z.string().regex(/^[a-zA-Z0-9-]{8,80}$/) }).parse(d))
  .handler(async ({ data }) => {
    const user = await player(data.initData);
    const q = depositQuote(data.gems);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { commentPayload } = await import("./wallet.server");
    const { data: existing } = await supabaseAdmin.from("wallet_transactions").select("reference,gems").eq("telegram_id", user.id).eq("request_id", data.requestId).maybeSingle();
    const reference = existing?.reference ?? newRef("DEP");
    if (!existing) {
      const { error } = await supabaseAdmin.from("wallet_transactions").insert({ telegram_id: user.id, kind: "deposit", gems: q.gems, gross_nano: Number(q.tonNano), net_nano: Number(q.tonNano), reference, request_id: data.requestId });
      if (error) { console.error("deposit insert", error.message); throw new Error("Não foi possível criar o depósito"); }
    } else if (existing.gems !== data.gems) throw new Error("Não foi possível criar o depósito");
    return { reference, address: GAME_HOT_WALLET_ADDRESS, amount: q.tonNano.toString(), payload: commentPayload(reference), validUntil: Math.floor((Date.now() + 5 * 60 * 1000) / 1000) };
  });

export const requestWithdrawal = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: z.string().min(1).max(4096), gems: gemsSchema, destination: z.string().min(40).max(80), requestId: z.string().regex(/^[a-zA-Z0-9-]{8,80}$/), proof: proofSchema }).parse(d))
  .handler(async ({ data }) => {
    const user = await player(data.initData);
    if (!withdrawQuote(data.gems).eligible) throw new Error(`Saque mínimo de ${MIN_WITHDRAW_GEMS} gemas`);
    const requested = normalizeTonAddress(data.destination);
    if (!requested.ok || requested.address === GAME_HOT_WALLET_ADDRESS) throw new Error("Carteira TON inválida");
    const { verifyTonProof } = await import("./tonProof.server");
    const verifiedAddress = await verifyTonProof(data.proof, data.proof.proof.domain.value, data.proof.proof.payload);
    if (verifiedAddress !== requested.address) throw new Error("WALLET_PROOF_ADDRESS_MISMATCH");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("wallet_request_withdrawal", { p_telegram_id: user.id, p_request_id: data.requestId, p_gems: data.gems, p_destination: requested.address, p_reference: newRef("WD"), p_proof_payload: data.proof.proof.payload });
    if (error) {
      if (error.message.includes("INSUFFICIENT_DIAMONDS")) throw new Error("Diamantes insuficientes");
      if (error.message.includes("NON_WITHDRAWABLE_DIAMONDS")) throw new Error("mining.err_non_withdrawable");
      if (error.message.includes("MIN_WITHDRAWAL")) throw new Error(`Saque mínimo de ${MIN_WITHDRAW_GEMS} gemas`);
      if (error.message.includes("WALLET_PROOF")) throw new Error("WALLET_PROOF_CONSUMED");
      console.error("withdraw", error.message); throw new Error("Não foi possível solicitar o saque");
    }
    return settle(user.id);
  });

export const refreshWallet = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: z.string().min(1).max(4096) }).parse(d))
  .handler(async ({ data }) => settle((await player(data.initData)).id));
