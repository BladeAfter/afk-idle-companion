import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { heroById } from "@/game/heroes";
import { verifyInitData } from "./telegram.server";

const heroId = z.string().regex(/^[a-z0-9-]{1,64}$/);
const uniqueIds = (ids: string[]) => new Set(ids).size === ids.length;
const heroIds = z.array(heroId).max(100).refine(uniqueIds);
const teamIds = z.array(heroId).max(5).refine(uniqueIds);

/** Free, reversible resonance. The server validates Telegram, heroes and team before the atomic save RPC. */
export const setTempleResonance = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({
    initData: z.string().min(1).max(4096),
    heroIds,
    teamIds,
  }).parse(input))
  .handler(async ({ data }) => {
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    if (!token) throw new Error("Telegram not configured");
    const user = await verifyInitData(data.initData, token);
    if (!user) throw new Error("Invalid Telegram session");
    if ([...data.heroIds, ...data.teamIds].some((id) => !heroById(id))) throw new Error("Invalid hero");
    if (!data.heroIds.length && data.teamIds.length) throw new Error("Invalid resonance team");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: saved, error } = await supabaseAdmin.rpc("set_temple_resonance", {
      p_telegram_id: user.id,
      p_hero_ids: data.heroIds,
      p_team_ids: data.teamIds,
    });
    if (error) throw new Error("Resonance could not be saved");
    return { data: JSON.stringify(saved) };
  });
