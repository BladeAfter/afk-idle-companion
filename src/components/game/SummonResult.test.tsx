import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { heroById } from "@/game/heroes";
import { setLocale } from "@/i18n";
import { SummonResult } from "./SummonResult";
import { SummonScreen } from "./SummonScreen";

vi.mock("./battle/ImportedActor", () => ({
  ImportedActor: () => <span data-testid="existing-animation" />,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
const state = vi.hoisted(() => ({
  diamonds: 100_000,
  stats: { summons: 0 },
  ascend: {},
  starAscend: {},
}));
const summon = vi.hoisted(() => vi.fn());
const summonMany = vi.hoisted(() => vi.fn((n: number) => Array.from({ length: n }, () => summon()).filter(Boolean)));
vi.mock("@/game/core/store", () => ({ useGame: () => state, actions: { summon, summonMany } }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("summon result presentation", () => {
  it("shows actual rarity and stars, the existing animation and exactly one confirmation action", () => {
    const confirm = vi.fn();
    const pan = heroById("db-pan")!;
    render(<SummonResult heroes={[pan]} ascensions={{}} starAscensions={{}} onConfirm={confirm} />);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("data-rarity", "ur");
    expect(within(dialog).getByRole("heading", { name: "Pan" })).toBeVisible();
    expect(within(dialog).getByLabelText("5 ESTRELAS")).toHaveTextContent("★★★★★");
    expect(screen.getByTestId("existing-animation")).toBeInTheDocument();
    expect(within(dialog).getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(summon).not.toHaveBeenCalled();
  });

  it("keeps every result including duplicates in a 100-summon batch", () => {
    const heroes = Array.from({ length: 100 }, (_, i) => heroById(i % 2 ? "bc-noelle" : "db-pan")!);
    render(
      <SummonResult heroes={heroes} ascensions={{}} starAscensions={{}} onConfirm={vi.fn()} />,
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(100);
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("returns to the summon menu without invoking again or changing the delivered batch", async () => {
    summon.mockReturnValue(heroById("bc-noelle"));
    render(<SummonScreen />);
    fireEvent.click(screen.getByRole("button", { name: /Pular/ }));
    fireEvent.click(screen.getByText("Convocar 10"));
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(10));
    expect(summonMany).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Convocar 100")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Convocar 100")).toBeInTheDocument();
    expect(summonMany).toHaveBeenCalledTimes(1);
  });

  it("respects the selected language", async () => {
    await setLocale("es-ES", false);
    render(
      <SummonResult
        heroes={[heroById("bc-noelle")!]}
        ascensions={{}}
        starAscensions={{}}
        onConfirm={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Aceptar" })).toBeVisible();
    await setLocale("pt-BR", false);
  });
});
