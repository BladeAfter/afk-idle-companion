import { describe, expect, it } from "vitest";
import { Address } from "@ton/core";
import manifest from "../../public/tonconnect-manifest.json";
import { GAME_HOT_WALLET_ADDRESS, TON_APP_URL, TON_CONNECT_ICON_URL, TON_CONNECT_MANIFEST_URL } from "./ton";
import { buildReferralLink } from "./referral.functions";

describe("TON Connect configuration", () => {
  it("uses the Idle Multiverse domain for manifest and icon URLs", () => {
    expect(TON_CONNECT_MANIFEST_URL).toBe("https://idle-multiverse.lovable.app/tonconnect-manifest.json");
    expect(manifest.url).toBe(TON_APP_URL);
    expect(manifest.name).toBe("Idle Multiverse");
    expect(manifest.iconUrl).toBe(TON_CONNECT_ICON_URL);
  });

  it("stores the valid mainnet non-bounceable game hot wallet address", () => {
    expect(GAME_HOT_WALLET_ADDRESS).toBe("UQAGe-kEE3bzQ81G8iupOJ4q4l4Xt_cx-mq1IRPUBLodLfwH");
    const parsed = Address.parseFriendly(GAME_HOT_WALLET_ADDRESS);
    expect(parsed.isTestOnly).toBe(false);
    expect(parsed.isBounceable).toBe(false);
    expect(parsed.address.toString({ bounceable: false, testOnly: false })).toBe(GAME_HOT_WALLET_ADDRESS);
  });
});

describe("buildReferralLink", () => {
  it("builds a Telegram Mini App startapp link for a valid bot and code", () => {
    expect(buildReferralLink("@IdleMultiverseBot", "ab12cd")).toBe("https://t.me/IdleMultiverseBot?startapp=AB12CD");
    expect(buildReferralLink("IdleMultiverseBot", "XYZ789")).toBe("https://t.me/IdleMultiverseBot?startapp=XYZ789");
  });

  it("returns null when bot or code is missing or malformed", () => {
    expect(buildReferralLink(null, "ABC123")).toBeNull();
    expect(buildReferralLink("IdleMultiverseBot", "SHORT")).toBeNull();
  });
});