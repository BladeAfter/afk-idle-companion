import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { HeroCard } from "./HeroCard";
import { ALL_HEROES } from "@/game/heroes";

describe("hero rarity emblem", () => {
  it("renders only LR on Yuno and uses the clean portrait derivative", () => {
    const yuno = ALL_HEROES.find((hero) => hero.id === "bc-yuno")!;
    render(<HeroCard hero={yuno} />);
    expect(screen.getAllByTestId("rarity-badge")).toHaveLength(1);
    expect(screen.getByTestId("rarity-badge")).toHaveTextContent("LR");
    expect(screen.getByRole("img", { name: "Yuno" })).toHaveAttribute("src", expect.stringContaining("portrait.webp"));
  });

  it("keeps every compact card at level 1 on a new account", () => {
    const yuno = ALL_HEROES.find((hero) => hero.id === "bc-yuno")!;
    render(<HeroCard hero={yuno} />);
    expect(screen.getByRole("button", { name: /^Yuno,/ })).toHaveAttribute("aria-label", expect.stringContaining("nível 1"));
  });

  it("renders only SSR on Noelle and only UR on Yami", () => {
    const noelle = ALL_HEROES.find((hero) => hero.id === "bc-noelle")!;
    const yami = ALL_HEROES.find((hero) => hero.id === "bc-yami")!;
    const { rerender } = render(<HeroCard hero={noelle} />);
    expect(screen.getAllByTestId("rarity-badge")).toHaveLength(1);
    expect(screen.getByTestId("rarity-badge")).toHaveTextContent("SSR");
    rerender(<HeroCard hero={yami} />);
    expect(screen.getAllByTestId("rarity-badge")).toHaveLength(1);
    expect(screen.getByTestId("rarity-badge")).toHaveTextContent("UR");
  });
});
