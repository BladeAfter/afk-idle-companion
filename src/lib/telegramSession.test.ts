import { afterEach, describe, expect, it } from "vitest";
import { assertTelegramSession, syncTelegramSession, telegramSessionRevision } from "./telegramSession";

function account(initData: string) { Object.defineProperty(window, "Telegram", { configurable: true, value: { WebApp: { initData } } }); }
afterEach(() => { Reflect.deleteProperty(window, "Telegram"); syncTelegramSession(); });
describe("Telegram account lifetime", () => {
  it("rejects previous account responses on the same device", () => {
    account("account-A"); syncTelegramSession(); const generation = telegramSessionRevision();
    account("account-B"); syncTelegramSession();
    expect(() => assertTelegramSession("account-A", generation)).toThrow("Invalid Telegram session");
    expect(() => assertTelegramSession("account-B", telegramSessionRevision())).not.toThrow();
  });
  it("does not revive a stale response after A to B to A", () => {
    account("account-A"); syncTelegramSession(); const generation = telegramSessionRevision();
    account("account-B"); syncTelegramSession(); account("account-A"); syncTelegramSession();
    expect(() => assertTelegramSession("account-A", generation)).toThrow();
  });
  it("does not reset progress when the same session is observed again", () => {
    account("account-A"); syncTelegramSession(); const generation = telegramSessionRevision();
    expect(syncTelegramSession()).toBe(false); expect(telegramSessionRevision()).toBe(generation);
  });
});