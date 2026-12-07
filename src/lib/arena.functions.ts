import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Database, Json } from "@/integrations/supabase/types";
import type { HeroDef } from "@/game/heroes";
import { makeUnit, simulate, type BattleResult } from "@/game/core/battle";
import { arenaAttemptStatusPreview, arenaSeason, type ArenaAttemptStatus } from "@/game/core/arena";
import {
  ARENA_DEFAULT_ELO_K,
  ARENA_DEFAULT_MAX_REPEAT_DAILY,
  ARENA_DEFAULT_MIN_SEASON_BATTLES,
  ARENA_DEFAULT_RESET_RATIO,
  ARENA_DEFAULT_SEASON_DAYS,
  ARENA_LEAGUES,
  ARENA_SUPREME_TOP_LIMIT,
  resolveArenaLeague,
  selectArenaOpponents,
  type ArenaDivision,
  type ArenaLeagueConfig,
  type ArenaLeagueDef,
  type ArenaLeagueId,
  type ArenaPromotionReward,
  type ArenaSeasonInfo,
  type ArenaSeasonResult,
  type ArenaSupremeTitleKey,
} from "@/game/core/arenaLeagues";
import { arenaStrongestIds, arenaTeamFromSave, arenaTeamPower, type ArenaSaveData } from "@/game/core/arenaHero";
import type { ArenaHistoryEntry, ArenaPlayer, ArenaView } from "@/game/core/arena";
import { effectiveVipLevel } from "@/game/core/vip";
import { displayName, verifyInitData } from "./telegram.server";
import { clientGameSnapshot } from "./economy-policy";
import { assertCompetitiveBattle, competitionExclusionFilter, readCompetitionExclusions } from "./competitionEligibility.server";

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

function player(
  row: Profile,
  rank: number,
  vip = 0,
  profileHeroId?: string,
  opts?: { supremeRank?: number | null; leagues?: readonly ArenaLeagueDef[]; repeatBattlesToday?: number },
): ArenaPlayer {
  const resolved = resolveArenaLeague(row.rating, {
    supremeRank: opts?.supremeRank ?? null,
    ...(opts?.leagues ? { leagues: opts.leagues } : {}),
  });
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
    leagueId: resolved.league.id,
    division: resolved.division,
    supremeRank: resolved.supremeRank,
    activeTitle: (row.active_title as ArenaSupremeTitleKey | null) ?? resolved.titleKey,
    highestLeague: (row.highest_league as ArenaLeagueId) || "iron",
    highestRating: row.highest_rating ?? row.rating,
    seasonHighestLeague: (row.season_highest_league as ArenaLeagueId) || "iron",
    seasonBattles: row.season_battles ?? 0,
    ...(opts?.repeatBattlesToday !== undefined ? { repeatBattlesToday: opts.repeatBattlesToday } : {}),
  };
}

function parseLeagues(raw: Json | null | undefined): ArenaLeagueDef[] {
  if (!Array.isArray(raw) || raw.length === 0) return [...ARENA_LEAGUES];
  return raw as unknown as ArenaLeagueDef[];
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
    const rating = Math.max(0, Math.min(1_000_000, Math.floor(save.arenaPoints ?? 0)));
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
  const excluded = await readCompetitionExclusions(db);
  const excludedFilter = competitionExclusionFilter(excluded);
  const isCompetitive = !excluded.has(id);
  const { data: activeSeasonRow } = await db.rpc("arena_ensure_active_season");
  const utcDayStart = new Date();
  utcDayStart.setUTCHours(0, 0, 0, 0);

  const [
    meResult,
    cfgResult,
    candidatesResult,
    rankingResult,
    historyResult,
    attemptsResult,
    todayBattlesResult,
    promoClaimsResult,
    seasonHistoryResult,
  ] = await Promise.all([
    db.from("arena_profiles").select("*").eq("telegram_id", id).single(),
    db.from("arena_league_config").select("*").eq("id", "default").maybeSingle(),
    db.from("arena_profiles").select("*").not("telegram_id", "in", excludedFilter).neq("telegram_id", id).gt("defense_power", 0).order("rating", { ascending: false }).order("wins", { ascending: false }).limit(100),
    db.from("arena_profiles").select("*").not("telegram_id", "in", excludedFilter).order("rating", { ascending: false }).order("wins", { ascending: false }).order("defense_power", { ascending: false }).order("telegram_id", { ascending: true }).limit(50),
    db.from("arena_battles").select("*").or(`attacker_id.eq.${id},defender_id.eq.${id}`).order("created_at", { ascending: false }).limit(30),
    db.rpc("get_arena_attempt_status", { p_telegram_id: id }),
    db.from("arena_battles").select("defender_id").eq("attacker_id", id).gte("created_at", utcDayStart.toISOString()),
    db.from("arena_promotion_claims").select("league_id").eq("telegram_id", id),
    db.from("arena_season_results").select("*").eq("telegram_id", id).order("season_number", { ascending: false }).limit(12),
  ]);
  if (meResult.error || !meResult.data) throw new Error("Perfil da Arena não encontrado");

  const cfg = cfgResult.data;
  const leagues = parseLeagues(cfg?.leagues);
  const maxRepeatDaily = cfg?.max_repeat_opponent_daily ?? ARENA_DEFAULT_MAX_REPEAT_DAILY;
  const supremeTopLimit = cfg?.supreme_top_limit ?? ARENA_SUPREME_TOP_LIMIT;
  const divineMin = leagues.find((l) => l.id === "divine")?.minRating ?? 10_000;

  const { data: supremeRows } = await db
    .from("arena_profiles")
    .select("*")
    .not("telegram_id", "in", excludedFilter)
    .gte("rating", divineMin)
    .order("rating", { ascending: false })
    .order("wins", { ascending: false })
    .order("defense_power", { ascending: false })
    .order("telegram_id", { ascending: true })
    .limit(supremeTopLimit);

  const supremeRankById = new Map<number, number>();
  (supremeRows ?? []).forEach((row, idx) => supremeRankById.set(row.telegram_id, idx + 1));

  const meRating = meResult.data.rating;
  const rankingRows = rankingResult.data ?? [];
  const rankById = new Map(rankingRows.map((row, index) => [row.telegram_id, index + 1]));
  let myRank = rankById.get(id) ?? 0;
  if (!myRank && isCompetitive) {
    const { count: higher } = await db.from("arena_profiles").select("telegram_id", { count: "exact", head: true }).not("telegram_id", "in", excludedFilter).gt("rating", meRating);
    myRank = (higher ?? 0) + 1;
  }

  const repeatCounts = new Map<number, number>();
  for (const b of todayBattlesResult.data ?? []) {
    repeatCounts.set(b.defender_id, (repeatCounts.get(b.defender_id) ?? 0) + 1);
  }
  const recentOpponentIds = (historyResult.data ?? []).slice(0, 6).map((row: BattleRow) =>
    row.attacker_id === id ? row.defender_id : row.attacker_id,
  );

  const matchedRows = selectArenaOpponents(
    { id, rating: meRating, defensePower: meResult.data.defense_power },
    (isCompetitive ? candidatesResult.data ?? [] : []).map((r) => ({ ...r, id: r.telegram_id, defensePower: r.defense_power })),
    repeatCounts,
    maxRepeatDaily,
    recentOpponentIds,
    leagues,
  );

  const historyOpponentIds = (historyResult.data ?? []).map((row: BattleRow) => row.attacker_id === id ? row.defender_id : row.attacker_id);
  const allIds = [...new Set([
    id,
    ...matchedRows.map((r) => r.telegram_id),
    ...rankingRows.map((r) => r.telegram_id),
    ...(supremeRows ?? []).map((r) => r.telegram_id),
    ...historyOpponentIds,
  ])];
  const { data: saveRows } = allIds.length
    ? await db.from("game_saves").select("telegram_id, vip:data->vip, vipExp:data->vipExp, profileHeroId:data->>profileHeroId").in("telegram_id", allIds)
    : { data: [] };
  const vipMap = new Map((saveRows ?? []).map((r) => [r.telegram_id, effectiveVipLevel(Number(r.vip ?? 0), Number(r.vipExp ?? 0))] as const));
  const avatarMap = new Map((saveRows ?? []).map((r) => [r.telegram_id, typeof r.profileHeroId === "string" ? r.profileHeroId : ""] as const));

  const me = player(meResult.data, myRank, vipMap.get(id) ?? 0, avatarMap.get(id), {
    supremeRank: supremeRankById.get(id) ?? null,
    leagues,
  });
  if (!isCompetitive) { me.rank = 0; me.supremeRank = null; me.activeTitle = null; }
  const opponents = matchedRows.map((row) => player(row, rankById.get(row.telegram_id) ?? 0, vipMap.get(row.telegram_id) ?? 0, avatarMap.get(row.telegram_id), {
    supremeRank: supremeRankById.get(row.telegram_id) ?? null,
    leagues,
    repeatBattlesToday: repeatCounts.get(row.telegram_id) ?? 0,
  }));
  const ranking = rankingRows.map((row, index) => player(row, index + 1, vipMap.get(row.telegram_id) ?? 0, avatarMap.get(row.telegram_id), {
    supremeRank: supremeRankById.get(row.telegram_id) ?? null,
    leagues,
  }));
  const supremeRanking = (supremeRows ?? []).map((row, index) => player(row, index + 1, vipMap.get(row.telegram_id) ?? 0, avatarMap.get(row.telegram_id), {
    supremeRank: index + 1,
    leagues,
  }));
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

  const seasonRow = activeSeasonRow as {
    id: string;
    season_number: number;
    name: string;
    started_at: string;
    ends_at: string;
    duration_days: number;
    reset_ratio: number;
    status: "active" | "finalized";
  } | null;

  const season: ArenaSeasonInfo = seasonRow
    ? {
        id: seasonRow.id,
        seasonNumber: seasonRow.season_number,
        name: seasonRow.name,
        startedAt: seasonRow.started_at,
        endsAt: seasonRow.ends_at,
        durationDays: seasonRow.duration_days ?? ARENA_DEFAULT_SEASON_DAYS,
        resetRatio: Number(seasonRow.reset_ratio ?? ARENA_DEFAULT_RESET_RATIO),
        status: seasonRow.status,
        minBattles: cfg?.min_season_battles ?? ARENA_DEFAULT_MIN_SEASON_BATTLES,
        eloK: cfg?.elo_k ?? ARENA_DEFAULT_ELO_K,
        maxRepeatDaily,
      }
    : arenaSeason(new Date());

  const claimedPromotions = (promoClaimsResult.data ?? []).map((r) => r.league_id as ArenaLeagueId);
  const seasonHistory: ArenaSeasonResult[] = (seasonHistoryResult.data ?? []).map((r) => ({
    id: r.id,
    seasonId: r.season_id,
    seasonNumber: r.season_number,
    finalRank: r.final_rank,
    finalRating: r.final_rating,
    finalLeague: r.final_league as ArenaLeagueId,
    finalDivision: (r.final_division as ArenaDivision | null) ?? null,
    battlesPlayed: r.battles_played,
    wins: r.wins,
    losses: r.losses,
    supremeRank: r.supreme_rank,
    titleKey: (r.title_key as ArenaSupremeTitleKey | null) ?? null,
    rewardGold: r.reward_gold,
    rewardHonor: r.reward_honor,
    eligible: r.eligible,
    claimedAt: r.claimed_at,
  }));
  const pendingSeasonReward = isCompetitive ? seasonHistory.find((r) => r.eligible && !r.claimedAt) ?? null : null;

  const attempts = (attemptsResult.data as ArenaAttemptStatus | null) ?? arenaAttemptStatusPreview(vipMap.get(id) ?? 0);
  return {
    me,
    opponents,
    ranking,
    supremeRanking,
    history,
    season,
    leagues,
    claimedPromotions,
    seasonHistory,
    pendingSeasonReward,
    attempts,
  };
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
    assertCompetitiveBattle(user.id, data.opponentId, await readCompetitionExclusions(db));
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
      if (code.includes("ARENA_ADMIN_EXCLUDED")) throw new Error("Oponente não encontrado");
      if (code.includes("ARENA_NO_ATTEMPTS")) throw new Error("Sem tentativas disponíveis na Arena hoje");
      if (code.includes("ARENA_REPEAT_LIMIT")) throw new Error("Limite diário de 2 combates contra este oponente atingido");
      throw new Error("Não foi possível registrar a batalha");
    }
    const reward = receipt as unknown as {
      delta: number;
      gold: number;
      repeatCapped?: boolean;
      leagueBefore?: ArenaLeagueId;
      leagueAfter?: ArenaLeagueId;
      divisionBefore?: ArenaDivision | null;
      divisionAfter?: ArenaDivision | null;
      promoted?: boolean;
      demoted?: boolean;
      promotionReward?: ArenaPromotionReward | null;
    };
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
        ...(reward.leagueBefore ? { leagueBefore: reward.leagueBefore } : {}),
        ...(reward.leagueAfter ? { leagueAfter: reward.leagueAfter } : {}),
        ...(reward.divisionBefore !== undefined ? { divisionBefore: reward.divisionBefore } : {}),
        ...(reward.divisionAfter !== undefined ? { divisionAfter: reward.divisionAfter } : {}),
        ...(reward.promoted !== undefined ? { promoted: reward.promoted } : {}),
        ...(reward.demoted !== undefined ? { demoted: reward.demoted } : {}),
        ...(reward.promotionReward !== undefined ? { promotionReward: reward.promotionReward } : {}),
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

export const claimArenaSeasonReward = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ initData: init, seasonId: z.string().uuid(), requestId }).parse(data))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const db = await admin();
    const { data: result, error } = await db.rpc("claim_arena_season_reward", {
      p_telegram_id: user.id,
      p_season_id: data.seasonId,
      p_request_id: data.requestId,
    });
    if (error || !result) {
      const code = error?.message ?? "";
      if (code.includes("SEASON_REWARD_NOT_ELIGIBLE")) throw new Error("É necessário completar o mínimo de combates da temporada");
      throw new Error("Não foi possível resgatar a recompensa da temporada");
    }
    const [view, updatedSave] = await Promise.all([loadView(db, user.id), readSave(db, user.id)]);
    return {
      receipt: result as unknown as { alreadyClaimed: boolean; gold: number; honor: number; league: ArenaLeagueId; titleKey: ArenaSupremeTitleKey | null },
      view,
      save: JSON.stringify(clientGameSnapshot({ ...updatedSave })),
    };
  });

export interface ArenaAdminMetricsDto {
  config: ArenaLeagueConfig;
  activeSeason: { season_number: number; name: string; started_at: string; ends_at: string; duration_days: number };
  totalPlayers: number;
  battles24h: number;
  battlesSeason: number;
  promoGoldTotal: number;
  promoHonorTotal: number;
  seasonGoldTotal: number;
  seasonHonorTotal: number;
  leagueDistribution: { leagueId: string; count: number }[];
  vipMonitoring: { vip: number; players: number; avgRating: number; avgBattles: number }[];
  recentHistory: { id: string; telegram_id: number; event_type: string; delta: number; rating_after: number; league_after: string; created_at: string }[];
}

export const getAdminArenaDashboard = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ initData: init }).parse(data))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const db = await admin();
    const { data: metrics, error } = await db.rpc("admin_get_arena_metrics", { p_actor_id: user.id });
    if (error || !metrics) {
      if (error?.message?.includes("ADMIN_FORBIDDEN")) throw new Error("Acesso restrito ao administrador");
      throw new Error("Não foi possível carregar os dados da Arena");
    }
    return metrics as unknown as ArenaAdminMetricsDto;
  });

export const updateAdminArenaConfig = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({
    initData: init,
    patch: z.object({
      elo_k: z.number().int().min(4).max(128).optional(),
      season_duration_days: z.number().int().min(1).max(90).optional(),
      season_reset_ratio: z.number().min(0).max(1).optional(),
      min_season_battles: z.number().int().min(0).max(500).optional(),
      max_repeat_opponent_daily: z.number().int().min(1).max(20).optional(),
      supreme_top_limit: z.number().int().min(1).max(500).optional(),
      apply_duration_to_active_season: z.boolean().optional(),
      leagues: z.array(z.record(z.string(), z.unknown())).optional(),
    }),
  }).parse(data))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const db = await admin();
    const { data: updated, error } = await db.rpc("admin_update_arena_config", {
      p_actor_id: user.id,
      p_patch: data.patch as unknown as Json,
    });
    if (error || !updated) {
      if (error?.message?.includes("ADMIN_FORBIDDEN")) throw new Error("Acesso restrito ao administrador");
      throw new Error("Não foi possível atualizar a configuração da Arena");
    }
    return updated as unknown as ArenaLeagueConfig;
  });

export const finalizeAdminArenaSeason = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ initData: init }).parse(data))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const db = await admin();
    const { data: res, error } = await db.rpc("finalize_arena_season", {
      p_actor_id: user.id,
      p_force: true,
    });
    if (error || !res) {
      if (error?.message?.includes("ADMIN_FORBIDDEN")) throw new Error("Acesso restrito ao administrador");
      throw new Error("Não foi possível encerrar a temporada");
    }
    return res as unknown as { finalized: boolean; archivedPlayers?: number };
  });
