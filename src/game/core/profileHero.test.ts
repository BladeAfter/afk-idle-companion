import { beforeEach, describe, expect, it } from "vitest";
import { ALL_HEROES } from "@/game/heroes";
import { freshGame, getGame, profileHero, replaceGame, setProfileHero } from "./store";
beforeEach(() => replaceGame({ ...freshGame(), ownedHeroIds: ["bc-yuno", "db-pan"] }));
describe("shared profile avatar", () => {
  it("provides independent full_body_image and WebP portrait_image for every registered hero", () => {
    expect(ALL_HEROES.length).toBe(126);
    for (const hero of ALL_HEROES) {
      expect(hero.full_body_image).toContain("/combat/units/hero-");
      expect(hero.portrait_image).toMatch(/\.webp$/);
      expect(hero.portrait_image).not.toBe(hero.full_body_image);
    }
    expect(new Set(ALL_HEROES.map((h) => h.portrait_image)).size).toBe(ALL_HEROES.length);
  });
  it("uses the selected hero for both profile and main HUD and persists the same id", () => {
    const balance = { gold: getGame().gold, diamonds: getGame().diamonds };
    setProfileHero("bc-yuno");
    expect(profileHero()?.id).toBe("bc-yuno");
    expect(profileHero()?.portraitAsset).toContain("hero-1.png");
    expect(profileHero()?.full_body_image).toContain("hero-1.png");
    expect(profileHero()?.portrait_image).toContain("bc-yuno.webp");
    expect(JSON.parse(localStorage.getItem("idle-rpg:state:v1")!).profileHeroId).toBe("bc-yuno");
    replaceGame(JSON.parse(localStorage.getItem("idle-rpg:state:v1")!));
    expect(profileHero()?.id).toBe("bc-yuno");
    expect({ gold: getGame().gold, diamonds: getGame().diamonds }).toEqual(balance);
  });
  it("ignores invalid hero ids without losing the current selection", () => {
    setProfileHero("db-pan");
    setProfileHero("missing");
    expect(profileHero()?.id).toBe("db-pan");
  });
});
