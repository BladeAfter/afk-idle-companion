/** Central landscape-orientation handling for Telegram Mini App and mobile browsers. */
import {battleLayout} from './battleLayout';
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
const isLandscape = () => window.matchMedia("(orientation: landscape)").matches;
const supportsTelegramFullscreen = (tg: TgOrientation) =>
  typeof tg.requestFullscreen === "function" && (tg.isVersionAtLeast?.("8.0") ?? true);

/** Asks the platform for fullscreen + landscape. Safe to call repeatedly; silently ignores unsupported APIs. */
export async function requestLandscape(userInitiated = false): Promise<void> {
  const tg = tgApp();
  enterFullscreen(userInitiated);
  if (window.location.pathname === "/" || battleLayout()==='portrait') {releaseOrientation();return;}
  const v8 = tg?.isVersionAtLeast?.("8.0") ?? false;
  if (!tg && userInitiated) {
    try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.(); } catch { /* browser refused */ }
  }
  try {
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await o.lock?.("landscape");
  } catch { /* browser/Telegram refused: the rotate overlay guides the player */ }
  // Telegram can only lock the *current* orientation, so lock once we are horizontal.
  try { if (v8 && isLandscape()) tg?.lockOrientation?.(); } catch { /* unsupported */ }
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
  const onChange = () => { if (isLandscape()) void requestLandscape(); };
  const mq = window.matchMedia("(orientation: landscape)");
  mq.addEventListener("change", onChange);
  let n = 0;
  const hook = setInterval(() => {
    if (tgApp() || ++n > 20) {
      clearInterval(hook);
      enterFullscreen();
      void requestLandscape();
    }
  }, 100);
  return () => { clearInterval(hook); mq.removeEventListener("change", onChange); };
}

/** Home is vertical: free the orientation so the phone can stand upright. */
export function releaseOrientation(): void {
  try { const tg = tgApp(); if (tg?.isVersionAtLeast?.("8.0")) tg.unlockOrientation?.(); } catch { /* unsupported */ }
  try { (screen.orientation as ScreenOrientation & { unlock?: () => void }).unlock?.(); } catch { /* unsupported */ }
}
