import { describe, expect, it } from "vitest";
import { nanoToTon, withdrawQuote } from "./walletRules";
import { tonTransferLink, withdrawalDisplayStatus } from "./withdrawal";

describe("manual TON withdrawal review", () => {
  it.each([
    [10_000, 1_000_000_000n, 100_000_000n, 900_000_000n, "0.90"],
    [25_000, 2_500_000_000n, 250_000_000n, 2_250_000_000n, "2.25"],
    [50_000, 5_000_000_000n, 500_000_000n, 4_500_000_000n, "4.50"],
    [100_000, 10_000_000_000n, 1_000_000_000n, 9_000_000_000n, "9.00"],
    [500_000, 50_000_000_000n, 5_000_000_000n, 45_000_000_000n, "45.00"],
    [1_000_000, 100_000_000_000n, 10_000_000_000n, 90_000_000_000n, "90.00"],
  ])("calculates %i diamonds with one exact 10%% fee", (gems, gross, fee, net, text) => {
    const quote = withdrawQuote(gems);
    expect(quote).toMatchObject({ grossNano: gross, feeNano: fee, netNano: net });
    expect(quote.grossNano - quote.feeNano).toBe(quote.netNano);
    expect(nanoToTon(quote.netNano)).toBe(text);
  });

  it("prefills nanograms and the request reference without confirming payment", () => {
    expect(tonTransferLink("UQabc", 900_000_000n, "IM-WD-142")).toBe("ton://transfer/UQabc?amount=900000000&text=IM-WD-142");
  });

  it("keeps legacy paid and failed statuses readable", () => {
    expect(withdrawalDisplayStatus("confirmed")).toBe("paid");
    expect(withdrawalDisplayStatus("failed")).toBe("rejected");
  });
});
