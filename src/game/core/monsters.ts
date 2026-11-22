import type { HeroClass, HeroDef } from "@/game/heroes/types";
import { ELEMENT_ORDER, type ElementId } from "@/game/core/elements";

/** 120 enemy creatures: per element 15 regular monsters + 5 bosses (sheet row 4). */
export const MONSTERS_PER_ELEMENT = 20;
export const BOSSES_PER_ELEMENT = 5;

const art = import.meta.glob("/src/assets/monsters/*.webp", { eager: true, import: "default" }) as Record<string, string>;

const EL_NAME: Record<ElementId, string> = { fire: "Ígneo", ice: "Glacial", nature: "Silvestre", lightning: "Trovejante", light: "Celestial", dark: "Sombrio" };
const KINDS = ["Slime", "Lobo", "Goblin", "Golem", "Espírito", "Fera", "Cavaleiro", "Serpente", "Morcego", "Ogro", "Elemental", "Gárgula", "Aranha", "Xamã", "Guardião"];
const BOSSES = ["Rei", "Dragão", "Titã", "Lorde", "Imperador"];
const CLASSES: HeroClass[] = ["Fighter", "Tank", "Assassin", "Tank", "Mage", "Warrior", "Warrior", "Assassin", "Assassin", "Tank", "Mage", "Tank", "Assassin", "Support", "Tank"];
const BOSS_CLASSES: HeroClass[] = ["Warrior", "Mage", "Tank", "Fighter", "Mage"];

export interface Monster extends HeroDef { boss: boolean }

function make(el: ElementId, i: number): Monster {
  const boss = i >= MONSTERS_PER_ELEMENT - BOSSES_PER_ELEMENT;
  const b = i - (MONSTERS_PER_ELEMENT - BOSSES_PER_ELEMENT);
  const name = boss ? `${BOSSES[b]} ${EL_NAME[el]}` : `${KINDS[i]} ${EL_NAME[el]}`;
  const cls = boss ? BOSS_CLASSES[b]! : CLASSES[i]!;
  const v = 0.9 + ((i * 37) % 21) / 100; // deterministic 0.9–1.1 variance
  const m = boss ? 1.6 + b * 0.1 : 1;
  const tank = cls === "Tank" ? 1.25 : 1, dps = cls === "Assassin" || cls === "Mage" ? 1.2 : 1;
  const a = art[`/src/assets/monsters/${el}-${i + 1}.webp`] ?? "";
  return {
    id: `mon-${el}-${i + 1}`, universe: "monsters", name, boss,
    rarity: boss ? "ur" : i < 5 ? "r" : "sr", element: el, class: cls, stars: boss ? 5 : 1 + (i % 4), level: 1,
    maxHp: Math.round(2600 * v * m * tank), attack: Math.round(300 * v * m * dps), defense: Math.round(150 * v * m * tank), speed: Math.round(95 * v + (boss ? 10 : 0)),
    skills: [
      { name: "Golpe Selvagem", kind: "basic", description: "Ataque básico." },
      { name: boss ? "Fúria do Chefão" : "Investida", kind: "skill", description: "Golpe forte no alvo." },
      { name: boss ? "Cataclismo" : "Rugido", kind: "ultimate", description: "Ataque poderoso." },
    ],
    portraitAsset: a, battleAsset: a || null,
    animationConfig: { states: { idle: a || null, attack: null, skill: null, ultimate: null, hit: null, victory: null, defeat: null } },
  };
}

export const MONSTERS: Monster[] = ELEMENT_ORDER.flatMap((el) => Array.from({ length: MONSTERS_PER_ELEMENT }, (_, i) => make(el, i)));
export const REGULARS = MONSTERS.filter((m) => !m.boss);
export const BOSS_LIST = MONSTERS.filter((m) => m.boss);

/** Stage x-5 = mini-boss, x-10 = chapter boss (Chefão). */
export const bossKind = (stage: number): "mini" | "chapter" | null => (stage % 10 === 0 ? "chapter" : stage % 5 === 0 ? "mini" : null);
