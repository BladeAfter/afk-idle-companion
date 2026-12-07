import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { runEncounter, type Encounter } from "@/game/core/battleEncounter";
import { unitPower, type BattleResult } from "@/game/core/battle";
import type { Json } from "@/integrations/supabase/types";
import { STAGE_ENERGY_COST, stageRewards } from "@/game/core/economy";
import { applyEconomyOps, clientGameSnapshot, type EconomyOp } from "./economy-policy";
import { verifyInitData } from "./telegram.server";
import { campaignMilestoneDiamonds } from "@/game/core/diamondMining";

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
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const settings = await readHeroEconomySettings();
    const tuning = await readCombatTuning();
    const { readPveDifficulty } = await import("./pve-difficulty.server");
    const difficulty = await readPveDifficulty();
    const now = Date.now();
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    const encounter: Encounter = data.encounter;
    let campaignStageWon: number | null = null;
    // Campaign stage and Tower diamond rewards are withdrawable (bucket "campaign").
    const earned = { diamonds: 0, source: "" };
    const history: { current?: { mode: "campaign" | "tower" | "skirmish"; stage: number; won: boolean; playerPower: number; enemyPower: number } } = {};
    const saved = await updateGameSaveJson(user.id, (current) => {
      const previous = current["pveReplay"] as Replay | undefined;
      if (previous?.requestId === data.requestId) return current;
      const alreadyApplied = current["pveRequests"] as string[] | undefined;
      if (alreadyApplied?.includes(data.requestId)) throw new Error("Esta tentativa já foi usada em outra batalha");
      if (encounter.mode !== "skirmish") {
        const field = encounter.mode === "campaign" ? "stage" : "towerFloor";
        if (encounter.index !== (current[field] ?? 1)) throw new Error("class.battle_changed");
      }
      const result = runEncounter(current, encounter, seed, tuning, difficulty);
      history.current = {
        mode: encounter.mode,
        stage: encounter.mode === "skirmish" ? Math.max(1, Number(current["stage"] ?? 1)) : encounter.index,
        won: result.win,
        playerPower: result.units.filter(unit => unit.side === "ally").reduce((sum, unit) => sum + unitPower(unit), 0),
        enemyPower: result.units.filter(unit => unit.side === "enemy").reduce((sum, unit) => sum + unitPower(unit), 0),
      };
      const ops: EconomyOp[] = [];
      let rewards: Replay["rewards"];
      if (encounter.mode === "campaign") {
        ops.push({ kind: "spend_energy", amount: STAGE_ENERGY_COST }, { kind: result.win ? "stage_win" : "battle_loss" });
        if (result.win) {
          rewards = stageRewards(encounter.index);
          campaignStageWon = encounter.index;
        }
      } else if (encounter.mode === "tower" && result.win) {
        rewards = { gold: 10_000 * encounter.index, exp: 0, diamonds: 30 };
        ops.push({ kind: "tower" });
      } else if (encounter.mode === "skirmish") {
        ops.push({ kind: "guild_battle", win: result.win });
      }
      const outcome = ops.length ? applyEconomyOps(current, ops, data.requestId, now, Math.random, settings) : null;
      if (outcome && !outcome.result.ok) throw new Error(outcome.result.error);
      if (outcome && (encounter.mode === "campaign" || encounter.mode === "tower")) {
        earned.diamonds = Math.max(0, Number(outcome.data["diamonds"] ?? 0) - Number(current["diamonds"] ?? 0));
        earned.source = encounter.mode === "tower" ? "tower" : "campaign_stage";
      }
      return {
        ...(outcome?.data ?? current),
        pveRequests: [...(alreadyApplied ?? []), data.requestId].slice(-150),
        pveReplay: { requestId: data.requestId, result, ...(rewards ? { rewards } : {}) } satisfies Replay,
      };
    });
    let finalSave = saved;
    if (earned.diamonds > 0) {
      await supabaseAdmin.rpc("record_diamond_accounting", {
        p_telegram_id: user.id, p_bucket: "campaign", p_amount: earned.diamonds,
        p_source: earned.source, p_request_id: `pve:${data.requestId}`, p_meta: { mode: encounter.mode, index: encounter.index },
      });
    }
    const replay = { ...(saved["pveReplay"] as Replay) };
    if (campaignStageWon !== null && campaignMilestoneDiamonds(campaignStageWon) > 0) {
      const { data: claim } = await supabaseAdmin.rpc("record_campaign_milestone", {
        p_telegram_id: user.id,
        p_stage: campaignStageWon,
        p_request_id: data.requestId,
      });
      const info = (claim ?? {}) as { awarded?: number; alreadyClaimed?: boolean };
      const baseDefault = campaignMilestoneDiamonds(campaignStageWon);
      const actualAwarded = typeof info.awarded === "number" ? info.awarded : 0;
      if (actualAwarded !== baseDefault) {
        const delta = actualAwarded - baseDefault;
        finalSave = await updateGameSaveJson(user.id, (cur) => ({
          ...cur,
          diamonds: Math.max(0, Number(cur["diamonds"] ?? 0) + delta),
        }));
        if (replay.rewards) replay.rewards = { ...replay.rewards, diamonds: actualAwarded };
      }
    }
    if (history.current) {
      const entry = history.current;
      const bounded = (value: number) => Math.min(9_000_000_000_000_000_000, Math.max(0, Math.round(Number.isFinite(value) ? value : 0)));
      await supabaseAdmin.from("pve_battle_history").upsert({
        telegram_id: user.id,
        request_id: data.requestId,
        mode: entry.mode,
        stage: entry.stage,
        won: entry.won,
        player_power: bounded(entry.playerPower),
        enemy_power: bounded(entry.enemyPower),
        rewards: (replay.rewards ?? {}) as NonNullable<Json>,
        difficulty: { version: difficulty.version, active: difficulty.active } as NonNullable<Json>,
      }, { onConflict: "telegram_id,request_id", ignoreDuplicates: true });
    }
    return { result: replay.result, rewards: replay.rewards ?? null, save: JSON.stringify(clientGameSnapshot(finalSave)) };
  });
