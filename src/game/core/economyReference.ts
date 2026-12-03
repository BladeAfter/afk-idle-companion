/** Balance-design units only. Never a quote, exchange rate, purchase price or redeemable amount. */
export const GOLD_REFERENCE_RATE = 10_000;
export const GEM_REFERENCE_RATE = 10_000;
export type VirtualCurrency = "gold" | "gems";
export const referenceRate = (currency: VirtualCurrency) =>
  currency === "gold" ? GOLD_REFERENCE_RATE : GEM_REFERENCE_RATE;
export function isVirtualBalance(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
export function referenceValue(amount: number, currency: VirtualCurrency): number {
  if (!isVirtualBalance(amount)) throw new RangeError("Invalid virtual balance");
  return amount / referenceRate(currency);
}
