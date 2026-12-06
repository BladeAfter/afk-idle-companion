import basic from "@/assets/potions/basic.webp.asset.json";
import medium from "@/assets/potions/medium.webp.asset.json";
import advanced from "@/assets/potions/advanced.webp.asset.json";
import superior from "@/assets/potions/superior.webp.asset.json";
import legendary from "@/assets/potions/legendary.webp.asset.json";
import divine from "@/assets/potions/divine.webp.asset.json";
import type { HeroPotionId } from "@/game/core/heroPotions";
export const HERO_POTION_ART: Record<HeroPotionId, string> = { basic: basic.url, medium: medium.url, advanced: advanced.url, superior: superior.url, legendary: legendary.url, divine: divine.url };