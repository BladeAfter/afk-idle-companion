import { describe, expect, it } from "vitest";
import {
  OFFICIAL_SOCIAL_MISSIONS,
  isValidTelegramChannelUrl,
  parseTelegramMemberStatus,
  socialClaimKey,
} from "./social-missions-policy";
import { checkTelegramMembership } from "./social-membership.server";

describe("approved social missions rules", () => {
  it("defines the three official missions at 10,000 Gold each (30,000 Gold total)", () => {
    expect(OFFICIAL_SOCIAL_MISSIONS.map((m) => [m.id, m.channelUrl, m.rewardGold])).toEqual([
      ["social_join_chat", "https://t.me/IdleMultiverseChat", 10_000],
      ["social_join_payouts", "https://t.me/IdleMultiversePayouts", 10_000],
      ["social_join_news", "https://t.me/IdleMultiverseNews", 10_000],
    ]);
    const total = OFFICIAL_SOCIAL_MISSIONS.reduce((sum, m) => sum + m.rewardGold, 0);
    expect(total).toBe(30_000);
  });

  it("accepts creator, administrator, member, and restricted only when is_member is true", () => {
    expect(parseTelegramMemberStatus({ status: "creator" })).toEqual({ ok: true, status: "creator" });
    expect(parseTelegramMemberStatus({ status: "administrator" })).toEqual({ ok: true, status: "administrator" });
    expect(parseTelegramMemberStatus({ status: "member" })).toEqual({ ok: true, status: "member" });
    expect(parseTelegramMemberStatus({ status: "restricted", is_member: true })).toEqual({ ok: true, status: "restricted" });
    expect(parseTelegramMemberStatus({ status: "restricted", is_member: false })).toEqual({ ok: false });
    expect(parseTelegramMemberStatus({ status: "left" })).toEqual({ ok: false });
    expect(parseTelegramMemberStatus({ status: "kicked" })).toEqual({ ok: false });
  });

  it("verifies membership via getChatMember and fails closed on API or identity errors", async () => {
    const mockFetch = (payload: unknown, status = 200): typeof fetch =>
      async () => new Response(JSON.stringify(payload), { status });

    expect(
      await checkTelegramMembership(
        "bot-token",
        "@IdleMultiverseChat",
        99,
        mockFetch({ ok: true, result: { status: "member", user: { id: 99 } } }),
      ),
    ).toEqual({ status: "member", memberStatus: "member" });

    expect(
      await checkTelegramMembership(
        "bot-token",
        "@IdleMultiverseChat",
        99,
        mockFetch({ ok: true, result: { status: "restricted", is_member: true, user: { id: 99 } } }),
      ),
    ).toEqual({ status: "member", memberStatus: "restricted" });

    // Wrong Telegram user ID must be rejected fail-closed.
    expect(
      await checkTelegramMembership(
        "bot-token",
        "@IdleMultiverseChat",
        99,
        mockFetch({ ok: true, result: { status: "member", user: { id: 100 } } }),
      ),
    ).toEqual({ status: "unavailable" });

    // User left or kicked is rejected as not_member.
    expect(
      await checkTelegramMembership(
        "bot-token",
        "@IdleMultiverseChat",
        99,
        mockFetch({ ok: true, result: { status: "left", user: { id: 99 } } }),
      ),
    ).toEqual({ status: "not_member" });

    // Telegram 400 user not found -> not_member; other errors -> unavailable.
    expect(
      await checkTelegramMembership(
        "bot-token",
        "@IdleMultiverseChat",
        99,
        mockFetch({ ok: false, error_code: 400, description: "Bad Request: user not found" }, 400),
      ),
    ).toEqual({ status: "not_member" });

    expect(
      await checkTelegramMembership(
        "bot-token",
        "@IdleMultiverseChat",
        99,
        mockFetch({ ok: false, error_code: 502, description: "Bad Gateway" }, 502),
      ),
    ).toEqual({ status: "unavailable" });
  });

  it("re-checks membership dynamically so leaving before claim blocks reward", async () => {
    let currentStatus = "member";
    const dynamicFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ ok: true, result: { status: currentStatus, user: { id: 7 } } }));

    expect(await checkTelegramMembership("tok", "@IdleMultiverseNews", 7, dynamicFetch)).toEqual({
      status: "member",
      memberStatus: "member",
    });
    currentStatus = "left";
    expect(await checkTelegramMembership("tok", "@IdleMultiverseNews", 7, dynamicFetch)).toEqual({
      status: "not_member",
    });
  });

  it("validates Telegram URLs and permanent claim keys", () => {
    expect(isValidTelegramChannelUrl("https://t.me/IdleMultiverseChat")).toBe(true);
    expect(isValidTelegramChannelUrl("javascript:alert(1)")).toBe(false);
    expect(socialClaimKey("social_join_chat")).toBe("special:social_join_chat");
  });
});