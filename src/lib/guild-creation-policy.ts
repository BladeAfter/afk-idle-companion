import { GUILD_CREATION_COST } from "@/game/core/guildEconomy";
import { isVirtualBalance } from "@/game/core/economyReference";

type CreationPayment = { guildId: string; paid: boolean };

export const guildCreationPayment = (save: Record<string, unknown>) =>
  save["guildCreationPayment"] as CreationPayment | undefined;

/** Called against the current server balance inside the optimistic save update. */
export function recordGuildCreationPayment(
  current: Record<string, unknown>,
  guildId: string,
  previousGuildId: string | undefined,
) {
  const payment = guildCreationPayment(current);
  if (payment?.guildId === guildId) return current;
  if (payment?.guildId !== previousGuildId) throw new Error("guild.operation_failed");

  const balance = current["diamonds"];
  const paid = isVirtualBalance(balance) && balance >= GUILD_CREATION_COST;
  return {
    ...current,
    ...(paid ? { diamonds: balance - GUILD_CREATION_COST, economyOwned: true } : {}),
    guildCreationPayment: { guildId, paid } satisfies CreationPayment,
  };
}
