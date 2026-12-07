/**
 * Arena (Honor Points) and Guild (Guild Coins) point stores.
 * Prices, stock, VIP requirements and rotation live in the cloud table point_shop_offers;
 * this module only mirrors the rotation formula and the approved earning rules for display/tests.
 */
export type PointShopId = "arena" | "guild";
export type PointCurrency = "honor" | "guild";
export type PointRotation = "permanent" | "daily" | "weekly" | "vip";
export type PointItemKind = "potion" | "fragment" | "gear";

export interface PointShopOffer {
  id: string;
  shop: PointShopId;
  rotation: PointRotation;
  rotationGroup: string | null;
  itemKind: PointItemKind;
  itemRef: string;
  quantity: number;
  price: number;
  weeklyLimit: number;
  vipRequired: number;
  sort: number;
  active: boolean;
}

export interface PointShopOfferView extends PointShopOffer { bought: number; remaining: number; locked: boolean }
export interface PointLedgerEntry { currency: PointCurrency; source: string; delta: number; balanceAfter: number; at: string; note: string | null }
export interface PointShopView {
  guest: boolean;
  vip: number;
  balances: Record<PointCurrency, number>;
  earnedToday: Record<PointCurrency, number>;
  offers: PointShopOfferView[];
  history: PointLedgerEntry[];
  dailyResetAt: string;
  weeklyResetAt: string;
}

/** Approved earning rules. Arena: win 100 / valid loss 60, 500 a day. Guild: per-source caps, 500 a day. */
export const POINT_RULES = {
  honor: { win: 100, loss: 60, dailyCap: 500, sameOpponentRewardsPerDay: 2, minDefenseRatio: 0.3 },
  guild: { checkin: 100, missionCap: 100, missionEach: 35, bossCap: 150, bossEach: 50, collectiveCap: 150, warWin: 50, warLoss: 25, dailyCap: 500 },
} as const;

export const shopCurrency = (shop: PointShopId): PointCurrency => (shop === "arena" ? "honor" : "guild");

const DAY_MS = 86_400_000;
export const utcDay = (now: number) => Math.floor(now / DAY_MS);
/** Monday-based week number (1970-01-01 was a Thursday). */
export const utcWeek = (now: number) => Math.floor((utcDay(now) + 3) / 7);

/** Mirrors public.point_shop_offer_visible. */
export function offerVisible(offer: PointShopOffer, all: PointShopOffer[], now: number): boolean {
  if (!offer.active) return false;
  if (offer.rotation === "permanent" || offer.rotation === "vip") return true;
  const group = all
    .filter((o) => o.active && o.shop === offer.shop && o.rotationGroup === offer.rotationGroup)
    .sort((a, b) => a.sort - b.sort || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const index = group.findIndex((o) => o.id === offer.id);
  if (index < 0 || group.length === 0) return false;
  const period = offer.rotation === "daily" ? utcDay(now) : utcWeek(now);
  return index === period % group.length;
}

export function nextDailyReset(now: number): number { return (utcDay(now) + 1) * DAY_MS; }
export function nextWeeklyReset(now: number): number { return ((utcWeek(now) + 1) * 7 - 3) * DAY_MS; }

/** Arena honor for one server-simulated battle; weak (likely alternate) defenses give nothing. */
export function arenaHonor(win: boolean, attackerPower: number, defenderPower: number): number {
  if (!(attackerPower > 0) || !(defenderPower > 0)) return 0;
  if (defenderPower < attackerPower * POINT_RULES.honor.minDefenseRatio) return 0;
  return win ? POINT_RULES.honor.win : POINT_RULES.honor.loss;
}

/** Guild coins scale with effective participation (0–1); inactive players receive nothing. */
export function guildBattleCoins(mode: "raid" | "war", win: boolean, participation: number): number {
  const p = Math.max(0, Math.min(1, Number.isFinite(participation) ? participation : 0));
  const base = mode === "raid" ? POINT_RULES.guild.bossEach : win ? POINT_RULES.guild.warWin : POINT_RULES.guild.warLoss;
  return Math.floor(base * p);
}
