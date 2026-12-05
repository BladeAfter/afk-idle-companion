import { resolvePveBattle } from "@/lib/pve.functions";
import { runEncounter, type Encounter } from "./battleEncounter";
import { getGame, enqueueCloudEconomy, replaceGame } from "./store";
import { loadFormation } from "@/game/heroes/formation";
import { currentClassTuning } from "./classTuningClient";

type PveEncounter = Exclude<Encounter, { mode: "war" | "raid" }>;

export function playLocalEncounter(encounter: Encounter, seed: number) {
  return runEncounter({ ...getGame(), formation: loadFormation() }, encounter, seed, currentClassTuning());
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
