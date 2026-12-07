import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { setLocale } from "@/i18n";
import { GuildCreateModal, type GuildCtl } from "./GuildOnline";

const mock = vi.hoisted(() => ({ diamonds: 0, createGuild: vi.fn(), replaceGame: vi.fn() }));

vi.mock("@/game/core/store", () => ({
  useGame: () => ({ diamonds: mock.diamonds }),
  enqueueCloudEconomy: <T,>(write: () => Promise<T>) => write(),
  replaceGame: mock.replaceGame,
}));

vi.mock("@/lib/guild.functions", () => ({
  createGuild: mock.createGuild,
}));

const ctl: GuildCtl = {
  view: null,
  error: null,
  loading: false,
  online: true,
  run: (fn) => fn(),
  refresh: async () => null,
};

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("guild creation form", () => {
  it("shows the guild fee and prevents a submission below the balance boundary", () => {
    setLocale("pt-BR");
    mock.diamonds = 29_999;
    render(<GuildCreateModal ctl={ctl} onClose={vi.fn()} onCreated={vi.fn()} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Nome da guilda" }), { target: { value: "Aurora" } });
    expect(screen.getByText("Criar uma guilda custa 30.000 gemas")).toBeVisible();
    expect(screen.getByRole("button", { name: "Confirmar criação" })).toBeDisabled();
    expect(mock.createGuild).not.toHaveBeenCalled();
  });

  it("submits at exactly 30,000 gems and uses the balance returned by the server", async () => {
    setLocale("pt-BR");
    mock.diamonds = 30_000;
    mock.createGuild.mockResolvedValue({ guild: { name: "Aurora" }, save: JSON.stringify({ diamonds: 0 }) });
    const onCreated = vi.fn();
    render(<GuildCreateModal ctl={ctl} onClose={vi.fn()} onCreated={onCreated} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Nome da guilda" }), { target: { value: "Aurora" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar criação" }));
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    expect(mock.createGuild).toHaveBeenCalledTimes(1);
    expect(mock.replaceGame).toHaveBeenCalledWith({ diamonds: 0 });
  });
});
