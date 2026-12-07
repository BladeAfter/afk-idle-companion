import { useSyncExternalStore } from "react";
import {
  getGraphicsConfig,
  isAppBackgrounded,
  setGraphicsQuality,
  stepDownQuality,
} from "./graphics";

export interface LivePerfStats {
  fps: number;
  latencyMs: number | null;
  bootLoadMs: number;
  transferKb: number;
  loadFailures: number;
  connectionErrors: number;
  reconnects: number;
  heaviestScreen: string;
  screenRenderMs: number;
  heaviestAsset: string;
  heaviestAssetKb: number;
}

const stats: LivePerfStats = {
  fps: 0,
  latencyMs: null,
  bootLoadMs: 0,
  transferKb: 0,
  loadFailures: 0,
  connectionErrors: 0,
  reconnects: 0,
  heaviestScreen: "/",
  screenRenderMs: 0,
  heaviestAsset: "",
  heaviestAssetKb: 0,
};

let snapshot: LivePerfStats = { ...stats };
const listeners = new Set<() => void>();
let monitorStarted = false;
let rafId = 0;
let lowFpsStreak = 0;
let lastAutoStepAt = 0;

function publish() {
  snapshot = { ...stats };
  for (const fn of listeners) fn();
}

export function getLivePerfStats(): LivePerfStats {
  return snapshot;
}

export function subscribePerfStats(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

const serverSnapshot: LivePerfStats = { ...stats };
export function useLivePerfStats(): LivePerfStats {
  return useSyncExternalStore(subscribePerfStats, getLivePerfStats, () => serverSnapshot);
}

export function recordBootLoadMs(ms: number) {
  stats.bootLoadMs = Math.max(0, Math.round(ms));
  inspectResourceTimings();
  publish();
}

export function recordLatencyMs(ms: number) {
  const clamped = Math.max(0, Math.round(ms));
  stats.latencyMs = stats.latencyMs === null ? clamped : Math.round(stats.latencyMs * 0.65 + clamped * 0.35);
  publish();
}

export function recordLoadFailure() {
  stats.loadFailures += 1;
  publish();
}

export function recordConnectionError() {
  stats.connectionErrors += 1;
  publish();
}

export function recordReconnect() {
  stats.reconnects += 1;
  publish();
}

export function recordScreenRender(path: string, renderMs: number) {
  const ms = Math.max(0, Math.round(renderMs));
  if (ms >= stats.screenRenderMs) {
    stats.heaviestScreen = path.slice(0, 64) || "/";
    stats.screenRenderMs = ms;
    publish();
  }
}

export function inspectResourceTimings() {
  if (typeof performance === "undefined" || typeof performance.getEntriesByType !== "function") return;
  const entries = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
  let totalBytes = 0;
  let maxBytes = stats.heaviestAssetKb * 1024;
  let maxName = stats.heaviestAsset;
  for (const e of entries) {
    const bytes = e.transferSize > 0 ? e.transferSize : e.encodedBodySize;
    if (bytes > 0) {
      totalBytes += bytes;
      if (bytes > maxBytes) {
        maxBytes = bytes;
        const tail = e.name.split("/").pop()?.split("?")[0] ?? e.name;
        maxName = tail.slice(0, 120);
      }
    }
  }
  stats.transferKb = Math.round(totalBytes / 1024);
  stats.heaviestAsset = maxName;
  stats.heaviestAssetKb = Math.round(maxBytes / 1024);
}

/** Starts a lightweight FPS & adaptive downgrade loop; automatically pauses when backgrounded. */
export function startPerformanceMonitor(): () => void {
  if (typeof window === "undefined" || monitorStarted) return () => {};
  monitorStarted = true;
  let frames = 0;
  let windowStart = performance.now();

  const tick = (now: number) => {
    if (!monitorStarted) return;
    rafId = requestAnimationFrame(tick);
    if (isAppBackgrounded()) {
      frames = 0;
      windowStart = now;
      return;
    }
    frames += 1;
    const elapsed = now - windowStart;
    if (elapsed >= 2000) {
      const fps = Math.max(1, Math.min(120, Math.round((frames * 1000) / elapsed)));
      frames = 0;
      windowStart = now;
      stats.fps = fps;
      inspectResourceTimings();
      publish();

      // Adaptive downgrade only when autoOptimize is enabled; 45s cooldown prevents thrashing.
      const cfg = getGraphicsConfig();
      const floor = cfg.quality === "high" || cfg.quality === "ultra" ? 24 : 18;
      if (cfg.autoOptimize && cfg.quality !== "low" && fps < floor) {
        lowFpsStreak += 1;
        if (lowFpsStreak >= 4 && now - lastAutoStepAt >= 45_000) {
          lowFpsStreak = 0;
          lastAutoStepAt = now;
          setGraphicsQuality(stepDownQuality(cfg.quality), { fromAuto: true });
        }
      } else {
        lowFpsStreak = 0;
      }
    }
  };
  rafId = requestAnimationFrame(tick);
  return () => {
    monitorStarted = false;
    cancelAnimationFrame(rafId);
  };
}