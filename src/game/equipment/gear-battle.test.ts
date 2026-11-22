import { describe, it, expect } from "vitest";
import { applyGear } from "./catalog";
import { ALL_HEROES } from "@/game/heroes";
describe("itens do Arsenal nos atributos", () => {
  it("espada LR soma ataque fixo", () => {
    const h = ALL_HEROES.find((x) => x.class === "Warrior")!;
    expect(applyGear(h, { weapon: "sword-lr-1" }).attack).toBe(h.attack + 780);
  });
  it("botas somam velocidade", () => {
    const h = ALL_HEROES[0]!;
    expect(applyGear(h, { boots: "boots-n-1" }).speed).toBe(h.speed + 6);
  });
});
