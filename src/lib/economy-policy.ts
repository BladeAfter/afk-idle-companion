import { z } from "zod";
import { ALL_HEROES, heroById } from "@/game/heroes";
import { ENERGY_MAX, MAX_HERO_LEVEL, idleLoot, regenEnergy, stageRewards, summonPrice } from "@/game/core/economy";
import { heroUpgradeQuote } from "@/game/core/heroLeveling";
import { HERO_POTIONS, addPotionReward, campaignChapter, campaignXpActivity, towerXpActivity, heroPotionReward, type PotionInventory } from "@/game/core/heroPotions";
import { DEFAULT_HERO_ECONOMY, type HeroEconomySettings } from "@/game/core/heroEconomySettings";
import { MAX_EQUIP_LEVEL, MAX_SKILL_LEVEL, baseSkills, emptyEquip, equipCost, skillCost } from "@/game/core/progression";
import { currentStars, starAscensionCost } from "@/game/core/stars";
import { ascendCost, currentRarity } from "@/game/core/rarity";
import { MISSIONS, addMissionProgress, missionClaimId, missionFragmentHero, missionProgress, type MissionStats } from "@/game/core/missions";
import { mailById, offerById, questById } from "@/game/core/inbox";
import { FORTUNE_SLOTS, fortuneCost, pickFortuneSlot, reachedMilestones } from "@/game/core/fortune";
import { GEAR, SLOT_OF, canEquip, gearById, type GearOn } from "@/game/equipment/catalog";
import { guildScore } from "@/game/core/guild";
import { emptyResonance } from "@/game/core/resonance";
import { ownedHeroes } from "@/game/core/heroOwnership";
import { initialTutorial, syncTutorial } from "@/game/core/tutorial";
import { isSummonEligibleHero, summonPool } from "@/game/core/summonPool";
import { emptySummonPity } from "@/game/core/summonSystem";
import { effectiveVipLevel, vipLevelForExp, type VipEligibleSource } from "@/game/core/vip";

/**
 * Server-authoritative economy.
 *
 * The client may only ask for these intents; every amount is computed here from the
 * server's own copy of the save, so editing gold/gems/XP/heroes with the inspector
 * cannot change what the cloud stores.
 */
export const ECONOMY_FIELDS = [
  "gold", "diamonds", "exp", "heroLevels", "shards", "stage", "idleSince",
  "towerFloor", "arenaPoints", "stats", "equip", "skills", "starAscend", "ascend",
  "lastDaily", "signinDay", "signinLast", "mailClaimed", "questsClaimed", "gearInv", "gearOn",
  "fortuneSpins", "walletNet", "missionStats", "energy", "energyAt",
  "playerLevel", "vip", "vipExp", "vipClaimedGifts", "guild", "profileHeroId", "formation",
  "heroOwnership", "ownedHeroIds",
  "tutorial", "summonPity",
  "potionInv", "potionShopUsage", "materialInv",
  "heroEconomyRequests",
  "honorPoints",
] as const;

const heroIdSchema = z.string().min(1).max(64);
const equipSlotSchema = z.enum(["weapon", "armor", "accessory", "boots"]);

/** Shared runtime validator — client, server function and policy all share this exact contract. */
export const economyOpSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("purchase_potions"), potionId: z.enum(["basic", "medium", "advanced", "superior", "legendary", "divine"]) }),
  z.object({ kind: z.literal("use_potions"), potionId: z.enum(["basic", "medium", "advanced", "superior", "legendary", "divine"]), count: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER) }),
  z.object({ kind: z.literal("afk") }),
  z.object({ kind: z.literal("stage_win") }),
  z.object({ kind: z.literal("battle_loss") }),
  z.object({ kind: z.literal("spend_energy"), amount: z.number().int().min(1).max(100) }),
  z.object({ kind: z.literal("daily") }),
  z.object({ kind: z.literal("signin") }),
  z.object({ kind: z.literal("mail"), id: z.string().min(1).max(64) }),
  z.object({ kind: z.literal("quest"), id: z.string().min(1).max(64) }),
  z.object({ kind: z.literal("mission"), id: z.string().min(1).max(64) }),
  z.object({ kind: z.literal("tower") }),
  z.object({ kind: z.literal("arena"), win: z.boolean() }),
  z.object({ kind: z.literal("guild_battle"), win: z.boolean() }),
  z.object({ kind: z.literal("buy"), offer: z.string().min(1).max(64) }),
  z.object({ kind: z.literal("upgrade_hero"), heroId: heroIdSchema,
    count: z.union([z.literal(1), z.literal(5), z.literal(10), z.literal("max")]).optional(),
    expectedLevel: z.number().int().positive().max(10000).optional(),
  }),
  z.object({ kind: z.literal("upgrade_equip"), heroId: heroIdSchema, slot: equipSlotSchema }),
  z.object({ kind: z.literal("upgrade_skill"), heroId: heroIdSchema, which: z.enum(["skill", "ultimate"]) }),
  z.object({ kind: z.literal("ascend_stars"), heroId: heroIdSchema }),
  z.object({ kind: z.literal("ascend_rarity"), heroId: heroIdSchema }),
  z.object({ kind: z.literal("equip_gear"), heroId: heroIdSchema, gearId: z.string().min(1).max(64) }),
  z.object({ kind: z.literal("unequip_gear"), heroId: heroIdSchema, slot: equipSlotSchema }),
  z.object({ kind: z.literal("set_formation"), formation: z.array(heroIdSchema.nullable()).length(5) }),
  z.object({ kind: z.literal("set_profile_hero"), heroId: heroIdSchema }),
  z.object({
    kind: z.literal("summon"),
    mode: z.enum(["basic", "heroic"]).optional(),
    count: z.union([z.literal(1), z.literal(5), z.literal(10), z.literal(100)]).optional(),
  }),
  z.object({ kind: z.literal("fortune"), count: z.union([z.literal(1), z.literal(10)]) }),
]);

export type EconomyOp = z.infer<typeof economyOpSchema>;

export interface EconomyBalances { gold: number; diamonds: number; exp: number }
/** What the server handed out for this commit (rolled server-side), so the UI can show the real prize. */
export interface EconomyGrant { heroId?: string; slot?: number; label?: string; milestone?: number }
export interface VipLedgerEvent { source: VipEligibleSource; diamonds: number; vipExpAfter: number; vipLevelAfter: number }
export type EconomyResult =
  | { ok: true; balances: EconomyBalances; grants: EconomyGrant[]; state: Record<string, unknown>; vipEvents?: VipLedgerEvent[] }
  | { ok: false; error: string; balances: EconomyBalances; state: Record<string, unknown> };

/** Anti-cheat bounds: how many times a repeatable source may pay out per day. */
export const DAILY_LIMITS = { afk: 8, stage_win: 300, tower: 60, arena: 100 } as const;
export { ENERGY_MAX };

const INTERNAL_SERVER_KEYS = new Set([
  "economyOwned", "economyCounters", "economyApplied", "virtualCurrencyHistory", "marketHistory",
  "pveRequests", "pveReplay", "guildBattleClaims", "combatTuning",
  "heroEconomyRequests",
]);

/** Strips server-only bookkeeping so the client receives a clean authoritative game state snapshot. */
export function clientGameSnapshot(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (!INTERNAL_SERVER_KEYS.has(k)) out[k] = v;
  }
  return out;
}

/** Authoritative starting save for a brand-new Telegram account (VIP 0, all heroes level 1). */
export function initialCloudSave(nowMs = Date.now(), playerName = "Dragonia"): Record<string, unknown> {
  return {
    heroOwnership: "earned",
    potionInv: {},
    ownedHeroIds: [],
    tutorial: initialTutorial(),
    summonPity: emptySummonPity(),
    languagePreference: null,
    gold: 0,
    diamonds: 0,
    energy: ENERGY_MAX,
    energyAt: nowMs,
    exp: 0,
    stage: 1,
    idleSince: nowMs,
    towerFloor: 1,
    arenaPoints: 0,
    heroLevels: {},
    equip: {},
    skills: {},
    shards: {},
    ascend: {},
    starAscend: {},
    calculatedStats: {},
    ascensionHistory: [],
    lastDaily: "",
    signinDay: 0,
    signinLast: "",
    mailClaimed: [],
    stats: { stagesWon: 0, summons: 0, upgrades: 0, battles: 0, idleClaims: 0 },
    questsClaimed: [],
    playerName,
    playerLevel: 1,
    vip: 0,
    vipExp: 0,
    vipClaimedGifts: [],
    missionStats: {},
    guild: { wins: 0, losses: 0, points: 1000 },
    gearInv: {},
    gearOn: {},
    resonance: emptyResonance(),
    fortuneSpins: 0,
    profileHeroId: "",
    walletNet: 0,
    formation: [null, null, null, null, null],
    economyOwned: true,
  };
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const int = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) ? v : 0);
const rec = (v: unknown): Record<string, number> => (v && typeof v === "object" && !Array.isArray(v) ? { ...(v as Record<string, number>) } : {});
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

const BALANCES = (d: Record<string, unknown>): EconomyBalances => ({ gold: num(d["gold"]), diamonds: num(d["diamonds"]), exp: num(d["exp"]) });

/** Applies the shared pure energy regeneration rule on the server copy. */
export function syncServerEnergy(current: Record<string, unknown>, nowMs: number): Record<string, unknown> {
  const curEnergy = typeof current["energy"] === "number" && Number.isFinite(current["energy"]) ? current["energy"] : ENERGY_MAX;
  const curAt = typeof current["energyAt"] === "number" && Number.isFinite(current["energyAt"]) ? current["energyAt"] : nowMs;
  const reg = regenEnergy(curEnergy, curAt, nowMs);
  if (reg.energy === current["energy"] && reg.last === current["energyAt"]) return current;
  return { ...current, energy: reg.energy, energyAt: reg.last };
}

/** One-time trust bootstrap: adopt the device values the first time the server takes ownership. */
export function ownsEconomy(current: Record<string, unknown>) {
  return current["economyOwned"] === true;
}

export function takeEconomyOwnership(incoming: Record<string, unknown>): Record<string, unknown> {
  return { ...incoming, economyOwned: true };
}

/** Keeps the server's authoritative copy; the client can never write these fields directly. */
export function preserveServerEconomy(incoming: Record<string, unknown>, current: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...incoming };
  for (const key of ["pveRequests", "pveReplay", "guildBattleClaims", "combatTuning"]) {
    delete out[key];
    if (key in current) out[key] = current[key];
  }
  if (!ownsEconomy(current)) return takeEconomyOwnership(out);
  for (const field of ECONOMY_FIELDS) if (field in current) out[field] = current[field];
  out["heroOwnership"] = current["heroOwnership"] ?? "legacy";
  out["ownedHeroIds"] = ownedHeroes(current).map((hero) => hero.id);
  out["tutorial"] = current["tutorial"] ?? null;
  out["economyOwned"] = true;
  out["economyCounters"] = current["economyCounters"] ?? {};
  out["economyApplied"] = current["economyApplied"] ?? [];
  return out;
}

function count(data: Record<string, unknown>, key: string, day: string) {
  const bucket = (data["economyCounters"] as Record<string, { day: string; n: number }> | undefined)?.[key];
  return bucket && bucket.day === day ? bucket.n : 0;
}

function bump(data: Record<string, unknown>, key: string, day: string) {
  const counters = { ...((data["economyCounters"] as Record<string, { day: string; n: number }> | undefined) ?? {}) };
  const bucket = counters[key];
  counters[key] = { day, n: (bucket && bucket.day === day ? bucket.n : 0) + 1 };
  data["economyCounters"] = counters;
}

/** Applies validated intents to the server's copy. Returns the new balances, or an error without changing anything. */
export function applyEconomyOps(
  current: Record<string, unknown>,
  ops: EconomyOp[],
  requestId: string,
  nowMs: number,
  random: () => number = Math.random,
  settings: HeroEconomySettings = DEFAULT_HERO_ECONOMY,
): { data: Record<string, unknown>; result: EconomyResult } {
  const applied = strs(current["economyApplied"]);
  const heroRequests = (current["heroEconomyRequests"] as Record<string, string> | undefined) ?? {};
  const heroRequest = ops.some(op => ["upgrade_hero", "purchase_potions", "use_potions"].includes(op.kind));
  if (heroRequests[requestId]) {
    if (heroRequests[requestId] !== JSON.stringify(ops)) return fail(current, "potion.invalid");
    return { data: current, result: { ok: true, balances: BALANCES(current), grants: [], state: clientGameSnapshot(current) } };
  }
  if (applied.includes(requestId)) {
    return { data: current, result: { ok: true, balances: BALANCES(current), grants: [], state: clientGameSnapshot(current) } };
  }

  const data: Record<string, unknown> = { ...syncServerEnergy(current, nowMs) };
  const previousOwned = ownedHeroes(current).map((hero) => hero.id);
  const day = dayOf(nowMs);
  const nowDate = new Date(nowMs);
  let gold = num(data["gold"]), diamonds = num(data["diamonds"]), exp = num(data["exp"]);
  let vipExp = Math.max(0, int(data["vipExp"]));
  let vip = effectiveVipLevel(int(data["vip"]), vipExp);
  let heroLevels = rec(data["heroLevels"]), shards = rec(data["shards"]);
  let stats = { ...(data["stats"] as Record<string, number> | undefined) };
  let missionStats = { ...((data["missionStats"] as MissionStats | undefined) ?? {}) };
  const grants: EconomyGrant[] = [];
  const vipEvents: VipLedgerEvent[] = [];
  const creditVipExp = (amount: number, source: VipEligibleSource) => {
    if (amount <= 0) return;
    vipExp += amount;
    vip = Math.max(vip, vipLevelForExp(vipExp));
    vipEvents.push({ source, diamonds: amount, vipExpAfter: vipExp, vipLevelAfter: vip });
  };
  const addMission = (kind: Parameters<typeof addMissionProgress>[1], n = 1) => { missionStats = addMissionProgress(missionStats, kind, n, nowDate); };
  const spend = (n: number, from: "gold" | "diamonds" | "exp") => {
    if (n < 0) return false;
    if (from === "gold") { if (gold < n) return false; gold -= n; }
    else if (from === "diamonds") { if (diamonds < n) return false; diamonds -= n; }
    else { if (exp < n) return false; exp -= n; }
    return true;
  };
  const addStat = (k: string, n = 1) => { stats = { ...stats, [k]: num(stats[k]) + n }; };

  for (const op of ops) {
    const owned = ownedHeroes({ ...data, heroLevels, shards });
    if ("heroId" in op && !owned.some((hero) => hero.id === op.heroId)) return fail(data, "Unknown hero");
    switch (op.kind) {
      case "afk": {
        if (count(data, `afk:${day}`, day) >= DAILY_LIMITS.afk) return fail(data, "AFK limit reached for today");
        const loot = idleLoot(num(data["stage"]), nowMs - num(data["idleSince"]), vip);
        gold += loot.gold; exp += loot.exp; diamonds += loot.diamonds;
        data["idleSince"] = nowMs;
        addStat("idleClaims"); addMission("idleClaims"); bump(data, `afk:${day}`, day);
        break;
      }
      case "stage_win": {
        if (count(data, `stage:${day}`, day) >= DAILY_LIMITS.stage_win) return fail(data, "Stage limit reached for today");
        const stage = Math.max(1, int(data["stage"]) || 1);
        const r = stageRewards(stage);
        gold += r.gold; exp += r.exp; diamonds += r.diamonds;
        data["potionInv"] = addPotionReward((data["potionInv"] as PotionInventory | undefined) ?? {}, heroPotionReward(campaignXpActivity(stage), campaignChapter(stage), 1, settings.rewards));
        data["stage"] = stage + 1;
        addStat("stagesWon"); addStat("battles"); addMission("stagesWon"); bump(data, `stage:${day}`, day);
        break;
      }
      case "battle_loss": {
        addStat("battles");
        break;
      }
      case "spend_energy": {
        const energy = num(data["energy"]);
        if (energy < op.amount) return fail(data, "Not enough energy");
        data["energy"] = energy - op.amount;
        if (energy >= ENERGY_MAX) data["energyAt"] = nowMs;
        break;
      }
      case "daily": {
        if (data["lastDaily"] === day) return fail(data, "Already claimed today");
        gold += 50_000; diamonds += 100;
        data["energy"] = Math.min(ENERGY_MAX * 2, num(data["energy"]) + 60);
        const dailyPool = ALL_HEROES.filter(isSummonEligibleHero); const hero = dailyPool[new Date(nowMs).getUTCDate() % dailyPool.length] ?? dailyPool[0]!;
        shards = { ...shards, [hero.id]: num(shards[hero.id]) + 10 };
        data["lastDaily"] = day;
        break;
      }
      case "signin": {
        if (data["signinLast"] === day) return fail(data, "Already signed in today");
        const next = (int(data["signinDay"]) % 7) + 1;
        diamonds += next === 7 ? 500 : 50 * next;
        data["signinDay"] = next; data["signinLast"] = day;
        break;
      }
      case "mail": {
        const m = mailById(op.id);
        if (!m) return fail(data, "Unknown mail");
        const claimed = strs(data["mailClaimed"]);
        if (claimed.includes(m.id)) return fail(data, "Mail already read");
        gold += m.gold; diamonds += m.diamonds;
        data["mailClaimed"] = [...claimed, m.id];
        break;
      }
      case "quest": {
        const q = questById(op.id);
        if (!q) return fail(data, "Unknown quest");
        const claimed = strs(data["questsClaimed"]);
        if (claimed.includes(q.id)) return fail(data, "Quest already claimed");
        const done = q.metric === "towerFloor" ? num(data["towerFloor"]) > q.target : num((data["stats"] as Record<string, number> | undefined)?.[q.metric]) >= q.target;
        if (!done) return fail(data, "Quest not finished");
        diamonds += q.diamonds;
        data["questsClaimed"] = [...claimed, q.id];
        break;
      }
      case "mission": {
        const mission = MISSIONS.find((x) => x.id === op.id);
        if (!mission) return fail(data, "Unknown mission");
        const claimId = missionClaimId(mission, nowDate);
        const claimed = strs(data["questsClaimed"]);
        if (claimed.includes(claimId)) return fail(data, "Mission already claimed");
        if (missionProgress(mission, missionStats, nowDate) < mission.target) return fail(data, "Mission not finished");
        gold += mission.rewards.gold; diamonds += mission.rewards.diamonds; exp += mission.rewards.exp;
        if (mission.rewards.fragments > 0) {
          const target = missionFragmentHero(mission);
          shards = { ...shards, [target.id]: num(shards[target.id]) + mission.rewards.fragments };
        }
        if (mission.rewards.gear) {
          const inv = rec(data["gearInv"]);
          inv[mission.rewards.gear] = num(inv[mission.rewards.gear]) + 1;
          data["gearInv"] = inv;
        }
        data["questsClaimed"] = [...claimed, claimId];
        break;
      }
      case "tower": {
        if (count(data, `tower:${day}`, day) >= DAILY_LIMITS.tower) return fail(data, "Tower limit reached for today");
        const floor = Math.max(1, int(data["towerFloor"]) || 1);
        gold += 10_000 * floor; diamonds += 30;
        data["potionInv"] = addPotionReward((data["potionInv"] as PotionInventory | undefined) ?? {}, heroPotionReward(towerXpActivity(floor), campaignChapter(floor), 1, settings.rewards));
        data["towerFloor"] = floor + 1;
        bump(data, `tower:${day}`, day);
        break;
      }
      case "arena": {
        if (count(data, `arena:${day}`, day) >= DAILY_LIMITS.arena) return fail(data, "Arena limit reached for today");
        gold += op.win ? 20_000 : 2_000;
        data["arenaPoints"] = Math.max(0, num(data["arenaPoints"]) + (op.win ? 25 : -15));
        bump(data, `arena:${day}`, day);
        break;
      }
      case "guild_battle": {
        const g = (data["guild"] as { wins?: number; losses?: number; points?: number } | undefined) ?? {};
        const pts = typeof g.points === "number" && Number.isFinite(g.points) ? g.points : 1000;
        data["guild"] = {
          wins: num(g.wins) + (op.win ? 1 : 0),
          losses: num(g.losses) + (op.win ? 0 : 1),
          points: guildScore(pts, op.win),
        };
        break;
      }
      case "buy": {
        const offer = offerById(op.offer);
        if (!offer) return fail(data, "Unknown offer");
        if (!spend(offer.cost, "diamonds")) return fail(data, "Not enough gems");
        gold += offer.gold;
        if (offer.energy > 0) data["energy"] = Math.min(ENERGY_MAX * 2, num(data["energy"]) + offer.energy);
        creditVipExp(offer.cost, "shop_buy");
        break;
      }
      case "upgrade_hero": {
        const h = heroById(op.heroId);
        if (!h) return fail(data, "Unknown hero");
        const lvl = Math.max(1, int(heroLevels[h.id]) || 1);
        if (lvl >= MAX_HERO_LEVEL) return fail(data, "Hero already at max level");
        if (op.expectedLevel !== undefined && op.expectedLevel !== lvl) return fail(data, "class.battle_changed");
        const quote = heroUpgradeQuote(lvl, op.count ?? 1, gold, exp, settings.levels);
        if (quote.missingGold > 0) return fail(data, "Not enough gold");
        if (quote.missingExp > 0) return fail(data, "Not enough XP");
        if (!quote.canUpgrade) return fail(data, exp < heroUpgradeQuote(lvl, 1, gold, exp).exp ? "Not enough XP" : "Not enough gold");
        gold -= quote.gold; exp -= quote.exp;
        heroLevels = { ...heroLevels, [h.id]: quote.to };
        if (data["calculatedStats"] && typeof data["calculatedStats"] === "object") {
          const cs = { ...(data["calculatedStats"] as Record<string, unknown>) };
          delete cs[h.id];
          data["calculatedStats"] = cs;
        }
        addStat("upgrades", quote.levels); addMission("upgrades", quote.levels);
        break;
      }
      case "purchase_potions": {
        const potion = settings.potions.find(item => item.id === op.potionId);
        if (!potion) return fail(data, "potion.invalid");
        if (campaignChapter(Math.max(1, int(data["stage"]) || 1)) < potion.chapter) return fail(data, "potion.locked");
        const usage = (data["potionShopUsage"] as { day?: string; purchases?: Record<string, number> } | undefined) ?? {};
        const purchases = usage.day === day ? { ...usage.purchases } : {};
        if ((purchases[potion.id] ?? 0) >= potion.dailyLimit) return fail(data, "potion.limit");
        if (!spend(potion.gems, "diamonds")) return fail(data, "Not enough gems");
        const inventory = (data["potionInv"] as PotionInventory | undefined) ?? {};
        data["potionInv"] = { ...inventory, [potion.id]: (inventory[potion.id] ?? 0) + potion.quantity };
        data["potionShopUsage"] = { day, purchases: { ...purchases, [potion.id]: (purchases[potion.id] ?? 0) + 1 } };
        creditVipExp(potion.gems, "market_purchase");
        break;
      }
      case "use_potions": {
        const potion = settings.potions.find(item => item.id === op.potionId);
        const inventory = (data["potionInv"] as PotionInventory | undefined) ?? {};
        if (!potion || !Number.isSafeInteger(op.count) || op.count < 1 || (inventory[op.potionId] ?? 0) < op.count) return fail(current, "potion.insufficient");
        const grant = potion.xp * op.count;
        if (!Number.isSafeInteger(grant) || !Number.isSafeInteger(exp + grant)) return fail(current, "potion.invalid");
        data["potionInv"] = { ...inventory, [op.potionId]: (inventory[op.potionId] ?? 0) - op.count };
        exp += grant;
        break;
      }
      case "upgrade_equip": {
        const h = heroById(op.heroId);
        if (!h) return fail(data, "Unknown hero");
        const equip = { ...((data["equip"] as Record<string, Record<string, number>> | undefined) ?? {}) };
        const cur = { ...emptyEquip(), ...(equip[h.id] ?? {}) };
        const lvl = num(cur[op.slot]);
        if (lvl >= MAX_EQUIP_LEVEL) return fail(data, "Equipment already at max level");
        if (!spend(equipCost(lvl), "gold")) return fail(data, "Not enough gold");
        equip[h.id] = { ...cur, [op.slot]: lvl + 1 };
        data["equip"] = equip;
        if (data["calculatedStats"] && typeof data["calculatedStats"] === "object") {
          const cs = { ...(data["calculatedStats"] as Record<string, unknown>) };
          delete cs[h.id];
          data["calculatedStats"] = cs;
        }
        addStat("upgrades");
        break;
      }
      case "upgrade_skill": {
        const h = heroById(op.heroId);
        if (!h) return fail(data, "Unknown hero");
        const skills = { ...((data["skills"] as Record<string, Record<string, number>> | undefined) ?? {}) };
        const cur = { ...baseSkills(), ...(skills[h.id] ?? {}) };
        const lvl = num(cur[op.which]);
        if (lvl >= MAX_SKILL_LEVEL) return fail(data, "Skill already at max level");
        if (!spend(skillCost(lvl), "exp")) return fail(data, "Not enough XP");
        skills[h.id] = { ...cur, [op.which]: lvl + 1 };
        data["skills"] = skills;
        break;
      }
      case "ascend_stars": {
        const h = heroById(op.heroId);
        if (!h) return fail(data, "Unknown hero");
        const from = currentStars(h.stars, int((data["starAscend"] as Record<string, number> | undefined)?.[h.id]));
        const cost = starAscensionCost(from);
        if (!cost) return fail(data, "Already at max stars");
        if (num(shards[h.id]) < cost.fragments) return fail(data, "Not enough fragments");
        if (!spend(cost.gold, "gold")) return fail(data, "Not enough gold");
        shards = { ...shards, [h.id]: num(shards[h.id]) - cost.fragments };
        data["starAscend"] = { ...((data["starAscend"] as Record<string, number> | undefined) ?? {}), [h.id]: int((data["starAscend"] as Record<string, number> | undefined)?.[h.id]) + 1 };
        addStat("upgrades");
        break;
      }
      case "ascend_rarity": {
        const h = heroById(op.heroId);
        if (!h) return fail(data, "Unknown hero");
        const ascend = { ...((data["ascend"] as Record<string, number> | undefined) ?? {}) };
        const cur = currentRarity(h.rarity, int(ascend[h.id]));
        const cost = ascendCost(cur);
        if (cost === null) return fail(data, "Already at max rarity");
        if (num(shards[h.id]) < cost) return fail(data, "Not enough fragments");
        shards = { ...shards, [h.id]: num(shards[h.id]) - cost };
        ascend[h.id] = int(ascend[h.id]) + 1;
        data["ascend"] = ascend;
        break;
      }
      case "equip_gear": {
        const g = gearById(op.gearId);
        const h = heroById(op.heroId);
        if (!g || !h) return fail(data, "Item inválido");
        if (!canEquip(g, h)) return fail(data, "Classe incompatível");
        const gearOn = { ...((data["gearOn"] as Record<string, GearOn> | undefined) ?? {}) };
        const gearInv = rec(data["gearInv"]);
        const used = Object.values(gearOn).filter((on) => Object.values(on ?? {}).includes(g.id)).length;
        const slot = SLOT_OF[g.type];
        const mine = gearOn[h.id]?.[slot] === g.id;
        if (!mine && used >= num(gearInv[g.id])) return fail(data, "Você não tem este item livre");
        gearOn[h.id] = { ...(gearOn[h.id] ?? {}), [slot]: g.id };
        data["gearOn"] = gearOn;
        break;
      }
      case "unequip_gear": {
        const h = heroById(op.heroId);
        if (!h) return fail(data, "Unknown hero");
        const gearOn = { ...((data["gearOn"] as Record<string, GearOn> | undefined) ?? {}) };
        const on = { ...(gearOn[h.id] ?? {}) };
        delete on[op.slot];
        gearOn[h.id] = on;
        data["gearOn"] = gearOn;
        break;
      }
      case "set_formation": {
        const seen = new Set<string>();
        const normalized = op.formation.map((id) => {
          if (!id) return null;
          const h = heroById(id);
          if (!h || seen.has(h.id) || !owned.some((hero) => hero.id === h.id)) return null;
          seen.add(h.id);
          return h.id;
        });
        data["formation"] = normalized;
        break;
      }
      case "set_profile_hero": {
        const h = heroById(op.heroId);
        if (!h) return fail(data, "Unknown hero");
        data["profileHeroId"] = h.id;
        break;
      }
      case "summon": {
        const pulls = op.count ?? 1;
        const mode = op.mode ?? "heroic";
        const price = summonPrice(mode, pulls);
        if (!price) return fail(data, "Invalid summon quantity");
        if (!spend(price.cost, price.currency)) return fail(data, price.currency === "gold" ? "Not enough gold" : "Not enough gems");
        if (price.currency === "diamonds") creditVipExp(price.cost, "heroic_summon");
        const pool = summonPool(mode, rec(data["ascend"]));
        if (!pool.length) return fail(data, "No eligible heroes");
        for (let i = 0; i < pulls; i++) {
          const h = pool[Math.floor(random() * pool.length) % pool.length] ?? pool[0]!;
          shards = { ...shards, [h.id]: num(shards[h.id]) + 10 };
          grants.push({ heroId: h.id });
        }
        addStat("summons", pulls); addMission("summons", pulls);
        break;
      }
      case "fortune": {
        const cost = fortuneCost(op.count);
        if (!spend(cost, "diamonds")) return fail(data, "Not enough gems");
        creditVipExp(cost, "fortune");
        const before = int(data["fortuneSpins"]);
        const picked: { slot: number; prize: (typeof FORTUNE_SLOTS)[number]["prize"]; label: string; milestone?: number }[] = [];
        for (let i = 0; i < op.count; i++) {
          const slot = pickFortuneSlot(random());
          picked.push({ slot, prize: FORTUNE_SLOTS[slot]!.prize, label: FORTUNE_SLOTS[slot]!.label });
        }
        for (const m of reachedMilestones(before, before + op.count)) picked.push({ slot: -1, prize: m.prize, label: m.label, milestone: m.spins });
        for (const p of picked) {
          const pr = p.prize;
          const grant: EconomyGrant = { slot: p.slot, label: p.label, ...(p.milestone ? { milestone: p.milestone } : {}) };
          if (pr.kind === "gold") gold += pr.amount;
          else if (pr.kind === "exp") exp += pr.amount;
          else if (pr.kind === "energy") data["energy"] = num(data["energy"]) + pr.amount;
          else if (pr.kind === "gear") {
            const g = GEAR[Math.floor(random() * GEAR.length) % GEAR.length]!;
            const inv = rec(data["gearInv"]);
            inv[g.id] = num(inv[g.id]) + 1;
            data["gearInv"] = inv;
          } else if (pr.kind === "hero" || pr.kind === "shards") {
            const pool = ALL_HEROES.filter((h) => isSummonEligibleHero(h) && h.rarity === pr.rarity);
            const h = pool[Math.floor(random() * pool.length) % pool.length] ?? ALL_HEROES.filter(isSummonEligibleHero)[0]!;
            shards = { ...shards, [h.id]: num(shards[h.id]) + (pr.kind === "hero" ? 10 : pr.amount) };
            grant.heroId = h.id;
          }
          grants.push(grant);
        }
        data["fortuneSpins"] = before + op.count;
        break;
      }
      default:
        return fail(data, "Unknown operation");
    }
  }

  data["gold"] = gold; data["diamonds"] = diamonds; data["exp"] = exp;
  data["vipExp"] = vipExp; data["vip"] = vip;
  data["heroLevels"] = heroLevels; data["shards"] = shards; data["stats"] = stats;
  if (data["heroOwnership"] === "earned") data["ownedHeroIds"] = [...new Set([...previousOwned, ...ownedHeroes(data).map((hero) => hero.id)])];
  data["missionStats"] = missionStats;
  data["economyApplied"] = [...applied.slice(-49), requestId];
  if (heroRequest) data["heroEconomyRequests"] = { ...heroRequests, [requestId]: JSON.stringify(ops) };
  data["economyOwned"] = true;
  const synced = syncTutorial(data);
  return { data: synced, result: { ok: true, balances: { gold, diamonds, exp }, grants, state: clientGameSnapshot(synced), ...(vipEvents.length ? { vipEvents } : {}) } };
}

function fail(data: Record<string, unknown>, error: string): { data: Record<string, unknown>; result: EconomyResult } {
  return { data, result: { ok: false, error, balances: BALANCES(data), state: clientGameSnapshot(data) } };
}
