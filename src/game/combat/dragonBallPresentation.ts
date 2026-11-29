import definitions from "./dragon-ball-specials.json";
/** Timings and variants from the original Phaser library, independent of damage rules. */
export function dragonBallPresentation(id: string, sequence: number) {
  const skill = definitions.skills.find((s) => s.id === id);
  if (!skill) return null;
  const variant =
    id === "goku" && sequence % 2 === 1
      ? "genki-dama"
      : id === "majin-boo" && sequence % 2 === 0
        ? "cookie"
        : "default";
  const charge = variant === "genki-dama" ? 1250 : variant === "cookie" ? 450 : skill.charge;
  const attack = variant === "genki-dama" ? 700 : variant === "cookie" ? 800 : skill.attack;
  return { variant, duration: charge + attack + 650 };
}
export function dragonBallDisplayName(id: string, sequence: number, t: (key: string) => string) {
  const presentation = dragonBallPresentation(id, sequence);
  if (presentation?.variant === "genki-dama") return t("battle.special.genki_dama");
  if (presentation?.variant === "cookie") return t("battle.special.cookie");
  return definitions.skills.find((skill) => skill.id === id)?.skill ?? "";
}
