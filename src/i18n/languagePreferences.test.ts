import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyLanguagePreference, confirmLanguage } from "./languagePreferences";
import { languagePreference } from "./locales";
import { getGame, replaceGame, freshGame } from "@/game/core/store";
import { translate } from "./index";
import { preserveServerAscension } from "@/lib/cloudsave-policy";
const { save } = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("@/lib/language.functions", () => ({ saveLanguage: save }));
const preference = {
  preferred_language: "ar-SA",
  language_selected: true,
  language_updated_at: "2026-12-02T12:00:00Z",
} as const;
beforeEach(() => {
  delete window.Telegram;
  replaceGame(freshGame());
  localStorage.clear();
  save.mockReset();
});
describe("confirmed account language", () => {
  it("does not treat a legacy display cache or malformed preference as confirmation", () => {
    localStorage.setItem("game.locale", "pt-BR");
    expect(languagePreference(getGame().languagePreference)).toBeNull();
    expect(languagePreference({ ...preference, language_selected: false })).toBeNull();
    expect(languagePreference({ ...preference, preferred_language: "xx" })).toBeNull();
  });
  it("persists an offline confirmation in the existing saved profile and display cache", async () => {
    await confirmLanguage("es-ES");
    expect(getGame().languagePreference?.preferred_language).toBe("es-ES");
    expect(
      JSON.parse(localStorage.getItem("idle-rpg:state:v1")!).languagePreference.language_selected,
    ).toBe(true);
    expect(localStorage.getItem("game.locale")).toBe("es-ES");
    expect(save).not.toHaveBeenCalled();
  });
  it("uses the authenticated server preference over a local device choice and preserves progress", async () => {
    replaceGame({ ...freshGame(), gold: 4321, stage: 18 });
    await confirmLanguage("en-US");
    await applyLanguagePreference(preference);
    expect(getGame().gold).toBe(4321);
    expect(getGame().stage).toBe(18);
    expect(document.documentElement.dir).toBe("rtl");
    expect(localStorage.getItem("game.locale")).toBe("ar-SA");
    expect(translate("ar-SA", "language.save")).not.toBe(translate("en-US", "language.save"));
  });
  it("waits for server confirmation, and leaves the current choice unchanged on failure", async () => {
    await confirmLanguage("en-US");
    window.Telegram = {
      WebApp: { initData: "verified-by-server", ready: () => {}, expand: () => {} },
    };
    save.mockRejectedValue(new Error("offline"));
    await expect(confirmLanguage("ar-SA")).rejects.toThrow("offline");
    expect(getGame().languagePreference?.preferred_language).toBe("en-US");
    save.mockResolvedValue(preference);
    await confirmLanguage("ar-SA");
    expect(save).toHaveBeenCalledWith({
      data: { initData: "verified-by-server", locale: "ar-SA" },
    });
    expect(getGame().languagePreference).toEqual(preference);
  });
  it("prevents stale general saves from replacing an account's language", () => {
    const protectedData = preserveServerAscension(
      { gold: 98, languagePreference: { ...preference, preferred_language: "en-US" } },
      { languagePreference: preference },
    );
    expect(protectedData["gold"]).toBe(98);
    expect(protectedData["languagePreference"]).toEqual(preference);
  });
});
