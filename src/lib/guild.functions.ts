import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { displayName, verifyInitData } from "./telegram.server";

const init = z.string().min(1).max(4096);
async function auth(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("Telegram not configured");
  const user = await verifyInitData(initData, token);
  if (!user) throw new Error("Invalid Telegram session");
  return user;
}
const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;
export const BOSS_HP = 20_000_000;

export interface GuildView {
  me: { guildId: string | null; role: string | null; warsLeft: number; hitsLeft: number };
  guild: { id: string; name: string; points: number; wins: number; losses: number } | null;
  members: { name: string; role: string; contribution: number; me: boolean }[];
  ranking: { id: string; name: string; points: number; wins: number; losses: number; members: number }[];
  bossDamage: number;
}

async function view(tgId: number): Promise<GuildView> {
  const db = await admin();
  const today = new Date().toISOString().slice(0, 10);
  const { data: m } = await db.from("guild_members").select("guild_id, role").eq("telegram_id", tgId).maybeSingle();
  const { data: rank } = await db.from("guilds").select("id, name, points, wins, losses, guild_members(count)").order("points", { ascending: false }).limit(30);
  const ranking = (rank ?? []).map((r) => ({ id: r.id, name: r.name, points: r.points, wins: r.wins, losses: r.losses, members: (r.guild_members as unknown as { count: number }[])[0]?.count ?? 0 }));
  if (!m) return { me: { guildId: null, role: null, warsLeft: 0, hitsLeft: 0 }, guild: null, members: [], ranking, bossDamage: 0 };
  const [{ data: g }, { data: mem }, { count: wars }, { data: hits }] = await Promise.all([
    db.from("guilds").select("id, name, points, wins, losses").eq("id", m.guild_id).single(),
    db.from("guild_members").select("telegram_id, player_name, role, contribution").eq("guild_id", m.guild_id).order("contribution", { ascending: false }),
    db.from("guild_wars").select("id", { count: "exact", head: true }).eq("telegram_id", tgId).eq("day", today),
    db.from("guild_boss_hits").select("telegram_id, damage").eq("guild_id", m.guild_id).eq("day", today),
  ]);
  const myHits = (hits ?? []).filter((h) => h.telegram_id === tgId).length;
  return {
    me: { guildId: m.guild_id, role: m.role, warsLeft: Math.max(0, 5 - (wars ?? 0)), hitsLeft: Math.max(0, 3 - myHits) },
    guild: g, members: (mem ?? []).map((x) => ({ name: x.player_name, role: x.role, contribution: x.contribution, me: x.telegram_id === tgId })),
    ranking, bossDamage: (hits ?? []).reduce((a, h) => a + Number(h.damage), 0),
  };
}

export const getGuild = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init }).parse(d))
  .handler(async ({ data }) => view((await auth(data.initData)).id));

export const createGuild = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init, name: z.string().trim().min(3).max(24).regex(/^[\p{L}\p{N} '\-]+$/u) }).parse(d))
  .handler(async ({ data }) => {
    const u = await auth(data.initData); const db = await admin();
    const { data: cur } = await db.from("guild_members").select("telegram_id").eq("telegram_id", u.id).maybeSingle();
    if (cur) throw new Error("Você já está em uma guilda");
    const { data: g, error } = await db.from("guilds").insert({ name: data.name, created_by: u.id }).select("id").single();
    if (error || !g) throw new Error(error?.code === "23505" ? "Nome já usado" : "Não foi possível criar");
    await db.from("guild_members").insert({ telegram_id: u.id, guild_id: g.id, role: "leader", player_name: displayName(u).slice(0, 64) });
    return view(u.id);
  });

export const joinGuild = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init, guildId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const u = await auth(data.initData); const db = await admin();
    const { count } = await db.from("guild_members").select("telegram_id", { count: "exact", head: true }).eq("guild_id", data.guildId);
    if ((count ?? 0) >= 30) throw new Error("Guilda cheia");
    const { error } = await db.from("guild_members").insert({ telegram_id: u.id, guild_id: data.guildId, player_name: displayName(u).slice(0, 64) });
    if (error) throw new Error(error.code === "23505" ? "Você já está em uma guilda" : "Não foi possível entrar");
    return view(u.id);
  });

export const leaveGuild = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init }).parse(d))
  .handler(async ({ data }) => {
    const u = await auth(data.initData); const db = await admin();
    const { data: m } = await db.from("guild_members").select("guild_id, role").eq("telegram_id", u.id).maybeSingle();
    if (m) {
      await db.from("guild_members").delete().eq("telegram_id", u.id);
      const { data: rest } = await db.from("guild_members").select("telegram_id").eq("guild_id", m.guild_id).order("contribution", { ascending: false }).limit(1);
      if (!rest?.length) await db.from("guilds").delete().eq("id", m.guild_id);
      else if (m.role === "leader") await db.from("guild_members").update({ role: "leader" }).eq("telegram_id", rest[0]!.telegram_id);
    }
    return view(u.id);
  });

export const reportGuildWar = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init, opponentId: z.string().uuid(), win: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const u = await auth(data.initData); const db = await admin();
    const { error } = await db.rpc("record_guild_war", { p_telegram_id: u.id, p_opponent: data.opponentId, p_win: data.win });
    if (error) throw new Error(error.message.includes("daily") ? "Limite diário de guerras atingido" : "Não foi possível registrar");
    return view(u.id);
  });

export const reportBossHit = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init, damage: z.number().int().min(0).max(50_000_000) }).parse(d))
  .handler(async ({ data }) => {
    const u = await auth(data.initData); const db = await admin();
    const { error } = await db.rpc("record_guild_boss_hit", { p_telegram_id: u.id, p_damage: data.damage });
    if (error) throw new Error(error.message.includes("daily") ? "Limite diário de ataques atingido" : "Não foi possível registrar");
    return view(u.id);
  });
