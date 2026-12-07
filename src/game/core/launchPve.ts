import { resolvePveBattle } from "@/lib/pve.functions";
import { runEncounter, type Encounter } from "./battleEncounter";
import { getGame, enqueueCloudEconomy, replaceGame } from "./store";
import { loadFormation } from "@/game/heroes/formation";
import { currentClassTuning } from "./classTuningClient";
import { currentPveDifficulty } from "./difficultyClient";
import type { PveDifficultyConfig } from "./difficulty";

type PveEncounter = Exclude<Encounter, { mode: "war" | "raid" }>;

export function playLocalEncounter(encounter: Encounter, seed: number, difficulty: PveDifficultyConfig = currentPveDifficulty()) {
  return runEncounter({ ...getGame(), formation: loadFormation() }, encounter, seed, currentClassTuning(), difficulty);
}

export async function launchPve(encounter: PveEncounter) {
  const initData = window.Telegram?.WebApp?.initData;
  if (!initData) return null;
  const requestId = crypto.randomUUID();
  return enqueueCloudEconomy(async () => {
    const receipt = await resolvePveBattle({ data: { initData, requestId, encounter } });
    replaceGame(JSON.parse(receipt.save));
    return receipt;
  });
}
