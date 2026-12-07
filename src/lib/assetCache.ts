/** Persistent cache for public game art (service worker). Never stores private account data. */
const CACHE_PREFIX = "im-";

function refused(): boolean {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return true;
  if (!import.meta.env.PROD) return true;
  try { if (window.self !== window.top) return true; } catch { return true; }
  const h = window.location.hostname.toLowerCase();
  const label = h.split(".")[0] ?? "";
  if (/(\.lovable\.app|\.gpt-eng\.com|\.gptengineer\.run)$/.test(h) && /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label)) return true;
  if (/^project--.+-dev$/.test(label)) return true;
  if (/(^|\.)lovableproject(-dev)?\.com$/.test(h) || /(^|\.)beta\.lovable\.dev$/.test(h)) return true;
  if (new URLSearchParams(window.location.search).get("sw") === "off") return true;
  return false;
}

async function unregisterOurs() {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.all(regs.filter(r => r.active?.scriptURL.endsWith("/sw.js")).map(r => r.unregister()));
}

export function registerAssetCache() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (refused()) { void unregisterOurs().catch(() => {}); return; }
  void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
}

/** Approximate bytes used by cached game art. */
export async function assetCacheSize(): Promise<number | null> {
  try { const e = await navigator.storage?.estimate?.(); return e?.usage ?? null; } catch { return null; }
}

/** Deletes only cached public art; server progress is untouched. */
export async function clearAssetCache() {
  if (typeof caches === "undefined") return;
  const names = await caches.keys();
  await Promise.all(names.filter(n => n.startsWith(CACHE_PREFIX)).map(n => caches.delete(n)));
}
