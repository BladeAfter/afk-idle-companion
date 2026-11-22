/** Central landscape-orientation handling for Telegram Mini App and mobile browsers. */
type TgOrientation = {
  isVersionAtLeast?: (v: string) => boolean;
  expand?: () => void;
  requestFullscreen?: () => void;
  lockOrientation?: () => void;
  disableVerticalSwipes?: () => void;
  isFullscreen?: boolean;
  unlockOrientation?: () => void;
};

const tgApp = () => (window as unknown as { Telegram?: { WebApp?: TgOrientation } }).Telegram?.WebApp;
const isLandscape = () => window.matchMedia("(orientation: landscape)").matches;

/** Asks the platform for fullscreen + landscape. Safe to call repeatedly; silently ignores unsupported APIs. */
export async function requestLandscape(): Promise<void> {
  if (window.location.pathname === "/") return; // Home is the vertical menu
  const tg = tgApp();
  const v8 = tg?.isVersionAtLeast?.("8.0") ?? false;
  try { tg?.expand?.(); } catch { /* unsupported */ }
  try { if (tg?.isVersionAtLeast?.("7.7")) tg.disableVerticalSwipes?.(); } catch { /* unsupported */ }
  try { if (v8 && !tg?.isFullscreen) tg?.requestFullscreen?.(); } catch { /* unsupported */ }
  if (!tg) {
    try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.(); } catch { /* needs gesture */ }
  }
  try {
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await o.lock?.("landscape");
  } catch { /* browser/Telegram refused: the rotate overlay guides the player */ }
  // Telegram can only lock the *current* orientation, so lock once we are horizontal.
  try { if (v8 && isLandscape()) tg?.lockOrientation?.(); } catch { /* unsupported */ }
}

export function startOrientationSync(): () => void {
  const onChange = () => { if (isLandscape()) void requestLandscape(); };
  const mq = window.matchMedia("(orientation: landscape)");
  mq.addEventListener("change", onChange);
  let n = 0;
  const hook = setInterval(() => { if (tgApp() || ++n > 20) { clearInterval(hook); void requestLandscape(); } }, 200);
  return () => { clearInterval(hook); mq.removeEventListener("change", onChange); };
}

/** Home is vertical: free the orientation so the phone can stand upright. */
export function releaseOrientation(): void {
  try { const tg = tgApp(); if (tg?.isVersionAtLeast?.("8.0")) tg.unlockOrientation?.(); } catch { /* unsupported */ }
  try { (screen.orientation as ScreenOrientation & { unlock?: () => void }).unlock?.(); } catch { /* unsupported */ }
}
