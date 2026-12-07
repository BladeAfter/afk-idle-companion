import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { HeroCard } from "./HeroCard";
import { ALL_HEROES } from "@/game/heroes";

describe("hero rarity frame and evolution stars", () => {
  it("keeps Yuno LR on the frame without an overlapping emblem and uses the clean portrait", () => {
    const yuno = ALL_HEROES.find((hero) => hero.id === "bc-yuno")!;
    render(<HeroCard hero={yuno} />);
    expect(screen.queryByTestId("rarity-badge")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Yuno,/ })).toHaveAttribute("data-rarity", "lr");
    expect(screen.getByLabelText("Raridade LR")).toHaveTextContent("LR");
    expect(screen.getByText("★★★★", { selector: ".hero-rarity-stars > span" }).closest(".hero-rarity-stars")).toHaveAttribute("data-rarity-stars", "4");
    expect(screen.getByRole("img", { name: "Yuno" })).toHaveAttribute("src", yuno.portraitAsset);
  });

  it("keeps every compact card at level 1 on a new account", () => {
    const yuno = ALL_HEROES.find((hero) => hero.id === "bc-yuno")!;
    render(<HeroCard hero={yuno} />);
    expect(screen.getByRole("button", { name: /^Yuno,/ })).toHaveAttribute("aria-label", expect.stringContaining("nível 1"));
  });

  it("keeps SSR on Noelle and UR on Yami while their evolution stars stay independent", () => {
    const noelle = ALL_HEROES.find((hero) => hero.id === "bc-noelle")!;
    const yami = ALL_HEROES.find((hero) => hero.id === "bc-yami")!;
    const { rerender } = render(<HeroCard hero={noelle} />);
    expect(screen.queryByTestId("rarity-badge")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Noelle/ })).toHaveAttribute("data-rarity", "ssr");
    expect(screen.getByLabelText("Raridade SSR")).toHaveTextContent("SSR");
    expect(screen.getByText("★★", { selector: ".hero-rarity-stars > span" }).closest(".hero-rarity-stars")).toHaveAttribute("data-rarity-stars", "2");
    rerender(<HeroCard hero={yami} />);
    expect(screen.queryByTestId("rarity-badge")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Yami/ })).toHaveAttribute("data-rarity", "ur");
    expect(screen.getByLabelText("Raridade UR")).toHaveTextContent("UR");
    expect(screen.getByText("★★★", { selector: ".hero-rarity-stars > span" }).closest(".hero-rarity-stars")).toHaveAttribute("data-rarity-stars", "3");
  });
});
