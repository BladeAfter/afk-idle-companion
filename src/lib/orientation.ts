/** Central portrait-orientation handling for Telegram Mini App and mobile browsers. */
type TgOrientation = {
  isVersionAtLeast?: (v: string) => boolean;
  expand?: () => void;
  ready?: () => void;
  requestFullscreen?: () => void;
  lockOrientation?: () => void;
  disableVerticalSwipes?: () => void;
  isFullscreen?: boolean;
  unlockOrientation?: () => void;
  setHeaderColor?: (color: "bg" | "secondary_bg") => void;
};

const tgApp = () => (window as unknown as { Telegram?: { WebApp?: TgOrientation } }).Telegram?.WebApp;
const isPortrait = () => window.matchMedia("(orientation: portrait)").matches;
const supportsTelegramFullscreen = (tg: TgOrientation) =>
  typeof tg.requestFullscreen === "function" && (tg.isVersionAtLeast?.("8.0") ?? true);

/** Asks the platform for fullscreen + portrait. Safe to call repeatedly; silently ignores unsupported APIs. */
export async function requestPortrait(userInitiated = false): Promise<void> {
  const tg = tgApp();
  enterFullscreen(userInitiated);
  const v8 = tg?.isVersionAtLeast?.("8.0") ?? false;
  if (!tg && userInitiated) {
    try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.(); } catch { /* browser refused */ }
  }
  try {
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await o.lock?.("portrait");
  } catch { /* browser/Telegram refused: the vertical stage still renders upright */ }
  // Telegram locks the current orientation, so lock once upright.
  try { if (v8 && isPortrait()) tg?.lockOrientation?.(); } catch { /* unsupported */ }
}

let fsAsked = false;
/** ready + expand always; a real user gesture always retries fullscreen after an automatic failure. */
export function enterFullscreen(userInitiated = false): void {
  const tg = tgApp();
  if (!tg) return;
  try { tg.ready?.(); } catch { /* unsupported */ }
  try { tg.expand?.(); } catch { /* unsupported */ }
  try { tg.setHeaderColor?.("bg"); } catch { /* older Telegram */ }
  try { if (tg.isVersionAtLeast?.("7.7")) tg.disableVerticalSwipes?.(); } catch { /* unsupported */ }
  if (tg.isFullscreen || (!userInitiated && fsAsked) || !supportsTelegramFullscreen(tg)) return;
  try {
    fsAsked = true;
    tg.requestFullscreen?.();
  } catch {
    // Some Android versions reject calls made before a touch. Do not consume the retry.
    fsAsked = false;
  }
}

export function startOrientationSync(): () => void {
  const onChange = () => { if (isPortrait()) void requestPortrait(); };
  const mq = window.matchMedia("(orientation: portrait)");
  mq.addEventListener("change", onChange);
  let n = 0;
  const hook = setInterval(() => {
    if (tgApp() || ++n > 20) {
      clearInterval(hook);
      enterFullscreen();
      void requestPortrait();
    }
  }, 100);
  return () => { clearInterval(hook); mq.removeEventListener("change", onChange); };
}

/** Releases any platform orientation lock when needed. */
export function releaseOrientation(): void {
  try { const tg = tgApp(); if (tg?.isVersionAtLeast?.("8.0")) tg.unlockOrientation?.(); } catch { /* unsupported */ }
  try { (screen.orientation as ScreenOrientation & { unlock?: () => void }).unlock?.(); } catch { /* unsupported */ }
}
