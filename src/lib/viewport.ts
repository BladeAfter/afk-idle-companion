type TgViewport = {
  viewportStableHeight?: number;
  safeAreaInset?: { top: number; bottom: number; left: number; right: number };
  contentSafeAreaInset?: { top: number; bottom: number; left: number; right: number };
  onEvent?: (e: string, cb: () => void) => void;
  offEvent?: (e: string, cb: () => void) => void;
};

/** Publishes --app-height and --safe-top/--safe-bottom for every game screen (Telegram or browser). */
export function startViewportSync(): () => void {
  const root = document.documentElement;
  const apply = () => {
    const tg = (window as unknown as { Telegram?: { WebApp?: TgViewport } }).Telegram?.WebApp;
    const h = tg?.viewportStableHeight || window.visualViewport?.height || window.innerHeight;
    root.style.setProperty("--app-height", `${Math.round(h)}px`);
    const top = (tg?.safeAreaInset?.top ?? 0) + (tg?.contentSafeAreaInset?.top ?? 0);
    const bottom = (tg?.safeAreaInset?.bottom ?? 0) + (tg?.contentSafeAreaInset?.bottom ?? 0);
    root.style.setProperty("--safe-top", `max(env(safe-area-inset-top), ${top}px)`);
    root.style.setProperty("--safe-bottom", `max(env(safe-area-inset-bottom), ${bottom}px)`);
  };
  apply();
  const events = ["viewportChanged", "safeAreaChanged", "contentSafeAreaChanged"];
  let tgRef: TgViewport | undefined;
  const hook = setInterval(() => {
    tgRef = (window as unknown as { Telegram?: { WebApp?: TgViewport } }).Telegram?.WebApp;
    if (tgRef) { clearInterval(hook); events.forEach((e) => tgRef?.onEvent?.(e, apply)); apply(); }
  }, 200);
  window.addEventListener("resize", apply);
  window.visualViewport?.addEventListener("resize", apply);
  return () => {
    clearInterval(hook);
    window.removeEventListener("resize", apply);
    window.visualViewport?.removeEventListener("resize", apply);
    events.forEach((e) => tgRef?.offEvent?.(e, apply));
  };
}
