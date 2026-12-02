import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { verifyInitData } from "./telegram.server";

/** Commission percent per referral level. Payouts stay off until the eligible base is approved. */
export const REFERRAL_LEVELS = [3, 2, 1] as const;
export const COMMISSIONS_ACTIVE = false;

const init = z.string().min(1).max(4096);
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

async function auth(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("Telegram not configured");
  const user = await verifyInitData(initData, token);
  if (!user) throw new Error("Invalid Telegram session");
  return { user, token };
}
const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

function randomCode() {
  const b = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(b, (x) => ALPHABET[x % ALPHABET.length]).join("");
}

async function ensureCode(db: Awaited<ReturnType<typeof admin>>, id: number) {
  const { data } = await db.from("referral_codes").select("code").eq("telegram_id", id).maybeSingle();
  if (data) return data.code;
  for (let i = 0; i < 8; i++) {
    const code = randomCode();
    const { error } = await db.from("referral_codes").insert({ telegram_id: id, code });
    if (!error) return code;
    const again = await db.from("referral_codes").select("code").eq("telegram_id", id).maybeSingle();
    if (again.data) return again.data.code;
  }
  throw new Error("Could not create code");
}

let cachedBot: { token: string; username: string } | null = null;
async function botUsername(token: string) {
  if (cachedBot && cachedBot.token === token) return cachedBot.username;
  const r = await fetch(`https://api.telegram.org/bot${token}/getMe`);
  const j = (await r.json()) as { ok: boolean; result?: { username?: string } };
  const username = j.ok ? j.result?.username?.trim() || null : null;
  if (username) cachedBot = { token, username };
  return username;
}

export function buildReferralLink(bot: string | null, code: string): string | null {
  const cleanBot = bot?.trim().replace(/^@+/, "") ?? "";
  const cleanCode = code.trim().toUpperCase();
  if (!cleanBot || !/^[A-Z0-9]{6}$/.test(cleanCode)) return null;
  return `https://t.me/${cleanBot}?startapp=${cleanCode}`;
}

export const getReferralBot = createServerFn({ method: "GET" }).handler(async () => {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) return { bot: null as string | null };
  const bot = await botUsername(token).catch(() => null);
  return { bot };
});

export interface ReferralView { code: string; bot: string | null; link: string | null; counts: [number, number, number]; rewards: number; pending: number; active: boolean }

export const getReferrals = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init }).parse(d))
  .handler(async ({ data }): Promise<ReferralView> => {
    const { user, token } = await auth(data.initData);
    const db = await admin();
    const code = await ensureCode(db, user.id);
    const bot = await botUsername(token).catch(() => null);
    const counts: [number, number, number] = [0, 0, 0];
    let ids: number[] = [user.id];
    for (let lvl = 0; lvl < 3 && ids.length; lvl++) {
      const { data: rows } = await db.from("referrals").select("invitee_id").in("inviter_id", ids).limit(10000);
      ids = (rows ?? []).map((r) => Number(r.invitee_id));
      counts[lvl] = ids.length;
    }
    return { code, bot, link: buildReferralLink(bot, code), counts, rewards: 0, pending: 0, active: COMMISSIONS_ACTIVE };
  });

/** Links the verified player to the inviter named in the verified start_param. */
export const claimReferral = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init }).parse(d))
  .handler(async ({ data }) => {
    const { user } = await auth(data.initData);
    const code = (new URLSearchParams(data.initData).get("start_param") ?? "").toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) return { status: "NONE" };
    const db = await admin();
    const { data: status, error } = await db.rpc("claim_referral", { p_invitee: user.id, p_code: code });
    if (error) throw new Error("Referral failed");
    return { status: status as string };
  });
