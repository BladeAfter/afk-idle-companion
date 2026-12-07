import { parseTelegramMemberStatus, type SocialMissionMemberStatus } from "./social-missions-policy";

export type TelegramMembershipResult =
  | { status: "member"; memberStatus: SocialMissionMemberStatus }
  | { status: "not_member" }
  | { status: "unavailable" };

interface TelegramGetChatMemberResponse {
  ok?: boolean;
  error_code?: number;
  description?: string;
  result?: { status?: unknown; is_member?: unknown; user?: { id?: unknown } };
}

/**
 * Calls official Telegram Bot API getChatMember server-side.
 * Fail-closed: network errors, non-OK bot errors, or mismatched user IDs return "unavailable".
 */
export async function checkTelegramMembership(
  token: string,
  chatId: string,
  userId: number,
  request: typeof fetch = fetch,
): Promise<TelegramMembershipResult> {
  try {
    const response = await request(`https://api.telegram.org/bot${token}/getChatMember`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, user_id: userId }),
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });

    let body: TelegramGetChatMemberResponse | null = null;
    try {
      body = (await response.json()) as TelegramGetChatMemberResponse;
    } catch {
      return { status: "unavailable" };
    }

    if (!response.ok || !body?.ok) {
      const desc = typeof body?.description === "string" ? body.description : "";
      if (body?.error_code === 400 && /user not found|PARTICIPANT_ID_INVALID/i.test(desc)) {
        return { status: "not_member" };
      }
      return { status: "unavailable" };
    }

    const member = body.result;
    if (!member || member.user?.id !== userId) {
      return { status: "unavailable" };
    }

    const parsed = parseTelegramMemberStatus(member);
    if (!parsed.ok) return { status: "not_member" };
    return { status: "member", memberStatus: parsed.status };
  } catch {
    // Never log or expose the private bot URL.
    return { status: "unavailable" };
  }
}