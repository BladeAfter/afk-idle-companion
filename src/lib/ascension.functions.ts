import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { heroById } from "@/game/heroes";
import { verifyInitData } from "./telegram.server";

/** Verified Telegram-only, atomic star ascension. All stats and costs are derived server-side. */
export const ascendHeroStarsCloud = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({
    initData: z.string().min(1).max(4096),
    heroId: z.string().regex(/^[a-z0-9-]{1,64}$/),
    expectedStars: z.number().int().min(1).max(10),
    requestId: z.string().regex(/^[a-zA-Z0-9-]{8,80}$/),
  }).parse(input))
  .handler(async ({ data }) => {
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    if (!token) throw new Error("Telegram not configured");
    const user = await verifyInitData(data.initData, token);
    if (!user) throw new Error("Invalid Telegram session");
    const hero = heroById(data.heroId);
    if (!hero) throw new Error("Invalid hero");
    const baseHero = { stars: hero.stars, maxHp: hero.maxHp, attack: hero.attack, defense: hero.defense, speed: hero.speed };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: saved, error } = await supabaseAdmin.rpc("ascend_hero_stars", {
      p_telegram_id: user.id,
      p_hero_id: hero.id,
      p_expected_stars: data.expectedStars,
      p_request_id: data.requestId,
      p_base_hero: baseHero,
    });
    if (error) throw new Error("Ascension could not be completed");
    return { data: JSON.stringify(saved) };
  });
