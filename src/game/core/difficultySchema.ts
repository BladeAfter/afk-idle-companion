import { z } from "zod";
import type { PveDifficultyConfig } from "./difficulty";

const band = z.object({
  from: z.number().int().min(1).max(1_000_000),
  to: z.number().int().min(1).max(1_000_000).nullable(),
  growth: z.number().min(1).max(1.1),
});
const mode = z.object({
  initialPower: z.number().min(1).max(1_000_000_000),
  bands: z.array(band).min(1).max(8),
  bossEvery: z.number().int().min(0).max(10_000),
  superEvery: z.number().int().min(0).max(10_000),
  supremeEvery: z.number().int().min(0).max(10_000),
});
export const pveDifficultySchema: z.ZodType<PveDifficultyConfig> = z.object({
  version: z.literal(1),
  active: z.boolean(),
  campaign: mode,
  tower: mode,
  bossMultipliers: z.object({
    boss: z.number().min(1).max(5),
    grand: z.number().min(1).max(5),
    mythic: z.number().min(1).max(5),
  }),
}).superRefine((config, context) => {
  for (const mode of [config.campaign, config.tower]) {
    if (mode.bands[0]?.from !== 1) context.addIssue({ code: "custom", message: "The first band must start at stage 1" });
    if (mode.bands.at(-1)?.to !== null) context.addIssue({ code: "custom", message: "The last band must remain expandable" });
    mode.bands.forEach((band, index) => {
      if (band.to !== null && band.to < band.from) context.addIssue({ code: "custom", message: "Invalid band range" });
      const next = mode.bands[index + 1];
      if (next && (band.to === null || next.from !== band.to + 1)) context.addIssue({ code: "custom", message: "Bands must be continuous" });
    });
  }
  if (config.campaign.superEvery && config.campaign.superEvery % config.campaign.bossEvery !== 0) context.addIssue({ code: "custom", message: "Campaign super boss cadence must overlap a boss" });
  if (config.tower.superEvery && config.tower.superEvery % config.tower.bossEvery !== 0) context.addIssue({ code: "custom", message: "Tower super boss cadence must overlap a boss" });
});
