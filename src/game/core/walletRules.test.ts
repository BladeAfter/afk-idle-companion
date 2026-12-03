import { describe, expect, it } from "vitest";
import { depositQuote, nanoToTon, withdrawQuote, MIN_WITHDRAW_GEMS } from "./walletRules";

describe("wallet rules", () => {
  it("converts 10,000 Gems to exactly 1 TON on deposit", () => {
    expect(nanoToTon(depositQuote(10_000).tonNano)).toBe("1.00");
    expect(depositQuote(10_000).tonNano).toBe(1_000_000_000n);
  });
  it("withdraws 5,000 Gems as 0.50 gross, 0.05 fee, 0.45 net", () => {
    const q = withdrawQuote(5_000);
    expect(nanoToTon(q.grossNano)).toBe("0.50");
    expect(nanoToTon(q.feeNano)).toBe("0.05");
    expect(nanoToTon(q.netNano)).toBe("0.45");
    expect(q.eligible).toBe(true);
  });
  it("requires at least 5,000 Gems to withdraw", () => {
    expect(MIN_WITHDRAW_GEMS).toBe(5_000);
    expect(withdrawQuote(4_999).eligible).toBe(false);
  });
  it("rejects invalid amounts", () => {
    for (const g of [0, -1, 1.5, NaN]) expect(() => withdrawQuote(g)).toThrow();
  });
});