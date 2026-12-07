/** Server-only helpers for Telegram Stars promotional packs. */
export async function webhookSecret(token: string) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`promo-webhook:${token}`)));
  return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 48);
}

export async function botCall<T>(token: string, method: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = (await res.json()) as { ok: boolean; result?: T; description?: string };
  if (!json.ok) { console.error("telegram", method, json.description); throw new Error("promo.telegram_failed"); }
  return json.result as T;
}
