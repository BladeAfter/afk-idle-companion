import { HERO_POTIONS, type PotionInventory } from "./heroPotions";

/** Exact, checked consumption quote; it never mutates stock or rounds away XP. */
export function potionConsumptionQuote(stock: PotionInventory, selected: PotionInventory, balance = 0) {
  let xp = 0;
  let quantity = 0;
  for (const potion of HERO_POTIONS) {
    const count = selected[potion.id] ?? 0;
    if (!Number.isSafeInteger(count) || count < 0 || count > (stock[potion.id] ?? 0)) return { valid: false, xp: 0, quantity: 0 };
    xp += count * potion.xp;
    quantity += count;
  }
  const valid = quantity > 0 && Number.isSafeInteger(quantity) && Number.isSafeInteger(xp) && Number.isSafeInteger(balance + xp);
  return { valid, xp, quantity };
}