import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { heroById } from "@/game/heroes";
import { setLocale } from "@/i18n";
import { EquipmentView } from "./EquipmentView";

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("./battle/GroundedArt", () => ({ GroundedArt: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

const state = vi.hoisted(() => ({
  equip: { "clover-9": { weapon: 5, armor: 2, boots: 1, accessory: 3 } },
  gearInv: { "sword-lr-1": 1, "armor-ssr-1": 1, "boots-r-1": 1, "amulet-sr-1": 1 },
  gearOn: { "clover-9": { weapon: "sword-lr-1", armor: "armor-ssr-1", boots: "boots-r-1", accessory: "amulet-sr-1" } },
  starAscend: {},
  gold: 1_000_000,
}));

vi.mock("@/game/core/store", () => ({
  useGame: () => state,
  actions: { equipGear: vi.fn(), unequipGear: vi.fn(), upgradeEquip: vi.fn() },
}));

afterEach(() => cleanup());

describe("Equipment slot rarity presentation", () => {
  it("maps equipped LR, SSR, R and SR items to their own slots and enlarges the weapon", async () => {
    await setLocale("en-US");
    const hero = heroById("clover-9")!;
    const { container } = render(<EquipmentView hero={hero} base={hero} onClose={() => {}} />);
    const slots = container.querySelectorAll<HTMLElement>(".eqv-slot");
    expect(container.querySelector(".is-weapon")).toHaveAttribute("data-rarity", "lr");
    expect(container.querySelector(".is-weapon")).toHaveStyle({ "--slot-rarity": "var(--rarity-lr)" });
    expect(container.querySelector(".is-p3")).toHaveAttribute("data-rarity", "ssr");
    expect(container.querySelector(".is-p2")).toHaveAttribute("data-rarity", "r");
    expect(container.querySelector(".is-p5")).toHaveAttribute("data-rarity", "sr");
    expect(container.querySelectorAll(".eqv-slot.is-locked")).toHaveLength(2);
    expect(slots).toHaveLength(6);
  });

  it("uses N and UR colors when those are the real equipped rarities", () => {
    const hero = heroById("clover-9")!;
    state.gearOn["clover-9"] = { weapon: "sword-ur-1", armor: "armor-n-1", boots: "boots-r-1", accessory: "amulet-sr-1" };
    const { container } = render(<EquipmentView hero={hero} base={hero} onClose={() => {}} />);
    expect(container.querySelector(".is-weapon")).toHaveAttribute("data-rarity", "ur");
    expect(container.querySelector(".is-weapon")).toHaveStyle({ "--slot-rarity": "var(--rarity-ur)" });
    expect(container.querySelector(".is-p3")).toHaveAttribute("data-rarity", "n");
    expect(container.querySelector(".is-p3")).toHaveStyle({ "--slot-rarity": "var(--rarity-n)" });
  });
});
