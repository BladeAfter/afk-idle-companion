import { ALL_HEROES, type Rarity } from "@/game/heroes";
import type { PotionInventory } from "./heroPotions";
import { isSummonEligibleHero } from "./summonPool";

export const TUTORIAL_STEPS = ["welcome", "summon", "formation", "battle", "upgrade", "afk", "explore"] as const;
export type TutorialStep = typeof TUTORIAL_STEPS[number];
export const TUTORIAL_MODES = ["arena", "guild", "friendship", "missions", "inventory", "market", "summon", "temple", "tower", "fortune", "wallet", "arsenal"] as const;
export type TutorialMode = typeof TUTORIAL_MODES[number];
export interface TutorialState {
  version: 1;
  step: TutorialStep;
  completed: TutorialStep[];
  contexts: TutorialMode[];
  paused: boolean;
  finished: boolean;
  starterHeroIds: string[];
  starterClaimedAt: number | null;
}
export const initialTutorial = (): TutorialState => ({ version: 1, step: "welcome", completed: [], contexts: [], paused: false, finished: false, starterHeroIds: [], starterClaimedAt: null });
export function tutorialState(value: unknown): TutorialState | null {
  if (!value || typeof value !== "object" || !("version" in value) || value.version !== 1) return null;
  const v = value as Partial<TutorialState>;
  return { ...initialTutorial(), ...v, completed: v.completed ?? [], contexts: v.contexts ?? [], starterHeroIds: v.starterHeroIds ?? [] };
}
export const STARTER_ODDS = [{ rarity: "n", weight: 55 }, { rarity: "r", weight: 30 }, { rarity: "sr", weight: 15 }] as const;
/** Roll remaining tiers with approved weights; exhausted tiers are excluded to keep all five distinct. */
export function rollStarterHeroes(random: () => number = Math.random): string[] {
  const chosen: string[] = [];
  for (let i = 0; i < 5; i++) {
    const tiers = STARTER_ODDS.filter(tier => ALL_HEROES.some(hero => isSummonEligibleHero(hero) && hero.rarity === tier.rarity && !chosen.includes(hero.id)));
    const roll = random() * tiers.reduce((sum, tier) => sum + tier.weight, 0);
    let cumulative = 0;
    const tier = tiers.find(value => { cumulative += value.weight; return roll < cumulative; }) ?? tiers.at(-1);
    if (!tier) throw new Error("Starter hero pool unavailable");
    const rarity: Rarity = tier.rarity;
    const pool = ALL_HEROES.filter((hero) => isSummonEligibleHero(hero) && hero.rarity === rarity && !chosen.includes(hero.id));
    const hero = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
    if (!hero) throw new Error("Starter hero pool unavailable");
    chosen.push(hero.id);
  }
  return chosen;
}
export function syncTutorial(data: Record<string, unknown>): Record<string, unknown> {
  let tutorial = tutorialState(data["tutorial"]);
  if (!tutorial || tutorial.finished) return data;
  const stats = data["stats"] as Record<string, number> | undefined;
  const levels = data["heroLevels"] as Record<string, number> | undefined;
  const formation = Array.isArray(data["formation"]) ? data["formation"] : [];
  const complete = (step: TutorialStep) => {
    if (!tutorial) return;
    tutorial = { ...tutorial, completed: [...new Set([...tutorial.completed, step])] };
  };
  if (tutorial.starterHeroIds.length === 5) { complete("welcome"); complete("summon"); }
  if (tutorial.starterHeroIds.length === 5 && new Set(formation.filter((id) => tutorial?.starterHeroIds.includes(String(id)))).size === 5) complete("formation");
  if ((stats?.["battles"] ?? 0) > 0) complete("battle");
  if (Object.values(levels ?? {}).some((level) => level > 1)) complete("upgrade");
  if ((stats?.["idleClaims"] ?? 0) > 0) complete("afk");
  const next = TUTORIAL_STEPS.find((step) => !tutorial?.completed.includes(step));
  return { ...data, tutorial: { ...tutorial, step: next ?? "explore", finished: !next } };
}
export type TutorialIntent = "continue" | "pause" | "resume" | "context" | "starter";
export function applyTutorialIntent(current: Record<string, unknown>, intent: TutorialIntent, mode?: TutorialMode, now = Date.now(), random: () => number = Math.random): Record<string, unknown> {
  const t = tutorialState(current["tutorial"]);
  if (!t) return current; // legacy players are never enrolled automatically
  if (intent === "starter") {
    if (t.starterClaimedAt !== null) return syncTutorial(current);
    const ids = rollStarterHeroes(random);
    const shards = { ...((current["shards"] as Record<string, number> | undefined) ?? {}) };
    const levels = { ...((current["heroLevels"] as Record<string, number> | undefined) ?? {}) };
    for (const id of ids) { shards[id] = (shards[id] ?? 0) + 10; levels[id] = 1; }
    const prior = Array.isArray(current["ownedHeroIds"]) ? current["ownedHeroIds"] : [];
    const potions = (current["potionInv"] as PotionInventory | undefined) ?? {};
    const potionInv = { ...potions, basic: (potions.basic ?? 0) + 20, medium: (potions.medium ?? 0) + 5 };
    return syncTutorial({ ...current, potionInv, shards, heroLevels: levels, ownedHeroIds: [...new Set([...prior, ...ids])], tutorial: { ...t, starterHeroIds: ids, starterClaimedAt: now } });
  }
  if (intent === "pause" || intent === "resume") return { ...current, tutorial: { ...t, paused: intent === "pause" } };
  if (intent === "context" && mode) return { ...current, tutorial: { ...t, contexts: [...new Set([...t.contexts, mode])] } };
  if (intent === "continue" && (t.step === "welcome" || t.step === "explore")) {
    return syncTutorial({ ...current, tutorial: { ...t, completed: [...new Set([...t.completed, t.step])] } });
  }
  return syncTutorial(current);
}