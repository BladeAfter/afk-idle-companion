import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { heroById } from "@/game/heroes";
import { setLocale } from "@/i18n";
import { SummonResult } from "./SummonResult";
import { SummonScreen } from "./SummonScreen";

vi.mock("./battle/ImportedActor", () => ({
  ImportedActor: () => <span data-testid="existing-animation" />,
}));
vi.mock("@/game/core/summonClient", async () => {
  const { legacySummonConfig } = await import("@/game/core/summonConfig");
  return { useSummonConfig: () => legacySummonConfig() };
});
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
vi.mock("@tanstack/react-start", () => {
  const response = { hearts: 0, players: [], incoming: [], outgoing: [], collected: 0, history: [] };
  const chain: { inputValidator: () => typeof chain; handler: () => (input: unknown) => Promise<typeof response> } = {
    inputValidator: () => chain,
    handler: () => async () => response,
  };
  return {
    createServerFn: () => chain,
    useServerFn: () => async () => response,
  };
});
const state = vi.hoisted(() => ({
  diamonds: 100_000,
  gold: 0,
  stats: { summons: 0 },
  ascend: {},
  starAscend: {},
}));
const summon = vi.hoisted(() => vi.fn());
const summonMany = vi.hoisted(() => vi.fn(async (n: number) => Array.from({ length: n }, () => summon()).filter(Boolean)));
vi.mock("@/game/core/store", () => ({
  useGame: () => state,
  actions: { summon, summonMany },
  flushCloudEconomy: async () => {},
  replaceGame: () => {},
}));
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
    expect(within(dialog).getByText("★★★", { selector: ".hero-rarity-stars > span" })).toBeInTheDocument();
    expect(within(dialog).queryByLabelText("5 ESTRELAS")).not.toBeInTheDocument();
    expect(screen.getByTestId("existing-animation")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Mago" })).toHaveAttribute("aria-haspopup", "dialog");
    expect(within(dialog).getAllByRole("button", { name: "OK" })).toHaveLength(1);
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
    expect(screen.getAllByRole("button", { name: "OK" })).toHaveLength(1);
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
    expect(screen.queryByText("Convocar 100")).not.toBeInTheDocument();
    expect(screen.getByText("Convocar 10")).toBeInTheDocument();
    expect(summonMany).toHaveBeenCalledTimes(1);
  });

  it("keeps the summon stage and shows heart costs when the friendship mode is selected", () => {
    render(<SummonScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Convocação Amiga" }));
    // the same stage stays: mode tabs, skip control and collection link are still there
    expect(screen.getByRole("button", { name: "Convocação heroica" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pular/ })).toBeInTheDocument();
    expect(document.querySelector(".summon-portrait-stage")).not.toBeNull();
    // the heart crystal replaces the magic circle
    expect(document.querySelector(".summon-reference-heart")).not.toBeNull();
    expect(document.querySelector(".summon-reference-circle")).toBeNull();
    // heart prices instead of diamond prices, and no batch of 100 anywhere
    expect(screen.getByText("100")).toBeInTheDocument();
    expect(screen.getByText("1.000")).toBeInTheDocument();
    expect(screen.queryByText("Convocar 100")).not.toBeInTheDocument();
    expect(screen.queryByText(/30\.0K/)).not.toBeInTheDocument();
  });

  it("respects the selected language", async () => {
    await act(() => setLocale("es-ES", false));
    render(
      <SummonResult
        heroes={[heroById("bc-noelle")!]}
        ascensions={{}}
        starAscensions={{}}
        onConfirm={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Aceptar" })).toBeVisible();
    await act(() => setLocale("pt-BR", false));
  });
});
