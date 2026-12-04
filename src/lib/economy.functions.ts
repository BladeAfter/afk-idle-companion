import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { displayName, verifyInitData } from "./telegram.server";
import { applyEconomyOps, type EconomyOp, type EconomyResult } from "./economy-policy";

const opSchema: z.ZodType<EconomyOp> = z.lazy(() =>
  z.union([
    z.object({ kind: z.literal("afk") }),
    z.object({ kind: z.literal("stage_win") }),
    z.object({ kind: z.literal("daily") }),
    z.object({ kind: z.literal("signin") }),
    z.object({ kind: z.literal("mail"), id: z.string().min(1).max(64) }),
    z.object({ kind: z.literal("quest"), id: z.string().min(1).max(64) }),
    z.object({ kind: z.literal("mission"), id: z.string().min(1).max(64) }),
    z.object({ kind: z.literal("tower") }),
    z.object({ kind: z.literal("arena"), win: z.boolean() }),
    z.object({ kind: z.literal("buy"), offer: z.string().min(1).max(64) }),
    z.object({ kind: z.literal("upgrade_hero"), heroId: z.string().min(1).max(64) }),
    z.object({ kind: z.literal("upgrade_equip"), heroId: z.string().min(1).max(64), slot: z.enum(["weapon", "armor", "accessory", "boots"]) }),
    z.object({ kind: z.literal("upgrade_skill"), heroId: z.string().min(1).max(64), which: z.enum(["skill", "ultimate"]) }),
    z.object({ kind: z.literal("ascend_stars"), heroId: z.string().min(1).max(64) }),
    z.object({ kind: z.literal("ascend_rarity"), heroId: z.string().min(1).max(64) }),
  ]),
) as z.ZodType<EconomyOp>;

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
        ops: z.array(opSchema).min(1).max(20),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    if (!token) throw new Error("Telegram not configured");
    const user = await verifyInitData(data.initData, token);
    if (!user) throw new Error("Invalid Telegram session");

    const { updateGameSaveJson } = await import("./game-save-json.server");
    let result: EconomyResult | null = null;
    await updateGameSaveJson(user.id, (current) => {
      const { data: next, result: res } = applyEconomyOps(current, data.ops, data.requestId, Date.now());
      result = res;
      return res.ok ? next : current;
    }, displayName(user).slice(0, 64));

    return result ?? ({ ok: false, error: "Save failed", balances: { gold: 0, diamonds: 0, exp: 0 } } satisfies EconomyResult);
  });
