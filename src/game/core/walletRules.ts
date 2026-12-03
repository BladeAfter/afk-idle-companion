/** Wallet economy (approved): 10,000 Gems = 1 TON; withdrawals min 5,000 Gems with a 10% fee. Pure + shared by UI and server. */
export const GEMS_PER_TON = 10_000;
export const NANO_PER_TON = 1_000_000_000n;
export const NANO_PER_GEM = NANO_PER_TON / BigInt(GEMS_PER_TON); // 100,000 nanoTON
export const MIN_WITHDRAW_GEMS = 5_000;
export const WITHDRAW_FEE_PERCENT = 10;
export const MAX_WALLET_GEMS = 100_000_000;

export const isWalletGems = (g: unknown): g is number =>
  typeof g === "number" && Number.isSafeInteger(g) && g > 0 && g <= MAX_WALLET_GEMS;

export function depositQuote(gems: number) {
  if (!isWalletGems(gems)) throw new RangeError("Invalid gem amount");
  return { gems, tonNano: BigInt(gems) * NANO_PER_GEM };
}

export function withdrawQuote(gems: number) {
  if (!isWalletGems(gems)) throw new RangeError("Invalid gem amount");
  const grossNano = BigInt(gems) * NANO_PER_GEM;
  const feeNano = (grossNano * BigInt(WITHDRAW_FEE_PERCENT)) / 100n;
  return { gems, grossNano, feeNano, netNano: grossNano - feeNano, eligible: gems >= MIN_WITHDRAW_GEMS };
}

/** nanoTON → "0.45" style decimal string (up to 9 decimals, trailing zeros trimmed, min 2). */
export function nanoToTon(nano: bigint | string | number): string {
  const v = BigInt(nano);
  const whole = v / NANO_PER_TON, frac = (v % NANO_PER_TON).toString().padStart(9, "0").replace(/0+$/, "");
  return `${whole}.${frac.padEnd(2, "0")}`;
}