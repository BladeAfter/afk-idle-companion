import { useEffect, useSyncExternalStore } from "react";
import { readPublicSummonConfig } from "@/lib/summon.functions";
import { legacySummonConfig } from "./summonConfig";
import type { SummonConfig } from "./summonSystem";

let snapshot = legacySummonConfig();
let loading: Promise<void> | undefined;
const subscribers = new Set<() => void>();
const subscribe = (notify: () => void) => { subscribers.add(notify); return () => { subscribers.delete(notify); }; };
export const currentSummonConfig = () => snapshot;
export function publishSummonConfig(value: SummonConfig) { snapshot = value; subscribers.forEach(notify => notify()); }
export function useSummonConfig() {
  const value = useSyncExternalStore(subscribe, currentSummonConfig, () => snapshot);
  useEffect(() => { loading ??= readPublicSummonConfig().then(publishSummonConfig).catch(() => { loading = undefined; }); }, []);
  return value;
}
