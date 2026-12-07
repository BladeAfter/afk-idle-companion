import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { verifyInitData } from "./telegram.server";
import { normalizeTonAddress } from "@/game/core/walletAddress";
import type { Json } from "@/integrations/supabase/types";

type AdminEventDto = { id: string; transaction_id: string; actor_telegram_id: number; action: string; from_status: string | null; to_status: string; tx_hash: string | null; details: Json; created_at: string };

const init = z.string().min(1).max(4096);
const filtersSchema = z.object({
  player: z.string().max(80).optional(), telegramId: z.string().max(24).optional(), address: z.string().max(80).optional(),
  status: z.string().max(30).optional(), from: z.string().datetime().optional(), to: z.string().datetime().optional(),
  minGems: z.number().int().nonnegative().optional(), maxGems: z.number().int().nonnegative().optional(),
}).optional();

async function admin(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("Telegram not configured");
  const user = await verifyInitData(initData, token);
  if (!user) throw new Error("Invalid Telegram session");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: grant } = await supabaseAdmin.from("admin_telegram_users").select("telegram_id").eq("telegram_id", user.id).maybeSingle();
  if (!grant) throw new Error("ADMIN_FORBIDDEN");
  return { user, supabaseAdmin };
}

async function normalizePendingDestinations(supabaseAdmin: Awaited<ReturnType<typeof admin>>["supabaseAdmin"]) {
  const { data } = await supabaseAdmin.from("wallet_transactions").select("id,destination,status,address_valid").eq("kind", "withdrawal").not("destination", "is", null).limit(500);
  for (const row of data ?? []) {
    if (["paid", "confirmed"].includes(row.status) || !row.destination) continue;
    const parsed = normalizeTonAddress(row.destination);
    if (parsed.ok && row.address_valid && !row.destination.startsWith("0:")) continue;
    await supabaseAdmin.rpc("wallet_normalize_destination", {
      p_id: row.id, p_old: row.destination, p_new: parsed.ok ? parsed.address : row.destination,
      p_valid: parsed.ok, p_reason: parsed.ok ? "" : parsed.reason,
    });
  }
}

export const getAdminWithdrawals = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init, filters: filtersSchema }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await admin(data.initData);
    await normalizePendingDestinations(supabaseAdmin);
    const filters = data.filters ?? {};
    let playerIds: number[] | null = null;
    if (filters.player) {
      const { data: players } = await supabaseAdmin.from("game_saves").select("telegram_id").ilike("player_name", `%${filters.player.replace(/[%,]/g, "")}%`).limit(200);
      playerIds = (players ?? []).map((p) => Number(p.telegram_id));
      if (!playerIds.length) return { rows: [], events: {}, metrics: await metrics(supabaseAdmin) };
    }
    let query = supabaseAdmin.from("wallet_transactions").select("*, game_saves(player_name,data)").eq("kind", "withdrawal").order("created_at", { ascending: false }).limit(200);
    if (playerIds) query = query.in("telegram_id", playerIds);
    if (filters.telegramId && /^\d+$/.test(filters.telegramId)) query = query.eq("telegram_id", Number(filters.telegramId));
    if (filters.address) query = query.ilike("destination", `%${filters.address.replace(/[%,]/g, "")}%`);
    if (filters.status === "paid") query = query.in("status", ["paid", "confirmed"]);
    else if (filters.status === "rejected") query = query.in("status", ["rejected", "failed"]);
    else if (filters.status && filters.status !== "all") query = query.eq("status", filters.status);
    if (filters.from) query = query.gte("created_at", filters.from);
    if (filters.to) query = query.lte("created_at", filters.to);
    if (filters.minGems !== undefined) query = query.gte("gems", filters.minGems);
    if (filters.maxGems !== undefined) query = query.lte("gems", filters.maxGems);
    const [{ data: rows, error }, metricsResult] = await Promise.all([query, metrics(supabaseAdmin)]);
    if (error) throw new Error("ADMIN_WITHDRAWALS_LOAD_FAILED");
    const ids = (rows ?? []).map((r) => r.id);
    const { data: events } = ids.length
      ? await supabaseAdmin.from("wallet_withdrawal_events").select("*").in("transaction_id", ids).order("created_at", { ascending: false }).limit(1000)
      : { data: [] };
    const mapped = (rows ?? []).map((row) => {
      const joined = (row as unknown as { game_saves?: { player_name?: string; data?: Record<string, unknown> } | null }).game_saves;
      const save = joined?.data ?? {};
      return {
        id: row.id, requestNumber: Number(row.request_number), telegramId: Number(row.telegram_id), playerName: joined?.player_name ?? `#${row.telegram_id}`,
        profileHeroId: String(save["profileHeroId"] ?? ""), accountLevel: Number(save["playerLevel"] ?? 1), vipLevel: Number(save["vip"] ?? 0),
        gems: Number(row.gems), grossNano: Number(row.gross_nano), feeNano: Number(row.fee_nano), netNano: Number(row.net_nano),
        destination: row.destination ?? "", network: row.network, addressValid: row.address_valid, addressReviewReason: row.address_review_reason,
        status: row.status, reference: row.reference, txHash: row.tx_hash, createdAt: row.created_at, paidAt: row.paid_at,
        reviewedBy: row.reviewed_by ? Number(row.reviewed_by) : null, adminNote: row.admin_note,
      };
    });
    const eventMap: Record<string, AdminEventDto[]> = {};
    for (const event of events ?? []) {
      const dto: AdminEventDto = { id: event.id, transaction_id: event.transaction_id, actor_telegram_id: Number(event.actor_telegram_id), action: event.action, from_status: event.from_status, to_status: event.to_status, tx_hash: event.tx_hash, details: event.details, created_at: event.created_at };
      (eventMap[event.transaction_id] ??= []).push(dto);
    }
    return { rows: mapped, events: eventMap, metrics: metricsResult };
  });

async function metrics(supabaseAdmin: Awaited<ReturnType<typeof admin>>["supabaseAdmin"]) {
  const { data, error } = await supabaseAdmin.rpc("wallet_admin_metrics");
  if (error) throw new Error("ADMIN_WITHDRAWALS_LOAD_FAILED");
  return data;
}

export const updateAdminWithdrawal = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({
    initData: init, id: z.string().uuid(), action: z.enum(["review", "approve", "await_payment", "pay", "reject", "cancel"]),
    note: z.string().max(500).optional(), txHash: z.string().trim().min(32).max(100).optional(),
  }).parse(d))
  .handler(async ({ data }) => {
    const { user, supabaseAdmin } = await admin(data.initData);
    if (data.action === "pay") {
      if (!data.txHash) throw new Error("TX_HASH_REQUIRED");
      const { data: row } = await supabaseAdmin.from("wallet_transactions").select("destination,net_nano,created_at,status,address_valid").eq("id", data.id).eq("kind", "withdrawal").maybeSingle();
      if (!row?.destination || !row.address_valid) throw new Error("INVALID_DESTINATION_REVIEW");
      if (!["pending", "processing", "reviewing", "approved", "awaiting_payment"].includes(row.status)) throw new Error("INVALID_WITHDRAWAL_STATUS");
      const { verifyWithdrawalPayment } = await import("./wallet.server");
      await verifyWithdrawalPayment({ destination: row.destination, netNano: BigInt(row.net_nano), createdAt: row.created_at, txHash: data.txHash });
    }
    const { data: result, error } = await supabaseAdmin.rpc("wallet_admin_withdrawal_action", {
      p_id: data.id, p_actor: user.id, p_action: data.action,
      ...(data.note !== undefined ? { p_note: data.note } : {}), ...(data.txHash !== undefined ? { p_tx_hash: data.txHash } : {}),
    });
    if (error) {
      const known = ["ADMIN_FORBIDDEN", "TX_ALREADY_USED", "WITHDRAWAL_ALREADY_PAID", "WITHDRAWAL_ALREADY_CLOSED", "INVALID_WITHDRAWAL_TRANSITION", "INVALID_DESTINATION_REVIEW", "TX_HASH_REQUIRED"];
      throw new Error(known.find((code) => error.message.includes(code)) ?? "ADMIN_WITHDRAWAL_ACTION_FAILED");
    }
    return result;
  });
