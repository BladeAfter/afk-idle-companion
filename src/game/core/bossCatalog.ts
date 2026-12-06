import type { HeroDef } from "@/game/heroes/types";
import type { BossMechanic } from "./bossRules";
import art0 from "@/assets/bosses/infernal-lord.webp.asset.json";
import art1 from "@/assets/bosses/glacial-dragon.webp.asset.json";
import art2 from "@/assets/bosses/undead-king.webp.asset.json";
import art3 from "@/assets/bosses/ancient-titan.webp.asset.json";
import art4 from "@/assets/bosses/abyss-devourer.webp.asset.json";
import art5 from "@/assets/bosses/fallen-divinity.webp.asset.json";
import art6 from "@/assets/bosses/corrupted-knight.webp.asset.json";
import art7 from "@/assets/bosses/venom-hydra.webp.asset.json";
import art8 from "@/assets/bosses/dune-pharaoh.webp.asset.json";
import art9 from "@/assets/bosses/storm-colossus.webp.asset.json";
import art10 from "@/assets/bosses/harpy-matriarch.webp.asset.json";
import art11 from "@/assets/bosses/frost-direwolf.webp.asset.json";
import art12 from "@/assets/bosses/obsidian-dragon.webp.asset.json";
import art13 from "@/assets/bosses/celestial-lion.webp.asset.json";
import art14 from "@/assets/bosses/spectral-admiral.webp.asset.json";
import art15 from "@/assets/bosses/iron-spider.webp.asset.json";
import art16 from "@/assets/bosses/forest-sovereign.webp.asset.json";
import art17 from "@/assets/bosses/shadow-executioner.webp.asset.json";
import art18 from "@/assets/bosses/astral-serpent.webp.asset.json";
import art19 from "@/assets/bosses/plague-alchemist.webp.asset.json";
import art20 from "@/assets/bosses/ocean-leviathan.webp.asset.json";
import art21 from "@/assets/bosses/eclipse-priestess.webp.asset.json";
import art22 from "@/assets/bosses/bronze-automaton.webp.asset.json";
import art23 from "@/assets/bosses/crystal-phoenix.webp.asset.json";

const definitions = [
  { id: "infernal-lord", name: "Senhor Infernal", element: "fire", class: "Mage" as const, primary: "burn" as BossMechanic, secondary: "stun" as BossMechanic, art: art0.url },
  { id: "glacial-dragon", name: "Dragão Glacial", element: "ice", class: "Mage" as const, primary: "freeze" as BossMechanic, secondary: "shield" as BossMechanic, art: art1.url },
  { id: "undead-king", name: "Rei dos Mortos", element: "dark", class: "Mage" as const, primary: "summon" as BossMechanic, secondary: "lifesteal" as BossMechanic, art: art2.url },
  { id: "ancient-titan", name: "Titã Ancestral", element: "nature", class: "Tank" as const, primary: "shield" as BossMechanic, secondary: "stun" as BossMechanic, art: art3.url },
  { id: "abyss-devourer", name: "Devorador do Abismo", element: "dark", class: "Mage" as const, primary: "corruption" as BossMechanic, secondary: "silence" as BossMechanic, art: art4.url },
  { id: "fallen-divinity", name: "Divindade Caída", element: "light", class: "Warrior" as const, primary: "transform" as BossMechanic, secondary: "shield" as BossMechanic, art: art5.url },
  { id: "corrupted-knight", name: "Cavaleiro Corrompido", element: "dark", class: "Warrior" as const, primary: "counter" as BossMechanic, secondary: "silence" as BossMechanic, art: art6.url },
  { id: "venom-hydra", name: "Hidra Venenosa", element: "nature", class: "Mage" as const, primary: "poison" as BossMechanic, secondary: "lifesteal" as BossMechanic, art: art7.url },
  { id: "dune-pharaoh", name: "Faraó das Dunas", element: "light", class: "Tank" as const, primary: "summon" as BossMechanic, secondary: "shield" as BossMechanic, art: art8.url },
  { id: "storm-colossus", name: "Colosso da Tempestade", element: "lightning", class: "Warrior" as const, primary: "stun" as BossMechanic, secondary: "shield" as BossMechanic, art: art9.url },
  { id: "harpy-matriarch", name: "Matriarca das Harpias", element: "fire", class: "Assassin" as const, primary: "silence" as BossMechanic, secondary: "burn" as BossMechanic, art: art10.url },
  { id: "frost-direwolf", name: "Lobo Glacial", element: "ice", class: "Assassin" as const, primary: "freeze" as BossMechanic, secondary: "lifesteal" as BossMechanic, art: art11.url },
  { id: "obsidian-dragon", name: "Dragão de Obsidiana", element: "fire", class: "Mage" as const, primary: "burn" as BossMechanic, secondary: "counter" as BossMechanic, art: art12.url },
  { id: "celestial-lion", name: "Leão Celestial", element: "light", class: "Warrior" as const, primary: "shield" as BossMechanic, secondary: "counter" as BossMechanic, art: art13.url },
  { id: "spectral-admiral", name: "Almirante Espectral", element: "ice", class: "Warrior" as const, primary: "lifesteal" as BossMechanic, secondary: "summon" as BossMechanic, art: art14.url },
  { id: "iron-spider", name: "Rainha Aranha de Ferro", element: "lightning", class: "Tank" as const, primary: "poison" as BossMechanic, secondary: "counter" as BossMechanic, art: art15.url },
  { id: "forest-sovereign", name: "Soberano da Floresta", element: "nature", class: "Tank" as const, primary: "summon" as BossMechanic, secondary: "shield" as BossMechanic, art: art16.url },
  { id: "shadow-executioner", name: "Carrasco das Sombras", element: "dark", class: "Assassin" as const, primary: "counter" as BossMechanic, secondary: "corruption" as BossMechanic, art: art17.url },
  { id: "astral-serpent", name: "Serpente Astral", element: "lightning", class: "Mage" as const, primary: "transform" as BossMechanic, secondary: "silence" as BossMechanic, art: art18.url },
  { id: "plague-alchemist", name: "Alquimista da Praga", element: "nature", class: "Mage" as const, primary: "poison" as BossMechanic, secondary: "corruption" as BossMechanic, art: art19.url },
  { id: "ocean-leviathan", name: "Leviatã Oceânico", element: "ice", class: "Tank" as const, primary: "freeze" as BossMechanic, secondary: "stun" as BossMechanic, art: art20.url },
  { id: "eclipse-priestess", name: "Sacerdotisa do Eclipse", element: "dark", class: "Mage" as const, primary: "corruption" as BossMechanic, secondary: "transform" as BossMechanic, art: art21.url },
  { id: "bronze-automaton", name: "Autômato Ancestral", element: "lightning", class: "Tank" as const, primary: "shield" as BossMechanic, secondary: "counter" as BossMechanic, art: art22.url },
  { id: "crystal-phoenix", name: "Fênix de Cristal", element: "light", class: "Mage" as const, primary: "transform" as BossMechanic, secondary: "burn" as BossMechanic, art: art23.url },
] as const;
export const EXCLUSIVE_BOSSES: HeroDef[] = definitions.map((def, index) => ({
  id: `exclusive-boss-${def.id}`, universe: "monsters", name: def.name, element: def.element, class: def.class,
  rarity: "ssr", boss: true, stars: 5, level: 1, maxHp: 2600 + index * 40, attack: 255 + index * 3, defense: 150 + index * 2, speed: 85 + index % 6 * 4,
  bossProfile: { id: def.id, primary: def.primary, secondary: def.secondary, cooldown: 3 + index % 2, category: "boss" },
  skills: (["basic", "skill", "ultimate"] as const).map(kind => ({ kind, name: `boss.${def.id}.${kind}`, description: `boss.mechanic.${kind === "ultimate" ? def.secondary : def.primary}` })),
  portraitAsset: def.art, battleAsset: def.art,
  animationConfig: { states: { idle: null, attack: null, skill: null, ultimate: null, hit: null, victory: null, defeat: null } },
}));
