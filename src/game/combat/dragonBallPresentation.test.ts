import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ALL_HEROES } from "@/game/heroes";
import definitions from "./dragon-ball-specials.json";
import { dragonBallPresentation, dragonBallDisplayName } from "./dragonBallPresentation";
describe("original Dragon Ball Phaser specials", () => {
  it("names the executed variant instead of the base hero skill", () => {
    const t = (key: string) =>
      (
        ({
          "battle.special.genki_dama": "Genki Dama",
          "battle.special.cookie": "Candy Beam",
        }) as Record<string, string>
      )[key]!;
    expect(dragonBallDisplayName("goku", 0, t)).toBe("Kamehameha");
    expect(dragonBallDisplayName("goku", 1, t)).toBe("Genki Dama");
    expect(dragonBallDisplayName("majin-boo", 0, t)).toBe("Candy Beam");
    expect(dragonBallDisplayName("majin-boo", 1, t)).toBe("Chuva de Ki");
  });
  it("registers the exact twenty original definitions and their original timings", () => {
    expect(definitions).toEqual(
      JSON.parse(readFileSync("public/combat/assets/dragon-ball/specials.json", "utf8")),
    );
    expect(definitions.skills).toHaveLength(20);
    expect(new Set(definitions.skills.map((s) => s.id))).toEqual(
      new Set(ALL_HEROES.filter((h) => h.specialId).map((h) => h.specialId)),
    );
    for (const skill of definitions.skills) {
      const sequence = skill.id === "majin-boo" ? 1 : 0;
      expect(dragonBallPresentation(skill.id, sequence)).toEqual({
        variant: "default",
        duration: skill.charge + skill.attack + 650,
      });
    }
  });
  it("alternates Goku and Buu variants without using a global event index", () => {
    expect(dragonBallPresentation("goku", 0)).toEqual({ variant: "default", duration: 2150 });
    expect(dragonBallPresentation("goku", 1)).toEqual({ variant: "genki-dama", duration: 2600 });
    expect(dragonBallPresentation("goku", 2)?.variant).toBe("default");
    expect(dragonBallPresentation("majin-boo", 0)).toEqual({ variant: "cookie", duration: 1900 });
    expect(dragonBallPresentation("majin-boo", 1)?.variant).toBe("default");
    expect(dragonBallPresentation("asta", 0)).toBeNull();
  });
});
