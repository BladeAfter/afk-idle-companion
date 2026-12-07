/** Client-safe promo pack shape and pure display rules. */
export type PromoRewards = { diamonds?: number; shards?: Record<string, number>; gold?: number; potions?: Record<string, number>; materials?: Record<string, number> };
export type PromoPack = {
  id: string; title: string; heroId: string | null; priceStars: number; priceTonNano: string | null; referenceValue: string; rewards: PromoRewards;
  imageUrl: string | null; startsAt: string; endsAt: string; purchaseLimit: number; popupEveryHours: number; active: boolean;
};
export type LivePromoPack = PromoPack & { purchased: number };
export const PROMO_MATERIALS = ["ascension_stone", "awakening_stone"] as const;

export const promoRemainingMs = (pack: Pick<PromoPack, "endsAt">, now: number) => Math.max(0, Date.parse(pack.endsAt) - now);
export const promoSoldOut = (pack: LivePromoPack) => pack.purchased >= pack.purchaseLimit;

/** Popup shows at most once per configured window, never after purchase, opt-out or expiry. */
export function shouldShowPromoPopup(pack: LivePromoPack, now: number, lastShown: number | null, dismissed: boolean) {
  if (dismissed || promoSoldOut(pack) || promoRemainingMs(pack, now) <= 0 || now < Date.parse(pack.startsAt)) return false;
  return lastShown === null || now - lastShown >= pack.popupEveryHours * 3_600_000;
}

export function formatCountdown(ms: number) {
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d > 0 ? `${d}d ` : ""}${pad(h)}:${pad(m)}:${pad(sec)}`;
}
