import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Database, Json } from "@/integrations/supabase/types";
import type { HeroDef } from "@/game/heroes";
import { makeUnit, simulate, type BattleResult } from "@/game/core/battle";
import { arenaAttemptStatusPreview, arenaSeason, type ArenaAttemptStatus } from "@/game/core/arena";
import { arenaStrongestIds, arenaTeamFromSave, arenaTeamPower, type ArenaSaveData } from "@/game/core/arenaHero";
import type { ArenaHistoryEntry, ArenaPlayer, ArenaView } from "@/game/core/arena";
import { effectiveVipLevel } from "@/game/core/vip";
import { displayName, verifyInitData } from "./telegram.server";
import { clientGameSnapshot } from "./economy-policy";

const init = z.string().min(1).max(4096);
const requestId = z.string().regex(/^[a-zA-Z0-9-]{8,80}$/);
const teamIds = z.array(z.string().regex(/^[a-z0-9-]{1,64}$/)).min(1).max(5);
type Profile = Database["public"]["Tables"]["arena_profiles"]["Row"];
type BattleRow = Database["public"]["Tables"]["arena_battles"]["Row"];

async function auth(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("Telegram não configurado");
  const user = await verifyInitData(initData, token);
  if (!user) throw new Error("Sessão do Telegram inválida");
  return user;
}
const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;
type Admin = Awaited<ReturnType<typeof admin>>;

function snapshots(value: Json): HeroDef[] {
  if (!Array.isArray(value)) return [];
  const valid = value.filter((hero) => {
    if (!hero || typeof hero !== "object") return false;
    const h = hero as Record<string, unknown>;
    return typeof h["id"] === "string" && typeof h["name"] === "string" && typeof h["attack"] === "number" && typeof h["maxHp"] === "number";
  });
  return valid.slice(0, 5) as unknown as HeroDef[];
}

function player(row: Profile, rank: number, vip = 0, profileHeroId?: string): ArenaPlayer {
  return {
    id: row.telegram_id,
    name: row.player_name,
    rating: row.rating,
    rank,
    wins: row.wins,
    losses: row.losses,
    defensePower: row.defense_power,
    avatarHero: profileHeroId || row.avatar_hero,
    defense: snapshots(row.defense),
    vip,
  };
}

async function readSave(db: Admin, id: number): Promise<ArenaSaveData & { arenaPoints?: number }> {
  const { data, error } = await db.from("game_saves").select("data").eq("telegram_id", id).maybeSingle();
  if (error || !data) throw new Error("Não foi possível ler o progresso");
  return (data.data ?? {}) as ArenaSaveData & { arenaPoints?: number };
}

async function ensureProfile(db: Admin, id: number, name: string, save: ArenaSaveData & { arenaPoints?: number }) {
  const { data: existing, error } = await db.from("arena_profiles").select("telegram_id").eq("telegram_id", id).maybeSingle();
  if (error) throw new Error("Não foi possível abrir a Arena");
  if (!existing) {
    const rating = Math.max(0, Math.min(1_000_000, Math.floor(save.arenaPoints ?? 1000)));
    const { error: insertError } = await db.from("arena_profiles").insert({ telegram_id: id, player_name: name, rating });
    if (insertError && insertError.code !== "23505") throw new Error("Não foi possível entrar na Arena");
  } else {
    const { error: updateError } = await db.from("arena_profiles").update({ player_name: name }).eq("telegram_id", id);
    if (updateError) throw new Error("Não foi possível atualizar o perfil da Arena");
  }
}

async function updateDefense(db: Admin, id: number, name: string, ids: string[], save: ArenaSaveData) {
  const team = arenaTeamFromSave(ids, save);
  if (!team.length) throw new Error("Escolha pelo menos um herói válido");
  const chosenAvatar = typeof save.profileHeroId === "string" && save.profileHeroId ? save.profileHeroId : team[0]!.id;
  const { error } = await db.from("arena_profiles").update({
    player_name: name,
    defense: team as unknown as NonNullable<Json>,
    defense_power: arenaTeamPower(team),
    avatar_hero: chosenAvatar,
    updated_at: new Date().toISOString(),
  }).eq("telegram_id", id);
  if (error) throw new Error("Não foi possível salvar a defesa");
  return team;
}

async function loadView(db: Admin, id: number): Promise<ArenaView> {
  const [meResult, candidatesResult, rankingResult, historyResult, attemptsResult] = await Promise.all([
    db.from("arena_profiles").select("*").eq("telegram_id", id).single(),
    db.from("arena_profiles").select("*").neq("telegram_id", id).gt("defense_power", 0).order("rating", { ascending: false }).limit(60),
    db.from("arena_profiles").select("*").order("rating", { ascending: false }).limit(20),
    db.from("arena_battles").select("*").or(`attacker_id.eq.${id},defender_id.eq.${id}`).order("created_at", { ascending: false }).limit(30),
    db.rpc("get_arena_attempt_status", { p_telegram_id: id }),
  ]);
  if (meResult.error || !meResult.data) throw new Error("Perfil da Arena não encontrado");
  const meRating = meResult.data.rating;
  const { count: higher } = await db.from("arena_profiles").select("telegram_id", { count: "exact", head: true }).gt("rating", meRating);
  const rankById = new Map((rankingResult.data ?? []).map((row, index) => [row.telegram_id, index + 1]));
  const candidates = (candidatesResult.data ?? []).sort((a, b) => Math.abs(a.rating - meRating) - Math.abs(b.rating - meRating) || b.rating - a.rating);
  const topOpponents = candidates.slice(0, 3);
  const historyOpponentIds = (historyResult.data ?? []).map((row: BattleRow) => row.attacker_id === id ? row.defender_id : row.attacker_id);
  const allIds = [...new Set([id, ...topOpponents.map((r) => r.telegram_id), ...(rankingResult.data ?? []).map((r) => r.telegram_id), ...historyOpponentIds])];
  const { data: saveRows } = allIds.length
    ? await db.from("game_saves").select("telegram_id, vip:data->vip, vipExp:data->vipExp, profileHeroId:data->>profileHeroId").in("telegram_id", allIds)
    : { data: [] };
  const vipMap = new Map((saveRows ?? []).map((r) => [r.telegram_id, effectiveVipLevel(Number(r.vip ?? 0), Number(r.vipExp ?? 0))] as const));
  const avatarMap = new Map((saveRows ?? []).map((r) => [r.telegram_id, typeof r.profileHeroId === "string" ? r.profileHeroId : ""] as const));
  const me = player(meResult.data, (higher ?? 0) + 1, vipMap.get(id) ?? 0, avatarMap.get(id));
  const opponents = topOpponents.map((row) => player(row, rankById.get(row.telegram_id) ?? 0, vipMap.get(row.telegram_id) ?? 0, avatarMap.get(row.telegram_id)));
  const ranking = (rankingResult.data ?? []).map((row, index) => player(row, index + 1, vipMap.get(row.telegram_id) ?? 0, avatarMap.get(row.telegram_id)));
  const history: ArenaHistoryEntry[] = (historyResult.data ?? []).map((row: BattleRow) => {
    const attacking = row.attacker_id === id;
    const oppId = attacking ? row.defender_id : row.attacker_id;
    const oppAvatar = avatarMap.get(oppId);
    return {
      id: row.id,
      opponentId: oppId,
      opponentName: attacking ? row.defender_name : row.attacker_name,
      ...(oppAvatar ? { opponentAvatarHero: oppAvatar } : {}),
      attacking,
      win: attacking ? row.attacker_win : !row.attacker_win,
      ratingDelta: attacking ? row.rating_delta : -row.rating_delta,
      ratingAfter: attacking ? row.attacker_rating : row.defender_rating,
      at: row.created_at,
    };
  });
  const attempts = (attemptsResult.data as ArenaAttemptStatus | null) ?? arenaAttemptStatusPreview(vipMap.get(id) ?? 0);
  return { me, opponents, ranking, history, season: arenaSeason(new Date()), attempts };
}

async function prepare(db: Admin, id: number, name: string, defenseIds?: string[]) {
  const save = await readSave(db, id);
  await ensureProfile(db, id, name, save);
  const { data: profile } = await db.from("arena_profiles").select("defense").eq("telegram_id", id).single();
  if (!snapshots(profile?.defense ?? []).length) {
    const chosen = arenaTeamFromSave(defenseIds ?? [], save).map((hero) => hero.id);
    const ids = chosen.length ? chosen : arenaStrongestIds(save);
    if (ids.length) await updateDefense(db, id, name, ids, save);
  }
  return save;
}

export const getArena = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ initData: init, defenseIds: z.array(z.string()).max(5).optional() }).parse(data))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const db = await admin();
    const name = displayName(user).slice(0, 64);
    await prepare(db, user.id, name, data.defenseIds);
    return loadView(db, user.id);
  });

export const saveArenaDefense = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ initData: init, teamIds }).parse(data))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const db = await admin();
    const name = displayName(user).slice(0, 64);
    const save = await readSave(db, user.id);
    await ensureProfile(db, user.id, name, save);
    await updateDefense(db, user.id, name, data.teamIds, save);
    return loadView(db, user.id);
  });

async function seedFromRequest(attacker: number, defender: number, id: string) {
  const secret = process.env["TELEGRAM_BOT_TOKEN"];
  if (!secret) throw new Error("Telegram not configured");
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = await crypto.subtle.sign("HMAC", key, encoder.encode(`arena:${attacker}:${defender}:${id}`));
  return new DataView(bytes).getUint32(0) % 2_147_483_647 || 1;
}

export const challengeArena = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ initData: init, opponentId: z.number().int().positive(), teamIds, requestId }).parse(data))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    if (user.id === data.opponentId) throw new Error("Você não pode desafiar sua própria defesa");
    const db = await admin();
    const name = displayName(user).slice(0, 64);
    const save = await readSave(db, user.id);
    await ensureProfile(db, user.id, name, save);
    const allies = arenaTeamFromSave(data.teamIds, save);
    if (!allies.length) throw new Error("Formação inválida");

    const { data: opponent, error: opponentError } = await db.from("arena_profiles").select("*").eq("telegram_id", data.opponentId).single();
    if (opponentError || !opponent) throw new Error("Oponente não encontrado");
    const defense = snapshots(opponent.defense);
    const defenderSave = await readSave(db, data.opponentId);
    const enemies = arenaTeamFromSave(defense.map((hero) => hero.id), defenderSave);
    if (!enemies.length) throw new Error("Este oponente ainda não salvou uma defesa");

    const seed = await seedFromRequest(user.id, data.opponentId, data.requestId);
    const { readCombatTuning } = await import("./combat-tuning.server");
    const tuning = await readCombatTuning();
    const result: BattleResult = simulate(
      allies.map((hero, index) => makeUnit(hero, "ally", index, 1, tuning)),
      enemies.map((hero, index) => makeUnit(hero, "enemy", index, 1, tuning)),
      seed, 15, tuning,
    );
    const { data: receipt, error } = await db.rpc("record_arena_battle", {
      p_attacker_id: user.id,
      p_defender_id: data.opponentId,
      p_attacker_name: name,
      p_defender_name: opponent.player_name,
      p_attacker_win: result.win,
      p_seed: seed,
      p_request_id: data.requestId,
    });
    if (error || !receipt) {
      const code = error?.message ?? "";
      if (code.includes("REQUEST_CONFLICT")) throw new Error("Esta tentativa já foi usada em outra batalha");
      if (code.includes("ARENA_NO_ATTEMPTS")) throw new Error("Sem tentativas disponíveis na Arena hoje");
      throw new Error("Não foi possível registrar a batalha");
    }
    const reward = receipt as unknown as { delta: number; gold: number; repeatCapped?: boolean };
    const { arenaHonor } = await import("@/game/core/pointShop");
    const { awardPoints } = await import("./point-shop.server");
    const honor = await awardPoints(
      user.id, "honor", result.win ? "arena_win" : "arena_loss",
      arenaHonor(result.win, arenaTeamPower(allies), arenaTeamPower(enemies)),
      `arena:${data.requestId}`, data.opponentId,
    );
    const [view, updatedSave] = await Promise.all([loadView(db, user.id), readSave(db, user.id)]);
    return {
      battle: {
        allies,
        enemies,
        seed,
        result,
        win: result.win,
        ratingDelta: reward.delta,
        gold: reward.gold,
        honor: honor.granted,
        repeatCapped: Boolean(reward.repeatCapped),
      },
      view,
      save: JSON.stringify(clientGameSnapshot({ ...updatedSave })),
    };
  });

export const buyArenaAttempt = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ initData: init, requestId }).parse(data))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const db = await admin();
    const name = displayName(user).slice(0, 64);
    await prepare(db, user.id, name);
    const { data: result, error } = await db.rpc("buy_arena_attempt", {
      p_telegram_id: user.id,
      p_request_id: data.requestId,
    });
    if (error || !result) {
      const code = error?.message ?? "";
      if (code.includes("ARENA_BUY_LIMIT_REACHED")) throw new Error("Limite diário de compras na Arena atingido");
      if (code.includes("INSUFFICIENT_DIAMONDS")) throw new Error("Diamantes insuficientes");
      throw new Error("Não foi possível comprar a tentativa");
    }
    const payload = result as unknown as { save: Record<string, unknown>; cost: number; purchaseIndex: number };
    const view = await loadView(db, user.id);
    return {
      view,
      cost: payload.cost,
      purchaseIndex: payload.purchaseIndex,
      save: JSON.stringify(clientGameSnapshot({ ...(payload.save ?? {}) })),
    };
  });
