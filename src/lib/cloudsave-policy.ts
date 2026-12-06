import { emptyGuildEconomy, type GuildEconomy } from "@/game/core/guildEconomy";

/** Star ascension is authoritative only through the atomic server RPC, never a general save write. */
import { preserveServerEconomy } from "./economy-policy";

const num = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) ? v : 0);
/** Wallet credits/debits are applied server-side and tracked in walletNet; a stale client save keeps them instead of erasing them. */
export function reconcileWallet(incoming: Record<string, unknown>, current: Record<string, unknown>) {
  const shift = num(current["walletNet"]) - num(incoming["walletNet"]);
  const out: Record<string, unknown> = { ...incoming, walletNet: num(current["walletNet"]) };
  if (typeof incoming["diamonds"] === "number") out["diamonds"] = Math.max(0, num(incoming["diamonds"]) + shift);
  return out;
}
export function preserveServerAscension(incoming: Record<string, unknown>, current: Record<string, unknown>): Record<string, unknown> {
  const guildEconomy = (current["guildEconomy"] as GuildEconomy | undefined) ?? emptyGuildEconomy();
  return preserveServerEconomy({
    ...reconcileWallet(incoming, current),
    guildEconomy,
    languagePreference: current["languagePreference"] ?? null,
    virtualCurrencyHistory: current["virtualCurrencyHistory"] ?? [],
    starAscend: current["starAscend"] ?? {},
    calculatedStats: current["calculatedStats"] ?? {},
    ascensionHistory: current["ascensionHistory"] ?? [],
    resonance: current["resonance"] ?? { heroIds: [], teamIds: [] },
    marketHistory: current["marketHistory"] ?? [],
    vip: current["vip"] ?? 0,
    vipExp: current["vipExp"] ?? 0,
    vipClaimedGifts: current["vipClaimedGifts"] ?? [],
  }, current);
}
