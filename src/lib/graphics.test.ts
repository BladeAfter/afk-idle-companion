import { describe, expect, it } from "vitest";
import {
  DEFAULT_GRAPHICS,
  detectSafeInitialQuality,
  graphicsCapabilities,
  resetGraphicsConfig,
  setGraphicsQuality,
  stepDownQuality,
  updateGraphicsConfig,
} from "./graphics";
import { sceneUrl } from "./responsiveAssets";
import { hasActiveAudioContext, playCombatHit, playUiClick } from "./audio";
import { makeUnit, simulate } from "@/game/core/battle";
import { ALL_HEROES } from "@/game/heroes";

describe("graphics quality, data saver, audio, and battle determinism", () => {
  it("never auto-selects Ultra on unknown or high-end devices and falls back to Low on constrained devices", () => {
    expect(detectSafeInitialQuality({})).toEqual({ quality: "high", dataSaver: false });
    expect(detectSafeInitialQuality({ cores: 16, memoryGb: 16 })).toEqual({ quality: "high", dataSaver: false });
    expect(detectSafeInitialQuality({ cores: 2 })).toEqual({ quality: "low", dataSaver: true });
    expect(detectSafeInitialQuality({ memoryGb: 2 })).toEqual({ quality: "low", dataSaver: true });
    expect(detectSafeInitialQuality({ saveData: true })).toEqual({ quality: "low", dataSaver: true });
    expect(detectSafeInitialQuality({ effectiveType: "3g" })).toEqual({ quality: "medium", dataSaver: false });
  });

  it("disables particles, shadows, Phaser specials, combat canvas, and boot preload on Low quality", () => {
    const low = graphicsCapabilities({ ...DEFAULT_GRAPHICS, quality: "low", dataSaver: true });
    expect(low.fpsCap).toBe(30);
    expect(low.particles).toBe("none");
    expect(low.dynamicShadows).toBe(false);
    expect(low.phaserSpecials).toBe(false);
    expect(low.combatSpriteFx).toBe("none");
    expect(low.saiyanAura).toBe(false);
    expect(low.complexHeroAnim).toBe(false);
    expect(low.preloadBattleOnBoot).toBe(false);
    expect(low.sceneTier).toBe("low");
    expect(low.portraitPx).toBe(64);
  });

  it("enables Data Saver initially when selecting Low, while allowing manual override afterward", () => {
    resetGraphicsConfig();
    const afterLow = setGraphicsQuality("low");
    expect(afterLow.dataSaver).toBe(true);
    const overrideOff = updateGraphicsConfig({ dataSaver: false });
    expect(overrideOff.dataSaver).toBe(false);
    const stayedOff = setGraphicsQuality("low");
    expect(stayedOff.dataSaver).toBe(false);
  });

  it("loads distinct lightweight WebP URLs on Low/Medium/Data Saver vs High", () => {
    const lowUrl = sceneUrl("sacred-temple", graphicsCapabilities({ ...DEFAULT_GRAPHICS, quality: "low" }));
    const medUrl = sceneUrl("sacred-temple", graphicsCapabilities({ ...DEFAULT_GRAPHICS, quality: "medium" }));
    const highUrl = sceneUrl("sacred-temple", graphicsCapabilities({ ...DEFAULT_GRAPHICS, quality: "high", dataSaver: false }));
    const saverHighUrl = sceneUrl("sacred-temple", graphicsCapabilities({ ...DEFAULT_GRAPHICS, quality: "high", dataSaver: true }));
    expect(lowUrl).toContain("sacred-temple-480.webp");
    expect(medUrl).toContain("sacred-temple-720.webp");
    expect(highUrl).not.toBe(lowUrl);
    expect(saverHighUrl).toBe(lowUrl);
  });

  it("steps quality down cleanly without skipping levels", () => {
    expect(stepDownQuality("ultra")).toBe("high");
    expect(stepDownQuality("high")).toBe("medium");
    expect(stepDownQuality("medium")).toBe("low");
    expect(stepDownQuality("low")).toBe("low");
  });

  it("does not initialize AudioContext when audio is disabled", () => {
    updateGraphicsConfig({ audio: { music: false, sfx: false, combatSfx: false, masterVolume: 0 } });
    playUiClick();
    playCombatHit(true);
    expect(hasActiveAudioContext()).toBe(false);
  });

  it("produces byte-identical battle simulation results regardless of graphics quality", () => {
    const allies = ALL_HEROES.slice(0, 3).map((h, i) => makeUnit(h, "ally", i, 1));
    const enemies = ALL_HEROES.slice(3, 6).map((h, i) => makeUnit(h, "enemy", i, 1));
    setGraphicsQuality("low");
    const lowRes = simulate(allies, enemies, 4242);
    setGraphicsQuality("ultra");
    const ultraRes = simulate(allies, enemies, 4242);
    expect(lowRes.win).toBe(ultraRes.win);
    expect(lowRes.events).toEqual(ultraRes.events);
  });
});