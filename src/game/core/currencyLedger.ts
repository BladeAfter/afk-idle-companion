import { isVirtualBalance } from "./economyReference";

export type CurrencyEntry = {
  id: string;
  at: string;
  currency: "gold" | "gems";
  before: number;
  after: number;
  delta: number;
  source: "save_snapshot";
};
export const CURRENCY_HISTORY_LIMIT = 200;

/** Server-side invariant/audit boundary. Does not award, exchange, subtract or convert resources. */
export function journalCurrencySnapshot(
  current: Record<string, unknown>,
  next: Record<string, unknown>,
  id: string,
  at: string,
): Record<string, unknown> {
  const history = Array.isArray(current["virtualCurrencyHistory"])
    ? (current["virtualCurrencyHistory"] as CurrencyEntry[])
    : [];
  const entries: CurrencyEntry[] = [];
  for (const [field, currency] of [
    ["gold", "gold"],
    ["diamonds", "gems"],
  ] as const) {
    if (next[field] === undefined) continue;
    const after = next[field],
      before = current[field] ?? 0;
    if (!isVirtualBalance(after) || !isVirtualBalance(before))
      throw new Error("Invalid virtual balance");
    if (after !== before)
      entries.push({
        id: `${id}:${currency}`,
        at,
        currency,
        before,
        after,
        delta: after - before,
        source: "save_snapshot",
      });
  }
  return {
    ...next,
    virtualCurrencyHistory: [...history, ...entries].slice(-CURRENCY_HISTORY_LIMIT),
  };
}
