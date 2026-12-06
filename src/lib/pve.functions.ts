import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { runEncounter, type Encounter } from "@/game/core/battleEncounter";
import type { BattleResult } from "@/game/core/battle";
import { STAGE_ENERGY_COST, stageRewards } from "@/game/core/economy";
import { applyEconomyOps, clientGameSnapshot, type EconomyOp } from "./economy-policy";
import { verifyInitData } from "./telegram.server";

type Replay = { requestId: string; result: BattleResult; rewards?: ReturnType<typeof stageRewards> };
const spec = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("campaign"), index: z.number().int().positive() }),
  z.object({ mode: z.literal("tower"), index: z.number().int().positive() }),
  z.object({ mode: z.literal("skirmish"), opponentId: z.string().max(64) }),
]);

export const resolvePveBattle = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({
    initData: z.string().min(1).max(4096), requestId: z.string().uuid(), encounter: spec,
  }).parse(input))
  .handler(async ({ data }) => {
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    const user = token ? await verifyInitData(data.initData, token) : null;
    if (!user) throw new Error("Sessão do Telegram inválida");
    const { updateGameSaveJson } = await import("./game-save-json.server");
    const { readCombatTuning } = await import("./combat-tuning.server");
    const { readHeroEconomySettings } = await import("./hero-economy-settings.server");
    const settings = await readHeroEconomySettings();
    const tuning = await readCombatTuning();
    const now = Date.now();
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    const encounter: Encounter = data.encounter;
    const saved = await updateGameSaveJson(user.id, (current) => {
      const previous = current["pveReplay"] as Replay | undefined;
      if (previous?.requestId === data.requestId) return current;
      const alreadyApplied = current["pveRequests"] as string[] | undefined;
      if (alreadyApplied?.includes(data.requestId)) throw new Error("Esta tentativa já foi usada em outra batalha");
      if (encounter.mode !== "skirmish") {
        const field = encounter.mode === "campaign" ? "stage" : "towerFloor";
        if (encounter.index !== (current[field] ?? 1)) throw new Error("class.battle_changed");
      }
      const result = runEncounter(current, encounter, seed, tuning);
      const ops: EconomyOp[] = [];
      let rewards: Replay["rewards"];
      if (encounter.mode === "campaign") {
        ops.push({ kind: "spend_energy", amount: STAGE_ENERGY_COST }, { kind: result.win ? "stage_win" : "battle_loss" });
        if (result.win) rewards = stageRewards(encounter.index);
      } else if (encounter.mode === "tower" && result.win) {
        ops.push({ kind: "tower" });
      } else if (encounter.mode === "skirmish") {
        ops.push({ kind: "guild_battle", win: result.win });
      }
      const outcome = ops.length ? applyEconomyOps(current, ops, data.requestId, now, Math.random, settings) : null;
      if (outcome && !outcome.result.ok) throw new Error(outcome.result.error);
      return {
        ...(outcome?.data ?? current),
        pveRequests: [...(alreadyApplied ?? []), data.requestId].slice(-150),
        pveReplay: { requestId: data.requestId, result, ...(rewards ? { rewards } : {}) } satisfies Replay,
      };
    });
    const replay = saved["pveReplay"] as Replay;
    return { result: replay.result, rewards: replay.rewards ?? null, save: JSON.stringify(clientGameSnapshot(saved)) };
  });
