/** Shared reward catalogs: the same definitions are shown in the UI and validated on the server. */
export interface MailDef { id: string; title: string; diamonds: number; gold: number }
export interface QuestDef { id: string; title: string; diamonds: number; metric: "stagesWon" | "upgrades" | "summons" | "idleClaims" | "towerFloor"; target: number }
export interface OfferDef { id: string; cost: number; gold: number; energy: number }

export const MAILS: MailDef[] = [
  { id: "m-welcome", title: "Bem-vindo, herói!", diamonds: 500, gold: 100_000 },
  { id: "m-bc", title: "Chegada dos heróis Black Clover", diamonds: 1000, gold: 0 },
];

export const QUESTS: QuestDef[] = [
  { id: "q-stage5", title: "Vencer 5 fases da campanha", diamonds: 200, metric: "stagesWon", target: 5 },
  { id: "q-upg10", title: "Evoluir heróis 10 vezes", diamonds: 150, metric: "upgrades", target: 10 },
  { id: "q-sum3", title: "Invocar 3 vezes", diamonds: 300, metric: "summons", target: 3 },
  { id: "q-idle3", title: "Coletar recompensa AFK 3 vezes", diamonds: 100, metric: "idleClaims", target: 3 },
  { id: "q-tower5", title: "Chegar ao andar 5 da torre", diamonds: 250, metric: "towerFloor", target: 5 },
];

/** Diamond offers shown in the Home resource panels. */
export const MARKET_OFFERS: OfferDef[] = [
  { id: "gold-100k", cost: 100, gold: 100_000, energy: 0 },
  { id: "gold-1200k", cost: 1000, gold: 1_200_000, energy: 0 },
  { id: "energy-60", cost: 50, gold: 0, energy: 60 },
  { id: "energy-240", cost: 180, gold: 0, energy: 240 },
];

export const mailById = (id: string) => MAILS.find((m) => m.id === id);
export const questById = (id: string) => QUESTS.find((q) => q.id === id);
export const offerById = (id: string) => {
  const normalized = id === "gold-1-2m" ? "gold-1200k" : id;
  return MARKET_OFFERS.find((o) => o.id === normalized);
};
/** The Home panels show offers by price, so map a tapped price back to the offer the server knows. */
export const offerByCost = (cost: number) => MARKET_OFFERS.find((o) => o.cost === cost);
