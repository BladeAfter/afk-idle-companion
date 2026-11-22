import type { HeroClass, HeroDef, Rarity } from "./types";
import { RARITY, currentStars } from "@/game/core/rarity";

// Clean derivatives have no baked-in rarity; card.webp originals remain untouched.
const cards = import.meta.glob("@/assets/heroes/black-clover/*/portrait.webp", { eager: true, import: "default" }) as Record<string, string>;
const battles = import.meta.glob("@/assets/heroes/black-clover/*/battle.webp", { eager: true, import: "default" }) as Record<string, string>;
const showcases = import.meta.glob("@/assets/heroes/black-clover/*/showcase.webp", { eager: true, import: "default" }) as Record<string, string>;
const summons = import.meta.glob("@/assets/heroes/black-clover/*/summon.webp", { eager: true, import: "default" }) as Record<string, string>;
const summonArt = (id: string) => Object.entries(summons).find(([k]) => k.includes(`/${id}/`))?.[1];
const battle = (id: string) => Object.entries(battles).find(([k]) => k.includes(`/${id}/`))?.[1] ?? null;
const card = (id: string) => Object.entries(cards).find(([k]) => k.includes(`/${id}/`))?.[1] ?? "";
const showcase = (id: string) => Object.entries(showcases).find(([k]) => k.includes(`/${id}/`))?.[1] ?? "";

const BASE: Record<HeroClass, [number, number, number, number]> = {
  Warrior: [9800, 820, 520, 108], Mage: [7600, 960, 380, 112], Support: [8200, 640, 460, 118],
  Fighter: [9200, 880, 480, 110], Assassin: [7200, 920, 360, 128], Tank: [12400, 560, 760, 96],
};

const raw: [string, string, string, HeroClass, string, string][] = [
  ["asta", "Asta", "Anti-Magic", "Warrior", "Demon Slayer Slash", "Black Divider"],
  ["yuno", "Yuno", "Wind", "Mage", "Wind Blade Shower", "Spirit of Zephyr"],
  ["noelle", "Noelle Silva", "Water", "Mage", "Sea Dragon's Roar", "Valkyrie Armor"],
  ["yami", "Yami Sukehiro", "Dark", "Warrior", "Dark Cloaked Blade", "Dimension Slash"],
  ["julius", "Julius Novachrono", "Time", "Support", "Chrono Stasis", "Time Recovery"],
  ["licht", "Licht", "Sword", "Warrior", "Sword of Hope", "Sword of Despair"],
  ["patry", "Patry", "Light", "Mage", "Light Sword Barrage", "Wings of Light"],
  ["william", "William Vangeance", "World Tree", "Support", "Tree of Healing", "Mistilteinn"],
  ["fuegoleon", "Fuegoleon Vermillion", "Fire", "Mage", "Spiral Flame", "Salamander's Breath"],
  ["mereoleona", "Mereoleona Vermillion", "Fire", "Fighter", "Leo Rugiens", "Calidos Brachium"],
  ["charlotte", "Charlotte Roselei", "Briar", "Warrior", "Briar Maiden", "Thorn Prison"],
  ["jack", "Jack the Ripper", "Slash", "Assassin", "Slash Claw", "Bloodthirsty Cut"],
  ["zora", "Zora Ideale", "Trap", "Support", "Ash Trap", "Ideal Barrier"],
  ["langris", "Langris Vaude", "Spatial", "Mage", "Spatial Rend", "Finesse Barrage"],
  ["finral", "Finral Roulacase", "Spatial", "Support", "Gate Swap", "Rescue Portal"],
  ["magna", "Magna Swing", "Fire", "Fighter", "Explosive Fireball", "Soul Chain Deathmatch"],
  ["luck", "Luck Voltia", "Lightning", "Assassin", "Thunder Fiend", "Thunderclap Crumbling Orb"],
  ["gauche", "Gauche Adlai", "Mirror", "Mage", "Mirror Ray", "Shining Twin Mirror"],
  ["henry", "Henry Legolant", "Recombination", "Tank", "Recombine Shield", "Rebellious Castle"],
  ["vanessa", "Vanessa Enoteca", "Thread", "Support", "Thread Cradle", "Red Thread of Fate"],
];

const RARITY_OF: Record<string, Rarity> = {
  asta: "lr", yuno: "lr", noelle: "ssr", yami: "ur", julius: "lr",
  licht: "ssr", patry: "ssr", william: "ssr", fuegoleon: "ssr", mereoleona: "ssr",
  charlotte: "sr", jack: "sr", zora: "sr", langris: "sr", finral: "sr",
  magna: "r", luck: "r", henry: "r", vanessa: "n", gauche: "n",
};

export const BLACK_CLOVER_HEROES: HeroDef[] = raw.map(([id, name, element, cls, sk, ult], i): HeroDef => {
  const [hp, atk, def, spd] = BASE[cls];
  const summonAsset = summonArt(id);
  const v = 1 + ((i * 7) % 11) / 100;
  return {
    id: `bc-${id}`, universe: "black-clover", name, rarity: RARITY_OF[id] ?? "n", element, class: cls, stars: currentStars(RARITY[RARITY_OF[id] ?? "n"].stars), level: 1,
    maxHp: Math.round(hp * v), attack: Math.round(atk * v), defense: Math.round(def * v), speed: Math.round(spd * v),
    skills: [
      { name: "Basic Attack", kind: "basic", description: `A quick ${element.toLowerCase()} strike.` },
      { name: sk, kind: "skill", description: `${element} technique that hits a nearby enemy.` },
      { name: ult, kind: "ultimate", description: `Signature ultimate of ${name}.` },
    ],
    // Card uses the transparent full-body sprite (no baked background/stars), matching the original heroes.
    portraitAsset: battle(id) ?? card(id),
    showcaseAsset: showcase(id),
    battleAsset: battle(id),
    ...(summonAsset ? { summonAsset } : {}),
    animationConfig: { states: { idle: null, attack: null, skill: null, ultimate: null, hit: null, victory: null, defeat: null } },
  };
});
