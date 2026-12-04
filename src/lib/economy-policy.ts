import { ALL_HEROES, heroById } from "@/game/heroes";
import { MAX_HERO_LEVEL, SUMMON_COST, UPGRADE_COST, idleLoot, stageRewards } from "@/game/core/economy";
import { MAX_EQUIP_LEVEL, MAX_SKILL_LEVEL, baseSkills, emptyEquip, equipCost, skillCost, type EquipSlot, type SkillLv } from "@/game/core/progression";
import { currentStars, starAscensionCost } from "@/game/core/stars";
import { ascendCost, currentRarity } from "@/game/core/rarity";
import { MISSIONS, addMissionProgress, missionClaimId, missionFragmentHero, missionProgress, type MissionStats } from "@/game/core/missions";
import { mailById, offerById, questById } from "@/game/core/inbox";
import { FORTUNE_SLOTS, fortuneCost, pickFortuneSlot, reachedMilestones } from "@/game/core/fortune";
import { GEAR } from "@/game/equipment/catalog";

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
  "lastDaily", "signinDay", "signinLast", "mailClaimed", "questsClaimed", "gearInv", "fortuneSpins", "walletNet",
  "missionStats", "energy", "energyAt",
] as const;

export type EconomyOp =
  | { kind: "afk" }
  | { kind: "stage_win" }
  | { kind: "daily" }
  | { kind: "signin" }
  | { kind: "mail"; id: string }
  | { kind: "quest"; id: string }
  | { kind: "mission"; id: string }
  | { kind: "tower" }
  | { kind: "arena"; win: boolean }
  | { kind: "buy"; offer: string }
  | { kind: "upgrade_hero"; heroId: string }
  | { kind: "upgrade_equip"; heroId: string; slot: EquipSlot }
  | { kind: "upgrade_skill"; heroId: string; which: keyof SkillLv }
  | { kind: "ascend_stars"; heroId: string }
  | { kind: "ascend_rarity"; heroId: string }
  | { kind: "summon" }
  | { kind: "fortune"; count: 1 | 10 };

export interface EconomyBalances { gold: number; diamonds: number; exp: number }
/** What the server handed out for this commit (rolled server-side), so the UI can show the real prize. */
export interface EconomyGrant { heroId?: string; slot?: number; label?: string; milestone?: number }
export type EconomyResult =
  | { ok: true; balances: EconomyBalances; grants: EconomyGrant[] }
  | { ok: false; error: string; balances: EconomyBalances };

/** Anti-cheat bounds: how many times a repeatable source may pay out per day. */
export const DAILY_LIMITS = { afk: 8, stage_win: 300, tower: 60, arena: 100 } as const;
export const ENERGY_MAX = 240;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const int = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) ? v : 0);
const rec = (v: unknown): Record<string, number> => (v && typeof v === "object" && !Array.isArray(v) ? { ...(v as Record<string, number>) } : {});
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

const BALANCES = (d: Record<string, unknown>): EconomyBalances => ({ gold: num(d["gold"]), diamonds: num(d["diamonds"]), exp: num(d["exp"]) });

/** One-time trust bootstrap: adopt the device values the first time the server takes ownership. */
export function ownsEconomy(current: Record<string, unknown>) {
  return current["economyOwned"] === true;
}

export function takeEconomyOwnership(incoming: Record<string, unknown>): Record<string, unknown> {
  return { ...incoming, economyOwned: true };
}

/** Keeps the server's authoritative copy; the client can never write these fields directly. */
export function preserveServerEconomy(incoming: Record<string, unknown>, current: Record<string, unknown>): Record<string, unknown> {
  if (!ownsEconomy(current)) return takeEconomyOwnership(incoming);
  const out: Record<string, unknown> = { ...incoming };
  for (const field of ECONOMY_FIELDS) if (field in current) out[field] = current[field];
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
): { data: Record<string, unknown>; result: EconomyResult } {
  const applied = strs(current["economyApplied"]);
  if (applied.includes(requestId)) return { data: current, result: { ok: true, balances: BALANCES(current), grants: [] } };

  const data: Record<string, unknown> = { ...current };
  const day = dayOf(nowMs);
  let gold = num(data["gold"]), diamonds = num(data["diamonds"]), exp = num(data["exp"]);
  let heroLevels = rec(data["heroLevels"]), shards = rec(data["shards"]);
  let stats = { ...(data["stats"] as Record<string, number> | undefined) };
  let missionStats = { ...((data["missionStats"] as MissionStats | undefined) ?? {}) };
  const grants: EconomyGrant[] = [];
  const addMission = (kind: Parameters<typeof addMissionProgress>[1], n = 1) => { missionStats = addMissionProgress(missionStats, kind, n); };
  const spend = (n: number, from: "gold" | "diamonds" | "exp") => {
    if (n < 0) return false;
    if (from === "gold") { if (gold < n) return false; gold -= n; }
    else if (from === "diamonds") { if (diamonds < n) return false; diamonds -= n; }
    else { if (exp < n) return false; exp -= n; }
    return true;
  };
  const addStat = (k: string, n = 1) => { stats = { ...stats, [k]: num(stats[k]) + n }; };

  for (const op of ops) {
    switch (op.kind) {
      case "afk": {
        if (count(data, `afk:${day}`, day) >= DAILY_LIMITS.afk) return fail(data, "AFK limit reached for today");
        const loot = idleLoot(num(data["stage"]), nowMs - num(data["idleSince"]));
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
        data["stage"] = stage + 1;
        addStat("stagesWon"); addStat("battles"); addMission("stagesWon"); bump(data, `stage:${day}`, day);
        break;
      }
      case "daily": {
        if (data["lastDaily"] === day) return fail(data, "Already claimed today");
        gold += 50_000; diamonds += 100;
        data["energy"] = Math.min(ENERGY_MAX * 2, num(data["energy"]) + 60);
        const hero = ALL_HEROES[new Date(nowMs).getUTCDate() % ALL_HEROES.length] ?? ALL_HEROES[0]!;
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
        const claimId = missionClaimId(mission);
        const claimed = strs(data["questsClaimed"]);
        if (claimed.includes(claimId)) return fail(data, "Mission already claimed");
        if (missionProgress(mission, missionStats) < mission.target) return fail(data, "Mission not finished");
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
      case "buy": {
        const offer = offerById(op.offer);
        if (!offer) return fail(data, "Unknown offer");
        if (!spend(offer.cost, "diamonds")) return fail(data, "Not enough gems");
        gold += offer.gold;
        if (offer.energy > 0) data["energy"] = Math.min(ENERGY_MAX * 2, num(data["energy"]) + offer.energy);
        break;
      }
      case "upgrade_hero": {
        const h = heroById(op.heroId);
        if (!h) return fail(data, "Unknown hero");
        const lvl = Math.max(1, int(heroLevels[h.id]) || 1);
        if (lvl >= MAX_HERO_LEVEL) return fail(data, "Hero already at max level");
        const cost = UPGRADE_COST(lvl);
        if (!spend(cost, "gold")) return fail(data, "Not enough gold");
        heroLevels = { ...heroLevels, [h.id]: lvl + 1 };
        addStat("upgrades"); addMission("upgrades");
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
      case "summon": {
        if (!spend(SUMMON_COST, "diamonds")) return fail(data, "Not enough gems");
        const h = ALL_HEROES[Math.floor(random() * ALL_HEROES.length) % ALL_HEROES.length] ?? ALL_HEROES[0]!;
        shards = { ...shards, [h.id]: num(shards[h.id]) + 10 };
        addStat("summons"); addMission("summons");
        grants.push({ heroId: h.id });
        break;
      }
      case "fortune": {
        const cost = fortuneCost(op.count);
        if (!spend(cost, "diamonds")) return fail(data, "Not enough gems");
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
            const pool = ALL_HEROES.filter((h) => h.rarity === pr.rarity);
            const h = pool[Math.floor(random() * pool.length) % pool.length] ?? ALL_HEROES[0]!;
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
  data["heroLevels"] = heroLevels; data["shards"] = shards; data["stats"] = stats;
  data["missionStats"] = missionStats;
  data["economyApplied"] = [...applied.slice(-49), requestId];
  data["economyOwned"] = true;
  return { data, result: { ok: true, balances: { gold, diamonds, exp }, grants } };
}

function fail(data: Record<string, unknown>, error: string): { data: Record<string, unknown>; result: EconomyResult } {
  return { data, result: { ok: false, error, balances: BALANCES(data) } };
}
