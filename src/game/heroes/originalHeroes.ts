import type { HeroClass, HeroDef, Rarity, Skill } from "./types";

const art = import.meta.glob("@/assets/heroes/originals/*.webp", { eager: true, import: "default" }) as Record<string, string>;
const battleArt = import.meta.glob("@/assets/heroes/originals/battle/*.webp", { eager: true, import: "default" }) as Record<string, string>;
const battleImage = (id: string) => Object.entries(battleArt).find(([path]) => path.endsWith(`/${id}.webp`))?.[1] ?? image(id);
const image = (id: string) => Object.entries(art).find(([path]) => path.endsWith(`/${id}.webp`))?.[1] ?? "";

type RawHero = [id: string, name: string, element: string, role: HeroClass, rarity: Rarity, stars: number];
type Faction = [element: string, heroes: RawHero[]];

// Original characters: the existing Black Clover collection is never renamed or re-drawn.
const FACTIONS: Faction[] = [
  ["Forest", [
    ["sylvi", "Sylvi", "Wind", "Fighter", "r", 2], ["thorn", "Thorn", "Forest", "Warrior", "sr", 3],
    ["alder", "Alder", "Forest", "Tank", "ssr", 4], ["faelin", "Faelin", "Forest", "Mage", "ur", 5],
    ["moss", "Moss", "Forest", "Tank", "lr", 6], ["bloom", "Bloom", "Forest", "Support", "ssr", 3],
    ["rowan", "Rowan", "Forest", "Tank", "sr", 2], ["elara", "Elara", "Wind", "Assassin", "ur", 4],
    ["toren", "Toren", "Forest", "Warrior", "ssr", 5], ["nyra", "Nyra", "Forest", "Mage", "lr", 6],
  ]],
  ["Shadow", [
    ["morwen", "Morwen", "Shadow", "Mage", "r", 2], ["ossian", "Ossian", "Shadow", "Assassin", "sr", 3],
    ["nyx", "Nyx", "Shadow", "Assassin", "ssr", 4], ["arachne", "Arachne", "Shadow", "Mage", "ur", 5],
    ["lilia", "Lilia", "Shadow", "Support", "lr", 6], ["valen", "Valen", "Shadow", "Warrior", "ssr", 3],
    ["mordred", "Mordred", "Shadow", "Tank", "sr", 2], ["vesper", "Vesper", "Shadow", "Mage", "ur", 4],
    ["drazen", "Drazen", "Shadow", "Assassin", "ssr", 5], ["velka", "Velka", "Shadow", "Support", "lr", 6],
  ]],
  ["Fire", [
    ["drakar", "Drakar", "Fire", "Tank", "r", 2], ["ember", "Ember", "Fire", "Mage", "sr", 3],
    ["pyra", "Pyra", "Fire", "Warrior", "ssr", 4], ["rakan", "Rakan", "Fire", "Fighter", "ur", 5],
    ["ash", "Ash", "Fire", "Mage", "lr", 6], ["ignis", "Ignis", "Fire", "Tank", "ssr", 3],
    ["solara", "Solara", "Fire", "Support", "sr", 2], ["brann", "Brann", "Fire", "Tank", "ur", 4],
    ["leon", "Leon", "Fire", "Warrior", "ssr", 5], ["kael", "Kael", "Fire", "Mage", "lr", 6],
  ]],
  ["Water", [
    ["nerina", "Nerina", "Water", "Support", "r", 2], ["kaio", "Kaio", "Water", "Fighter", "sr", 3],
    ["coralie", "Coralie", "Water", "Mage", "ssr", 4], ["finn", "Finn", "Water", "Fighter", "ur", 5],
    ["glacius", "Glacius", "Water", "Tank", "lr", 6], ["marina", "Marina", "Water", "Support", "ssr", 3],
    ["perlina", "Perlina", "Water", "Mage", "sr", 2], ["ondine", "Ondine", "Water", "Mage", "ur", 4],
    ["triton", "Triton", "Water", "Warrior", "ssr", 5], ["ciel", "Ciel", "Water", "Tank", "lr", 6],
  ]],
  ["Light", [
    ["aurel", "Aurel", "Light", "Warrior", "r", 2], ["seraphina", "Seraphina", "Light", "Support", "sr", 3],
    ["lyra", "Lyra", "Light", "Mage", "ssr", 4], ["celine", "Celine", "Light", "Support", "ur", 5],
    ["gabriel", "Gabriel", "Light", "Tank", "lr", 6], ["dawn", "Dawn", "Light", "Mage", "ssr", 3],
    ["unica", "Unica", "Light", "Support", "sr", 2], ["stella", "Stella", "Light", "Mage", "ur", 4],
    ["oriel", "Oriel", "Light", "Warrior", "ssr", 5], ["aurora", "Aurora", "Light", "Mage", "lr", 6],
  ]],
  ["Lightning", [
    ["voltis", "Voltis", "Lightning", "Mage", "r", 2], ["thundra", "Thundra", "Lightning", "Support", "sr", 3],
    ["tempest", "Tempest", "Lightning", "Assassin", "ssr", 4], ["shiro", "Shiro", "Wind", "Fighter", "ur", 5],
    ["gryphon", "Gryphon", "Lightning", "Tank", "lr", 6], ["zephyr", "Zephyr", "Wind", "Fighter", "ssr", 3],
    ["aella", "Aella", "Wind", "Mage", "sr", 2], ["corsair", "Corsair", "Lightning", "Warrior", "ur", 4],
    ["raijin", "Raijin", "Lightning", "Mage", "ssr", 5], ["vulpes", "Vulpes", "Lightning", "Assassin", "lr", 6],
  ]],
  ["Earth", [
    ["torven", "Torven", "Earth", "Warrior", "r", 2], ["borin", "Borin", "Earth", "Warrior", "sr", 3],
    ["granar", "Granar", "Earth", "Tank", "ssr", 4], ["sahir", "Sahir", "Earth", "Assassin", "ur", 5],
    ["terra", "Terra", "Earth", "Mage", "lr", 6], ["molo", "Molo", "Earth", "Fighter", "ssr", 3],
    ["grond", "Grond", "Earth", "Tank", "sr", 2], ["ashara", "Ashara", "Earth", "Mage", "ur", 4],
    ["gemma", "Gemma", "Earth", "Support", "ssr", 5], ["atlas", "Atlas", "Earth", "Tank", "lr", 6],
  ]],
  ["Arcane", [
    ["chrona", "Chrona", "Time", "Mage", "r", 2], ["aster", "Aster", "Arcane", "Warrior", "sr", 3],
    ["runica", "Runica", "Arcane", "Support", "ssr", 4], ["nox", "Nox", "Shadow", "Assassin", "ur", 5],
    ["astra", "Astra", "Star", "Mage", "lr", 6], ["prisma", "Prisma", "Light", "Mage", "ssr", 3],
    ["cosma", "Cosma", "Arcane", "Mage", "sr", 2], ["cog", "Cog", "Arcane", "Fighter", "ur", 4],
    ["gravion", "Gravion", "Arcane", "Mage", "ssr", 5], ["sera", "Sera", "Arcane", "Support", "lr", 6],
  ]],
];

const ROLE_MODS: Record<string, [hp: number, attack: number, defense: number, speed: number]> = {
  Tank: [1.35, 0.82, 1.35, 0.9], Support: [1.05, 0.9, 1, 1.05], Mage: [0.9, 1.25, 0.85, 1],
  Assassin: [0.85, 1.3, 0.8, 1.25], Ranger: [0.95, 1.15, 0.85, 1.15], Warrior: [1.1, 1.05, 1.05, 0.95],
  Knight: [1.25, 0.95, 1.2, 0.9], Fighter: [1.05, 1.15, 0.95, 1.05],
};

function skills(hero: RawHero): Skill[] {
  const [, name, element] = hero;
  return [
    { name: `${element} Strike`, kind: "basic", description: `A quick ${element.toLowerCase()} strike.` },
    { name: `${element} Surge`, kind: "skill", description: `${name} channels a signature ${element.toLowerCase()} technique.` },
    { name: `${name}: ${element} Nova`, kind: "ultimate", description: `The ultimate ${element.toLowerCase()} art of ${name}.` },
  ];
}

export const ORIGINAL_HEROES: HeroDef[] = FACTIONS.flatMap(([, heroes], factionIndex) =>
  heroes.map((raw, index) => {
    const [id, name, , role, rarity, stars] = raw;
    const mods = ROLE_MODS[role] ?? [1, 1, 1, 1];
    const seed = factionIndex * 10 + index;
    return {
      id, universe: "original", name, element: raw[2], class: role, rarity, stars, level: 1,
      maxHp: Math.round((8200 + seed * 90) * mods[0]),
      attack: Math.round((700 + (seed % 10) * 16) * mods[1]),
      defense: Math.round((420 + (seed % 8) * 18) * mods[2]),
      speed: Math.round((100 + (seed % 7) * 3) * mods[3]),
      portraitAsset: image(id), battleAsset: battleImage(id), showcaseAsset: image(id), summonAsset: image(id),
      skills: skills(raw),
      animationConfig: { states: { idle: null, attack: null, skill: null, ultimate: null, hit: null, victory: null, defeat: null } },
    };
  }),
);
