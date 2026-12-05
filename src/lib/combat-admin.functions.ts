import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { OFFICIAL_CLASSES, INFLICTED_EFFECTS, type CombatTuning } from "@/game/core/classCatalog";
import { ALL_HEROES } from "@/game/heroes";
import { MONSTERS } from "@/game/core/monsters";
import { makeUnit, simulate, summarizeBattle } from "@/game/core/battle";

const init = z.string().min(1).max(4096);
const units = new Map([...ALL_HEROES, ...MONSTERS].map((hero) => [hero.id, hero]));
const priority = z.enum(["front", "weak", "group", "threat", "armored"]);
const growth = z.object({
  hp: z.number().min(.8).max(1.25), attack: z.number().min(.8).max(1.25),
  defense: z.number().min(.8).max(1.25), speed: z.number().min(0).max(.1),
});
const effect = z.object({
  kind: z.enum(INFLICTED_EFFECTS), duration: z.number().int().min(1).max(3),
  strength: z.number().min(.01).max(.25), chance: z.number().min(0).max(1),
});
const unit = z.object({ class: z.enum(OFFICIAL_CLASSES).optional(), priority: priority.optional(), effects: z.array(effect).max(2).optional() });
const balance = z.object({ damage: z.number().min(.8).max(1.2), specialDamage: z.number().min(.8).max(1.35), damageReduction: z.number().min(0).max(.25) });
const tuning = z.object({
  growth: z.record(z.enum(OFFICIAL_CLASSES), growth).optional(),
  balance: z.record(z.enum(OFFICIAL_CLASSES), balance).optional(),
  units: z.record(z.string().refine((id) => units.has(id)), unit).optional(),
});

export const readPublicCombatTuning = createServerFn({ method: "GET" }).handler(async () => {
  const { readCombatTuning } = await import("./combat-tuning.server");
  return readCombatTuning();
});

export const canManageCombat = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ initData: init }).parse(input))
  .handler(async ({ data }) => {
    const { combatAdmin } = await import("./combat-tuning.server");
    return { allowed: await combatAdmin(data.initData) };
  });

export const saveCombatTuning = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ initData: init, tuning }).parse(input))
  .handler(async ({ data }) => {
    const { combatAdmin, combatConfigOwner } = await import("./combat-tuning.server");
    const owner = combatConfigOwner();
    if (!owner || !await combatAdmin(data.initData)) throw new Error("Not allowed");
    const { updateGameSaveJson } = await import("./game-save-json.server");
    await updateGameSaveJson(owner, (current) => ({ ...current, combatTuning: data.tuning }));
    return data.tuning as CombatTuning;
  });

export const simulateCombatTuning = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({
    initData: init, tuning, seed: z.number().int().min(1).max(2_147_483_647),
    allies: z.array(z.string().refine((id) => units.has(id))).min(1).max(5),
    enemies: z.array(z.string().refine((id) => units.has(id))).min(1).max(5),
  }).parse(input))
  .handler(async ({ data }) => {
    const { combatAdmin } = await import("./combat-tuning.server");
    if (!await combatAdmin(data.initData)) throw new Error("Not allowed");
    const config = data.tuning as CombatTuning;
    const result = simulate(
      data.allies.map((id, slot) => makeUnit(units.get(id)!, "ally", slot, 1, config)),
      data.enemies.map((id, slot) => makeUnit(units.get(id)!, "enemy", slot, 1, config)),
      data.seed, 15, config,
    );
    return { win: result.win, ...summarizeBattle(result), events: result.events.length };
  });
