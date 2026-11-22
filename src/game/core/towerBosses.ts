import type { HeroDef } from "@/game/heroes/types";
import { enemyTeam } from "@/game/core/enemies";
import { TOWER_WORLDS } from "@/game/core/scenes";

/** One exclusive boss per tower world; art comes from the generated sprite sheet folder. */
const art = import.meta.glob("/src/assets/tower/bosses/*.webp", { eager: true, import: "default" }) as Record<string, string>;
const sprite = (n: number) => art[`/src/assets/tower/bosses/world-${String(n).padStart(2, "0")}.webp`] ?? "";

interface BossSpec {
  name: string; element: HeroDef["element"]; class: HeroDef["class"]; rarity: HeroDef["rarity"];
  hp: number; atk: number; def: number; spd: number;
  skills: [string, string, string];
}

/** Order matches TOWER_WORLDS in core/scenes.ts. */
const SPECS: BossSpec[] = [
  { name: "Rainha Silva", element: "nature", class: "Tank", rarity: "ur", hp: 5200, atk: 520, def: 280, spd: 96, skills: ["Chicote de Cipó", "Espinhos da Mata", "Coração da Floresta"] },
  { name: "Tirano Ígneo", element: "fire", class: "Fighter", rarity: "ur", hp: 6100, atk: 600, def: 300, spd: 102, skills: ["Punho de Magma", "Erupção", "Núcleo Fundido"] },
  { name: "Imperatriz do Gelo", element: "ice", class: "Mage", rarity: "ur", hp: 6900, atk: 660, def: 320, spd: 108, skills: ["Lança de Gelo", "Nevasca", "Zero Absoluto"] },
  { name: "Senhor do Vazio", element: "dark", class: "Assassin", rarity: "ur", hp: 7700, atk: 740, def: 340, spd: 118, skills: ["Toque do Vazio", "Manto Sombrio", "Eclipse"] },
  { name: "Arcanjo do Julgamento", element: "light", class: "Support", rarity: "ur", hp: 8500, atk: 800, def: 380, spd: 124, skills: ["Lança de Luz", "Sentença", "Julgamento Final"] },
  { name: "Faraó da Tempestade", element: "lightning", class: "Mage", rarity: "lr", hp: 9300, atk: 860, def: 400, spd: 130, skills: ["Vento de Areia", "Tempestade de Areia", "Fúria do Faraó"] },
  { name: "Leviatã do Abismo", element: "ice", class: "Tank", rarity: "lr", hp: 10100, atk: 900, def: 440, spd: 134, skills: ["Bote Abissal", "Maré Negra", "Grito do Abismo"] },
  { name: "Ancião Dracônico", element: "fire", class: "Warrior", rarity: "lr", hp: 10900, atk: 980, def: 460, spd: 140, skills: ["Sopro Ígneo", "Voo Ancestral", "Apocalipse Dracônico"] },
  { name: "Oráculo Astral", element: "light", class: "Mage", rarity: "lr", hp: 11700, atk: 1060, def: 480, spd: 148, skills: ["Faísca Estelar", "Colapso Astral", "Gênese Cósmica"] },
];

export const TOWER_BOSSES: HeroDef[] = SPECS.map((s, i) => {
  const a = sprite(i + 1);
  return {
    id: `tower-boss-${i + 1}`, universe: "monsters", name: s.name, boss: true,
    rarity: s.rarity, element: s.element, class: s.class, stars: 10, level: 1,
    maxHp: s.hp, attack: s.atk, defense: s.def, speed: s.spd,
    skills: [
      { name: s.skills[0]!, kind: "basic", description: "Ataque básico do chefe do mundo." },
      { name: s.skills[1]!, kind: "skill", description: "Habilidade do chefe do mundo." },
      { name: s.skills[2]!, kind: "ultimate", description: "Golpe final do chefe do mundo." },
    ],
    portraitAsset: a, battleAsset: a || null,
    animationConfig: { states: { idle: a || null, attack: null, skill: null, ultimate: null, hit: null, victory: null, defeat: null } },
  } as HeroDef & { boss: boolean };
});

/** World index (0-based) that a floor belongs to; the environment changes every 10 floors. */
export const worldIndex = (floor: number) => Math.floor((Math.max(1, floor) - 1) / 10) % TOWER_WORLDS.length;
/** Every 10th floor brings that world's boss. */
export const isBossFloor = (floor: number) => Math.max(1, floor) % 10 === 0;
export const worldBoss = (floor: number) => TOWER_BOSSES[worldIndex(floor)]!;

/** Tower enemy team: the regular monsters of the floor, led by the world boss on boss floors. */
export function towerEnemyTeam(floor: number): HeroDef[] {
  const team = enemyTeam(1000 + floor);
  if (!isBossFloor(floor)) return team;
  const boss = worldBoss(floor);
  return [boss, ...team.filter((e) => e.id !== boss.id).slice(0, 4)];
}
