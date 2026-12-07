import { useSyncExternalStore } from "react";

export type GraphicsQuality = "low" | "medium" | "high" | "ultra";
export type SceneResolutionTier = "low" | "medium" | "high";

export interface AudioSettings {
  music: boolean;
  sfx: boolean;
  combatSfx: boolean;
  masterVolume: number; // 0..100
}

export interface GraphicsConfig {
  quality: GraphicsQuality;
  autoOptimize: boolean;
  dataSaver: boolean;
  dataSaverManual: boolean;
  showFps: boolean;
  audio: AudioSettings;
}

export interface GraphicsCapabilities {
  fpsCap: 30 | 60;
  frameIntervalMs: number;
  particles: "none" | "reduced" | "full" | "ultra";
  dynamicShadows: boolean;
  animatedGlows: boolean;
  lighting: boolean;
  animatedBackgrounds: boolean;
  uiAnimations: "none" | "simple" | "full";
  vipFrameAnim: boolean;
  arenaEmblemAnim: boolean;
  equipmentFx: "none" | "full" | "ultra";
  atmosphericFx: boolean;
  complexHeroAnim: boolean;
  summonCinematic: boolean;
  combatShake: boolean;
  combatSpriteFx: "none" | "simplified" | "full";
  phaserSpecials: boolean;
  saiyanAura: boolean;
  preloadBattleOnBoot: boolean;
  eagerAvatars: boolean;
  sceneTier: SceneResolutionTier;
  portraitPx: 64 | 128 | 256;
  itemPx: 64 | 128 | 256;
}

const STORAGE_KEY = "idle_multiverse_graphics_v1";
const QUALITY_ORDER: readonly GraphicsQuality[] = ["low", "medium", "high", "ultra"];

export const DEFAULT_AUDIO: AudioSettings = {
  music: false,
  sfx: true,
  combatSfx: true,
  masterVolume: 70,
};

export const DEFAULT_GRAPHICS: GraphicsConfig = {
  quality: "high",
  autoOptimize: true,
  dataSaver: false,
  dataSaverManual: false,
  showFps: false,
  audio: { ...DEFAULT_AUDIO },
};

/** Safe initial quality detection using optional device/network hints; never auto-enables Ultra. */
export function detectSafeInitialQuality(env?: {
  cores?: number | undefined;
  memoryGb?: number | undefined;
  saveData?: boolean | undefined;
  effectiveType?: string | undefined;
}): { quality: GraphicsQuality; dataSaver: boolean } {
  const cores = env?.cores ?? (typeof navigator !== "undefined" ? navigator.hardwareConcurrency : undefined);
  const mem =
    env?.memoryGb ??
    (typeof navigator !== "undefined"
      ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory
      : undefined);
  const conn =
    typeof navigator !== "undefined"
      ? (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
      : undefined;
  const saveData = env?.saveData ?? Boolean(conn?.saveData);
  const net = env?.effectiveType ?? conn?.effectiveType ?? "";

  if (saveData || net === "slow-2g" || net === "2g" || (cores !== undefined && cores <= 2) || (mem !== undefined && mem <= 2)) {
    return { quality: "low", dataSaver: true };
  }
  if (net === "3g" || (cores !== undefined && cores <= 4) || (mem !== undefined && mem <= 3)) {
    return { quality: "medium", dataSaver: false };
  }
  return { quality: "high", dataSaver: false };
}

export function stepDownQuality(q: GraphicsQuality): GraphicsQuality {
  const idx = QUALITY_ORDER.indexOf(q);
  return idx > 0 ? QUALITY_ORDER[idx - 1]! : "low";
}

export function graphicsCapabilities(cfg: GraphicsConfig): GraphicsCapabilities {
  const saver = cfg.dataSaver;
  if (cfg.quality === "low") {
    return {
      fpsCap: 30,
      frameIntervalMs: 1000 / 30,
      particles: "none",
      dynamicShadows: false,
      animatedGlows: false,
      lighting: false,
      animatedBackgrounds: false,
      uiAnimations: "none",
      vipFrameAnim: false,
      arenaEmblemAnim: false,
      equipmentFx: "none",
      atmosphericFx: false,
      complexHeroAnim: false,
      summonCinematic: false,
      combatShake: false,
      combatSpriteFx: "none",
      phaserSpecials: false,
      saiyanAura: false,
      preloadBattleOnBoot: false,
      eagerAvatars: false,
      sceneTier: "low",
      portraitPx: 64,
      itemPx: 64,
    };
  }
  if (cfg.quality === "medium") {
    return {
      fpsCap: 30,
      frameIntervalMs: 1000 / 30,
      particles: "reduced",
      dynamicShadows: false,
      animatedGlows: false,
      lighting: false,
      animatedBackgrounds: false,
      uiAnimations: "simple",
      vipFrameAnim: false,
      arenaEmblemAnim: false,
      equipmentFx: "none",
      atmosphericFx: false,
      complexHeroAnim: false,
      summonCinematic: false,
      combatShake: false,
      combatSpriteFx: "simplified",
      phaserSpecials: false,
      saiyanAura: false,
      preloadBattleOnBoot: false,
      eagerAvatars: false,
      sceneTier: saver ? "low" : "medium",
      portraitPx: saver ? 64 : 128,
      itemPx: saver ? 64 : 128,
    };
  }
  const isUltra = cfg.quality === "ultra";
  return {
    fpsCap: 60,
    frameIntervalMs: 1000 / 60,
    particles: isUltra ? "ultra" : "full",
    dynamicShadows: true,
    animatedGlows: true,
    lighting: true,
    animatedBackgrounds: !saver,
    uiAnimations: "full",
    vipFrameAnim: true,
    arenaEmblemAnim: true,
    equipmentFx: isUltra ? "ultra" : "full",
    atmosphericFx: !saver,
    complexHeroAnim: !saver,
    summonCinematic: !saver,
    combatShake: true,
    combatSpriteFx: "full",
    phaserSpecials: !saver,
    saiyanAura: !saver,
    preloadBattleOnBoot: !saver,
    eagerAvatars: !saver,
    sceneTier: saver ? "low" : "high",
    portraitPx: saver ? 64 : 256,
    itemPx: saver ? 64 : 256,
  };
}

let current: GraphicsConfig = DEFAULT_GRAPHICS;
let initialized = false;
let backgrounded = false;
const listeners = new Set<() => void>();

function emit() {
  for (const fn of listeners) fn();
}

function applyDomAttributes() {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset["graphics"] = current.quality;
  root.dataset["dataSaver"] = current.dataSaver ? "true" : "false";
  root.dataset["paused"] = backgrounded ? "true" : "false";
}

function parseStored(raw: string | null): GraphicsConfig | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Partial<GraphicsConfig>;
    const q = p.quality;
    if (q !== "low" && q !== "medium" && q !== "high" && q !== "ultra") return null;
    const a: Partial<AudioSettings> = p.audio ?? {};
    return {
      quality: q,
      autoOptimize: typeof p.autoOptimize === "boolean" ? p.autoOptimize : true,
      dataSaver: typeof p.dataSaver === "boolean" ? p.dataSaver : q === "low",
      dataSaverManual: typeof p.dataSaverManual === "boolean" ? p.dataSaverManual : false,
      showFps: typeof p.showFps === "boolean" ? p.showFps : false,
      audio: {
        music: typeof a.music === "boolean" ? a.music : DEFAULT_AUDIO.music,
        sfx: typeof a.sfx === "boolean" ? a.sfx : DEFAULT_AUDIO.sfx,
        combatSfx: typeof a.combatSfx === "boolean" ? a.combatSfx : DEFAULT_AUDIO.combatSfx,
        masterVolume:
          typeof a.masterVolume === "number" && Number.isFinite(a.masterVolume)
            ? Math.max(0, Math.min(100, Math.round(a.masterVolume)))
            : DEFAULT_AUDIO.masterVolume,
      },
    };
  } catch {
    return null;
  }
}

function persist(cfg: GraphicsConfig) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch { /* ignore quota/private mode */ }
}

export function initGraphics(): GraphicsConfig {
  if (typeof window === "undefined") return current;
  if (initialized) {
    applyDomAttributes();
    return current;
  }
  initialized = true;
  const stored = parseStored(window.localStorage.getItem(STORAGE_KEY));
  if (stored) {
    current = stored;
  } else {
    const detected = detectSafeInitialQuality();
    current = {
      ...DEFAULT_GRAPHICS,
      quality: detected.quality,
      dataSaver: detected.dataSaver,
      audio: { ...DEFAULT_AUDIO },
    };
  }
  backgrounded = document.visibilityState === "hidden";
  applyDomAttributes();
  document.addEventListener("visibilitychange", () => {
    backgrounded = document.visibilityState === "hidden";
    applyDomAttributes();
    emit();
  });
  emit();
  return current;
}

export function getGraphicsConfig(): GraphicsConfig {
  if (!initialized && typeof window !== "undefined") initGraphics();
  return current;
}

export function getGraphicsCapabilities(): GraphicsCapabilities {
  return graphicsCapabilities(getGraphicsConfig());
}

export function isAppBackgrounded(): boolean {
  return backgrounded;
}

export function setGraphicsQuality(quality: GraphicsQuality, options?: { fromAuto?: boolean }): GraphicsConfig {
  const prev = getGraphicsConfig();
  // Selecting Low initially enables Data Saver unless the player already chose Data Saver manually.
  const nextDataSaver =
    quality === "low" && !prev.dataSaverManual ? true : prev.dataSaver;
  current = {
    ...prev,
    quality,
    dataSaver: nextDataSaver,
    autoOptimize: options?.fromAuto ? prev.autoOptimize : prev.autoOptimize,
  };
  persist(current);
  applyDomAttributes();
  emit();
  return current;
}

export function updateGraphicsConfig(patch: Partial<Omit<GraphicsConfig, "audio">> & { audio?: Partial<AudioSettings> }): GraphicsConfig {
  const prev = getGraphicsConfig();
  const nextQuality = patch.quality ?? prev.quality;
  const explicitSaver = typeof patch.dataSaver === "boolean";
  const dataSaverManual = explicitSaver ? true : (patch.dataSaverManual ?? prev.dataSaverManual);
  const nextDataSaver = explicitSaver
    ? patch.dataSaver!
    : patch.quality === "low" && !prev.dataSaverManual
      ? true
      : prev.dataSaver;
  const nextAudio: AudioSettings = patch.audio
    ? {
        ...prev.audio,
        ...patch.audio,
        masterVolume:
          patch.audio.masterVolume !== undefined
            ? Math.max(0, Math.min(100, Math.round(patch.audio.masterVolume)))
            : prev.audio.masterVolume,
      }
    : prev.audio;
  current = {
    ...prev,
    ...patch,
    quality: nextQuality,
    dataSaver: nextDataSaver,
    dataSaverManual,
    audio: nextAudio,
  };
  persist(current);
  applyDomAttributes();
  emit();
  return current;
}

export function resetGraphicsConfig(): GraphicsConfig {
  const detected = detectSafeInitialQuality();
  current = {
    ...DEFAULT_GRAPHICS,
    quality: detected.quality,
    dataSaver: detected.dataSaver,
    dataSaverManual: false,
    audio: { ...DEFAULT_AUDIO },
  };
  persist(current);
  applyDomAttributes();
  emit();
  return current;
}

export function subscribeGraphics(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

const getServerSnapshot = () => DEFAULT_GRAPHICS;

export function useGraphics() {
  const config = useSyncExternalStore(subscribeGraphics, getGraphicsConfig, getServerSnapshot);
  return { config, caps: graphicsCapabilities(config), backgrounded };
}