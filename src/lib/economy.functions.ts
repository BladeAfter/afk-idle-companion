import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { displayName, verifyInitData } from "./telegram.server";
import { applyEconomyOps, economyOpSchema, type EconomyBalances, type EconomyGrant, type EconomyResult } from "./economy-policy";

export type EconomyCommitResponse =
  | { ok: true; balances: EconomyBalances; grants: EconomyGrant[]; stateJson: string }
  | { ok: false; error: string; balances: EconomyBalances; stateJson: string };

/**
 * The only way gold, gems, XP and hero progress move in the cloud save:
 * the player sends intents, the server recomputes every amount from its own copy.
 */
export const commitEconomy = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        initData: z.string().min(1).max(4096),
        requestId: z.string().min(1).max(64),
        ops: z.array(economyOpSchema).min(1).max(20),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    if (!token) throw new Error("Telegram not configured");
    const user = await verifyInitData(data.initData, token);
    if (!user) throw new Error("Invalid Telegram session");
    if (data.ops.some((op) => ["stage_win", "battle_loss", "tower", "guild_battle", "arena"].includes(op.kind))) {
      throw new Error("class.battle_changed");
    }

    const { updateGameSaveJson } = await import("./game-save-json.server");
    const { readHeroEconomySettings } = await import("./hero-economy-settings.server");
    const settings = await readHeroEconomySettings();
    let result: EconomyResult | null = null;
    await updateGameSaveJson(user.id, (current) => {
      const { data: next, result: res } = applyEconomyOps(current, data.ops, data.requestId, Date.now(), Math.random, settings);
      result = res;
      return res.ok ? next : current;
    }, displayName(user).slice(0, 64));

    const final = result as EconomyResult | null;
    if (!final) {
      return { ok: false, error: "Save failed", balances: { gold: 0, diamonds: 0, exp: 0 }, stateJson: "" } satisfies EconomyCommitResponse;
    }
    if (final.ok) {
      if (final.vipEvents?.length) {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const rows = final.vipEvents.map((ev, idx) => ({
          telegram_id: user.id,
          source: ev.source,
          request_id: final.vipEvents!.length === 1 ? data.requestId : `${data.requestId}:${idx}`,
          diamonds_spent: ev.diamonds,
          vip_exp_delta: ev.diamonds,
          vip_exp_after: ev.vipExpAfter,
          vip_level_after: ev.vipLevelAfter,
          meta: { opCount: data.ops.length },
        }));
        await supabaseAdmin.from("vip_exp_ledger").upsert(rows, { onConflict: "telegram_id,source,request_id", ignoreDuplicates: true });
      }
      return { ok: true, balances: final.balances, grants: final.grants, stateJson: JSON.stringify(final.state) } satisfies EconomyCommitResponse;
    }
    return { ok: false, error: final.error, balances: final.balances, stateJson: JSON.stringify(final.state) } satisfies EconomyCommitResponse;
  });
