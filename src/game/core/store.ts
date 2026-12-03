import type { LanguagePreference } from "@/i18n/locales";
import { migrateRoster } from "@/game/heroes/migrateRoster";
import { useSyncExternalStore } from "react";
import { ALL_HEROES, heroById, power, type HeroDef } from "@/game/heroes";
import { loadFormation } from "@/game/heroes/formation";
import { applyGear, canEquip, gearById, SLOT_OF, STARTER_GEAR, type GearOn } from "@/game/equipment/catalog";
import { applyProgress, emptyEquip, baseSkills, equipCost, skillCost, MAX_EQUIP_LEVEL, MAX_SKILL_LEVEL, type Equip, type EquipSlot, type SkillLv } from "./progression";
import { ENERGY_MAX, SUMMON_COST, UPGRADE_COST, idleLoot, levelScale, regenEnergy, stageRewards, MAX_HERO_LEVEL } from "./economy";

import { ascendCost, currentRarity, rarityRank } from "./rarity";
import { currentStars, starAscensionCost, type AscensionHistoryEntry, type HeroStarStats } from "./stars";
import { addMissionProgress, MISSIONS, missionClaimId, missionFragmentHero, missionProgress, type MissionStats } from "./missions";
import { guildScore } from "./guild";
import { FORTUNE_SLOTS, fortuneCost, pickFortuneSlot, reachedMilestones, type FortunePrize } from "./fortune";
import { GEAR } from "@/game/equipment/catalog";
import { effectiveHeroLevel, emptyResonance, normalizeResonance, type ResonanceState } from "./resonance";
export interface GameState {
  languagePreference: LanguagePreference | null;
  gold: number; diamonds: number; energy: number; energyAt: number; exp: number;
  stage: number; idleSince: number; towerFloor: number; arenaPoints: number;
  heroLevels: Record<string, number>; equip: Record<string, Equip>; skills: Record<string, SkillLv>; shards: Record<string, number>; ascend: Record<string, number>;
  starAscend: Record<string, number>; calculatedStats: Record<string, HeroStarStats>; ascensionHistory: AscensionHistoryEntry[];
  lastDaily: string; signinDay: number; signinLast: string; mailClaimed: string[];
  stats: { stagesWon: number; summons: number; upgrades: number; battles: number; idleClaims: number };
  questsClaimed: string[];
  playerName: string;
  playerLevel: number;
  vip: number;
  missionStats: MissionStats;
  guild: { wins: number; losses: number; points: number };
  gearInv: Record<string, number>; gearOn: Record<string, GearOn>;
  resonance: ResonanceState;
  fortuneSpins: number;
  /** Hero chosen for the profile banner/avatar; empty = strongest team hero. */
  profileHeroId: string;
  /** Net gems moved by the server Wallet (deposits − withdrawals); lets the cloud save keep server credits/debits. */
  walletNet: number;
}
const KEY = "idle-rpg:state:v1";
const today = () => new Date().toISOString().slice(0, 10);
export const freshGame = (): GameState => ({
  languagePreference: null,
  gold: 12_580_000, diamonds: 356_000, energy: ENERGY_MAX, energyAt: Date.now(), exp: 0,
  stage: 1, idleSince: Date.now(), towerFloor: 1, arenaPoints: 1000, heroLevels: {}, equip: {}, skills: {}, shards: {}, ascend: {}, starAscend: {}, calculatedStats: {}, ascensionHistory: [],
  lastDaily: "", signinDay: 0, signinLast: "", mailClaimed: [],
  stats: { stagesWon: 0, summons: 0, upgrades: 0, battles: 0, idleClaims: 0 }, questsClaimed: [], playerName: "Dragonia",
  playerLevel: 1, vip: 0, missionStats: {}, guild: { wins: 0, losses: 0, points: 1000 },
  gearInv: Object.fromEntries(STARTER_GEAR.map((id) => [id, 1])), gearOn: {}, resonance: emptyResonance(), fortuneSpins: 0, profileHeroId: "", walletNet: 0,
});

let state: GameState = freshGame();
let loaded = false;
const subs = new Set<() => void>();
function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try { const parsed = JSON.parse(localStorage.getItem(KEY) ?? "null"); const s = parsed ? migrateRoster(parsed) : null; if (s) state = { ...freshGame(), ...s, resonance: normalizeResonance(s.resonance, new Set(ALL_HEROES.map((h) => h.id))), stats: { ...freshGame().stats, ...s.stats }, guild: { ...freshGame().guild, ...s.guild }, missionStats: s.missionStats ?? {} }; } catch { /* ignore */ }
}
function set(patch: Partial<GameState> | ((s: GameState) => Partial<GameState>)) {
  load();
  state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  localStorage.setItem(KEY, JSON.stringify(state));
  subs.forEach((f) => f());
}
const server = freshGame();
export function useGame(): GameState {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => { load(); return state; }, () => server);
}
export const getGame = () => { load(); return state; };
/** Replace the whole state (used when a cloud save is loaded). */
export function replaceGame(next: Partial<GameState>) { next = migrateRoster(next); load(); state = { ...freshGame(), ...next, resonance: normalizeResonance(next.resonance, new Set(ALL_HEROES.map((h) => h.id))), starAscend: next.starAscend ?? {}, calculatedStats: next.calculatedStats ?? {}, ascensionHistory: next.ascensionHistory ?? [], stats: { ...freshGame().stats, ...(next.stats ?? {}) }, guild: { ...freshGame().guild, ...(next.guild ?? {}) }, missionStats: next.missionStats ?? {} }; localStorage.setItem(KEY, JSON.stringify(state)); subs.forEach((f) => f()); }
export function setLanguagePreference(preference: LanguagePreference | null) { set({ languagePreference: preference }); }
export function setPlayerName(name: string) { set({ playerName: name }); }
/** Cosmetic only: picks which owned hero decorates the profile banner and avatar. */
export function setProfileHero(id: string) { if (heroById(id)) set({ profileHeroId: heroById(id)!.id }); }
/** Applies the server-authoritative Wallet balance (after a verified deposit or reserved withdrawal). */
export function applyWalletBalance(walletNet: number) { set((s) => ({ diamonds: Math.max(0, s.diamonds + walletNet - (s.walletNet ?? 0)), walletNet })); }
export function onGameChange(f: () => void) { subs.add(f); return () => { subs.delete(f); }; }

export const heroLevel = (id: string) => getGame().heroLevels[id] ?? 1;
/** Permanent stats only; Temple resonance never changes this stored level. */
export function permanentHero(h: HeroDef, lvl = heroLevel(h.id)): HeroDef {
  const g = getGame();
  const stars = currentStars(h.stars, g.starAscend[h.id]);
  const local = applyProgress(h, lvl, g.equip[h.id] ?? emptyEquip(), g.skills[h.id] ?? baseSkills(), stars);
  const authoritative = g.calculatedStats[h.id];
  const base = authoritative?.stars === stars && authoritative.level === lvl ? { ...local, maxHp: authoritative.maxHp, attack: authoritative.attack, defense: authoritative.defense, speed: authoritative.speed } : local;
  return applyGear(base, g.gearOn[h.id]);
}
export function scaledHero(h: HeroDef, lvl?: number): HeroDef {
  const g = getGame();
  const level = Math.max(lvl ?? heroLevel(h.id), effectiveHeroLevel(h.id, g.resonance, g.heroLevels));
  return permanentHero(h, level);
}
export function previewHeroStars(h: HeroDef, stars: number, lvl?: number): HeroDef {
  const g = getGame();
  const level = Math.max(lvl ?? heroLevel(h.id), effectiveHeroLevel(h.id, g.resonance, g.heroLevels));
  return applyGear(applyProgress(h, level, g.equip[h.id] ?? emptyEquip(), g.skills[h.id] ?? baseSkills(), stars), g.gearOn[h.id]);
}
export function battleTeam(): HeroDef[] {
  const f = loadFormation();
  const ids = f.filter(Boolean) as string[];
  const team = ids.length ? ids.map((id) => heroById(id)!).filter(Boolean) : [...ALL_HEROES].sort((a, b) => power(scaledHero(b)) - power(scaledHero(a))).slice(0, 5);
  return team.map((h) => scaledHero(h));
}
export const teamPower = () => battleTeam().reduce((s, h) => s + power(h), 0);
/** One cosmetic selection for both the main HUD and the player profile. */
export const profileHero = () => heroById(getGame().profileHeroId) ?? battleTeam()[0] ?? ALL_HEROES[0]!;

export const actions = {
  /** Equip an owned Arsenal item; returns an error message or null. Swaps out whatever was in that slot. */
  equipGear(heroId: string, gearId: string): string | null {
    const g = gearById(gearId); const h = heroById(heroId); const st = getGame();
    if (!g || !h) return "Item inválido";
    if (!canEquip(g, h)) return "Classe incompatível";
    const used = Object.values(st.gearOn).filter((on) => Object.values(on).includes(gearId)).length;
    const mine = st.gearOn[heroId]?.[SLOT_OF[g.type]] === gearId;
    if (!mine && used >= (st.gearInv[gearId] ?? 0)) return "Você não tem este item livre";
    set((s) => ({ gearOn: { ...s.gearOn, [heroId]: { ...s.gearOn[heroId], [SLOT_OF[g.type]]: gearId } } }));
    return null;
  },
  unequipGear(heroId: string, slot: EquipSlot) {
    set((s) => { const on = { ...s.gearOn[heroId] }; delete on[slot]; return { gearOn: { ...s.gearOn, [heroId]: on } }; });
  },
  grantGear(gearId: string, n = 1) { set((s) => ({ gearInv: { ...s.gearInv, [gearId]: (s.gearInv[gearId] ?? 0) + n } })); },
  /** Free and reversible: only temporary resonance membership is stored. */
  setResonance(heroIds: string[], teamIds: string[]) {
    const valid = new Set(ALL_HEROES.map((h) => h.id));
    const resonance = normalizeResonance({ heroIds, teamIds: heroIds.length ? teamIds : [] }, valid);
    set({ resonance });
    window.__lovableEvents?.track?.("project.temple_resonance", { heroes: resonance.heroIds.length, active: resonance.heroIds.length > 0 });
    return resonance;
  },
  tick() { const s = getGame(); const r = regenEnergy(s.energy, s.energyAt, Date.now()); if (r.energy !== s.energy || r.last !== s.energyAt) set({ energy: r.energy, energyAt: r.last }); },
  pendingIdle() { const s = getGame(); return idleLoot(s.stage, Date.now() - s.idleSince); },
  claimIdle() {
    const l = actions.pendingIdle();
    set((s) => ({ gold: s.gold + l.gold, exp: s.exp + l.exp, diamonds: s.diamonds + l.diamonds, idleSince: Date.now(), stats: { ...s.stats, idleClaims: s.stats.idleClaims + 1 }, missionStats: addMissionProgress(s.missionStats, "idleClaims") }));
    return l;
  },
  spendEnergy(n: number) { if (getGame().energy < n) return false; window.__lovableEvents?.track?.("project.resource_spent", { resource: "energy", amount: n, reason: "campaign" }); set((s) => ({ energy: s.energy - n, energyAt: s.energy >= ENERGY_MAX ? Date.now() : s.energyAt })); return true; },
  winStage() {
    const stage = getGame().stage; const r = stageRewards(stage);
    window.__lovableEvents?.track?.("project.campaign_battle", { stage, result: "win" });
    set((s) => ({ stage: s.stage + 1, gold: s.gold + r.gold, exp: s.exp + r.exp, diamonds: s.diamonds + r.diamonds, stats: { ...s.stats, stagesWon: s.stats.stagesWon + 1, battles: s.stats.battles + 1 }, missionStats: addMissionProgress(s.missionStats, "stagesWon") }));
    return r;
  },
  lose() { window.__lovableEvents?.track?.("project.campaign_battle", { stage: getGame().stage, result: "loss" }); set((s) => ({ stats: { ...s.stats, battles: s.stats.battles + 1 } })); },
  addGold: (n: number) => set((s) => ({ gold: s.gold + n })),
  addDiamonds: (n: number) => set((s) => ({ diamonds: s.diamonds + n })),
  buy(cost: number, give: Partial<Pick<GameState, "gold" | "energy">>) {
    if (getGame().diamonds < cost) return false;
    set((s) => ({ diamonds: s.diamonds - cost, gold: s.gold + (give.gold ?? 0), energy: Math.min(ENERGY_MAX * 2, s.energy + (give.energy ?? 0)) }));
    window.__lovableEvents?.track?.("project.resource_spent", { resource: "diamonds", amount: cost, reason: give.gold ? "buy_gold" : "buy_energy" });
    return true;
  },
  upgrade(id: string) {
    const lvl = heroLevel(id); const cost = UPGRADE_COST(lvl);
    if (lvl >= MAX_HERO_LEVEL || getGame().gold < cost) return false;
    set((s) => { const calculated = { ...s.calculatedStats }; delete calculated[id]; return { gold: s.gold - cost, heroLevels: { ...s.heroLevels, [id]: lvl + 1 }, calculatedStats: calculated, stats: { ...s.stats, upgrades: s.stats.upgrades + 1 }, missionStats: addMissionProgress(s.missionStats, "upgrades") }; });
    window.__lovableEvents?.track?.("project.resource_spent", { resource: "gold", amount: cost, reason: "hero_level" });
    window.__lovableEvents?.track?.("project.hero_upgraded", { hero_id: id, kind: "level", level: lvl + 1 });
    return true;
  },
  upgradeEquip(id: string, slot: EquipSlot) {
    const e = getGame().equip[id] ?? emptyEquip(); const lvl = e[slot]; const cost = equipCost(lvl);
    if (lvl >= MAX_EQUIP_LEVEL || getGame().gold < cost) return false;
    set((s) => { const calculated = { ...s.calculatedStats }; delete calculated[id]; return { gold: s.gold - cost, equip: { ...s.equip, [id]: { ...e, [slot]: lvl + 1 } }, calculatedStats: calculated }; });
    window.__lovableEvents?.track?.("project.resource_spent", { resource: "gold", amount: cost, reason: "equipment" });
    window.__lovableEvents?.track?.("project.hero_upgraded", { hero_id: id, kind: slot, level: lvl + 1 });
    return true;
  },
  upgradeSkill(id: string, which: keyof SkillLv) {
    const k = getGame().skills[id] ?? baseSkills(); const lvl = k[which]; const cost = skillCost(lvl);
    if (lvl >= MAX_SKILL_LEVEL || getGame().exp < cost) return false;
    set((s) => ({ exp: s.exp - cost, skills: { ...s.skills, [id]: { ...k, [which]: lvl + 1 } } }));
    window.__lovableEvents?.track?.("project.resource_spent", { resource: "exp", amount: cost, reason: "skill" });
    window.__lovableEvents?.track?.("project.hero_upgraded", { hero_id: id, kind: which, level: lvl + 1 });
    return true;
  },
  /** Spend fragments and gold to permanently raise evolution stars, never base rarity. */
  ascendStars(id: string): boolean {
    const h = ALL_HEROES.find((x) => x.id === id); if (!h) return false;
    const s = getGame(); const from = currentStars(h.stars, s.starAscend[id]); const cost = starAscensionCost(from);
    if (!cost || (s.shards[id] ?? 0) < cost.fragments || s.gold < cost.gold) return false;
    const to = from + 1;
    const entry: AscensionHistoryEntry = { id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${id}-${to}`, heroId: id, fromStars: from, toStars: to, fragments: cost.fragments, gold: cost.gold, at: Date.now() };
    set((st) => ({ gold: st.gold - cost.gold, shards: { ...st.shards, [id]: (st.shards[id] ?? 0) - cost.fragments }, starAscend: { ...st.starAscend, [id]: (st.starAscend[id] ?? 0) + 1 }, ascensionHistory: [entry, ...st.ascensionHistory].slice(0, 100), stats: { ...st.stats, upgrades: st.stats.upgrades + 1 } }));
    const updated = scaledHero(h);
    set((st) => ({ calculatedStats: { ...st.calculatedStats, [id]: { stars: to, level: updated.level, maxHp: updated.maxHp, attack: updated.attack, defense: updated.defense, speed: updated.speed, power: power(updated) } } }));
    window.__lovableEvents?.track?.("project.resource_spent", { resource: "hero_fragments", amount: cost.fragments, reason: "star_ascension", hero_id: id });
    window.__lovableEvents?.track?.("project.resource_spent", { resource: "gold", amount: cost.gold, reason: "star_ascension", hero_id: id });
    window.__lovableEvents?.track?.("project.hero_upgraded", { hero_id: id, kind: "star_ascension", from, to });
    return true;
  },
  /** Spend shards to raise a hero's rarity one tier (frame/badge only). */
  ascend(id: string): boolean {
    const h = ALL_HEROES.find((x) => x.id === id); if (!h) return false;
    const s = getGame(); const cur = currentRarity(h.rarity, s.ascend[id] ?? 0); const cost = ascendCost(cur);
    if (cost === null || (s.shards[id] ?? 0) < cost) return false;
    set((st) => ({ shards: { ...st.shards, [id]: (st.shards[id] ?? 0) - cost }, ascend: { ...st.ascend, [id]: (st.ascend[id] ?? 0) + 1 } }));
    window.__lovableEvents?.track?.("project.hero_upgraded", { hero_id: id, kind: "rarity", level: rarityRank(cur) + 2 });
    return true;
  },
  /** Fortuna: spend diamonds, roll approved odds, apply prizes + milestones. Returns results or null. */
  spinFortune(count: 1 | 10): { slot: number; label: string; heroId?: string; milestone?: number }[] | null {
    const cost = fortuneCost(count);
    if (getGame().diamonds < cost) return null;
    const before = getGame().fortuneSpins;
    const out: { slot: number; label: string; heroId?: string; milestone?: number }[] = [];
    const prizes: { prize: FortunePrize; label: string; slot: number; milestone?: number }[] = [];
    for (let i = 0; i < count; i++) { const slot = pickFortuneSlot(Math.random()); prizes.push({ prize: FORTUNE_SLOTS[slot]!.prize, label: FORTUNE_SLOTS[slot]!.label, slot }); }
    for (const m of reachedMilestones(before, before + count)) prizes.push({ prize: m.prize, label: `Marco ${m.spins}: ${m.label}`, slot: -1, milestone: m.spins });
    set((s) => {
      let { gold, exp, energy } = s; const shards = { ...s.shards }; const gearInv = { ...s.gearInv };
      for (const p of prizes) {
        const pr = p.prize; let heroId: string | undefined;
        if (pr.kind === "gold") gold += pr.amount; else if (pr.kind === "exp") exp += pr.amount; else if (pr.kind === "energy") energy += pr.amount;
        else if (pr.kind === "gear") { const g = GEAR[Math.floor(Math.random() * GEAR.length)]!; gearInv[g.id] = (gearInv[g.id] ?? 0) + 1; }
        else if (pr.kind === "hero" || pr.kind === "shards") { const rar = pr.rarity; const pool = ALL_HEROES.filter((h) => h.rarity === rar); const h = pool[Math.floor(Math.random() * pool.length)]!; heroId = h.id; shards[h.id] = (shards[h.id] ?? 0) + (pr.kind === "hero" ? 10 : pr.amount); }
        out.push({ slot: p.slot, label: p.label, ...(heroId ? { heroId } : {}), ...(p.milestone ? { milestone: p.milestone } : {}) });
      }
      return { diamonds: s.diamonds - cost, gold, exp, energy, shards, gearInv, fortuneSpins: s.fortuneSpins + count };
    });
    window.__lovableEvents?.track?.("project.resource_spent", { resource: "diamonds", amount: cost, reason: "fortune" });
    return out;
  },
  summon(): HeroDef | null {
    if (getGame().diamonds < SUMMON_COST) return null;
    const h = ALL_HEROES[Math.floor(Math.random() * ALL_HEROES.length)]!;
    set((s) => ({ diamonds: s.diamonds - SUMMON_COST, shards: { ...s.shards, [h.id]: (s.shards[h.id] ?? 0) + 10 }, stats: { ...s.stats, summons: s.stats.summons + 1 }, missionStats: addMissionProgress(s.missionStats, "summons") }));
    window.__lovableEvents?.track?.("project.summon", { hero_id: h.id });
    window.__lovableEvents?.track?.("project.resource_spent", { resource: "diamonds", amount: SUMMON_COST, reason: "summon" });
    return h;
  },
  claimDaily() { if (getGame().lastDaily === today()) return false; const hero = ALL_HEROES[new Date().getUTCDate() % ALL_HEROES.length]!; set((s) => ({ lastDaily: today(), gold: s.gold + 50_000, diamonds: s.diamonds + 100, energy: Math.min(ENERGY_MAX * 2, s.energy + 60), shards: { ...s.shards, [hero.id]: (s.shards[hero.id] ?? 0) + 10 } })); return true; },
  signIn() {
    const s = getGame(); if (s.signinLast === today()) return null;
    const day = (s.signinDay % 7) + 1; const dia = day === 7 ? 500 : 50 * day;
    set({ signinDay: day, signinLast: today(), diamonds: s.diamonds + dia }); return dia;
  },
  claimMail(id: string, diamonds: number, gold: number) { if (getGame().mailClaimed.includes(id)) return; set((s) => ({ mailClaimed: [...s.mailClaimed, id], diamonds: s.diamonds + diamonds, gold: s.gold + gold })); },
  claimQuest(id: string, diamonds: number) { if (getGame().questsClaimed.includes(id)) return; set((s) => ({ questsClaimed: [...s.questsClaimed, id], diamonds: s.diamonds + diamonds })); },
  claimMission(id: string) {
    const mission = MISSIONS.find((item) => item.id === id); if (!mission) return false;
    const s = getGame(); const claimId = missionClaimId(mission);
    if (s.questsClaimed.includes(claimId) || missionProgress(mission, s.missionStats) < mission.target) return false;
    const fragmentHero = missionFragmentHero(mission);
    set((current) => ({ gold: current.gold + mission.rewards.gold, diamonds: current.diamonds + mission.rewards.diamonds, exp: current.exp + mission.rewards.exp, shards: { ...current.shards, [fragmentHero.id]: (current.shards[fragmentHero.id] ?? 0) + mission.rewards.fragments }, questsClaimed: [...current.questsClaimed, claimId], ...(mission.rewards.gear ? { gearInv: { ...current.gearInv, [mission.rewards.gear]: (current.gearInv[mission.rewards.gear] ?? 0) + 1 } } : {}) }));
    window.__lovableEvents?.track?.("project.campaign_mission_completed", { mission_id: mission.id, period: mission.period, stage: s.stage, reward_gold: mission.rewards.gold, reward_diamonds: mission.rewards.diamonds, reward_exp: mission.rewards.exp, reward_fragments: mission.rewards.fragments, hero_id: fragmentHero.id });
    return true;
  },
  guildBattle(win: boolean, guildId: string) {
    const s = getGame();
    set((current) => ({ guild: { wins: current.guild.wins + (win ? 1 : 0), losses: current.guild.losses + (win ? 0 : 1), points: guildScore(current.guild.points, win) } }));
    window.__lovableEvents?.track?.("project.campaign_guild_battle", { guild_id: guildId, result: win ? "win" : "loss", stage: s.stage, points: guildScore(s.guild.points, win) });
  },
  /** Records guild mission progress after a server-confirmed guild action. */
  guildProgress(kind: "war" | "boss", win: boolean, damage = 0) {
    set((s) => {
      let m = s.missionStats;
      if (kind === "war") { m = addMissionProgress(m, "guildWars"); if (win) m = addMissionProgress(m, "guildWarWins"); }
      else { m = addMissionProgress(m, "guildBossHits"); m = addMissionProgress(m, "guildBossDamage", damage); }
      return { missionStats: m };
    });
  },
  winTower() { set((s) => ({ towerFloor: s.towerFloor + 1, diamonds: s.diamonds + 30, gold: s.gold + 10_000 * s.towerFloor })); },
  arena(win: boolean) { set((s) => ({ arenaPoints: Math.max(0, s.arenaPoints + (win ? 25 : -15)), gold: s.gold + (win ? 20_000 : 2_000) })); },
  isToday: (d: string) => d === today(),
};
