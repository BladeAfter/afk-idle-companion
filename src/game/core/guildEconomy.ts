export const GUILD_CREATION_COST = 30_000;
export const GUILD_DONATION_LIMIT = 3;
export const GUILD_SHOP_LIMIT = 2;
export const GUILD_NOTICE_LIMIT = 120;

export const GUILD_DONATIONS = [
  { id: "gold-small", currency: "gold", cost: 25_000, coins: 20 },
  { id: "gold-large", currency: "gold", cost: 100_000, coins: 60 },
  { id: "gems", currency: "diamonds", cost: 250, coins: 100 },
] as const;

export const GUILD_OFFERS = [
  { id: "boots-sr-1", coins: 80 },
  { id: "armor-ssr-1", coins: 180 },
  { id: "sword-ur-1", coins: 360 },
] as const;

export type GuildTransaction = {
  requestId: string;
  guildId: string;
  kind: "donation" | "purchase";
  itemId: string;
  coins: number;
  at: string;
};

export type GuildEconomy = {
  coins: number;
  contribution: Record<string, number>;
  history: GuildTransaction[];
};

export function emptyGuildEconomy(): GuildEconomy {
  return { coins: 0, contribution: {}, history: [] };
}

export const guildDay = () => new Date().toISOString().slice(0, 10);

export function guildDailyUsage(economy: GuildEconomy, kind: GuildTransaction["kind"], day: string, itemId?: string) {
  return economy.history.filter((entry) =>
    entry.kind === kind && entry.at.startsWith(day) && (itemId === undefined || entry.itemId === itemId),
  ).length;
}

export const canEditGuildNotice = (role: string | null | undefined) => role === "leader" || role === "deputy";
