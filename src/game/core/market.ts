export type MarketOffer = {
  id: "gold-100k" | "gold-1200k" | "energy-60" | "energy-240";
  name: string;
  description: string;
  diamonds: number;
  gold: number;
  energy: number;
  category: "outros";
};

/** Existing Home market prices only. New items require an approved economy rule. */
export const MARKET_OFFERS: MarketOffer[] = [
  { id: "gold-100k", name: "Bolsa de Ouro", description: "100.000 de ouro para evoluir heróis e equipamentos.", diamonds: 100, gold: 100_000, energy: 0, category: "outros" },
  { id: "gold-1200k", name: "Tesouro Real", description: "1.200.000 de ouro em um único pacote.", diamonds: 1000, gold: 1_200_000, energy: 0, category: "outros" },
  { id: "energy-60", name: "Frasco de Energia", description: "Recupera 60 de energia, até o limite de 480.", diamonds: 50, gold: 0, energy: 60, category: "outros" },
  { id: "energy-240", name: "Reserva de Energia", description: "Recupera 240 de energia, até o limite de 480.", diamonds: 180, gold: 0, energy: 240, category: "outros" },
];

/** Display-only special bundle; buying stays unavailable until its reward rules are approved. */
export const FRAGMENT_BUNDLE = { diamonds: 100_000, available: false } as const;

export const marketOffer = (id: string) => MARKET_OFFERS.find((offer) => offer.id === id);
export const marketTotal = (offer: MarketOffer, quantity: number) => offer.diamonds * quantity;
export const canBuyMarketOffer = (offer: MarketOffer, quantity: number, diamonds: number) =>
  Number.isInteger(quantity) && quantity >= 1 && quantity <= 99 && diamonds >= marketTotal(offer, quantity);
