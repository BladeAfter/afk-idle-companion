import { z } from "zod";
import { HERO_LEVEL_COSTS } from "./heroLeveling";
import { HERO_POTIONS, HERO_XP_REWARDS } from "./heroPotions";
const cost = z.object({ level: z.number().int().min(1).max(200), gold: z.number().int().min(1).max(100000000), exp: z.number().int().min(1).max(100000000) });
const potion = z.object({ id: z.enum(["basic", "medium", "advanced", "superior", "legendary", "divine"]), xp: z.number().int().positive(), rarity: z.enum(["n","r","sr","ssr","ur","lr"]), quantity: z.number().int().positive(), gems: z.number().int().positive(), dailyLimit: z.number().int().positive(), chapter: z.number().int().positive() });
const reward = z.object({ base: z.number().int().positive(), cap: z.number().int().positive() });
export const heroEconomySettingsSchema = z.object({ levels: z.array(cost).length(9), potions: z.array(potion).length(6), rewards: z.object(Object.fromEntries(Object.keys(HERO_XP_REWARDS).map(key => [key, reward])) as Record<keyof typeof HERO_XP_REWARDS, typeof reward>) });
export type HeroEconomySettings = z.infer<typeof heroEconomySettingsSchema>;
export const DEFAULT_HERO_ECONOMY: HeroEconomySettings = { levels: [...HERO_LEVEL_COSTS], potions: [...HERO_POTIONS], rewards: { ...HERO_XP_REWARDS } };