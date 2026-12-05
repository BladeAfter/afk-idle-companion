import { hasAmbassadorHashtag } from "./ambassador-policy";

/** Only a fresh official private-chat response is accepted, never initData profile fields. */
export async function checkAmbassadorName(token: string, userId: number, request: typeof fetch = fetch): Promise<"eligible" | "missing" | "unavailable"> {
  try {
    const response = await request(`https://api.telegram.org/bot${token}/getChat`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: userId }), cache: "no-store", redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return "unavailable";
    const body = await response.json() as { ok?: boolean; result?: { id?: number; type?: string; first_name?: string; last_name?: string } };
    const chat = body.result;
    if (!body.ok || chat?.id !== userId || chat.type !== "private" || typeof chat.first_name !== "string" || (chat.last_name !== undefined && typeof chat.last_name !== "string")) return "unavailable";
    return hasAmbassadorHashtag(chat.first_name, chat.last_name ?? "") ? "eligible" : "missing";
  } catch { return "unavailable"; } // Do not log a fetch error containing the private bot URL.
}