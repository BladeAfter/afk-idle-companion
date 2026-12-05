import { describe, expect, it } from "vitest";
import { AMBASSADOR_GOLD, ambassadorClaimId, hasAmbassadorHashtag } from "./ambassador-policy";
import { checkAmbassadorName } from "./ambassador-name.server";

describe("approved ambassador mission rules", () => {
  it("grants exactly 2,000 gold", () => { expect(AMBASSADOR_GOLD).toBe(2000); });
  it("accepts case variations in first or last name, never username", () => {
    expect(hasAmbassadorHashtag("Allan #IDLEMULTIVERSE")).toBe(true);
    expect(hasAmbassadorHashtag("Allan", "#idlemultiverse")).toBe(true);
    expect(hasAmbassadorHashtag("Allan", "IdleMultiverse")).toBe(false);
  });
  it("renews in the existing UTC daily period", () => {
    expect(ambassadorClaimId(new Date("2026-12-05T23:59:59Z"))).toBe("daily:2026-12-05:daily-ambassador");
    expect(ambassadorClaimId(new Date("2026-12-06T00:00:00Z"))).toBe("daily:2026-12-06:daily-ambassador");
  });
  it("rejects unconfirmed profiles and wrong identities", async () => {
    const request = (payload: unknown): typeof fetch => async () => new Response(JSON.stringify(payload));
    expect(await checkAmbassadorName("test-only", 42, request({ ok: false }))).toBe("unavailable");
    expect(await checkAmbassadorName("test-only", 42, request({ ok: true, result: { id: 43, type: "private", first_name: "#IdleMultiverse" } }))).toBe("unavailable");
    expect(await checkAmbassadorName("test-only", 42, request({ ok: true, result: { id: 42, type: "private", first_name: "Allan", last_name: "#IdleMultiverse" } }))).toBe("eligible");
  });
  it("fetches again after a name change, and blocks claim if hashtag was removed", async () => {
    let name = "Allan";
    const request: typeof fetch = async () => new Response(JSON.stringify({ ok: true, result: { id: 42, type: "private", first_name: name } }));
    expect(await checkAmbassadorName("test-only", 42, request)).toBe("missing");
    name = "Allan #IdleMultiverse";
    expect(await checkAmbassadorName("test-only", 42, request)).toBe("eligible");
    name = "Allan";
    expect(await checkAmbassadorName("test-only", 42, request)).toBe("missing");
  });
});