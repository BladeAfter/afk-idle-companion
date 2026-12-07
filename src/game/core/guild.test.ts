import { describe, expect, it } from "vitest";
import { guildRanking, guildScore } from "./guild";
import { GUILD_CREATE_COST } from "./guildEconomy";

describe("guild battle ranking", () => {
  it("adds thirty points for a victory", () => {
    expect(guildScore(1000, true)).toBe(1030);
  });

  it("removes ten points for a defeat without going below zero", () => {
    expect(guildScore(1000, false)).toBe(990);
    expect(guildScore(5, false)).toBe(0);
  });

  it("sorts the player's guild by current points", () => {
    expect(guildRanking(2000)[0]?.id).toBe("player");
  });
});

describe("guild creation price", () => {
  it("charges the approved thirty thousand gems", () => {
    expect(GUILD_CREATE_COST).toBe(30000);
  });
});
