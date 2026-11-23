/**
 * Global viewport manager: one source of truth for the real usable area (Telegram Mini App or browser).
 * Publishes --app-width/--app-height, --safe-X and --tg-content-X and data-orientation on <html>;
 * components can also subscribe through useViewport(). Updates are rAF-batched to avoid layout jumps.
 */
import { useSyncExternalStore } from "react";

type Inset = { top: number; bottom: number; left: number; right: number };
type TgViewport = {
  viewportHeight?: number;
  viewportStableHeight?: number;
  isFullscreen?: boolean;
  safeAreaInset?: Inset;
  contentSafeAreaInset?: Inset;
  onEvent?: (e: string, cb: () => void) => void;
  offEvent?: (e: string, cb: () => void) => void;
};
export type ViewportState = { width: number; height: number; landscape: boolean; safe: Inset; content: Inset; fullscreen: boolean };

const ZERO: Inset = { top: 0, bottom: 0, left: 0, right: 0 };
let state: ViewportState = { width: 0, height: 0, landscape: true, safe: ZERO, content: ZERO, fullscreen: false };
const listeners = new Set<() => void>();
const tg = () => (window as unknown as { Telegram?: { WebApp?: TgViewport } }).Telegram?.WebApp;

function measure(): ViewportState {
  const t = tg();
  const vv = window.visualViewport;
  const width = Math.round(vv?.width ?? window.innerWidth);
  // Live height (not "stable"): stable lags during expand/rotation and caused the stage to overflow.
  const browserH = vv?.height ?? window.innerHeight;
  const tgH = t?.viewportHeight && t.viewportHeight > 0 ? t.viewportHeight : 0;
  const height = Math.round(tgH ? Math.min(tgH, browserH) : browserH);
  return { width, height, landscape: width >= height, safe: { ...ZERO, ...t?.safeAreaInset }, content: { ...ZERO, ...t?.contentSafeAreaInset }, fullscreen: !!t?.isFullscreen };
}

let raf = 0;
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
    const changed = JSON.stringify(next) !== JSON.stringify(state);
    state = next;
    if (changed) listeners.forEach((l) => l());
  });
}

export function startViewportSync(): () => void {
  apply();
  const events = ["viewportChanged", "safeAreaChanged", "contentSafeAreaChanged", "fullscreenChanged", "activated"];
  let tgRef: TgViewport | undefined;
  const hook = setInterval(() => {
    tgRef = tg();
    if (tgRef) { clearInterval(hook); events.forEach((e) => tgRef?.onEvent?.(e, apply)); apply(); }
  }, 200);
  const ro = new ResizeObserver(apply);
  ro.observe(document.documentElement);
  window.visualViewport?.addEventListener("resize", apply);
  const mq = window.matchMedia("(orientation: landscape)");
  mq.addEventListener("change", apply);
  const onVis = () => { if (document.visibilityState === "visible") apply(); };
  document.addEventListener("visibilitychange", onVis);
  return () => {
    clearInterval(hook); ro.disconnect(); cancelAnimationFrame(raf);
    window.visualViewport?.removeEventListener("resize", apply);
    mq.removeEventListener("change", apply);
    document.removeEventListener("visibilitychange", onVis);
    events.forEach((e) => tgRef?.offEvent?.(e, apply));
  };
}

const SSR_STATE = state;
export function useViewport(): ViewportState {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state, () => SSR_STATE);
}
