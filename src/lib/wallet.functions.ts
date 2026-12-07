import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { verifyInitData } from "./telegram.server";
import { depositQuote, isWalletGems, MIN_WITHDRAW_GEMS, withdrawQuote } from "@/game/core/walletRules";
import { normalizeTonAddress } from "@/game/core/walletAddress";
import { NO_WALLET, parseAuthorizedWallet, walletSecuritySchema, type WalletSecurity } from "./walletSecurity";
import { GAME_HOT_WALLET_ADDRESS } from "./ton";

async function player(initData: string, token: string | undefined) {
  if (!token) throw new Error("Telegram not configured");
  const user = await verifyInitData(initData, token);
  if (!user) throw new Error("Invalid Telegram session");
  return user;
}
const newRef = (prefix: string) => `IM-${prefix}-${crypto.randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase()}`;
const DEPOSIT_TTL_MS = 30 * 60 * 1000;
const gemsSchema = z.number().refine(isWalletGems);
const domainSchema = z.string().min(3).max(255).regex(/^[a-z0-9.-]+(?::\d+)?$/i);
const initDataSchema = z.string().min(1).max(4096);
const requestIdSchema = z.string().regex(/^[a-zA-Z0-9-]{8,80}$/);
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
type WalletProof = z.infer<typeof proofSchema>;
type Row = { id: string; kind: string; status: string; reference: string; created_at: string };

function requestDomain() {
  const request = getRequest();
  return (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").toLowerCase();
}
function walletError(message: string): never {
  if (message.includes("WALLET_ALREADY_LINKED")) throw new Error("WALLET_ALREADY_LINKED");
  if (message.includes("WALLET_WITHDRAWAL_LOCKED")) throw new Error("WALLET_WITHDRAWAL_LOCKED");
  if (message.includes("WALLET_SESSION_MISMATCH")) throw new Error("WALLET_SESSION_MISMATCH");
  if (message.includes("WALLET_CONFLICT")) throw new Error("WALLET_CONFLICT");
  if (message.includes("WALLET_NOT_LINKED") || message.includes("WALLET_NOT_VERIFIED")) throw new Error("WALLET_NOT_LINKED");
  if (message.includes("WALLET_PROOF")) throw new Error("WALLET_PROOF_CONSUMED");
  throw new Error(message);
}
async function security(telegramId: number, sessionRaw?: string): Promise<WalletSecurity> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("wallet_session_status", { p_telegram_id: telegramId, ...(sessionRaw ? { p_session_raw: sessionRaw } : {}) });
  if (error) throw new Error("WALLET_STATUS_UNAVAILABLE");
  return walletSecuritySchema.parse(data ?? NO_WALLET);
}
async function authorized(telegramId: number) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("wallet_authorized_address", { p_telegram_id: telegramId });
  if (error) walletError(error.message);
  return parseAuthorizedWallet(data);
}
function normalizedRaw(address: string) {
  const normalized = normalizeTonAddress(address);
  if (!normalized.ok) throw new Error("WALLET_INCOMPATIBLE");
  return normalized;
}
async function verifyProof(proof: WalletProof) {
  const domain = requestDomain();
  if (!domain) throw new Error("WALLET_PROOF_DOMAIN");
  const { verifyTonProof } = await import("./tonProof.server");
  return verifyTonProof(proof, domain, proof.proof.payload);
}

/** Verifies pending deposits on-chain. Withdrawals stay reserved for manual admin review. */
async function settle(telegramId: number, sessionRaw?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { hotWalletTxs, findDeposit } = await import("./wallet.server");
  const { data: pending } = await supabaseAdmin.from("wallet_transactions").select("id,kind,status,reference,created_at").eq("telegram_id", telegramId).eq("kind", "deposit").eq("status", "pending");
  const rows = (pending ?? []) as Row[];
  if (rows.length) {
    let txs: Awaited<ReturnType<typeof hotWalletTxs>> = [];
    try { txs = await hotWalletTxs(100); } catch (error) { console.error("wallet scan", error); }
    for (const row of rows) {
      const hit = findDeposit(txs, row.reference);
      if (hit?.in_msg) {
        const { error } = await supabaseAdmin.rpc("wallet_confirm_deposit", { p_reference: row.reference, p_tx_hash: hit.transaction_id.hash, p_received_nano: Number(hit.in_msg.value) });
        if (error) {
          console.error("deposit confirm", error.message);
          if (/AMOUNT_TOO_LOW|TX_ALREADY_USED/.test(error.message)) await supabaseAdmin.from("wallet_transactions").update({ status: "failed", error: error.message.slice(0, 120), updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "pending");
        }
      } else if (Date.now() - Date.parse(row.created_at) > DEPOSIT_TTL_MS + 10 * 60 * 1000) {
        await supabaseAdmin.from("wallet_transactions").update({ status: "failed", error: "EXPIRED", updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "pending");
      }
    }
  }
  const [{ data: history }, { data: save }, wallet, { data: acc }] = await Promise.all([
    supabaseAdmin.from("wallet_transactions").select("id,request_number,kind,status,gems,gross_nano,fee_nano,net_nano,reference,tx_hash,created_at,paid_at,network,address_valid").eq("telegram_id", telegramId).order("created_at", { ascending: false }).limit(50),
    supabaseAdmin.from("game_saves").select("data").eq("telegram_id", telegramId).maybeSingle(),
    security(telegramId, sessionRaw),
    supabaseAdmin.from("diamond_accounts").select("withdrawable_diamonds").eq("telegram_id", telegramId).maybeSingle(),
  ]);
  const saveData = (save?.data ?? {}) as Record<string, unknown>;
  return { history: history ?? [], diamonds: Number(saveData["diamonds"] ?? 0), walletNet: Number(saveData["walletNet"] ?? 0), withdrawable: Math.max(0, Math.min(Number(saveData["diamonds"] ?? 0), Number(acc?.withdrawable_diamonds ?? 0))), wallet };
}

export const createWalletProof = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ initData: initDataSchema, domain: domainSchema }).parse(data))
  .handler(async ({ data }) => {
    const user = await player(data.initData, process.env["TELEGRAM_BOT_TOKEN"]);
    if (data.domain.toLowerCase() !== requestDomain()) throw new Error("WALLET_PROOF_DOMAIN");
    const payload = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("wallet_proof_challenges").insert({ payload, telegram_id: user.id, domain: data.domain, expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString() });
    if (error) throw new Error("WALLET_PROOF_UNAVAILABLE");
    return { payload };
  });

export const getWalletSecurity = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ initData: initDataSchema }).parse(data))
  .handler(async ({ data }) => security((await player(data.initData, process.env["TELEGRAM_BOT_TOKEN"])).id));

export const linkTelegramWallet = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ initData: initDataSchema, requestId: requestIdSchema, proof: proofSchema }).parse(data))
  .handler(async ({ data }) => {
    const user = await player(data.initData, process.env["TELEGRAM_BOT_TOKEN"]);
    const display = await verifyProof(data.proof);
    const normalized = normalizedRaw(data.proof.address);
    if (normalized.address !== display) throw new Error("WALLET_PROOF_ADDRESS_MISMATCH");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: linked, error } = await supabaseAdmin.rpc("wallet_link_wallet", {
      p_telegram_id: user.id, p_address_raw: normalized.raw, p_address_display: display,
      p_proof_payload: data.proof.proof.payload, p_request_id: data.requestId,
    });
    if (error) walletError(error.message);
    return walletSecuritySchema.parse(linked);
  });

export const createDeposit = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ initData: initDataSchema, gems: gemsSchema, requestId: requestIdSchema, walletAddress: z.string().min(40).max(80) }).parse(data))
  .handler(async ({ data }) => {
    const user = await player(data.initData, process.env["TELEGRAM_BOT_TOKEN"]);
    const session = normalizedRaw(data.walletAddress);
    const linked = await authorized(user.id);
    if (linked.raw !== session.raw) throw new Error("WALLET_SESSION_MISMATCH");
    const quote = depositQuote(data.gems);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { commentPayload } = await import("./wallet.server");
    const { data: existing } = await supabaseAdmin.from("wallet_transactions").select("reference,gems").eq("telegram_id", user.id).eq("request_id", data.requestId).maybeSingle();
    const reference = existing?.reference ?? newRef("DEP");
    if (!existing) {
      const { error } = await supabaseAdmin.from("wallet_transactions").insert({ telegram_id: user.id, kind: "deposit", gems: quote.gems, gross_nano: Number(quote.tonNano), net_nano: Number(quote.tonNano), reference, request_id: data.requestId });
      if (error) { console.error("deposit insert", error.message); throw new Error("Não foi possível criar o depósito"); }
    } else if (existing.gems !== data.gems) throw new Error("Não foi possível criar o depósito");
    return { reference, address: GAME_HOT_WALLET_ADDRESS, amount: quote.tonNano.toString(), payload: commentPayload(reference), validUntil: Math.floor((Date.now() + 5 * 60 * 1000) / 1000) };
  });

export const requestWithdrawal = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ initData: initDataSchema, gems: gemsSchema, destination: z.string().min(40).max(80).optional(), requestId: requestIdSchema, proof: proofSchema }).parse(data))
  .handler(async ({ data }) => {
    const user = await player(data.initData, process.env["TELEGRAM_BOT_TOKEN"]);
    if (!withdrawQuote(data.gems).eligible) throw new Error(`Saque mínimo de ${MIN_WITHDRAW_GEMS} gemas`);
    const linked = await authorized(user.id);
    if (linked.withdrawalLockedUntil && Date.parse(linked.withdrawalLockedUntil) > Date.now()) throw new Error("WALLET_WITHDRAWAL_LOCKED");
    const display = await verifyProof(data.proof);
    if (display !== linked.display) throw new Error("WALLET_SESSION_MISMATCH");
    if (data.destination && normalizedRaw(data.destination).raw !== linked.raw) throw new Error("WALLET_SESSION_MISMATCH");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("wallet_request_withdrawal", { p_telegram_id: user.id, p_request_id: data.requestId, p_gems: data.gems, p_destination: linked.display, p_reference: newRef("WD"), p_proof_payload: data.proof.proof.payload });
    if (error) {
      if (error.message.includes("INSUFFICIENT_DIAMONDS")) throw new Error("Diamantes insuficientes");
      if (error.message.includes("NON_WITHDRAWABLE_DIAMONDS")) throw new Error("mining.err_non_withdrawable");
      if (error.message.includes("MIN_WITHDRAWAL")) throw new Error(`Saque mínimo de ${MIN_WITHDRAW_GEMS} gemas`);
      walletError(error.message);
    }
    return settle(user.id, linked.raw);
  });

export const refreshWallet = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ initData: initDataSchema, sessionAddress: z.string().min(40).max(80).optional() }).parse(data))
  .handler(async ({ data }) => {
    const user = await player(data.initData, process.env["TELEGRAM_BOT_TOKEN"]);
    const sessionRaw = data.sessionAddress ? normalizedRaw(data.sessionAddress).raw : undefined;
    return settle(user.id, sessionRaw);
  });

/** Promo pack paid in TON from the player's linked wallet; delivery only after on-chain confirmation. */
export const createPromoTonOrder = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ initData: initDataSchema, packId: z.string().regex(/^[a-z0-9-]{2,40}$/), walletAddress: z.string().min(40).max(80) }).parse(data))
  .handler(async ({ data }) => {
    const user = await player(data.initData, process.env["TELEGRAM_BOT_TOKEN"]);
    const linked = await authorized(user.id);
    if (linked.raw !== normalizedRaw(data.walletAddress).raw) throw new Error("WALLET_SESSION_MISMATCH");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { commentPayload } = await import("./wallet.server");
    const { data: pack } = await supabaseAdmin.from("promo_packs").select("price_ton_nano").eq("id", data.packId).maybeSingle();
    const nano = Number(pack?.price_ton_nano ?? 0);
    if (!nano) throw new Error("promo.failed");
    const { data: order, error } = await supabaseAdmin.rpc("promo_pack_create_order", { p_telegram_id: user.id, p_pack_id: data.packId });
    if (error) throw new Error(error.message.match(/promo\.[a-z_]+/)?.[0] ?? "promo.failed");
    const orderId = (order as { orderId: string }).orderId;
    await supabaseAdmin.from("promo_pack_orders").update({ method: "ton", ton_nano: nano }).eq("id", orderId).eq("telegram_id", user.id);
    const reference = `IM-PACK-${orderId}`;
    return { orderId, address: GAME_HOT_WALLET_ADDRESS, amount: String(nano), payload: commentPayload(reference), validUntil: Math.floor((Date.now() + 5 * 60 * 1000) / 1000) };
  });

export const confirmPromoTonOrder = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ initData: initDataSchema, orderId: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const user = await player(data.initData, process.env["TELEGRAM_BOT_TOKEN"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin.from("promo_pack_orders").select("status,stars,ton_nano,method").eq("id", data.orderId).eq("telegram_id", user.id).maybeSingle();
    if (!order || order.method !== "ton") throw new Error("promo.order_mismatch");
    if (order.status === "pending") {
      const linked = await authorized(user.id);
      const { hotWalletTxs, findDeposit } = await import("./wallet.server");
      const hit = findDeposit(await hotWalletTxs(), `IM-PACK-${data.orderId}`);
      const fromLinked = hit?.in_msg?.source ? normalizeTonAddress(hit.in_msg.source) : null;
      if (hit && fromLinked?.ok && fromLinked.raw === linked.raw && BigInt(hit.in_msg?.value ?? "0") >= BigInt(order.ton_nano ?? 0)) {
        const { error } = await supabaseAdmin.rpc("promo_pack_deliver", { p_order: data.orderId, p_telegram_id: user.id, p_stars: order.stars, p_charge: `ton:${hit.transaction_id.hash}` });
        if (error) throw new Error("promo.failed");
      }
    }
    const { data: after } = await supabaseAdmin.from("promo_pack_orders").select("status").eq("id", data.orderId).single();
    if (after?.status !== "delivered") return { status: after?.status ?? "pending", stateJson: null };
    const { data: save } = await supabaseAdmin.from("game_saves").select("data").eq("telegram_id", user.id).single();
    return { status: "delivered", stateJson: JSON.stringify(save?.data ?? {}) };
  });
