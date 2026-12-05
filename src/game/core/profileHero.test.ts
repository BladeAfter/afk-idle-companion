import { beforeEach, describe, expect, it } from "vitest";
import { freshGame, getGame, profileHero, replaceGame, setProfileHero } from "./store";
beforeEach(() => replaceGame({ ...freshGame(), ownedHeroIds: ["bc-yuno", "db-pan"] }));
describe("shared profile avatar", () => {
  it("uses the selected hero for both profile and main HUD and persists the same id", () => {
    const balance = { gold: getGame().gold, diamonds: getGame().diamonds };
    setProfileHero("bc-yuno");
    expect(profileHero()?.id).toBe("bc-yuno");
    expect(profileHero()?.portraitAsset).toContain("hero-1.png");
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
