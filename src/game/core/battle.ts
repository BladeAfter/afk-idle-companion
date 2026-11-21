import { elementMultiplier, toElement } from "./elements";
import type { HeroDef } from "@/game/heroes/types";
import { skillMult, ultMult } from "./progression";

export interface Unit { uid: string; side: "ally" | "enemy"; hero: HeroDef; hp: number; maxHp: number; atk: number; def: number; spd: number; slot: number }
export interface BattleEvent { attacker: string; target: string; damage: number; kind: "attack" | "skill" | "ultimate"; targetHp: number; attack: number; defense: number; multiplier: number; element?: "advantage" | "resist" | undefined }
export interface BattleResult { units: Unit[]; events: BattleEvent[]; win: boolean }
export interface BattleSummary { allyDamage: number; enemyDamage: number; heroes: { id: string; name: string; portrait: string; damage: number; attack: number; defense: number }[] }

/** Attribute-based damage: skill multiplier and variance raise ATK, then the target's DEF mitigates it. */
export function calculateDamage(attacker: Pick<Unit, "atk">, target: Pick<Unit, "def">, multiplier: number, variance: number): number {
  const raw = attacker.atk * multiplier * variance - target.def * 0.5;
  return Math.max(Math.round(raw), Math.round(attacker.atk * 0.15));
}

export function summarizeBattle(result: BattleResult): BattleSummary {
  const damage = new Map<string, number>();
  for (const event of result.events) damage.set(event.attacker, (damage.get(event.attacker) ?? 0) + event.damage);
  const heroes = result.units.filter((unit) => unit.side === "ally").map((unit) => ({ id: unit.hero.id, name: unit.hero.name, portrait: unit.hero.portraitAsset, damage: damage.get(unit.uid) ?? 0, attack: unit.atk, defense: unit.def })).sort((a, b) => b.damage - a.damage);
  return { allyDamage: result.units.filter((unit) => unit.side === "ally").reduce((sum, unit) => sum + (damage.get(unit.uid) ?? 0), 0), enemyDamage: result.units.filter((unit) => unit.side === "enemy").reduce((sum, unit) => sum + (damage.get(unit.uid) ?? 0), 0), heroes };
}

export function makeUnit(hero: HeroDef, side: Unit["side"], slot: number, scale: number): Unit {
  const hp = Math.round(hero.maxHp * scale);
  return { uid: `${side}-${slot}`, side, hero, hp, maxHp: hp, atk: Math.round(hero.attack * scale), def: Math.round(hero.defense * scale), spd: hero.speed, slot };
}

/** Power of a unit as it actually fights (after stage/level scaling). Shared by Campaign preview and battle HUD. */
export const unitPower = (u: Pick<Unit, "maxHp" | "atk" | "def" | "spd">) => Math.round(u.maxHp * 0.1 + u.atk * 2 + u.def * 1.5 + u.spd * 3);
export const teamUnitPower = (heroes: HeroDef[], scale: number) => heroes.reduce((s, h, i) => s + unitPower(makeUnit(h, "enemy", i, scale)), 0);

/** Deterministic seeded RNG so battles are reproducible. */
function rng(seed: number) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

export function simulate(allies: Unit[], enemies: Unit[], seed = 1, maxRounds = 15): BattleResult {
  const units = [...allies, ...enemies].map((u) => ({ ...u }));
  const start = units.map((u) => ({ ...u }));
  const rand = rng(seed);
  const actions = new Map<string, number>();
  const events: BattleEvent[] = [];
  const alive = (side: Unit["side"]) => units.filter((u) => u.side === side && u.hp > 0);
  for (let r = 0; r < maxRounds && alive("ally").length && alive("enemy").length; r++) {
    for (const u of [...units].sort((a, b) => b.spd - a.spd)) {
      if (u.hp <= 0) continue;
      const foes = alive(u.side === "ally" ? "enemy" : "ally");
      if (!foes.length) break;
      // front line (slots 0-1) is targeted first
      const front = foes.filter((f) => f.slot < 2);
      const pool = front.length ? front : foes;
      const t = pool[Math.floor(rand() * pool.length)]!;
      const n = (actions.get(u.uid) ?? 0) + 1; actions.set(u.uid, n);
      const kind: BattleEvent["kind"] = n % 4 === 0 ? "ultimate" : n % 2 === 0 ? "skill" : "attack";
      const sl = u.hero.skillLevels ?? { skill: 1, ultimate: 1 };
      const mult = kind === "ultimate" ? ultMult(sl.ultimate) : kind === "skill" ? skillMult(sl.skill) : 1;
      const variance = 0.9 + rand() * 0.2;
      const el = elementMultiplier(toElement(u.hero.element), toElement(t.hero.element));
      const damage = Math.min(t.hp, calculateDamage(u, t, mult * el.mult, variance));
      t.hp = Math.max(0, t.hp - damage);
      events.push({ attacker: u.uid, target: t.uid, damage, kind, targetHp: t.hp, attack: u.atk, defense: t.def, multiplier: mult, element: el.tag });
    }
  }
  const win = alive("enemy").length === 0 && alive("ally").length > 0;
  return { units: start, events, win };
}
