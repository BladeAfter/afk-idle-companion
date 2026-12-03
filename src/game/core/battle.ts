import { elementMultiplier, toElement } from "./elements";
import type { HeroDef } from "@/game/heroes/types";
import { skillMult, ultMult } from "./progression";
import { CLASS_COMBAT_RULES, classSynergyDamageReduction, classSynergyMultiplier, combatClass, type CombatClass, type ClassSynergy } from "./heroClasses";

export interface Unit { uid: string; side: "ally" | "enemy"; hero: HeroDef; hp: number; maxHp: number; atk: number; def: number; spd: number; slot: number }
export type BattleEffectType = "heal" | "shield" | "taunt" | "buff" | "energy" | "slow" | "attack-down" | "stun" | "silence" | "cleanse" | "guard";
export interface BattleEffect { type: BattleEffectType; amount?: number; duration?: number; energyAfter?: number }
export interface BattleEvent {
  attacker: string;
  target: string;
  damage: number;
  absorbed?: number;
  kind: "attack" | "skill" | "ultimate" | "effect";
  effect?: BattleEffect;
  targetHp: number;
  attack: number;
  defense: number;
  multiplier: number;
  element?: "advantage" | "resist" | undefined;
  shieldRemaining?: number;
  energyAfter?: number | undefined;
  primary?: boolean | undefined;
}
export interface BattleResult { units: Unit[]; events: BattleEvent[]; win: boolean }
export interface BattleSummary { allyDamage: number; enemyDamage: number; heroes: { id: string; name: string; portrait: string; damage: number; attack: number; defense: number }[] }

interface RuntimeStatus {
  shield: number;
  shieldUntil: number;
  tauntUntil: number;
  attackBuff: number;
  defenseBuff: number;
  speedBuff: number;
  buffUntil: number;
  slowUntil: number;
  attackDownUntil: number;
  stunActions: number;
  silenceActions: number;
  controlApplications: number;
  hotAmount: number;
  hotTurns: number;
  hotSource: string;
}

const emptyStatus = (): RuntimeStatus => ({
  shield: 0, shieldUntil: -1, tauntUntil: -1, attackBuff: 0, defenseBuff: 0, speedBuff: 0,
  buffUntil: -1, slowUntil: -1, attackDownUntil: -1, stunActions: 0, silenceActions: 0,
  controlApplications: 0, hotAmount: 0, hotTurns: 0, hotSource: "",
});

const active = (until: number, round: number) => until >= round;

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
export const unitPower = (unit: Pick<Unit, "maxHp" | "atk" | "def" | "spd">) => Math.round(unit.maxHp * 0.1 + unit.atk * 2 + unit.def * 1.5 + unit.spd * 3);
export const teamUnitPower = (heroes: HeroDef[], scale: number) => heroes.reduce((sum, hero, index) => sum + unitPower(makeUnit(hero, "enemy", index, scale)), 0);

/** Deterministic seeded RNG so battles are reproducible. */
function rng(seed: number) { let state = seed >>> 0 || 1; return () => ((state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

export function simulate(allies: Unit[], enemies: Unit[], seed = 1, maxRounds = 15): BattleResult {
  const units = [...allies, ...enemies].map((unit) => ({ ...unit }));
  const start = units.map((unit) => ({ ...unit }));
  const rand = rng(seed);
  const statuses = new Map(units.map((unit) => [unit.uid, emptyStatus()]));
  const energy = new Map(units.map((unit) => [unit.uid, 0]));
  const events: BattleEvent[] = [];
  const alive = (side: Unit["side"]) => units.filter((unit) => unit.side === side && unit.hp > 0);
  const teamFor = (side: Unit["side"]) => units.filter((unit) => unit.side === side);
  const teamHeroes = (side: Unit["side"]) => teamFor(side).map((unit) => unit.hero);
  const synergyMultiplier = (side: Unit["side"], synergy: ClassSynergy) => classSynergyMultiplier(teamHeroes(side), synergy);
  const synergyReduction = (side: Unit["side"], synergy: ClassSynergy) => classSynergyDamageReduction(teamHeroes(side), synergy);
  const stateOf = (unit: Unit) => statuses.get(unit.uid)!;
  const roleOf = (unit: Unit): CombatClass => combatClass(unit.hero);
  const effectiveAttack = (unit: Unit, round: number) => {
    const state = stateOf(unit);
    const buff = active(state.buffUntil, round) ? state.attackBuff : 0;
    const debuff = active(state.attackDownUntil, round) ? 1 - CLASS_COMBAT_RULES.Controller.controlAttackReduction! : 1;
    return Math.max(1, Math.round(unit.atk * (1 + buff) * debuff));
  };
  const effectiveDefense = (unit: Unit, round: number) => {
    const state = stateOf(unit);
    return Math.max(0, Math.round(unit.def * (1 + (active(state.buffUntil, round) ? state.defenseBuff : 0))));
  };
  const effectiveSpeed = (unit: Unit, round: number) => {
    const state = stateOf(unit);
    const buff = active(state.buffUntil, round) ? state.speedBuff : 0;
    return unit.spd * (1 + buff) * (active(state.slowUntil, round) ? 1 - CLASS_COMBAT_RULES.Controller.controlSlow! : 1);
  };
  const choose = (candidates: Unit[]) => candidates[Math.floor(rand() * candidates.length)]!;
  const emitEffect = (source: Unit, target: Unit, effect: BattleEffect, round = 0) => {
    events.push({
      attacker: source.uid, target: target.uid, damage: 0, kind: "effect", effect, targetHp: target.hp,
      attack: effectiveAttack(source, round), defense: effectiveDefense(target, round), multiplier: 0,
      shieldRemaining: stateOf(target).shield, energyAfter: effect.type === "energy" ? effect.energyAfter : undefined,
    });
  };
  const applyHeal = (source: Unit, target: Unit, amount: number, round = 0) => {
    if (target.hp <= 0) return 0;
    const restored = Math.min(target.maxHp - target.hp, Math.max(0, Math.round(amount)));
    if (!restored) return 0;
    target.hp += restored;
    events.push({ attacker: source.uid, target: target.uid, damage: 0, kind: "effect", effect: { type: "heal", amount: restored }, targetHp: target.hp, attack: effectiveAttack(source, round), defense: effectiveDefense(target, round), multiplier: 0, shieldRemaining: stateOf(target).shield });
    return restored;
  };
  const isControlled = (unit: Unit, round: number) => {
    const state = stateOf(unit);
    return state.stunActions > 0 || state.silenceActions > 0 || active(state.slowUntil, round) || active(state.attackDownUntil, round);
  };
  const chooseTarget = (attacker: Unit, foes: Unit[], round: number) => {
    const taunts = foes.filter((foe) => active(stateOf(foe).tauntUntil, round));
    if (taunts.length) return taunts.sort((a, b) => stateOf(b).shield - stateOf(a).shield)[0]!;
    const role = roleOf(attacker);
    if (role === "Assassin") {
      const backline = foes.filter((foe) => foe.slot >= 2);
      const pool = backline.length ? backline : foes;
      const lowest = Math.min(...pool.map((foe) => foe.hp / foe.maxHp));
      return choose(pool.filter((foe) => foe.hp / foe.maxHp <= lowest + 0.0001));
    }
    if (role === "Mage") {
      const backline = foes.filter((foe) => foe.slot >= 2);
      const frontline = foes.filter((foe) => foe.slot < 2);
      const pool = backline.length >= frontline.length ? backline : frontline;
      return pool.sort((a, b) => a.slot - b.slot)[0] ?? choose(foes);
    }
    if (role === "Controller") {
      const available = foes.filter((foe) => !isControlled(foe, round));
      const pool = available.length ? available : foes;
      return pool.sort((a, b) => effectiveAttack(b, round) + b.spd - effectiveAttack(a, round) - a.spd)[0] ?? choose(foes);
    }
    const front = foes.filter((foe) => foe.slot < 2);
    return choose(front.length ? front : foes);
  };
  const appendDamage = (attacker: Unit, target: Unit, kind: Exclude<BattleEvent["kind"], "effect">, multiplier: number, round: number, primary: boolean, energyAfter?: number) => {
    if (target.hp <= 0) return;
    const attackerStatus = stateOf(attacker);
    const targetStatus = stateOf(target);
    const attackerClass = roleOf(attacker);
    const targetClass = roleOf(target);
    const element = elementMultiplier(toElement(attacker.hero.element), toElement(target.hero.element));
    const actionBonus = kind === "attack" ? CLASS_COMBAT_RULES[attackerClass].damage : CLASS_COMBAT_RULES[attackerClass].specialDamage;
    const synergyBonus = attackerClass === "Warrior" ? synergyMultiplier(attacker.side, "warrior-support") : 1;
    const assassinRules = CLASS_COMBAT_RULES.Assassin;
    const vulnerable = target.hp / target.maxHp <= (assassinRules.vulnerableHp ?? 0.55) || isControlled(target, round);
    const assassinBonus = attackerClass === "Assassin" && kind !== "attack" && vulnerable ? (assassinRules.vulnerableBonus ?? 1.25) : 1;
    const assassinSynergy = attackerClass === "Assassin" && isControlled(target, round) ? synergyMultiplier(attacker.side, "assassin-controller") : 1;
    const actionMultiplier = multiplier * actionBonus * synergyBonus * assassinBonus * assassinSynergy;
    const variance = 0.9 + rand() * 0.2;
    const rawDamage = calculateDamage({ atk: effectiveAttack(attacker, round) }, { def: effectiveDefense(target, round) }, actionMultiplier * element.mult, variance);
    const mitigation = CLASS_COMBAT_RULES[targetClass].damageReduction + (targetClass === "Tank" ? synergyReduction(target.side, "tank-support") : 0);
    const mitigatedDamage = Math.max(0, Math.round(rawDamage * (1 - mitigation)));
    const prevented = Math.max(0, rawDamage - mitigatedDamage);
    if (prevented > 0) emitEffect(attacker, target, { type: "guard", amount: prevented }, round);
    if (!active(targetStatus.shieldUntil, round)) targetStatus.shield = 0;
    const absorbed = Math.min(targetStatus.shield, mitigatedDamage);
    targetStatus.shield -= absorbed;
    const damage = Math.min(target.hp, Math.max(0, mitigatedDamage - absorbed));
    target.hp = Math.max(0, target.hp - damage);
    events.push({
      attacker: attacker.uid, target: target.uid, damage, absorbed, kind, targetHp: target.hp,
      attack: effectiveAttack(attacker, round), defense: effectiveDefense(target, round),
      multiplier: actionMultiplier, element: element.tag, shieldRemaining: targetStatus.shield,
      energyAfter: primary ? energyAfter : undefined, primary,
    });
  };

  const applyControl = (controller: Unit, foes: Unit[], kind: "skill" | "ultimate", round: number) => {
    const possible = foes.filter((foe) => {
      const state = stateOf(foe);
      return kind === "skill" ? !active(state.slowUntil, round) && !active(state.attackDownUntil, round) : state.stunActions === 0 && state.silenceActions === 0;
    });
    if (!possible.length) return;
    const target = possible.sort((a, b) => effectiveAttack(b, round) + b.spd - effectiveAttack(a, round) - a.spd)[0]!;
    const state = stateOf(target);
    const rules = CLASS_COMBAT_RULES.Controller;
    const baseDuration = kind === "skill" ? rules.controlSkillDuration! : rules.controlUltimateDuration!;
    const duration = Math.max(1, baseDuration - Math.min(state.controlApplications, rules.controlDiminishing!));
    state.controlApplications = Math.min(3, state.controlApplications + 1);
    if (kind === "skill") {
      state.slowUntil = round + duration - 1;
      state.attackDownUntil = round + duration - 1;
      emitEffect(controller, target, { type: "slow", duration }, round);
      emitEffect(controller, target, { type: "attack-down", amount: rules.controlAttackReduction!, duration }, round);
    } else {
      state.stunActions = Math.max(state.stunActions, 1);
      state.silenceActions = Math.max(state.silenceActions, 1);
      emitEffect(controller, target, { type: "stun", duration: 1 }, round);
      emitEffect(controller, target, { type: "silence", duration: 1 }, round);
    }
  };

  const applyTankProtection = (tank: Unit, alliesOnSide: Unit[], kind: "skill" | "ultimate", round: number) => {
    const tankStatus = stateOf(tank);
    const tankRules = CLASS_COMBAT_RULES.Tank;
    const duration = tankRules.tauntDuration!;
    tankStatus.tauntUntil = Math.max(tankStatus.tauntUntil, round + duration - 1);
    emitEffect(tank, tank, { type: "taunt", duration }, round);
    const selected = kind === "ultimate"
      ? alliesOnSide
      : [tank, ...alliesOnSide.filter((ally) => ally !== tank && ally.slot < 2).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 1)];
    const shieldRatio = kind === "ultimate" ? tankRules.shieldUltimate! : tankRules.shieldSkill!;
    const synergy = synergyMultiplier(tank.side, "tank-support");
    for (const ally of selected) {
      const status = stateOf(ally);
      if (!active(status.shieldUntil, round)) status.shield = 0;
      const cap = Math.round(ally.maxHp * tankRules.shieldCap!);
      const next = Math.min(cap, status.shield + Math.round(tank.maxHp * shieldRatio * synergy));
      const granted = next - status.shield;
      if (granted <= 0) continue;
      status.shield = next;
      status.shieldUntil = Math.max(status.shieldUntil, round + duration - 1);
      emitEffect(tank, ally, { type: "shield", amount: granted, duration }, round);
    }
  };

  const applyHealerSupport = (healer: Unit, alliesOnSide: Unit[], kind: "skill" | "ultimate", round: number) => {
    const synergy = synergyMultiplier(healer.side, "tank-healer");
    const healerRules = CLASS_COMBAT_RULES.Healer;
    const healThreshold = kind === "ultimate" ? healerRules.ultimateHealThreshold! : healerRules.healThreshold!;
    const eligible = kind === "ultimate"
      ? alliesOnSide.filter((ally) => ally.hp > 0 && ally.hp / ally.maxHp < healThreshold)
      : alliesOnSide.filter((ally) => ally.hp > 0 && ally.hp / ally.maxHp < healThreshold).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 1);
    for (const ally of eligible) {
      const ratio = kind === "ultimate" ? healerRules.ultimateHealRate! : healerRules.healRate!;
      const attackRatio = kind === "ultimate" ? healerRules.ultimateHealAttackRate! : healerRules.healAttackRate!;
      const restored = applyHeal(healer, ally, (ally.maxHp * ratio + effectiveAttack(healer, round) * attackRatio) * synergy, round);
      if (kind === "skill" && restored > 0) {
        const status = stateOf(ally);
        status.hotAmount = Math.round(ally.maxHp * healerRules.healOverTimeRate! + effectiveAttack(healer, round) * healerRules.healOverTimeAttackRate!);
        status.hotTurns = healerRules.healOverTimeTurns!;
        status.hotSource = healer.uid;
      }
    }
    const cleanseTargets = kind === "ultimate" ? alliesOnSide : alliesOnSide.filter((ally) => {
      const state = stateOf(ally);
      return active(state.slowUntil, round) || active(state.attackDownUntil, round) || state.stunActions > 0 || state.silenceActions > 0;
    }).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 1);
    for (const ally of cleanseTargets) {
      const state = stateOf(ally);
      const hadDebuff = active(state.slowUntil, round) || active(state.attackDownUntil, round) || state.stunActions > 0 || state.silenceActions > 0;
      if (!hadDebuff) continue;
      state.slowUntil = -1;
      state.attackDownUntil = -1;
      state.stunActions = 0;
      state.silenceActions = 0;
      emitEffect(healer, ally, { type: "cleanse", amount: 1 }, round);
    }
  };

  const applyBuff = (support: Unit, alliesOnSide: Unit[], kind: "skill" | "ultimate", round: number) => {
    const fresh = alliesOnSide.filter((ally) => ally.hp > 0 && !active(stateOf(ally).buffUntil, round));
    const targets = kind === "ultimate"
      ? fresh
      : fresh.sort((a, b) => effectiveAttack(a, round) - effectiveAttack(b, round)).slice(0, 1);
    for (const ally of targets) {
      const status = stateOf(ally);
      const rules = CLASS_COMBAT_RULES.Support;
      status.attackBuff = rules.buffAttack!;
      status.defenseBuff = rules.buffDefense!;
      status.speedBuff = rules.buffSpeed!;
      status.buffUntil = round + rules.buffDuration! - 1;
      emitEffect(support, ally, { type: "buff", amount: rules.buffAttack!, duration: rules.buffDuration! }, round);
      const before = energy.get(ally.uid) ?? 0;
      const after = Math.min(3, before + rules.energyPerBuff!);
      if (after > before) {
        energy.set(ally.uid, after);
        events.push({ attacker: support.uid, target: ally.uid, damage: 0, kind: "effect", effect: { type: "energy", amount: after - before, energyAfter: after }, targetHp: ally.hp, attack: effectiveAttack(support, round), defense: effectiveDefense(ally, round), multiplier: 0, shieldRemaining: status.shield, energyAfter: after });
      }
    }
  };

  for (let round = 0; round < maxRounds && alive("ally").length && alive("enemy").length; round++) {
    for (const unit of units.filter((candidate) => candidate.hp > 0)) {
      const status = stateOf(unit);
      if (status.shield > 0 && !active(status.shieldUntil, round)) {
        status.shield = 0;
        emitEffect(unit, unit, { type: "shield", amount: 0 }, round);
      }
      if (status.hotTurns > 0) {
        const source = units.find((candidate) => candidate.uid === status.hotSource) ?? unit;
        applyHeal(source, unit, status.hotAmount, round);
        status.hotTurns -= 1;
      }
    }
    const order = alive("ally").concat(alive("enemy")).sort((a, b) => effectiveSpeed(b, round) - effectiveSpeed(a, round));
    for (const attacker of order) {
      if (attacker.hp <= 0) continue;
      const foes = alive(attacker.side === "ally" ? "enemy" : "ally");
      if (!foes.length) break;
      const attackerStatus = stateOf(attacker);
      if (attackerStatus.stunActions > 0) {
        attackerStatus.stunActions -= 1;
        emitEffect(attacker, attacker, { type: "stun", duration: 0 }, round);
        continue;
      }
      const currentEnergy = energy.get(attacker.uid) ?? 0;
      let kind: "attack" | "skill" | "ultimate" = currentEnergy >= 3 ? "ultimate" : currentEnergy % 2 === 1 ? "skill" : "attack";
      let energyAfter = kind === "ultimate" ? 0 : Math.min(3, currentEnergy + 1);
      if (kind === "ultimate" && attackerStatus.silenceActions > 0) {
        attackerStatus.silenceActions -= 1;
        kind = "skill";
      }
      energy.set(attacker.uid, energyAfter);
      const skillLevels = attacker.hero.skillLevels ?? { skill: 1, ultimate: 1 };
      const baseMultiplier = kind === "ultimate" ? ultMult(skillLevels.ultimate) : kind === "skill" ? skillMult(skillLevels.skill) : 1;
      const target = chooseTarget(attacker, foes, round);
      appendDamage(attacker, target, kind, baseMultiplier, round, true, energyAfter);
      const role = roleOf(attacker);
      if (kind !== "attack" && (role === "Mage" || role === "Warrior")) {
        const sameRow = foes.filter((foe) => foe.hp > 0 && foe !== target && (foe.slot < 2) === (target.slot < 2));
        if (role === "Mage") {
          const row = foes.filter((foe) => foe.hp > 0 && (foe.slot < 2) === (target.slot < 2));
          const synergy = synergyMultiplier(attacker.side, "mage-controller");
          for (const extra of row.filter((foe) => foe !== target)) appendDamage(attacker, extra, kind, baseMultiplier * CLASS_COMBAT_RULES.Mage.areaSecondary! * synergy, round, false);
        } else {
          const extra = sameRow.sort((a, b) => Math.abs(a.slot - target.slot) - Math.abs(b.slot - target.slot))[0];
          const rules = CLASS_COMBAT_RULES.Warrior;
          if (extra) appendDamage(attacker, extra, kind, baseMultiplier * (kind === "ultimate" ? rules.cleaveUltimate! : rules.cleaveSkill!), round, false);
        }
      }
      if (kind === "attack") continue;
      const alliesOnSide = alive(attacker.side);
      if (role === "Tank") applyTankProtection(attacker, alliesOnSide, kind, round);
      if (role === "Healer") applyHealerSupport(attacker, alliesOnSide, kind, round);
      if (role === "Support") applyBuff(attacker, alliesOnSide, kind, round);
      if (role === "Controller") applyControl(attacker, foes.filter((foe) => foe.hp > 0), kind, round);
    }
  }
  const win = alive("enemy").length === 0 && alive("ally").length > 0;
  return { units: start, events, win };
}
