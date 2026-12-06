import { describe, expect, it } from "vitest";
import { createBattleCompletionGate } from "./battleCompletion";
describe("battle completion", () => {
  it("grants a completed battle once when skip and playback both finish", () => {
    const gate = createBattleCompletionGate();
    const battle = { win: true };
    let credited = 0;
    for (let i=0;i<3;i++) if (gate(battle)) credited += 30;
    expect(credited).toBe(30);
    expect(gate({ win: true })).toBe(true);
  });
});
