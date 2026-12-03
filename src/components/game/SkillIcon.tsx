import type { HeroDef, Skill } from "@/game/heroes";
import { toElement } from "@/game/core/elements";
const canonical = ["bc-asta", "bc-yuno", "bc-noelle", "bc-yami", "bc-magna", "bc-luck"];
export function SkillIcon({ hero, kind }: { hero: HeroDef; kind: Skill["kind"] }) {
  const specific = canonical.indexOf(hero.id),
    element = toElement(hero.element);
  const row =
    specific >= 0
      ? specific
      : hero.element.toLowerCase().includes("anti")
        ? 0
        : { nature: 1, ice: 2, dark: 3, fire: 4, lightning: 5, light: 5 }[element];
  const column = kind === "basic" ? 0 : kind === "skill" ? 1 : 2;
  return (
    <span
      className="skill-art-icon"
      aria-hidden
      style={{
        backgroundImage: `url('/combat/assets/${specific >= 0 ? "black-clover/vfx/signature-spells.png" : "combat/elements-atlas.png"}')`,
        backgroundSize: "400% 600%",
        backgroundPosition: `${(column / 3) * 100}% ${(row / 5) * 100}%`,
      }}
    />
  );
}
