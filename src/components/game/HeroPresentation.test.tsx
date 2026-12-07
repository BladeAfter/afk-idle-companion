import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { heroById } from "@/game/heroes";
import { HeroGroupDisplay } from "./HeroPresentation";

vi.mock("./battle/ImportedActor", () => ({
  ImportedActor: () => <span data-testid="large-actor" />,
}));

afterEach(() => cleanup());

describe("smart HeroGroupDisplay presentation", () => {
  it("uses HeroLargeDisplay automatically when 1 hero is displayed", () => {
    const yuno = heroById("bc-yuno")!;
    const { container } = render(<HeroGroupDisplay heroes={[yuno]} />);
    expect(container.querySelector('[data-display="large"]')).not.toBeNull();
    expect(container.querySelector('[data-display="compact"]')).toBeNull();
    expect(screen.getByRole("heading", { name: yuno.name })).toBeVisible();
  });

  it("switches automatically to HeroCompactCard portrait grid when 2+ heroes are displayed and tracks selection", () => {
    const heroes = [heroById("bc-yuno")!, heroById("clover-102")!, heroById("clover-91")!];
    const onSelect = vi.fn();
    const { container } = render(
      <HeroGroupDisplay heroes={heroes} onSelectIndex={onSelect} ariaLabel="Heroes" />,
    );
    expect(container.querySelector('[data-display="large"]')).toBeNull();
    const cards = screen.getAllByRole("listitem");
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveAttribute("data-display", "compact");
    expect(cards[0]).toHaveAttribute("data-selected", "false");
    fireEvent.click(cards[1]!);
    expect(cards[1]).toHaveAttribute("data-selected", "true");
    expect(onSelect).toHaveBeenCalledWith(1, heroes[1]);
  });
});