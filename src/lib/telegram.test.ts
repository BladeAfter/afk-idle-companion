import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { verifyInitData } from "./telegram.server";

function sign(params: Record<string, string>, token: string) {
  const check = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const hash = createHmac("sha256", secret).update(check).digest("hex");
  return new URLSearchParams({ ...params, hash }).toString();
}
const user = JSON.stringify({ id: 42, first_name: "Ana" });
const now = String(Math.floor(Date.now() / 1000));

describe("telegram login", () => {
  it("accepts data signed with the bot token", async () => {
    expect((await verifyInitData(sign({ auth_date: now, user }, "1:abc"), "1:abc"))?.id).toBe(42);
  });
  it("rejects data signed with another token", async () => {
    expect(await verifyInitData(sign({ auth_date: now, user }, "1:other"), "1:abc")).toBeNull();
  });
});
