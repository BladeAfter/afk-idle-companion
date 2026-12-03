import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LanguageGate, LanguageSelector } from "./LanguageSelector";
import { freshGame, replaceGame } from "@/game/core/store";
import { setLocale } from "@/i18n";
vi.mock("@/lib/language.functions", () => ({ saveLanguage: vi.fn() }));
afterEach(() => {
  cleanup();
  replaceGame(freshGame());
});
describe("premium language selector", () => {
  it("previews all ten native languages and cancels without saving", async () => {
    await setLocale("en-US", false);
    const close = vi.fn();
    render(<LanguageSelector initialLocale="en-US" onClose={close} />);
    await screen.findByRole("dialog");
    expect(screen.getAllByRole("radio")).toHaveLength(10);
    fireEvent.click(screen.getByRole("radio", { name: /Español/ }));
    await screen.findByRole("button", { name: "GUARDAR IDIOMA" });
    expect(document.documentElement.lang).toBe("en-US");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(close).toHaveBeenCalledWith(false);
    expect(getSaved()).toBeNull();
  });
  it("does not open before loading and appears once for an old unconfirmed player", async () => {
    replaceGame(freshGame());
    const view = render(
      <LanguageGate ready={false}>
        <p>game</p>
      </LanguageGate>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    view.rerender(
      <LanguageGate ready>
        <p>game</p>
      </LanguageGate>,
    );
    await screen.findByRole("dialog");
    expect(screen.queryByRole("button", { name: /Cancel/ })).not.toBeInTheDocument();
    const buttons = screen.getAllByRole("button");
    fireEvent.click(buttons[buttons.length - 1]!);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    view.unmount();
    render(
      <LanguageGate ready>
        <p>game</p>
      </LanguageGate>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
const getSaved = () =>
  JSON.parse(localStorage.getItem("idle-rpg:state:v1") ?? "{}").languagePreference ?? null;
