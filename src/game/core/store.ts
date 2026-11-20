import { useSyncExternalStore } from "react";
import { ALL_HEROES, heroById, power, type HeroDef } from "@/game/heroes";
import { loadFormation } from "@/game/heroes/formation";
import { ENERGY_MAX, SUMMON_COST, UPGRADE_COST, idleLoot, levelScale, regenEnergy, stageRewards, MAX_HERO_LEVEL } from "./economy";

export interface GameState {
  gold: number; diamonds: number; energy: number; energyAt: number; exp: number;
  stage: number; idleSince: number; towerFloor: number; arenaPoints: number;
  heroLevels: Record<string, number>; shards: Record<string, number>;
  lastDaily: string; signinDay: number; signinLast: string; mailClaimed: string[];
  stats: { stagesWon: number; summons: number; upgrades: number; battles: number; idleClaims: number };
  questsClaimed: string[];
}
const KEY = "idle-rpg:state:v1";
const today = () => new Date().toISOString().slice(0, 10);
const fresh = (): GameState => ({
  gold: 12_580_000, diamonds: 356_000, energy: ENERGY_MAX, energyAt: Date.now(), exp: 0,
  stage: 1, idleSince: Date.now(), towerFloor: 1, arenaPoints: 1000, heroLevels: {}, shards: {},
  lastDaily: "", signinDay: 0, signinLast: "", mailClaimed: [],
  stats: { stagesWon: 0, summons: 0, upgrades: 0, battles: 0, idleClaims: 0 }, questsClaimed: [],
});

let state: GameState = fresh();
let loaded = false;
const subs = new Set<() => void>();
function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (s) state = { ...fresh(), ...s, stats: { ...fresh().stats, ...s.stats } }; } catch { /* ignore */ }
}
function set(patch: Partial<GameState> | ((s: GameState) => Partial<GameState>)) {
  load();
  state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  localStorage.setItem(KEY, JSON.stringify(state));
  subs.forEach((f) => f());
}
const server = fresh();
export function useGame(): GameState {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => { load(); return state; }, () => server);
}
export const getGame = () => { load(); return state; };

export const heroLevel = (id: string) => getGame().heroLevels[id] ?? 1;
export function scaledHero(h: HeroDef, lvl = heroLevel(h.id)): HeroDef {
  const s = levelScale(lvl);
  return { ...h, level: lvl, maxHp: Math.round(h.maxHp * s), attack: Math.round(h.attack * s), defense: Math.round(h.defense * s) };
}
export function battleTeam(): HeroDef[] {
  const f = loadFormation();
  const ids = f.filter(Boolean) as string[];
  const team = ids.length ? ids.map((id) => heroById(id)!).filter(Boolean) : [...ALL_HEROES].sort((a, b) => power(b) - power(a)).slice(0, 5);
  return team.map((h) => scaledHero(h));
}
export const teamPower = () => battleTeam().reduce((s, h) => s + power(h), 0);

export const actions = {
  tick() { const s = getGame(); const r = regenEnergy(s.energy, s.energyAt, Date.now()); if (r.energy !== s.energy || r.last !== s.energyAt) set({ energy: r.energy, energyAt: r.last }); },
  pendingIdle() { const s = getGame(); return idleLoot(s.stage, Date.now() - s.idleSince); },
  claimIdle() {
    const l = actions.pendingIdle();
    set((s) => ({ gold: s.gold + l.gold, exp: s.exp + l.exp, diamonds: s.diamonds + l.diamonds, idleSince: Date.now(), stats: { ...s.stats, idleClaims: s.stats.idleClaims + 1 } }));
    return l;
  },
  spendEnergy(n: number) { if (getGame().energy < n) return false; set((s) => ({ energy: s.energy - n, energyAt: s.energy >= ENERGY_MAX ? Date.now() : s.energyAt })); return true; },
  winStage() {
    const r = stageRewards(getGame().stage);
    set((s) => ({ stage: s.stage + 1, gold: s.gold + r.gold, exp: s.exp + r.exp, diamonds: s.diamonds + r.diamonds, stats: { ...s.stats, stagesWon: s.stats.stagesWon + 1, battles: s.stats.battles + 1 } }));
    return r;
  },
  lose() { set((s) => ({ stats: { ...s.stats, battles: s.stats.battles + 1 } })); },
  addGold: (n: number) => set((s) => ({ gold: s.gold + n })),
  addDiamonds: (n: number) => set((s) => ({ diamonds: s.diamonds + n })),
  buy(cost: number, give: Partial<Pick<GameState, "gold" | "energy">>) {
    if (getGame().diamonds < cost) return false;
    set((s) => ({ diamonds: s.diamonds - cost, gold: s.gold + (give.gold ?? 0), energy: Math.min(ENERGY_MAX * 2, s.energy + (give.energy ?? 0)) }));
    return true;
  },
  upgrade(id: string) {
    const lvl = heroLevel(id); const cost = UPGRADE_COST(lvl);
    if (lvl >= MAX_HERO_LEVEL || getGame().gold < cost) return false;
    set((s) => ({ gold: s.gold - cost, heroLevels: { ...s.heroLevels, [id]: lvl + 1 }, stats: { ...s.stats, upgrades: s.stats.upgrades + 1 } }));
    return true;
  },
  summon(): HeroDef | null {
    if (getGame().diamonds < SUMMON_COST) return null;
    const h = ALL_HEROES[Math.floor(Math.random() * ALL_HEROES.length)]!;
    set((s) => ({ diamonds: s.diamonds - SUMMON_COST, shards: { ...s.shards, [h.id]: (s.shards[h.id] ?? 0) + 10 }, stats: { ...s.stats, summons: s.stats.summons + 1 } }));
    return h;
  },
  claimDaily() { if (getGame().lastDaily === today()) return false; set((s) => ({ lastDaily: today(), gold: s.gold + 50_000, diamonds: s.diamonds + 100, energy: Math.min(ENERGY_MAX * 2, s.energy + 60) })); return true; },
  signIn() {
    const s = getGame(); if (s.signinLast === today()) return null;
    const day = (s.signinDay % 7) + 1; const dia = day === 7 ? 500 : 50 * day;
    set({ signinDay: day, signinLast: today(), diamonds: s.diamonds + dia }); return dia;
  },
  claimMail(id: string, diamonds: number, gold: number) { if (getGame().mailClaimed.includes(id)) return; set((s) => ({ mailClaimed: [...s.mailClaimed, id], diamonds: s.diamonds + diamonds, gold: s.gold + gold })); },
  claimQuest(id: string, diamonds: number) { if (getGame().questsClaimed.includes(id)) return; set((s) => ({ questsClaimed: [...s.questsClaimed, id], diamonds: s.diamonds + diamonds })); },
  winTower() { set((s) => ({ towerFloor: s.towerFloor + 1, diamonds: s.diamonds + 30, gold: s.gold + 10_000 * s.towerFloor })); },
  arena(win: boolean) { set((s) => ({ arenaPoints: Math.max(0, s.arenaPoints + (win ? 25 : -15)), gold: s.gold + (win ? 20_000 : 2_000) })); },
  isToday: (d: string) => d === today(),
};
