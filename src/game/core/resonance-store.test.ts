import { describe, expect, it, vi } from "vitest";
import { heroById } from "@/game/heroes";
import { actions, freshGame, getGame, permanentHero, replaceGame, scaledHero } from "./store";

describe("Temple resonance in battle stats", () => {
  it("raises temporary battle stats without spending gold or changing permanent level", () => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: vi.fn() });
    replaceGame({
      ...freshGame(),
      gold: 12_345,
      heroLevels: { "bc-asta": 12, "bc-yuno": 40 },
    });
    const asta = heroById("bc-asta")!;
    const permanentBefore = permanentHero(asta, 12);

    actions.setResonance(["bc-asta"], ["bc-yuno", "bc-asta"]);

    const resonated = scaledHero(asta);
    expect(resonated.level).toBe(40);
    expect(resonated.attack).toBeGreaterThan(permanentBefore.attack);
    expect(resonated.maxHp).toBeGreaterThan(permanentBefore.maxHp);
    expect(getGame().gold).toBe(12_345);
    expect(getGame().heroLevels["bc-asta"]).toBe(12);
  });

  it("restores the original level when resonance is removed", () => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: vi.fn() });
    replaceGame({ ...freshGame(), heroLevels: { "bc-asta": 12, "bc-yuno": 40 }, resonance: { heroIds: ["bc-asta"], teamIds: ["bc-yuno"] } });
    const asta = heroById("bc-asta")!;
    expect(scaledHero(asta).level).toBe(40);
    actions.setResonance([], []);
    expect(scaledHero(asta).level).toBe(12);
  });
});
