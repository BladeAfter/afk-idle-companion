import type { ShopProduct } from "./shopStock";

export type MarketProductRule = {
  id: string;
  itemKind: ShopProduct["item_kind"];
  itemRef: string;
  currency: ShopProduct["currency"];
  price: number;
  quantity: number;
  heroId?: string;
};

/** Approved, actually deliverable Market offers. The server catalog must match every field. */
export const MARKET_PRODUCT_RULES = {
  "ref-frag": { id: "ref-frag", itemKind: "fragment", itemRef: "clover-9", heroId: "clover-9", currency: "gold", price: 500_000, quantity: 10 },
  "ref-asc": { id: "ref-asc", itemKind: "fragment", itemRef: "clover-6", heroId: "clover-6", currency: "gold", price: 120_000, quantity: 10 },
  "ref-awk": { id: "ref-awk", itemKind: "fragment", itemRef: "clover-10", heroId: "clover-10", currency: "gold", price: 350_000, quantity: 5 },
  "ref-book": { id: "ref-book", itemKind: "fragment", itemRef: "clover-11", heroId: "clover-11", currency: "gold", price: 750_000, quantity: 1 },
  "ref-gold": { id: "ref-gold", itemKind: "gold", itemRef: "gold", currency: "diamonds", price: 5_000, quantity: 500_000 },
  "fragment-bundle": { id: "fragment-bundle", itemKind: "fragment", itemRef: "clover-9", heroId: "clover-9", currency: "diamonds", price: 100_000, quantity: 50 },
} as const satisfies Record<string, MarketProductRule>;

export type MarketProductId = keyof typeof MARKET_PRODUCT_RULES;

export function marketProductRule(id: string): MarketProductRule | undefined {
  return (MARKET_PRODUCT_RULES as Record<string, MarketProductRule | undefined>)[id];
}

export function marketProductMatches(product: ShopProduct, rule: MarketProductRule): boolean {
  return product.id === rule.id
    && product.item_kind === rule.itemKind
    && product.item_ref === rule.itemRef
    && product.currency === rule.currency
    && product.price === rule.price
    && product.quantity === rule.quantity;
}

export function marketProductAvailable(product: ShopProduct | undefined, rule: MarketProductRule | undefined): product is ShopProduct {
  return !!product && !!rule && product.active && product.deliverable && marketProductMatches(product, rule);
}
