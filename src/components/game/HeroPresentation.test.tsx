import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { heroById } from "@/game/heroes";
import { HeroDetails } from "./HeroDetails";
import { EquipmentView } from "./EquipmentView";
import { actions, freshGame, getGame, replaceGame, scaledHero } from "@/game/core/store";
import { GEAR, canEquip } from "@/game/equipment/catalog";
import { prepareLocale, setLocale, translate } from "@/i18n";
import { skillName } from "@/i18n/gameText";
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
afterEach(() => {
  cleanup();
  replaceGame(freshGame());
});
describe("hero presentation audit", () => {
  it("keeps Danteo's fire skill binding and distinguishes skill from ultimate without changing combat data", async () => {
    await prepareLocale("en-US");
    const h = heroById("clover-14")!;
    const before = JSON.stringify(h);
    const names = h.skills.map((s) =>
      skillName(h, s, (key, vars) => translate("en-US", key, vars)),
    );
    expect(names[1]).toContain("Fire");
    expect(names[1]).not.toMatch(/Water|Wind/);
    expect(new Set(names).size).toBe(3);
    expect(JSON.stringify(h)).toBe(before);
  });
  it("shows three labeled tabs and only one back control in equipment", async () => {
    await setLocale("pt-BR", false);
    const h = heroById("clover-14")!;
    render(<HeroDetails hero={h} onClose={vi.fn()} />);
    const equipment = screen.getByRole("button", { name: "Equipamento" });
    fireEvent.click(equipment);
    expect(screen.getByRole("button", { name: "Voltar" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Fechar detalhes" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Habilidades" })).toBeInTheDocument();
  });
  it("shows a worn weapon's actual flat bonus at level zero in the slot dialog", async () => {
    await setLocale("pt-BR", false);
    const h = heroById("bc-asta")!;
    const owned = GEAR.find((g) => g.type === "sword" && canEquip(g, h))!;
    // New accounts start without equipment, so the test grants one acquired copy.
    replaceGame({ ...freshGame(), gearInv: { [owned.id]: 1 } });
    const weapon = GEAR.find(
      (g) => g.type === "sword" && canEquip(g, h) && getGame().gearInv[g.id],
    )!;
    expect(weapon).toBeTruthy();
    expect(actions.equipGear(h.id, weapon.id)).toBeNull();
    render(<EquipmentView hero={scaledHero(h)} base={h} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Lâmina do Conquistador/ }));
    const dialog = screen.getByRole("dialog");
    expect(dialog.querySelector(".eqv-compare-card.is-current")).toHaveTextContent("+" + weapon.value);
    expect(dialog.querySelector(".eqv-forge-level")).toHaveTextContent("0/30");
  });
});
