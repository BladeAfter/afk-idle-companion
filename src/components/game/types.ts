export interface PlayerState {
  name: string;
  level: number;
  xp: number;
  xpMax: number;
  gold: number;
  diamonds: number;
  energy: number;
  energyMax: number;
}
export type NavTab = "home" | "heroes" | "battle" | "summon" | "guild";
