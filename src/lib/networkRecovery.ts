import { useSyncExternalStore } from "react";
import { recordConnectionError, recordLatencyMs, recordReconnect } from "./performanceMonitor";

export type ConnectionState = "online" | "slow" | "reconnecting" | "offline";

export interface NetworkStatus {
  state: ConnectionState;
  pendingActions: number;
  retryAttempt: number;
  lastError: string | null;
}

let status: NetworkStatus = { state: "online", pendingActions: 0, retryAttempt: 0, lastError: null };
const listeners = new Set<() => void>();
let wired = false;

function setStatus(patch: Partial<NetworkStatus>) {
  status = { ...status, ...patch };
  for (const fn of listeners) fn();
}

export function getNetworkStatus(): NetworkStatus {
  return status;
}

export function useNetworkStatus(): NetworkStatus {
  return useSyncExternalStore(
    (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
    getNetworkStatus,
    () => status,
  );
}

export function startNetworkRecovery(): () => void {
  if (typeof window === "undefined" || wired) return () => {};
  wired = true;
  if (!navigator.onLine) setStatus({ state: "offline" });
  const onOffline = () => {
    recordConnectionError();
    setStatus({ state: "offline" });
  };
  const onOnline = () => {
    if (status.state === "offline" || status.state === "reconnecting") recordReconnect();
    setStatus({ state: "online", retryAttempt: 0, lastError: null });
  };
  window.addEventListener("offline", onOffline);
  window.addEventListener("online", onOnline);
  return () => {
    wired = false;
    window.removeEventListener("offline", onOffline);
    window.removeEventListener("online", onOnline);
  };
}

/**
 * Executes an essential server action with progressive retry backoff, latency measurement,
 * and honest confirmation state (never marks an action succeeded without server response).
 */
export async function runWithRecovery<T>(
  task: () => Promise<T>,
  options?: { maxAttempts?: number; baseDelayMs?: number },
): Promise<T> {
  const maxAttempts = options?.maxAttempts ?? 3;
  const baseDelayMs = options?.baseDelayMs ?? 1200;
  setStatus({ pendingActions: status.pendingActions + 1 });
  let lastErr: unknown;
  try {
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const start = typeof performance !== "undefined" ? performance.now() : Date.now();
      try {
        const result = await task();
        const elapsed = (typeof performance !== "undefined" ? performance.now() : Date.now()) - start;
        recordLatencyMs(elapsed);
        if (attempt > 1) recordReconnect();
        setStatus({ state: elapsed > 2500 ? "slow" : "online", retryAttempt: 0, lastError: null });
        return result;
      } catch (err) {
        lastErr = err;
        recordConnectionError();
        if (attempt < maxAttempts) {
          setStatus({
            state: typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "reconnecting",
            retryAttempt: attempt,
            lastError: err instanceof Error ? err.message : null,
          });
          const delay = Math.min(15_000, baseDelayMs * 2 ** (attempt - 1));
          await new Promise((r) => setTimeout(r, delay));
        }
      }
    }
    setStatus({
      state: typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "slow",
      lastError: lastErr instanceof Error ? lastErr.message : "network",
    });
    throw lastErr;
  } finally {
    setStatus({ pendingActions: Math.max(0, status.pendingActions - 1) });
  }
}