import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { verifyInitData } from "./telegram.server";
import { depositQuote, isWalletGems, MIN_WITHDRAW_GEMS, withdrawQuote } from "@/game/core/walletRules";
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

type Row = { id: string; kind: string; status: string; gems: number; gross_nano: number; fee_nano: number; net_nano: number; reference: string; tx_hash: string | null; created_at: string; destination: string | null; send_seqno: number | null; send_valid_until: string | null; telegram_id: number };

/** Verifies pending deposits on-chain, settles payouts, and returns the player's history + fresh save. */
async function settle(telegramId: number) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { hotWalletTxs, findDeposit, findPayout, hotWalletState } = await import("./wallet.server");
  const { data: pending } = await supabaseAdmin.from("wallet_transactions").select("*").eq("telegram_id", telegramId).eq("status", "pending");
  const rows = (pending ?? []) as Row[];
  if (rows.length) {
    let txs: Awaited<ReturnType<typeof hotWalletTxs>> = [];
    try { txs = await hotWalletTxs(100); } catch (e) { console.error("wallet scan", e); }
    for (const r of rows) {
      if (r.kind === "deposit") {
        const hit = findDeposit(txs, r.reference);
        if (hit) {
          const { error } = await supabaseAdmin.rpc("wallet_confirm_deposit", { p_reference: r.reference, p_tx_hash: hit.transaction_id.hash, p_received_nano: Number(hit.in_msg!.value) });
          if (error) {
            console.error("deposit confirm", error.message);
            if (/AMOUNT_TOO_LOW|TX_ALREADY_USED/.test(error.message)) await supabaseAdmin.from("wallet_transactions").update({ status: "failed", error: error.message.slice(0, 120), updated_at: new Date().toISOString() }).eq("id", r.id).eq("status", "pending");
          }
        } else if (Date.now() - Date.parse(r.created_at) > DEPOSIT_TTL_MS + 10 * 60 * 1000) {
          await supabaseAdmin.from("wallet_transactions").update({ status: "failed", error: "EXPIRED", updated_at: new Date().toISOString() }).eq("id", r.id).eq("status", "pending");
        }
      } else if (r.send_seqno === null) {
        await sendWithdrawal(r);
      } else {
        const hit = findPayout(txs, r.reference);
        if (hit) {
          await supabaseAdmin.from("wallet_transactions").update({ status: "confirmed", tx_hash: hit.transaction_id.hash, updated_at: new Date().toISOString() }).eq("id", r.id).eq("status", "pending");
        } else if (r.send_valid_until && Date.now() > Date.parse(r.send_valid_until) + 120_000) {
          // Message expired: it can never execute now, so returning the gems cannot double-pay.
          try {
            const st = await hotWalletState();
            if (st.seqno <= r.send_seqno || txs.length) await supabaseAdmin.rpc("wallet_fail_withdrawal", { p_id: r.id, p_error: "PAYOUT_EXPIRED" });
          } catch (e) { console.error("wallet state", e); }
        }
      }
    }
  }
  const [{ data: history }, { data: save }] = await Promise.all([
    supabaseAdmin.from("wallet_transactions").select("id,kind,status,gems,gross_nano,fee_nano,net_nano,reference,tx_hash,created_at").eq("telegram_id", telegramId).order("created_at", { ascending: false }).limit(30),
    supabaseAdmin.from("game_saves").select("data").eq("telegram_id", telegramId).maybeSingle(),
  ]);
  const d = (save?.data ?? {}) as Record<string, unknown>;
  return { history: history ?? [], diamonds: Number(d["diamonds"] ?? 0), walletNet: Number(d["walletNet"] ?? 0) };
}

async function sendWithdrawal(r: Row) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { hotWalletState, sendPayout, verifyHotWallet } = await import("./wallet.server");
  try { await verifyHotWallet(); } catch (e) {
    console.error("hot wallet", (e as Error).message); return; // stays pending (gems reserved) until payouts are configured
  }
  const st = await hotWalletState();
  if (st.balance < BigInt(r.net_nano) + 50_000_000n) { await supabaseAdmin.rpc("wallet_fail_withdrawal", { p_id: r.id, p_error: "HOT_WALLET_LOW_BALANCE" }); return; }
  const validUntil = Math.floor(Date.now() / 1000) + 180;
  const { data: claimed } = await supabaseAdmin.rpc("wallet_claim_send", { p_id: r.id, p_seqno: st.seqno, p_valid_until: new Date(validUntil * 1000).toISOString() });
  if (!claimed) return; // another payout in flight; retried on next refresh
  try {
    await sendPayout({ to: r.destination!, netNano: BigInt(r.net_nano), reference: r.reference, seqno: st.seqno, validUntil, deploy: !st.active });
  } catch (e) { console.error("payout send", e); /* settled by expiry check, never resent with a new seqno while this one may land */ }
}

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
  .inputValidator((d) => z.object({ initData: z.string().min(1).max(4096), gems: gemsSchema, destination: z.string().min(40).max(80), requestId: z.string().regex(/^[a-zA-Z0-9-]{8,80}$/) }).parse(d))
  .handler(async ({ data }) => {
    const user = await player(data.initData);
    if (!withdrawQuote(data.gems).eligible) throw new Error(`Saque mínimo de ${MIN_WITHDRAW_GEMS} gemas`);
    const { Address } = await import("@ton/core");
    let destination: string;
    try { destination = Address.parse(data.destination).toString({ bounceable: false, testOnly: false }); } catch { throw new Error("Carteira TON inválida"); }
    if (destination === GAME_HOT_WALLET_ADDRESS) throw new Error("Carteira TON inválida");
    const { verifyHotWallet } = await import("./wallet.server");
    try { await verifyHotWallet(); } catch (e) { console.error("hot wallet", (e as Error).message); throw new Error("Saques temporariamente indisponíveis"); }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("wallet_request_withdrawal", { p_telegram_id: user.id, p_request_id: data.requestId, p_gems: data.gems, p_destination: destination, p_reference: newRef("WD") });
    if (error) {
      if (error.message.includes("INSUFFICIENT_DIAMONDS")) throw new Error("Diamantes insuficientes");
      if (error.message.includes("NON_WITHDRAWABLE_DIAMONDS")) throw new Error("mining.err_non_withdrawable");
      if (error.message.includes("MIN_WITHDRAWAL")) throw new Error(`Saque mínimo de ${MIN_WITHDRAW_GEMS} gemas`);
      console.error("withdraw", error.message); throw new Error("Não foi possível solicitar o saque");
    }
    return settle(user.id);
  });

export const refreshWallet = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: z.string().min(1).max(4096) }).parse(d))
  .handler(async ({ data }) => settle((await player(data.initData)).id));