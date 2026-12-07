import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { displayName, verifyInitData } from "./telegram.server";
import { MISSIONS, missionClaimId } from "@/game/core/missions";
import { POINT_RULES } from "@/game/core/pointShop";
import { applyEconomyOps, clientGameSnapshot, economyOpSchema, type EconomyBalances, type EconomyGrant, type EconomyResult } from "./economy-policy";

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
    if (data.ops.some(op => op.kind === "purchase_potions" || op.kind === "buy")) {
      const op = data.ops[0];
      if (data.ops.length !== 1 || !op || (op.kind !== "purchase_potions" && op.kind !== "buy")) throw new Error("shop.invalid");
      const { executeShopPurchase } = await import("./shop-stock.server");
      const productId = op.kind === "purchase_potions" ? `potion-${op.potionId}` : op.offer === "gold-1-2m" ? "gold-1200k" : op.offer;
      const state = await executeShopPurchase(user.id, productId, data.requestId);
      return { ok: true, balances: { gold: Number(state["gold"] ?? 0), diamonds: Number(state["diamonds"] ?? 0), exp: Number(state["exp"] ?? 0) }, grants: [], stateJson: JSON.stringify(state) } satisfies EconomyCommitResponse;
    }
    if (data.ops.some((op) => op.kind === "summon")) {
      const op = data.ops[0];
      if (data.ops.length !== 1 || op?.kind !== "summon" || op.count === 100 || op.count === 5 && op.mode === "basic") return { ok: false, error: "invalid", balances: { gold: 0, diamonds: 0, exp: 0 }, stateJson: "" } satisfies EconomyCommitResponse;
      const { executeSummon } = await import("./summon.server");
      const result = await executeSummon(user.id, data.requestId, op.mode ?? "heroic", op.count ?? 1);
      const balances = { gold: Number(result.state["gold"] ?? 0), diamonds: Number(result.state["diamonds"] ?? 0), exp: Number(result.state["exp"] ?? 0) };
      if (!result.ok) return { ok: false, error: result.error, balances, stateJson: JSON.stringify(result.state) } satisfies EconomyCommitResponse;
      return { ok: true, balances, grants: result.results.map(item => ({ heroId: item.heroId })), stateJson: JSON.stringify(result.state) } satisfies EconomyCommitResponse;
    }
    if (data.ops.some((op) => ["stage_win", "battle_loss", "tower", "guild_battle", "arena"].includes(op.kind))) {
      throw new Error("class.battle_changed");
    }

    const { updateGameSaveJson } = await import("./game-save-json.server");
    const { readHeroEconomySettings } = await import("./hero-economy-settings.server");
    const settings = await readHeroEconomySettings();
    let result: EconomyResult | null = null;
    let diamondsBefore = 0;
    await updateGameSaveJson(user.id, (current) => {
      diamondsBefore = Number(current["diamonds"] ?? 0);
      const { data: next, result: res } = applyEconomyOps(current, data.ops, data.requestId, Date.now(), Math.random, settings);
      result = res;
      return res.ok ? next : current;
    }, displayName(user).slice(0, 64));

    const final = result as EconomyResult | null;
    if (!final) {
      return { ok: false, error: "Save failed", balances: { gold: 0, diamonds: 0, exp: 0 }, stateJson: "" } satisfies EconomyCommitResponse;
    }
    if (final.ok) {
      const diamondDelta = final.balances.diamonds - diamondsBefore;
      if (diamondDelta !== 0) {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.rpc("record_diamond_accounting", {
          p_telegram_id: user.id,
          p_bucket: diamondDelta > 0 ? "free" : "spend",
          p_amount: diamondDelta,
          p_source: data.ops[0]?.kind ?? "economy",
          p_request_id: data.requestId,
          p_meta: { opCount: data.ops.length },
        });
      }
      if (final.vipEvents?.length) {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const rows = final.vipEvents.map((ev, idx) => ({
          telegram_id: user.id,
          source: ev.source,
          request_id: (final.vipEvents?.length ?? 0) === 1 ? data.requestId : `${data.requestId}:${idx}`,
          diamonds_spent: ev.diamonds,
          vip_exp_delta: ev.diamonds,
          vip_exp_after: ev.vipExpAfter,
          vip_level_after: ev.vipLevelAfter,
          meta: { opCount: data.ops.length },
        }));
        await supabaseAdmin.from("vip_exp_ledger").upsert(rows, { onConflict: "telegram_id,source,request_id", ignoreDuplicates: true });
      }
      const guildMissions = data.ops.flatMap((op) => {
        if (op.kind !== "mission") return [];
        const mission = MISSIONS.find((m) => m.id === op.id);
        return mission?.guild && mission.period === "daily" ? [mission] : [];
      });
      let stateJson = JSON.stringify(final.state);
      if (guildMissions.length) {
        const { awardPoints } = await import("./point-shop.server");
        let credited = false;
        for (const mission of guildMissions) {
          const award = await awardPoints(user.id, "guild", "mission", POINT_RULES.guild.missionEach, `mission:${missionClaimId(mission)}`);
          credited ||= award.granted > 0;
        }
        if (credited) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: row } = await supabaseAdmin.from("game_saves").select("data").eq("telegram_id", user.id).maybeSingle();
          if (row?.data) stateJson = JSON.stringify(clientGameSnapshot(row.data as Record<string, unknown>));
        }
      }
      return { ok: true, balances: final.balances, grants: final.grants, stateJson } satisfies EconomyCommitResponse;
    }
    return { ok: false, error: final.error, balances: final.balances, stateJson: JSON.stringify(final.state) } satisfies EconomyCommitResponse;
  });
