import { isSummonEligibleHero } from "./summonPool";
import type { LanguagePreference } from "@/i18n/locales";
import { migrateRoster } from "@/game/heroes/migrateRoster";
import { ownedHeroes } from "./heroOwnership";
import { applyTutorialIntent, initialTutorial, syncTutorial, type TutorialIntent, type TutorialMode, type TutorialState } from "./tutorial";
import { tutorialAction } from "@/lib/tutorial.functions";
import { prepareSummon } from "./summonEngine";
import { currentSummonConfig } from "./summonClient";
import { emptySummonPity, type SummonPityState } from "./summonSystem";
import { summonRequest } from "@/lib/summon.functions";
import { useSyncExternalStore } from "react";
import { ALL_HEROES, heroById, power, type HeroDef } from "@/game/heroes";
import { hydrateFormation, loadFormation, onFormationChange, type Formation } from "@/game/heroes/formation";
import { commitEconomy, type EconomyCommitResponse } from "@/lib/economy.functions";
import { loadCloudSave } from "@/lib/cloudsave.functions";
import type { EconomyOp } from "@/lib/economy-policy";
import { offerByCost } from "@/game/core/inbox";
import { applyGear, canEquip, gearById, SLOT_OF, type GearOn } from "@/game/equipment/catalog";
import { applyProgress, emptyEquip, baseSkills, equipCost, skillCost, MAX_EQUIP_LEVEL, MAX_SKILL_LEVEL, type Equip, type EquipSlot, type SkillLv } from "./progression";
import { ENERGY_MAX, summonPrice, type SummonMode, idleLoot, levelScale, regenEnergy, stageRewards, MAX_HERO_LEVEL } from "./economy";
import { heroUpgradeQuote, type HeroUpgradeCount } from "./heroLeveling";
import { HERO_POTIONS, addPotionReward, campaignChapter, campaignXpActivity, towerXpActivity, heroPotionReward, type HeroPotionId, type PotionInventory } from "./heroPotions";
import { potionConsumptionQuote } from "./potionConsumption";
import { applyEconomyOps } from "@/lib/economy-policy";

import { ascendCost, currentRarity, rarityRank } from "./rarity";
import { currentStars, starAscensionCost, type AscensionHistoryEntry, type HeroStarStats } from "./stars";
import { addMissionProgress, MISSIONS, missionClaimId, missionFragmentHero, missionProgress, type MissionStats } from "./missions";
import { guildScore } from "./guild";
import { emptyGuildEconomy, type GuildEconomy } from "./guildEconomy";
import { FORTUNE_SLOTS, fortuneCost, pickFortuneSlot, reachedMilestones, type FortunePrize } from "./fortune";
import { GEAR } from "@/game/equipment/catalog";
import { effectiveHeroLevel, emptyResonance, normalizeResonance, type ResonanceState } from "./resonance";
import { effectiveVipLevel, vipDef, vipDirectCost, vipLevelForExp } from "./vip";
export interface GameState {
  potionInv: PotionInventory;
  materialInv?: Record<string, number>;
  potionShopUsage?: { day: string; purchases: Record<string, number> };
  heroOwnership: "earned" | "legacy";
  ownedHeroIds: string[];
  tutorial: TutorialState | null;
  summonPity: SummonPityState;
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
  vipExp: number;
  vipClaimedGifts: number[];
  missionStats: MissionStats;
  guild: { wins: number; losses: number; points: number };
  guildEconomy: GuildEconomy;
  gearInv: Record<string, number>; gearOn: Record<string, GearOn>;
  resonance: ResonanceState;
  fortuneSpins: number;
  /** Hero chosen for the profile banner/avatar; empty = strongest team hero. */
  profileHeroId: string;
  /** Net gems moved by the server Wallet (deposits − withdrawals); lets the cloud save keep server credits/debits. */
  walletNet: number;
  /** Arena Honor Points; credited and spent only by the cloud point store. */
  honorPoints: number;
}
const KEY = "idle-rpg:state:v1";
const today = () => new Date().toISOString().slice(0, 10);
export const freshGame = (): GameState => ({
  potionInv: {},
  heroOwnership: "earned", ownedHeroIds: [],
  tutorial: initialTutorial(), summonPity: emptySummonPity(),
  languagePreference: null,
  gold: 0, diamonds: 0, energy: ENERGY_MAX, energyAt: Date.now(), exp: 0,
  stage: 1, idleSince: Date.now(), towerFloor: 1, arenaPoints: 0, heroLevels: {}, equip: {}, skills: {}, shards: {}, ascend: {}, starAscend: {}, calculatedStats: {}, ascensionHistory: [],
  lastDaily: "", signinDay: 0, signinLast: "", mailClaimed: [],
  stats: { stagesWon: 0, summons: 0, upgrades: 0, battles: 0, idleClaims: 0 }, questsClaimed: [], playerName: "Dragonia",
  playerLevel: 1, vip: 0, vipExp: 0, vipClaimedGifts: [], missionStats: {}, guild: { wins: 0, losses: 0, points: 1000 }, guildEconomy: emptyGuildEconomy(),
  gearInv: {}, gearOn: {}, resonance: emptyResonance(), fortuneSpins: 0, profileHeroId: "", walletNet: 0, honorPoints: 0,
});

let state: GameState = freshGame();
let loaded = false;
let cloudMode = false;
const subs = new Set<() => void>();

/** Inside Telegram, game state stays in memory + cloud rather than localStorage. */
export function setCloudMode(enabled: boolean) {
  cloudMode = enabled;
  if (enabled && typeof window !== "undefined") {
    loaded = true;
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  }
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  if (cloudMode) return;
  try { const parsed = JSON.parse(localStorage.getItem(KEY) ?? "null"); const s = parsed ? migrateRoster(parsed) : null; if (s) state = { ...freshGame(), ...s, resonance: normalizeResonance(s.resonance, new Set(ALL_HEROES.map((h) => h.id))), stats: { ...freshGame().stats, ...s.stats }, guild: { ...freshGame().guild, ...s.guild }, missionStats: s.missionStats ?? {} }; } catch { /* ignore */ }
}
function set(patch: Partial<GameState> | ((s: GameState) => Partial<GameState>)) {
  load();
  const previousOwned = ownedHeroes(state).map((hero) => hero.id);
  state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  if (state.heroOwnership === "earned") state.ownedHeroIds = [...new Set([...previousOwned, ...ownedHeroes(state).map((hero) => hero.id)])];
  if (!cloudMode) state = syncTutorial({ ...state }) as unknown as GameState;
  if (!cloudMode && typeof window !== "undefined") {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
  }
  subs.forEach((f) => f());
}
const server = freshGame();
export function useGame(): GameState {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => { load(); return state; }, () => server);
}
export const getGame = () => { load(); return state; };
/** Replace the whole state (used when a cloud save is loaded). */
export function replaceGame(next: Partial<GameState> & { formation?: Formation }) {
  const { formation, ...rest } = next;
  const migrated = migrateRoster(rest);
  load();
  const nextVipExp = typeof migrated.vipExp === "number" && Number.isFinite(migrated.vipExp) ? Math.max(0, Math.floor(migrated.vipExp)) : 0;
  const nextVipClaimed = Array.isArray(migrated.vipClaimedGifts) ? migrated.vipClaimedGifts.filter((n): n is number => typeof n === "number" && Number.isInteger(n)) : [];
  state = {
    ...freshGame(),
    ...migrated,
    vipExp: nextVipExp,
    vip: effectiveVipLevel(migrated.vip, nextVipExp),
    vipClaimedGifts: nextVipClaimed,
    resonance: normalizeResonance(migrated.resonance, new Set(ALL_HEROES.map((h) => h.id))),
    starAscend: migrated.starAscend ?? {},
    calculatedStats: migrated.calculatedStats ?? {},
    ascensionHistory: migrated.ascensionHistory ?? [],
    stats: { ...freshGame().stats, ...(migrated.stats ?? {}) },
    guild: { ...freshGame().guild, ...(migrated.guild ?? {}) },
    missionStats: migrated.missionStats ?? {},
  };
  if (formation) hydrateFormation(formation);
  if (!cloudMode && typeof window !== "undefined") {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
  }
  subs.forEach((f) => f());
}
export function setLanguagePreference(preference: LanguagePreference | null) { set({ languagePreference: preference }); }
export async function performTutorialAction(intent: TutorialIntent, mode?: TutorialMode) {
  const initData = economyInitData();
  if (initData) {
    await flushCloudEconomy();
    const result = await tutorialAction({ data: { initData, intent, ...(mode ? { mode } : {}) } });
    replaceGame(JSON.parse(result.stateJson) as Partial<GameState>);
  } else {
    const next = applyTutorialIntent({ ...getGame(), formation: loadFormation() }, intent, mode);
    replaceGame(next as Partial<GameState>);
  }
  return getGame().tutorial;
}
export function setPlayerName(name: string) { set({ playerName: name }); }
/** Cosmetic only: picks which owned hero decorates the profile banner and avatar. */
export function setProfileHero(id: string) {
  const h = heroById(id);
  if (!h || !ownedHeroes(getGame()).some((hero) => hero.id === h.id)) return;
  set({ profileHeroId: h.id });
  void commitEconomyOps([{ kind: "set_profile_hero", heroId: h.id }]);
}
/** Applies the server-authoritative Wallet balance (after a verified deposit or reserved withdrawal). */
export function applyWalletBalance(walletNet: number) { set((s) => ({ diamonds: Math.max(0, s.diamonds + walletNet - (s.walletNet ?? 0)), walletNet })); }
export function onGameChange(f: () => void) { subs.add(f); return () => { subs.delete(f); }; }

/* ------------------------------------------------------------------ *
 * Server-authoritative economy
 *
 * Everything in this file is only the player's *preview*: each earn or spend
 * is recomputed by the server from its own copy of the save, and that answer
 * is what the cloud keeps. Editing localStorage, this file or the DOM cannot
 * mint gold, gems, XP or hero levels — the next commit overwrites the value.
 * ------------------------------------------------------------------ */
const economyInitData = () => window.Telegram?.WebApp?.initData ?? null;

let economyQueue: Promise<unknown> = Promise.resolve();
let pendingOps = 0;

export function enqueueCloudEconomy<T>(write: () => Promise<T>): Promise<T> {
  const run = economyQueue.then(write);
  economyQueue = run.catch(() => undefined);
  return run;
}

/** Waits until all queued cloud operations have finished committing on the server. */
export function flushCloudEconomy(): Promise<void> {
  return economyQueue.then(() => undefined, () => undefined);
}

/** Pulls the authoritative copy back after the server refused an intent. */
async function resyncFromCloud() {
  const initData = economyInitData();
  if (!initData) return;
  try {
    const res = await loadCloudSave({ data: { initData } });
    if (!res.data) return;
    const { formation, ...game } = JSON.parse(res.data) as Partial<GameState> & { formation?: Formation };
    replaceGame(game);
    if (formation) hydrateFormation(formation);
  } catch { /* offline: the next sync reconciles */ }
}

/**
 * Sends the player's intent to the server, which recomputes every amount.
 * Commits are serialised so two taps cannot race over the same save.
 */
function commitEconomyOps(ops: EconomyOp[]): Promise<EconomyCommitResponse | null> {
  const initData = economyInitData();
  if (!initData) return Promise.resolve(null); // outside Telegram the save is device-only
  const requestId = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  pendingOps += 1;
  return enqueueCloudEconomy(async () => {
    try {
      const res = await commitEconomy({ data: { initData, requestId, ops } });
      pendingOps = Math.max(0, pendingOps - 1);
      if (!res) { await resyncFromCloud(); return null; }
      const parsed = res.stateJson ? (JSON.parse(res.stateJson) as Partial<GameState> & { formation?: Formation }) : null;
      if (!res.ok) {
        if (parsed && Object.keys(parsed).length && pendingOps === 0) {
          replaceGame(parsed);
        } else {
          await resyncFromCloud();
        }
      } else if (parsed && Object.keys(parsed).length && pendingOps === 0) {
        replaceGame(parsed);
      } else {
        set({ gold: res.balances.gold, diamonds: res.balances.diamonds, exp: res.balances.exp });
      }
      return res;
    } catch {
      pendingOps = Math.max(0, pendingOps - 1);
      await resyncFromCloud();
      return null;
    }
  });
}

onFormationChange((formation) => {
  if (!cloudMode) set(syncTutorial({ ...getGame(), formation }) as Partial<GameState>);
  void commitEconomyOps([{ kind: "set_formation", formation }]);
});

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
  const owned = ownedHeroes(getGame());
  const ids = f.filter((id): id is string => typeof id === "string" && owned.some((hero) => hero.id === id));
  const team = ids.length ? owned.filter((hero) => ids.includes(hero.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)) : [...owned].sort((a, b) => power(scaledHero(b)) - power(scaledHero(a))).slice(0, 5);
  return team.map((h) => scaledHero(h));
}
export const teamPower = () => battleTeam().reduce((s, h) => s + power(h), 0);
/** One cosmetic selection for both the main HUD and the player profile. */
export const profileHero = (game: GameState = getGame()) => {
  const owned = ownedHeroes(game);
  return owned.find((hero) => hero.id === game.profileHeroId) ?? (game === getGame() ? battleTeam()[0] : owned[0]);
};

/** Device-only preview fallback; verified Telegram summons always use the server transaction. */
function localSummon(mode: SummonMode, count: 1 | 5 | 10, price: NonNullable<ReturnType<typeof summonPrice>>): HeroDef[] {
  const game = getGame();
  if (game[price.currency] < price.cost) return [];
  try {
    const prepared = prepareSummon(game as unknown as Record<string, unknown>, mode, count, currentSummonConfig(), Math.random);
    set(prepared.next as Partial<GameState>);
    return prepared.results.map(item => heroById(item.heroId)).filter((hero): hero is HeroDef => !!hero);
  } catch { return []; }
}
const summonRequestIds = new Map<string, string>();

/** Device-only Fortuna roll: the same approved odds, applied locally. */
function localFortune(count: 1 | 10): { slot: number; label: string; heroId?: string; milestone?: number }[] | null {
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
      else if (pr.kind === "hero" || pr.kind === "shards") { const rar = pr.rarity; const pool = ALL_HEROES.filter((h) => isSummonEligibleHero(h) && h.rarity === rar); const h = pool[Math.floor(Math.random() * pool.length)]!; heroId = h.id; shards[h.id] = (shards[h.id] ?? 0) + (pr.kind === "hero" ? 10 : pr.amount); }
      out.push({ slot: p.slot, label: p.label, ...(heroId ? { heroId } : {}), ...(p.milestone ? { milestone: p.milestone } : {}) });
    }
    const nextVipExp = (s.vipExp ?? 0) + cost;
    return { diamonds: s.diamonds - cost, vipExp: nextVipExp, vip: effectiveVipLevel(s.vip, nextVipExp), gold, exp, energy, shards, gearInv, fortuneSpins: s.fortuneSpins + count };
  });
  window.__lovableEvents?.track?.("project.resource_spent", { resource: "diamonds", amount: cost, reason: "fortune" });
  return out;
}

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
    void commitEconomyOps([{ kind: "equip_gear", heroId, gearId }]);
    return null;
  },
  unequipGear(heroId: string, slot: EquipSlot) {
    set((s) => { const on = { ...s.gearOn[heroId] }; delete on[slot]; return { gearOn: { ...s.gearOn, [heroId]: on } }; });
    void commitEconomyOps([{ kind: "unequip_gear", heroId, slot }]);
  },
  /** Free and reversible: only temporary resonance membership is stored. */
  setResonance(heroIds: string[], teamIds: string[]) {
    const valid = new Set(ALL_HEROES.map((h) => h.id));
    const resonance = normalizeResonance({ heroIds, teamIds: heroIds.length ? teamIds : [] }, valid);
    set({ resonance });
    window.__lovableEvents?.track?.("project.temple_resonance", { heroes: resonance.heroIds.length, active: resonance.heroIds.length > 0 });
    return resonance;
  },
  tick() { const s = getGame(); const r = regenEnergy(s.energy, s.energyAt, Date.now()); if (r.energy !== s.energy || r.last !== s.energyAt) set({ energy: r.energy, energyAt: r.last }); },
  pendingIdle() { const s = getGame(); return idleLoot(s.stage, Date.now() - s.idleSince, effectiveVipLevel(s.vip, s.vipExp)); },
  claimIdle() {
    const l = actions.pendingIdle();
    set((s) => ({ gold: s.gold + l.gold, exp: s.exp + l.exp, diamonds: s.diamonds + l.diamonds, idleSince: Date.now(), stats: { ...s.stats, idleClaims: s.stats.idleClaims + 1 }, missionStats: addMissionProgress(s.missionStats, "idleClaims") }));
    void commitEconomyOps([{ kind: "afk" }]);
    return l;
  },
  spendEnergy(n: number) {
    if (getGame().energy < n) return false;
    window.__lovableEvents?.track?.("project.resource_spent", { resource: "energy", amount: n, reason: "campaign" });
    set((s) => ({ energy: s.energy - n, energyAt: s.energy >= ENERGY_MAX ? Date.now() : s.energyAt }));
    void commitEconomyOps([{ kind: "spend_energy", amount: n }]);
    return true;
  },
  winStage() {
    const stage = getGame().stage; const r = stageRewards(stage);
    window.__lovableEvents?.track?.("project.campaign_battle", { stage, result: "win" });
    set((s) => ({ stage: s.stage + 1, gold: s.gold + r.gold, exp: s.exp + r.exp, diamonds: s.diamonds + r.diamonds, potionInv: addPotionReward(s.potionInv, heroPotionReward(campaignXpActivity(stage), campaignChapter(stage))), stats: { ...s.stats, stagesWon: s.stats.stagesWon + 1, battles: s.stats.battles + 1 }, missionStats: addMissionProgress(s.missionStats, "stagesWon") }));
    void commitEconomyOps([{ kind: "stage_win" }]);
    return r;
  },
  lose() {
    window.__lovableEvents?.track?.("project.campaign_battle", { stage: getGame().stage, result: "loss" });
    set((s) => ({ stats: { ...s.stats, battles: s.stats.battles + 1 } }));
    void commitEconomyOps([{ kind: "battle_loss" }]);
  },
  buy(cost: number, give: Partial<Pick<GameState, "gold" | "energy">>) {
    if (getGame().diamonds < cost) return false;
    set((s) => {
      const nextVipExp = (s.vipExp ?? 0) + cost;
      return { diamonds: s.diamonds - cost, vipExp: nextVipExp, vip: effectiveVipLevel(s.vip, nextVipExp), gold: s.gold + (give.gold ?? 0), energy: Math.min(ENERGY_MAX * 2, s.energy + (give.energy ?? 0)) };
    });
    window.__lovableEvents?.track?.("project.resource_spent", { resource: "diamonds", amount: cost, reason: give.gold ? "buy_gold" : "buy_energy" });
    const offer = offerByCost(cost);
    if (offer) void commitEconomyOps([{ kind: "buy", offer: offer.id }]);
    return true;
  },
  buyVipDirectLocal(targetLevel: number): string | null {
    const s = getGame();
    const cost = vipDirectCost(s.vipExp, targetLevel);
    if (cost <= 0) return "VIP já desbloqueado";
    if (s.diamonds < cost) return "Diamantes insuficientes";
    const targetExp = vipDef(targetLevel).requiredExp;
    set((cur) => ({ diamonds: cur.diamonds - cost, vipExp: targetExp, vip: Math.max(cur.vip, vipLevelForExp(targetExp)) }));
    window.__lovableEvents?.track?.("project.resource_spent", { resource: "diamonds", amount: cost, reason: "vip_direct" });
    return null;
  },
  claimVipGiftLocal(level: number): string | null {
    const s = getGame();
    const curVip = effectiveVipLevel(s.vip, s.vipExp);
    if (curVip < level) return "Nível VIP insuficiente";
    if (s.vipClaimedGifts.includes(level)) return "Presente VIP já resgatado";
    const gift = vipDef(level).gift;
    if (!gift) return "Nível VIP inválido";
    set((cur) => ({
      gold: cur.gold + gift.gold,
      exp: cur.exp + gift.exp,
      energy: cur.energy + gift.energy,
      shards: { ...cur.shards, [gift.heroId]: (cur.shards[gift.heroId] ?? 0) + gift.shards },
      gearInv: { ...cur.gearInv, [gift.gearId]: (cur.gearInv[gift.gearId] ?? 0) + 1 },
      vipClaimedGifts: [...new Set([...cur.vipClaimedGifts, level])].sort((a, b) => a - b),
    }));
    return null;
  },
  async upgrade(id: string, count: HeroUpgradeCount = 1): Promise<boolean> {
    const current = getGame();
    if (!ownedHeroes(current).some((hero) => hero.id === id)) return false;
    const lvl = heroLevel(id);
    const quote = heroUpgradeQuote(lvl, count, current.gold, current.exp);
    if (!quote.canUpgrade) return false;
    if (economyInitData()) {
      const response = await commitEconomyOps([{ kind: "upgrade_hero", heroId: id, count, expectedLevel: lvl }]);
      if (!response?.ok) return false;
    } else {
      set((s) => { const calculated = { ...s.calculatedStats }; delete calculated[id]; return { gold: s.gold - quote.gold, exp: s.exp - quote.exp, heroLevels: { ...s.heroLevels, [id]: quote.to }, calculatedStats: calculated, stats: { ...s.stats, upgrades: s.stats.upgrades + quote.levels }, missionStats: addMissionProgress(s.missionStats, "upgrades", quote.levels) }; });
    }
    window.__lovableEvents?.track?.("project.resource_spent", { resource: "gold", amount: quote.gold, reason: "hero_level" });
    window.__lovableEvents?.track?.("project.resource_spent", { resource: "exp", amount: quote.exp, reason: "hero_level" });
    window.__lovableEvents?.track?.("project.hero_upgraded", { hero_id: id, kind: "level", level: quote.to });
    return true;
  },
  async purchasePotions(potionId: HeroPotionId): Promise<boolean> {
    if (economyInitData()) return (await commitEconomyOps([{ kind: "purchase_potions", potionId }]))?.ok ?? false;
    const outcome = applyEconomyOps(getGame() as unknown as Record<string, unknown>, [{ kind: "purchase_potions", potionId }], crypto.randomUUID(), Date.now());
    if (!outcome.result.ok) return false;
    replaceGame(outcome.data as Partial<GameState>);
    return true;
  },
  async usePotions(potionId: HeroPotionId, count: number): Promise<boolean> {
    return actions.consumePotions({ [potionId]: count });
  },
  async consumePotions(selected: PotionInventory): Promise<boolean> {
    const current = getGame();
    if (!potionConsumptionQuote(current.potionInv, selected, current.exp).valid) return false;
    const ops: EconomyOp[] = HERO_POTIONS.flatMap(potion => {
      const count = selected[potion.id] ?? 0;
      return count > 0 ? [{ kind: "use_potions" as const, potionId: potion.id, count }] : [];
    });
    if (economyInitData()) return (await commitEconomyOps(ops))?.ok ?? false;
    const outcome = applyEconomyOps(current as unknown as Record<string, unknown>, ops, crypto.randomUUID(), Date.now());
    if (!outcome.result.ok) return false;
    replaceGame(outcome.data as Partial<GameState>);
    return true;
  },
  upgradeEquip(id: string, slot: EquipSlot) {
    const e = getGame().equip[id] ?? emptyEquip(); const lvl = e[slot]; const cost = equipCost(lvl);
    if (lvl >= MAX_EQUIP_LEVEL || getGame().gold < cost) return false;
    set((s) => { const calculated = { ...s.calculatedStats }; delete calculated[id]; return { gold: s.gold - cost, equip: { ...s.equip, [id]: { ...e, [slot]: lvl + 1 } }, calculatedStats: calculated }; });
    window.__lovableEvents?.track?.("project.resource_spent", { resource: "gold", amount: cost, reason: "equipment" });
    window.__lovableEvents?.track?.("project.hero_upgraded", { hero_id: id, kind: slot, level: lvl + 1 });
    void commitEconomyOps([{ kind: "upgrade_equip", heroId: id, slot }]);
    return true;
  },
  upgradeSkill(id: string, which: keyof SkillLv) {
    const k = getGame().skills[id] ?? baseSkills(); const lvl = k[which]; const cost = skillCost(lvl);
    if (lvl >= MAX_SKILL_LEVEL || getGame().exp < cost) return false;
    set((s) => ({ exp: s.exp - cost, skills: { ...s.skills, [id]: { ...k, [which]: lvl + 1 } } }));
    window.__lovableEvents?.track?.("project.resource_spent", { resource: "exp", amount: cost, reason: "skill" });
    window.__lovableEvents?.track?.("project.hero_upgraded", { hero_id: id, kind: which, level: lvl + 1 });
    void commitEconomyOps([{ kind: "upgrade_skill", heroId: id, which }]);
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
    void commitEconomyOps([{ kind: "ascend_rarity", heroId: id }]);
    return true;
  },
  /** Fortuna: the server rolls the wheel, charges the gems and pays the prizes. */
  async spinFortune(count: 1 | 10): Promise<{ slot: number; label: string; heroId?: string; milestone?: number }[] | null> {
    const cost = fortuneCost(count);
    if (getGame().diamonds < cost) return null;
    if (!economyInitData()) return localFortune(count);
    const res = await commitEconomyOps([{ kind: "fortune", count }]);
    if (!res?.ok) return null;
    window.__lovableEvents?.track?.("project.resource_spent", { resource: "diamonds", amount: cost, reason: "fortune" });
    return res.grants.map((g) => ({ slot: g.slot ?? -1, label: g.label ?? "", ...(g.heroId ? { heroId: g.heroId } : {}), ...(g.milestone ? { milestone: g.milestone } : {}) }));
  },
  async summon(): Promise<HeroDef | null> {
    return (await actions.summonMany(1))[0] ?? null;
  },
  /** A multi-pull is one commit: the server rolls every hero in it. */
  async summonMany(count: 1 | 5 | 10 | 100, mode: SummonMode = "heroic"): Promise<HeroDef[]> {
    if (count === 100) return [];
    const price = summonPrice(mode, count);
    if (!price || getGame()[price.currency] < price.cost) return [];
    let heroes: HeroDef[];
    if (economyInitData()) {
      const key = `${mode}:${count}`;
      const requestId = summonRequestIds.get(key) ?? crypto.randomUUID();
      summonRequestIds.set(key, requestId);
      try {
        const result = await summonRequest({ data: { initData: economyInitData()!, requestId, mode, count } });
        if (!result.ok) { if (result.error === "balance" || result.error === "invalid" || result.error === "pool") summonRequestIds.delete(key); return []; }
        summonRequestIds.delete(key);
        if (result.stateJson) replaceGame(JSON.parse(result.stateJson) as Partial<GameState>);
        heroes = result.heroes.map(heroById).filter((hero): hero is HeroDef => !!hero);
      } catch { return []; }
    } else {
      heroes = localSummon(mode, count, price);
    }
    if (heroes.length) {
      window.__lovableEvents?.track?.("project.summon", { count: heroes.length, mode });
      window.__lovableEvents?.track?.("project.resource_spent", { resource: price.currency, amount: price.cost, reason: "summon" });
    }
    return heroes;
  },
  claimDaily() { if (getGame().lastDaily === today()) return false; const dailyPool = ALL_HEROES.filter(isSummonEligibleHero); const hero = dailyPool[new Date().getUTCDate() % dailyPool.length]!; set((s) => ({ lastDaily: today(), gold: s.gold + 50_000, diamonds: s.diamonds + 100, energy: Math.min(ENERGY_MAX * 2, s.energy + 60), shards: { ...s.shards, [hero.id]: (s.shards[hero.id] ?? 0) + 10 } })); void commitEconomyOps([{ kind: "daily" }]); return true; },
  signIn() {
    const s = getGame(); if (s.signinLast === today()) return null;
    const day = (s.signinDay % 7) + 1; const dia = day === 7 ? 500 : 50 * day;
    set({ signinDay: day, signinLast: today(), diamonds: s.diamonds + dia }); void commitEconomyOps([{ kind: "signin" }]); return dia;
  },
  claimMail(id: string, diamonds: number, gold: number) { if (getGame().mailClaimed.includes(id)) return; set((s) => ({ mailClaimed: [...s.mailClaimed, id], diamonds: s.diamonds + diamonds, gold: s.gold + gold })); void commitEconomyOps([{ kind: "mail", id }]); },
  claimQuest(id: string, diamonds: number) { if (getGame().questsClaimed.includes(id)) return; set((s) => ({ questsClaimed: [...s.questsClaimed, id], diamonds: s.diamonds + diamonds })); void commitEconomyOps([{ kind: "quest", id }]); },
  claimMission(id: string) {
    const mission = MISSIONS.find((item) => item.id === id); if (!mission) return false;
    const s = getGame(); const claimId = missionClaimId(mission);
    if (s.questsClaimed.includes(claimId) || missionProgress(mission, s.missionStats) < mission.target) return false;
    const fragmentHero = missionFragmentHero(mission);
    set((current) => ({ gold: current.gold + mission.rewards.gold, diamonds: current.diamonds + mission.rewards.diamonds, exp: current.exp + mission.rewards.exp, shards: { ...current.shards, [fragmentHero.id]: (current.shards[fragmentHero.id] ?? 0) + mission.rewards.fragments }, questsClaimed: [...current.questsClaimed, claimId], ...(mission.rewards.gear ? { gearInv: { ...current.gearInv, [mission.rewards.gear]: (current.gearInv[mission.rewards.gear] ?? 0) + 1 } } : {}) }));
    window.__lovableEvents?.track?.("project.campaign_mission_completed", { mission_id: mission.id, period: mission.period, stage: s.stage, reward_gold: mission.rewards.gold, reward_diamonds: mission.rewards.diamonds, reward_exp: mission.rewards.exp, reward_fragments: mission.rewards.fragments, hero_id: fragmentHero.id });
    void commitEconomyOps([{ kind: "mission", id }]);
    return true;
  },
  guildBattle(win: boolean, guildId: string) {
    const s = getGame();
    set((current) => ({ guild: { wins: current.guild.wins + (win ? 1 : 0), losses: current.guild.losses + (win ? 0 : 1), points: guildScore(current.guild.points, win) } }));
    window.__lovableEvents?.track?.("project.campaign_guild_battle", { guild_id: guildId, result: win ? "win" : "loss", stage: s.stage, points: guildScore(s.guild.points, win) });
    void commitEconomyOps([{ kind: "guild_battle", win }]);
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
  winTower() { set((s) => ({ towerFloor: s.towerFloor + 1, diamonds: s.diamonds + 30, gold: s.gold + 10_000 * s.towerFloor, potionInv: addPotionReward(s.potionInv, heroPotionReward(towerXpActivity(s.towerFloor), campaignChapter(s.towerFloor))) })); void commitEconomyOps([{ kind: "tower" }]); },
  arena(win: boolean) { set((s) => ({ arenaPoints: Math.max(0, s.arenaPoints + (win ? 25 : -15)), gold: s.gold + (win ? 20_000 : 2_000) })); void commitEconomyOps([{ kind: "arena", win }]); },
  isToday: (d: string) => d === today(),
};
