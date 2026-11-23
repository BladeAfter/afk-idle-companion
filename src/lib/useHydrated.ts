import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
/** False during SSR and the first hydration render, true immediately afterwards. */
export function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
