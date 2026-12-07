/** Client lifetime only. The server still verifies initData; no client ID authorizes access. */
let session: string | null = null;
let revision = 0;
const listeners = new Set<() => void>();
export const currentTelegramSession = () => typeof window === "undefined" ? "" : window.Telegram?.WebApp?.initData ?? "";
export const telegramSessionRevision = () => revision;
export const onTelegramSessionChange = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export function syncTelegramSession() {
  const next = currentTelegramSession();
  if (session === next) return false;
  session = next;
  revision += 1;
  for (const fn of listeners) fn();
  return true;
}
export class TelegramSessionChanged extends Error {
  constructor() { super("Invalid Telegram session"); this.name = "TelegramSessionChanged"; }
}
export function assertTelegramSession(expected: string, expectedRevision?: number) {
  if (currentTelegramSession() !== expected || (expectedRevision !== undefined && expectedRevision !== revision)) throw new TelegramSessionChanged();
}
export function watchTelegramSession() {
  const check = () => { syncTelegramSession(); };
  check();
  const timer = window.setInterval(check, 200);
  window.addEventListener("focus", check);
  document.addEventListener("visibilitychange", check);
  return () => { window.clearInterval(timer); window.removeEventListener("focus", check); document.removeEventListener("visibilitychange", check); };
}