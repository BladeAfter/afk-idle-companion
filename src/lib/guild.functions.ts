import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { guildScore } from "@/game/core/guild";
import { addMissionProgress, type MissionStats } from "@/game/core/missions";
import { effectiveVipLevel, vipGuildBossLimit } from "@/game/core/vip";
import { clientGameSnapshot } from "./economy-policy";
import { displayName, verifyInitData } from "./telegram.server";
import {
  canEditGuildNotice, emptyGuildEconomy, GUILD_CREATE_COST, GUILD_DONATION_LIMIT, GUILD_DONATIONS, GUILD_NOTICE_LIMIT,
  guildDailyUsage, type GuildEconomy,
} from "@/game/core/guildEconomy";
import { isVirtualBalance } from "@/game/core/economyReference";
import { competitiveRows, readCompetitionExclusions } from "./competitionEligibility.server";

const init = z.string().min(1).max(4096);
async function auth(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("Telegram not configured");
  const user = await verifyInitData(initData, token);
  if (!user) throw new Error("Invalid Telegram session");
  return user;
}
const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

export const GUILD_LIMIT = 30;
export const EMBLEMS = ["lion", "dragon", "phoenix", "wolf"] as const;
export const LANGUAGES = ["pt", "en", "es"] as const;
export const ENTRIES = ["free", "approval"] as const;

export interface GuildInfo {
  id: string; name: string; emblem: string; description: string; language: string;
  entry: "free" | "approval"; minLevel: number; points: number; wins: number; losses: number;
  members: number; level: number; xp: number; power: number;
}

export interface GuildView {
  me: { guildId: string | null; role: string | null; warsLeft: number; hitsLeft: number; bossLimit?: number; pending: string[] };
  guild: GuildInfo | null;
  members: { name: string; role: string; vip?: number; avatarHero?: string; contribution: number; me: boolean; manageId: number | null }[];
  requests: { id: string; name: string }[];
  ranking: GuildInfo[];
  bossDamage: number;
  save?: string;
  bossRanking: { name: string; vip?: number; avatarHero?: string; damage: number }[];
}

async function membership(tgId: number) {
  const db = await admin();
  const { data, error } = await db.from("guild_members").select("guild_id, role").eq("telegram_id", tgId).maybeSingle();
  assertGuildSuccess(error);
  return data;
}

async function requireMembership(tgId: number, guildId: string) {
  const member = await membership(tgId);
  if (!member || member.guild_id !== guildId) throw new Error("guild.no_membership");
  return member;
}

function assertGuildSuccess(error: unknown) {
  if (error) throw new Error("guild.operation_failed");
}

/** Stable texts for the client to translate; the atomic function raises these codes. */
function guildCreateError(message: string) {
  const m = message ?? "";
  if (m.includes("INSUFFICIENT_DIAMONDS")) return "guild.insufficient_gems";
  if (m.includes("ALREADY_IN_GUILD")) return "Você já está em uma guilda";
  if (m.includes("NAME_TAKEN")) return "Nome já usado";
  return "Não foi possível criar";
}

type GuildRow = {
  id: string; name: string; points: number; wins: number; losses: number;
  emblem: string; description: string; language: string; entry: string; min_level: number;
};

const guildLevel = (points: number) => 1 + Math.floor(points / 1000);

function info(g: GuildRow, members: number, power: number): GuildInfo {
  return {
    id: g.id, name: g.name, emblem: g.emblem, description: g.description, language: g.language,
    entry: g.entry === "approval" ? "approval" : "free", minLevel: g.min_level,
    points: g.points, wins: g.wins, losses: g.losses, members, level: guildLevel(g.points), xp: g.points, power,
  };
}

/** Real membership + derived level/xp/power, all read server-side. */
async function view(tgId: number): Promise<GuildView> {
  const db = await admin();
  const excluded = await readCompetitionExclusions(db);
  const today = new Date().toISOString().slice(0, 10);
  const m = await membership(tgId);
  const [{ data: rank }, { data: contribs }, { data: reqs }] = await Promise.all([
    db.from("guilds").select("id, name, points, wins, losses, emblem, description, language, entry, min_level").order("points", { ascending: false }).limit(30),
    db.from("guild_members").select("guild_id, contribution"),
    db.from("guild_requests").select("guild_id").eq("telegram_id", tgId),
  ]);
  const powerBy = new Map<string, number>();
  const countBy = new Map<string, number>();
  for (const c of contribs ?? []) {
    powerBy.set(c.guild_id, (powerBy.get(c.guild_id) ?? 0) + c.contribution);
    countBy.set(c.guild_id, (countBy.get(c.guild_id) ?? 0) + 1);
  }
  const pending = (reqs ?? []).map((r) => r.guild_id);
  const ranking = (rank ?? []).map((g) => info(g as GuildRow, countBy.get(g.id) ?? 0, powerBy.get(g.id) ?? 0));

  if (!m) return { me: { guildId: null, role: null, warsLeft: 0, hitsLeft: 0, bossLimit: 3, pending }, guild: null, members: [], requests: [], ranking, bossDamage: 0, bossRanking: [] };

  const [{ data: g }, { data: mem }, { count: wars }, { data: hits }] = await Promise.all([
    db.from("guilds").select("id, name, points, wins, losses, emblem, description, language, entry, min_level").eq("id", m.guild_id).single(),
    db.from("guild_members").select("telegram_id, player_name, role, contribution").eq("guild_id", m.guild_id).order("contribution", { ascending: false }),
    db.from("guild_wars").select("id", { count: "exact", head: true }).eq("telegram_id", tgId).eq("day", today),
    db.from("guild_boss_hits").select("telegram_id, damage").eq("guild_id", m.guild_id).eq("day", today),
  ]);
  const roster = mem ?? [];
  const [saved, requests] = await Promise.all([
    roster.length
      ? db.from("game_saves").select("telegram_id, contributions:data->guildEconomy->contribution, vip:data->vip, vipExp:data->vipExp, profileHeroId:data->>profileHeroId, ownedHeroIds:data->ownedHeroIds").in("telegram_id", roster.map((item) => item.telegram_id))
      : Promise.resolve({ data: [], error: null }),
    m.role === "leader"
      ? db.from("guild_requests").select("id, player_name").eq("guild_id", m.guild_id).order("created_at")
      : Promise.resolve({ data: [], error: null }),
  ]);
  assertGuildSuccess(saved.error ?? requests.error);
  const donated = new Map((saved.data ?? []).map((item) => {
    const contributions = item.contributions as Record<string, number> | null;
    return [item.telegram_id, contributions?.[m.guild_id] ?? 0] as const;
  }));
  const vipByPlayer = new Map((saved.data ?? []).map((item) => [
    item.telegram_id,
    effectiveVipLevel(Number(item.vip ?? 0), Number(item.vipExp ?? 0)),
  ] as const));
  const avatarByPlayer = new Map((saved.data ?? []).map((item) => {
    const direct = typeof item.profileHeroId === "string" ? item.profileHeroId : "";
    const owned = Array.isArray(item.ownedHeroIds) ? item.ownedHeroIds.find((v): v is string => typeof v === "string") ?? "" : "";
    return [item.telegram_id, direct || owned] as const;
  }));
  const members = roster.map((item) => ({
    name: item.player_name,
    role: item.role,
    vip: vipByPlayer.get(item.telegram_id) ?? 0,
    avatarHero: avatarByPlayer.get(item.telegram_id) ?? "",
    contribution: item.contribution + (donated.get(item.telegram_id) ?? 0),
    me: item.telegram_id === tgId,
    manageId: m.role === "leader" && item.telegram_id !== tgId && item.role !== "leader" ? item.telegram_id : null,
  })).sort((a, b) => b.contribution - a.contribution);
  const guild = g ? info(g as GuildRow, members.length, members.reduce((sum, item) => sum + item.contribution, 0)) : null;
  const todayHits = hits ?? [];
  const myHits = todayHits.filter((hit) => hit.telegram_id === tgId).length;
  const bossLimit = vipGuildBossLimit(vipByPlayer.get(tgId) ?? 0);
  const damageByPlayer = new Map<number, number>();
  for (const hit of todayHits) {
    damageByPlayer.set(hit.telegram_id, (damageByPlayer.get(hit.telegram_id) ?? 0) + Number(hit.damage));
  }
  const bossRanking = competitiveRows(roster, excluded)
    .map((item) => ({ name: item.player_name, vip: vipByPlayer.get(item.telegram_id) ?? 0, avatarHero: avatarByPlayer.get(item.telegram_id) ?? "", damage: damageByPlayer.get(item.telegram_id) ?? 0 }))
    .filter((item) => item.damage > 0)
    .sort((a, b) => b.damage - a.damage)
    .slice(0, 5);
  return {
    me: { guildId: m.guild_id, role: m.role, warsLeft: Math.max(0, 5 - (wars ?? 0)), hitsLeft: Math.max(0, bossLimit - myHits), bossLimit, pending },
    guild, members, requests: (requests.data ?? []).map((item) => ({ id: item.id, name: item.player_name })),
    ranking: ranking.map((item) => item.id === guild?.id ? guild : item),
    bossDamage: todayHits.reduce((sum, hit) => sum + Number(hit.damage), 0),
    bossRanking,
  };
}

export const getGuild = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init }).parse(d))
  .handler(async ({ data }) => view((await auth(data.initData)).id));

export const createGuild = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({
    initData: init,
    name: z.string().trim().min(3).max(24).regex(/^[\p{L}\p{N} '\-]+$/u),
    emblem: z.enum(EMBLEMS),
    description: z.string().trim().max(120),
    language: z.enum(LANGUAGES),
    entry: z.enum(ENTRIES),
    minLevel: z.number().int().min(1).max(999),
    requestId: z.string().regex(/^[a-zA-Z0-9-]{8,80}$/),
  }).parse(d))
  .handler(async ({ data }) => {
    const u = await auth(data.initData);
    const db = await admin();
    // One atomic step: the database checks the balance, charges it and founds the guild,
    // so a repeated or concurrent request can neither pay twice nor create twice.
    const { data: paid, error } = await db.rpc("create_guild_paid", {
      p_telegram_id: u.id,
      p_name: data.name,
      p_emblem: data.emblem,
      p_description: data.description,
      p_language: data.language,
      p_entry: data.entry,
      p_min_level: data.minLevel,
      p_player_name: displayName(u).slice(0, 64),
      p_request_id: data.requestId,
      p_expected_cost: GUILD_CREATE_COST,
    });
    if (error) throw new Error(guildCreateError(error.message));
    const saved = (paid as { data?: Record<string, unknown> } | null)?.data;
    const next = await view(u.id);
    return saved ? { ...next, save: JSON.stringify(clientGameSnapshot(saved)) } : next;
  });

/** Free guilds admit immediately; approval guilds record a pending request instead. */
export const joinGuild = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init, guildId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const u = await auth(data.initData);
    const db = await admin();
    const { data: g } = await db.from("guilds").select("entry, min_level").eq("id", data.guildId).single();
    if (!g) throw new Error("Guilda não encontrada");
    if (await membership(u.id)) throw new Error("Você já está em uma guilda");
    const { count, error: countError } = await db.from("guild_members").select("telegram_id", { count: "exact", head: true }).eq("guild_id", data.guildId);
    assertGuildSuccess(countError);
    if ((count ?? 0) >= GUILD_LIMIT) throw new Error("Guilda cheia");
    if (g.entry === "approval") {
      const { error } = await db.from("guild_requests").insert({ guild_id: data.guildId, telegram_id: u.id, player_name: displayName(u).slice(0, 64) });
      if (error && error.code !== "23505") throw new Error("Não foi possível pedir entrada");
      return view(u.id);
    }
    const { data: save } = await db.from("game_saves").select("data").eq("telegram_id", u.id).maybeSingle();
    const saveObj = save?.data as { playerLevel?: number; level?: number } | null | undefined;
    const lvl = Number(saveObj?.playerLevel ?? saveObj?.level ?? 1);
    if (lvl < g.min_level) throw new Error(`Requer nível ${g.min_level} para entrar`);
    const { error } = await db.from("guild_members").insert({ telegram_id: u.id, guild_id: data.guildId, player_name: displayName(u).slice(0, 64) });
    if (error) throw new Error(error.code === "23505" ? "Você já está em uma guilda" : "Não foi possível entrar");
    await db.from("guild_requests").delete().eq("telegram_id", u.id);
    return view(u.id);
  });

export const searchGuilds = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init, query: z.string().trim().max(24) }).parse(d))
  .handler(async ({ data }) => {
    const u = await auth(data.initData);
    const v = await view(u.id);
    const q = data.query.toLowerCase();
    return v.ranking
      .filter((r) => r.id !== v.me.guildId && (!q || r.name.toLowerCase().includes(q)))
      .map((r) => ({ ...r, pending: v.me.pending.includes(r.id) }));
  });

export const leaveGuild = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: init }).parse(d))
  .handler(async ({ data }) => {
    const u = await auth(data.initData);
    const db = await admin();
    const { data: m } = await db.from("guild_members").select("guild_id, role").eq("telegram_id", u.id).maybeSingle();
    if (m) {
      await db.from("guild_members").delete().eq("telegram_id", u.id);
      await db.from("guild_requests").delete().eq("telegram_id", u.id);
      const { data: rest, error } = await db.from("guild_members").select("telegram_id, role").eq("guild_id", m.guild_id).order("contribution", { ascending: false }).limit(GUILD_LIMIT);
      assertGuildSuccess(error);
      if (!rest?.length) await db.from("guilds").delete().eq("id", m.guild_id);
      else if (m.role === "leader") {
        const successor = rest.find((item) => item.role === "deputy") ?? rest[0]!;
        await db.from("guild_members").update({ role: "leader" }).eq("guild_id", m.guild_id).eq("telegram_id", successor.telegram_id);
      }
    }
    return view(u.id);
  });

const guildAction = z.object({ initData: init, guildId: z.string().uuid() });

export const saveGuildNotice = createServerFn({ method: "POST" })
  .inputValidator((input) => guildAction.extend({ notice: z.string().trim().max(GUILD_NOTICE_LIMIT) }).parse(input))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const member = await requireMembership(user.id, data.guildId);
    if (!canEditGuildNotice(member.role)) throw new Error("guild.permission_denied");
    const db = await admin();
    const { error } = await db.from("guilds").update({ description: data.notice }).eq("id", data.guildId);
    assertGuildSuccess(error);
    return view(user.id);
  });

export const manageGuildMember = createServerFn({ method: "POST" })
  .inputValidator((input) => guildAction.extend({
    memberId: z.number().int().positive().safe(),
    action: z.enum(["promote", "demote", "remove"]),
  }).parse(input))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const member = await requireMembership(user.id, data.guildId);
    if (member.role !== "leader" || user.id === data.memberId) throw new Error("guild.permission_denied");
    const db = await admin();
    const target = db.from("guild_members");
    const change = data.action === "remove" ? target.delete() : target.update({ role: data.action === "promote" ? "deputy" : "member" });
    const { data: changed, error } = await change.eq("guild_id", data.guildId).eq("telegram_id", data.memberId).neq("role", "leader").select("telegram_id");
    assertGuildSuccess(error);
    if (!changed?.length) throw new Error("guild.operation_failed");
    return view(user.id);
  });

export const reviewGuildRequest = createServerFn({ method: "POST" })
  .inputValidator((input) => guildAction.extend({ requestId: z.string().uuid(), approve: z.boolean() }).parse(input))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const member = await requireMembership(user.id, data.guildId);
    if (member.role !== "leader") throw new Error("guild.permission_denied");
    const db = await admin();
    const { data: request, error } = await db.from("guild_requests").select("telegram_id, player_name").eq("id", data.requestId).eq("guild_id", data.guildId).maybeSingle();
    assertGuildSuccess(error);
    if (!request) return view(user.id);
    if (data.approve) {
      const [count, settings, save, alreadyMember] = await Promise.all([
        db.from("guild_members").select("telegram_id", { count: "exact", head: true }).eq("guild_id", data.guildId),
        db.from("guilds").select("min_level").eq("id", data.guildId).single(),
        db.from("game_saves").select("data").eq("telegram_id", request.telegram_id).maybeSingle(),
        membership(request.telegram_id),
      ]);
      assertGuildSuccess(count.error ?? settings.error ?? save.error);
      if (alreadyMember && alreadyMember.guild_id !== data.guildId) throw new Error("guild.request_already_joined");
      if (!alreadyMember) {
        if ((count.count ?? 0) >= GUILD_LIMIT) throw new Error("Guilda cheia");
        const progress = save.data?.data as { playerLevel?: number; level?: number } | undefined;
        if ((progress?.playerLevel ?? progress?.level ?? 1) < (settings.data?.min_level ?? 1)) throw new Error("guild.request_min_level");
        const joined = await db.from("guild_members").insert({
          guild_id: data.guildId, telegram_id: request.telegram_id, player_name: request.player_name,
        });
        assertGuildSuccess(joined.error);
      }
    }
    const removed = await (data.approve
      ? db.from("guild_requests").delete().eq("telegram_id", request.telegram_id)
      : db.from("guild_requests").delete().eq("id", data.requestId).eq("guild_id", data.guildId));
    assertGuildSuccess(removed.error);
    return view(user.id);
  });

export const transactGuildEconomy = createServerFn({ method: "POST" })
  .inputValidator((input) => guildAction.extend({
    kind: z.enum(["donation", "purchase"]), itemId: z.string().max(40), requestId: z.string().uuid(),
  }).parse(input))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    await requireMembership(user.id, data.guildId);
    const { updateGameSaveJson } = await import("./game-save-json.server");
    const now = new Date().toISOString();
    const day = now.slice(0, 10);
    const donation = GUILD_DONATIONS.find((item) => item.id === data.itemId);
    // The Guild point store (point_shop_purchase) replaced the old coin shop; only donations remain here.
    if (data.kind !== "donation" || !donation) throw new Error("guild.operation_failed");

    const saved = await updateGameSaveJson(user.id, (current) => {
      const economy = (current["guildEconomy"] as GuildEconomy | undefined) ?? emptyGuildEconomy();
      const previous = economy.history.find((entry) => entry.requestId === data.requestId);
      if (previous) {
        if (previous.kind !== data.kind || previous.itemId !== data.itemId || previous.guildId !== data.guildId) {
          throw new Error("guild.operation_failed");
        }
        return current;
      }

      const newEconomy = { ...economy };
      const next = { ...current, guildEconomy: newEconomy };
      if (guildDailyUsage(economy, "donation", day) >= GUILD_DONATION_LIMIT) throw new Error("guild.donation_limit");
      const balance = current[donation.currency];
      if (!isVirtualBalance(balance) || balance < donation.cost) throw new Error("guild.insufficient_resources");
      Object.assign(next, { [donation.currency]: balance - donation.cost });
      const coins = donation.coins;
      newEconomy.contribution = { ...economy.contribution, [data.guildId]: (economy.contribution[data.guildId] ?? 0) + coins };
      newEconomy.coins += coins;
      newEconomy.history = [...economy.history, {
        at: now, kind: data.kind, itemId: data.itemId, coins, requestId: data.requestId, guildId: data.guildId,
      }].slice(-40);
      return next;
    });
    const after = (saved["guildEconomy"] as GuildEconomy | undefined) ?? emptyGuildEconomy();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("point_currency_ledger").upsert({
      telegram_id: user.id, currency: "guild", source: "donation", delta: donation.coins,
      balance_after: after.coins, ref: `donation:${data.requestId}`,
    }, { onConflict: "telegram_id,currency,ref", ignoreDuplicates: true });
    return { save: JSON.stringify(clientGameSnapshot(saved)) };
  });

export const resolveGuildBattle = createServerFn({ method: "POST" })
  .inputValidator((input) => z.discriminatedUnion("mode", [
    z.object({ initData: init, requestId: z.string().uuid(), mode: z.literal("war"), opponentId: z.string().uuid() }),
    z.object({ initData: init, requestId: z.string().uuid(), mode: z.literal("raid") }),
  ]).parse(input))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const db = await admin();
    const guild = await membership(user.id);
    if (!guild) throw new Error("guild.no_membership");
    const { updateGameSaveJson } = await import("./game-save-json.server");
    const { readCombatTuning } = await import("./combat-tuning.server");
    const { GUILD_BOSS, GUILD_BOSS_HP, runEncounter } = await import("@/game/core/battleEncounter");
    const tuning = await readCombatTuning();
    const now = new Date();
    const day = Number(now.toISOString().slice(0, 10).replace(/-/g, ""));
    let encounter: import("@/game/core/battleEncounter").Encounter;
    if (data.mode === "war") {
      if (guild.guild_id === data.opponentId) throw new Error("guild.operation_failed");
      const { data: rival, error } = await db.from("guilds").select("points").eq("id", data.opponentId).single();
      assertGuildSuccess(error);
      if (!rival) throw new Error("guild.operation_failed");
      encounter = { mode: "war", opponentId: data.opponentId, points: rival.points };
    } else {
      const current = await view(user.id);
      const remainingHp = Math.max(0, GUILD_BOSS_HP - current.bossDamage);
      if (remainingHp === 0 || current.me.hitsLeft === 0) throw new Error("guild.operation_failed");
      encounter = { mode: "raid", day, remainingHp };
    }

    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    const claimed = await updateGameSaveJson(user.id, (current) => {
      const claims = (current["guildBattleClaims"] as string[] | undefined) ?? [];
      if (claims.includes(data.requestId)) throw new Error("Esta tentativa já foi usada em outra batalha");
      return { ...current, guildBattleClaims: [...claims, data.requestId] };
    });
    const result = runEncounter(claimed, encounter, seed, tuning);
    const allied = new Set(result.units.filter((unit) => unit.side === "ally").map((unit) => unit.uid));
    const bossUid = result.units.find((unit) => unit.side === "enemy" && unit.hero.id === GUILD_BOSS.id)?.uid;
    const damage = encounter.mode === "raid" ? Math.min(
      encounter.remainingHp ?? GUILD_BOSS_HP,
      result.events.reduce((sum, event) => event.target === bossUid && allied.has(event.attacker) ? sum + event.damage : sum, 0),
    ) : 0;
    const alliedDamage = result.events.reduce((sum, event) => allied.has(event.attacker) ? sum + Math.max(0, event.damage) : sum, 0);
    const enemyHp = result.units.filter(unit => unit.side === "enemy").reduce((sum, unit) => sum + unit.maxHp, 0);
    const participation = enemyHp > 0 ? Math.min(1, alliedDamage / Math.max(1, enemyHp * .01)) : 0;
    const { error } = data.mode === "war"
      ? await db.rpc("record_guild_war_with_xp", { p_telegram_id: user.id, p_opponent: data.opponentId, p_win: result.win, p_participation: participation })
      : await db.rpc("record_guild_boss_hit_with_xp", { p_telegram_id: user.id, p_damage: damage, p_participation: participation });
    if (error) {
      if (error.message.includes("daily")) throw new Error(data.mode === "war" ? "Limite diário de guerras atingido" : "Limite diário de ataques atingido");
      throw new Error("Não foi possível registrar");
    }
    const { guildBattleCoins } = await import("@/game/core/pointShop");
    const { awardPoints } = await import("./point-shop.server");
    const coins = await awardPoints(
      user.id, "guild", data.mode === "raid" ? "boss" : "collective",
      guildBattleCoins(data.mode, result.win, participation), `${data.mode}:${data.requestId}`,
    );
    const saved = await updateGameSaveJson(user.id, (current) => {
      let stats = (current["missionStats"] as MissionStats | undefined) ?? {};
      if (data.mode === "raid") {
        stats = addMissionProgress(stats, "guildBossHits", 1, now);
        stats = addMissionProgress(stats, "guildBossDamage", damage, now);
        return { ...current, missionStats: stats };
      }
      stats = addMissionProgress(stats, "guildWars", 1, now);
      if (result.win) stats = addMissionProgress(stats, "guildWarWins", 1, now);
      const guildStats = (current["guild"] as { wins?: number; losses?: number; points?: number } | undefined) ?? {};
      return {
        ...current, missionStats: stats,
        guild: {
          wins: (guildStats.wins ?? 0) + Number(result.win),
          losses: (guildStats.losses ?? 0) + Number(!result.win),
          points: guildScore(guildStats.points ?? 1000, result.win),
        },
      };
    });
    return { ...(await view(user.id)), result, damage, guildCoins: coins.granted, save: JSON.stringify(clientGameSnapshot(saved)) };
  });
