/** Verifies Telegram Mini App initData (HMAC-SHA256 per Telegram docs). Web Crypto only (Worker-safe). */
const enc = new TextEncoder();
async function hmac(key: Uint8Array<ArrayBuffer>, msg: string) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
}
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

export interface TgUser { id: number; first_name?: string; last_name?: string; username?: string }

export async function verifyInitData(initData: string, botToken: string, maxAgeSec = 86400 * 7): Promise<TgUser | null> {
  const p = new URLSearchParams(initData);
  const hash = p.get("hash");
  if (!hash) return null;
  p.delete("hash");
  const check = [...p.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join("\n");
  const secret = await hmac(enc.encode("WebAppData"), botToken);
  const calc = hex(await hmac(secret, check));
  if (calc.length !== hash.length) return null;
  let diff = 0; for (let i = 0; i < calc.length; i++) diff |= calc.charCodeAt(i) ^ hash.charCodeAt(i);
  if (diff !== 0) return null;
  const authDate = Number(p.get("auth_date") ?? 0);
  if (!authDate || Date.now() / 1000 - authDate > maxAgeSec) return null;
  try { const u = JSON.parse(p.get("user") ?? "null"); return u && typeof u.id === "number" ? u : null; } catch { return null; }
}
export const displayName = (u: TgUser) => [u.first_name, u.last_name].filter(Boolean).join(" ") || u.username || `Player ${u.id}`;
