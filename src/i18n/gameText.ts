import type { Gear, GearType } from "@/game/equipment/catalog";
import type { Rarity } from "@/game/heroes/types";
import type { HeroDef, Skill } from "@/game/heroes/types";

export type GameTranslator = (key: string, vars?: Record<string, string | number>) => string;

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const MONSTER_KINDS = ["slime", "wolf", "goblin", "golem", "spirit", "beast", "knight", "serpent", "bat", "ogre", "elemental", "gargoyle", "spider", "shaman", "guardian"] as const;
const BOSS_KINDS = ["king", "dragon", "titan", "lord", "emperor"] as const;
const GEAR_TYPES: GearType[] = ["sword", "staff", "armor", "boots", "amulet"];
const RARITIES: Rarity[] = ["n", "r", "sr", "ssr", "ur", "lr"];

/** Hero names stay canonical; generated monster and boss names are presentation text. */
export function heroName(hero: HeroDef, t: GameTranslator): string {
  if (hero.bossProfile) return t(`boss.${hero.bossProfile.id}.name`);
  const tower = /^tower-boss-(\d+)$/.exec(hero.id);
  if (tower) return t(`tower_boss.${tower[1]}.name`);
  const monster = /^mon-(fire|ice|nature|lightning|light|dark)-(\d+)$/.exec(hero.id);
  if (!monster) return hero.name;
  const index = Number(monster[2]) - 1;
  const boss = index >= 15;
  const kind = boss ? BOSS_KINDS[index - 15] : MONSTER_KINDS[index];
  if (!kind) return hero.name;
  return t("monster.name", {
    kind: t(`monster.kind.${kind}`),
    element: t(`monster.element.${monster[1]}`),
  });
}

export function magicName(raw: string, t: GameTranslator): string {
  if (raw === "Ice" || raw === "Nature") return t(`element.${raw.toLowerCase()}`);
  return t(`magic.${slug(raw)}`) || raw;
}

/** Skill ids and combat data remain unchanged; only the displayed name is localized. */
export function skillName(hero: HeroDef, skill: Skill, t: GameTranslator): string {
  if (hero.bossProfile) return t(`boss.${hero.bossProfile.id}.${skill.kind}`);
  if (hero.sourceId !== undefined) {
    if(skill.kind === "basic") return t("skill.common.basic");
    const name = hero.sourceId < 6 ? t(`skill.canon.${hero.sourceId}`) : hero.sourceId < 106
      ? t(`skill.family.${(hero.sourceId-6)%10}`,{element:magicName(hero.element,t)}) : skill.name;
    return `${name} · ${t(skill.kind === "ultimate" ? "hd.kind_ult" : "hd.kind_skill")}`;
  }
  const tower = /^tower-boss-(\d+)$/.exec(hero.id);
  if (tower) return t(`tower_boss.${tower[1]}.${skill.kind}`);
  if (hero.id.startsWith("mon-")) {
    const index = Number(hero.id.split("-").at(-1)) - 1;
    const boss = index >= 15;
    const id = skill.kind === "basic" ? "wild_strike" : skill.kind === "skill" ? (boss ? "boss_fury" : "charge") : (boss ? "cataclysm" : "roar");
    return t(`monster.skill.${id}`);
  }
  if (hero.universe === "black-clover") {
    if (skill.kind === "basic") return t("skill.common.basic");
    return t(`hero_skill.${hero.id}.${skill.kind}`) || skill.name;
  }
  if (hero.universe === "original") {
    const element = magicName(hero.element, t);
    if (skill.kind === "basic") return t("skill.original.basic", { element });
    if (skill.kind === "skill") return t("skill.original.skill", { element });
    return t("skill.original.ultimate", { name: hero.name, element });
  }
  return skill.name;
}

/** Rebuilds the same equipment name from its stable id in the player's language. */
export function gearName(gear: Gear, t: GameTranslator): string {
  const match = /^(sword|staff|armor|boots|amulet)-(n|r|sr|ssr|ur|lr)-(\d+)$/.exec(gear.id);
  if (!match) return gear.name;
  const [, rawType, rawRarity, rawIndex] = match;
  const type = rawType as GearType;
  const rarity = rawRarity as Rarity;
  const index = Number(rawIndex);
  if (!GEAR_TYPES.includes(type) || !RARITIES.includes(rarity)) return gear.name;
  const prefix = (index - 1) % 2;
  return `${t("gear.name", {
    type: t(`gear.type.${type}`),
    prefix: t(`gear.prefix.${rarity}.${prefix}`),
    element: t(`gear.element.${gear.element}`),
  })}${index >= 7 ? " II" : ""}`;
}

export function className(heroClass: HeroDef["class"], t: GameTranslator): string {
  return t(`class.${heroClass}`);
}
