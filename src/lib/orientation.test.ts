import { beforeEach, describe, expect, it, vi } from "vitest";

function installTelegram(requestFullscreen: () => void) {
  Object.defineProperty(window, "Telegram", {
    configurable: true,
    value: {
      WebApp: {
        ready: vi.fn(),
        expand: vi.fn(),
        isFullscreen: false,
        isVersionAtLeast: (version: string) => version === "8.0" || version === "7.7",
        requestFullscreen,
      },
    },
  });
}

describe("Telegram fullscreen", () => {
  beforeEach(() => {
    vi.resetModules();
    Object.defineProperty(window, "Telegram", { configurable: true, value: undefined });
    window.history.replaceState({}, "", "/");
  });

  it("unlocks orientation for an explicitly requested portrait battle", async () => {
    window.history.replaceState({}, "", "/campaign?battleLayout=portrait");
    const lock = vi.fn(),
      unlock = vi.fn();
    Object.defineProperty(screen, "orientation", { configurable: true, value: { lock, unlock } });
    const { requestLandscape } = await import("./orientation");
    await requestLandscape();
    expect(lock).not.toHaveBeenCalled();
    expect(unlock).toHaveBeenCalled();
    window.history.replaceState({}, "", "/");
  });

  it("tenta novamente pelo toque quando a chamada automática é rejeitada", async () => {
    const requestFullscreen = vi.fn(() => {
      throw new Error("user gesture required");
    });
    installTelegram(requestFullscreen);
    const { enterFullscreen } = await import("./orientation");

    enterFullscreen();
    enterFullscreen(true);

    expect(requestFullscreen).toHaveBeenCalledTimes(2);
  });

  it("permite uma nova tentativa explícita enquanto o Telegram não confirmar fullscreen", async () => {
    const requestFullscreen = vi.fn();
    installTelegram(requestFullscreen);
    const { enterFullscreen } = await import("./orientation");

    enterFullscreen();
    enterFullscreen();
    enterFullscreen(true);

    expect(requestFullscreen).toHaveBeenCalledTimes(2);
  });
});
