/**
 * Global viewport manager: one source of truth for the real usable area (Telegram Mini App or browser).
 * Publishes --app-width/--app-height, --safe-X and --tg-content-X and data-orientation on <html>;
 * components can also subscribe through useViewport(). Updates are rAF-batched to avoid layout jumps.
 */
import { useSyncExternalStore } from "react";

type Inset = { top: number; bottom: number; left: number; right: number };
type TelegramEvent = { error?: string; isStateStable?: boolean };
type TgViewport = {
  viewportHeight?: number;
  viewportStableHeight?: number;
  isFullscreen?: boolean;
  isVersionAtLeast?: (v: string) => boolean;
  requestFullscreen?: () => void;
  safeAreaInset?: Inset;
  contentSafeAreaInset?: Inset;
  onEvent?: (e: string, cb: (payload?: TelegramEvent) => void) => void;
  offEvent?: (e: string, cb: (payload?: TelegramEvent) => void) => void;
};
export type ViewportState = {
  width: number;
  height: number;
  landscape: boolean;
  safe: Inset;
  content: Inset;
  fullscreen: boolean;
  fullscreenSupported: boolean;
  fullscreenError: string | null;
  telegram: boolean;
  contentInsetsKnown: boolean;
};

const ZERO: Inset = { top: 0, bottom: 0, left: 0, right: 0 };
let state: ViewportState = {
  width: 0,
  height: 0,
  landscape: true,
  safe: ZERO,
  content: ZERO,
  fullscreen: false,
  fullscreenSupported: false,
  fullscreenError: null,
  telegram: false,
  contentInsetsKnown: false,
};
const listeners = new Set<() => void>();
const tg = () => (window as unknown as { Telegram?: { WebApp?: TgViewport } }).Telegram?.WebApp;

function measure(): ViewportState {
  const t = tg();
  const vv = window.visualViewport;
  const width = Math.round(vv?.width ?? window.innerWidth);
  // Live height (not "stable"): stable lags during expand/rotation and caused the stage to overflow.
  const browserH = vv?.height ?? window.innerHeight;
  const tgH = t?.viewportHeight && t.viewportHeight > 0 ? t.viewportHeight : (t?.viewportStableHeight && t.viewportStableHeight > 0 ? t.viewportStableHeight : 0);
  const height = Math.round(tgH ? Math.min(tgH, browserH) : browserH);
  const telegramFullscreen = !!t && (t.isVersionAtLeast?.("8.0") ?? typeof t.requestFullscreen === "function") && typeof t.requestFullscreen === "function";
  const mobileBrowser = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  const nativeFullscreen = mobileBrowser && typeof document.documentElement.requestFullscreen === "function";
  const fullscreen = !!t?.isFullscreen || !!document.fullscreenElement;
  return {
    width,
    height,
    landscape: width >= height,
    safe: { ...ZERO, ...t?.safeAreaInset },
    content: { ...ZERO, ...t?.contentSafeAreaInset },
    fullscreen,
    fullscreenSupported: telegramFullscreen || nativeFullscreen,
    fullscreenError: fullscreen ? null : state.fullscreenError,
    telegram: !!t,
    contentInsetsKnown: !!t?.contentSafeAreaInset,
  };
}

let raf = 0;
function publish(next: ViewportState) {
  const changed = JSON.stringify(next) !== JSON.stringify(state);
  state = next;
  if (changed) listeners.forEach((listener) => listener());
}
function apply() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    const next = measure();
    const s = document.documentElement.style;
    s.setProperty("--app-width", `${next.width}px`);
    s.setProperty("--app-height", `${next.height}px`);
    for (const k of ["top", "bottom", "left", "right"] as const) {
      s.setProperty(`--safe-${k}`, `max(env(safe-area-inset-${k}), ${next.safe[k]}px)`);
      s.setProperty(`--tg-content-${k}`, `${next.content[k]}px`);
    }
    document.documentElement.dataset["orientation"] = next.landscape ? "landscape" : "portrait";
    document.documentElement.dataset["fullscreen"] = String(next.fullscreen);
    document.documentElement.dataset["telegram"] = String(next.telegram);
    document.documentElement.dataset["contentInsets"] = String(next.contentInsetsKnown);
    publish(next);
  });
}

export function startViewportSync(): () => void {
  apply();
  const events = ["viewportChanged", "safeAreaChanged", "contentSafeAreaChanged", "fullscreenChanged", "activated", "deactivated"];
  const onFullscreenFailed = (payload?: TelegramEvent) => {
    publish({ ...state, fullscreenError: payload?.error ?? "UNKNOWN" });
    apply();
  };
  let tgRef: TgViewport | undefined;
  const hook = setInterval(() => {
    tgRef = tg();
    if (tgRef) {
      clearInterval(hook);
      events.forEach((event) => tgRef?.onEvent?.(event, apply));
      tgRef.onEvent?.("fullscreenFailed", onFullscreenFailed);
      apply();
    }
  }, 100);
  const ro = new ResizeObserver(apply);
  ro.observe(document.documentElement);
  window.addEventListener("resize", apply);
  window.visualViewport?.addEventListener("resize", apply);
  document.addEventListener("fullscreenchange", apply);
  const mq = window.matchMedia("(orientation: landscape)");
  mq.addEventListener("change", apply);
  const onVis = () => { if (document.visibilityState === "visible") apply(); };
  document.addEventListener("visibilitychange", onVis);
  return () => {
    clearInterval(hook);
    ro.disconnect();
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", apply);
    window.visualViewport?.removeEventListener("resize", apply);
    document.removeEventListener("fullscreenchange", apply);
    mq.removeEventListener("change", apply);
    document.removeEventListener("visibilitychange", onVis);
    events.forEach((event) => tgRef?.offEvent?.(event, apply));
    tgRef?.offEvent?.("fullscreenFailed", onFullscreenFailed);
  };
}

const SSR_STATE = state;
export function useViewport(): ViewportState {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, () => state, () => SSR_STATE);
}
