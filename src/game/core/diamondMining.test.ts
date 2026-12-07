import { describe, expect, it } from "vitest";
import {
  MICRO_DIAMOND,
  MINING_RATES_PER_DAY,
  canHeroMine,
  campaignMilestoneDiamonds,
  liveMiningEstimate,
  miningPreviewStatus,
  miningRateForRarity,
  settleMiningMicro,
  unlockedMiningSlots,
} from "./diamondMining";
import { stageRewards } from "./economy";

describe("sustainable diamond mining and Campaign milestones", () => {
  it("uses only existing rarities N..LR with approved SR-LR daily rates", () => {
    expect(miningRateForRarity("n")).toBe(0);
    expect(miningRateForRarity("r")).toBe(0);
    expect(miningRateForRarity("sr")).toBe(100);
    expect(miningRateForRarity("ssr")).toBe(260);
    expect(miningRateForRarity("ur")).toBe(350);
    expect(miningRateForRarity("lr")).toBe(460);
    expect(Object.keys(MINING_RATES_PER_DAY)).toEqual(["n", "r", "sr", "ssr", "ur", "lr"]);
  });

  it("requires 7 days account age, stage 30 cleared, hero Lv 30 and SR+ rarity", () => {
    expect(unlockedMiningSlots(29, 10)).toBe(0);
    expect(unlockedMiningSlots(30, 6)).toBe(0);
    expect(unlockedMiningSlots(30, 7)).toBe(1);
    expect(unlockedMiningSlots(60, 7)).toBe(2);
    expect(unlockedMiningSlots(100, 7)).toBe(3);
    expect(unlockedMiningSlots(200, 7)).toBe(4);
    expect(unlockedMiningSlots(350, 7)).toBe(5);
    expect(canHeroMine(29, "lr")).toBe(false);
    expect(canHeroMine(30, "r")).toBe(false);
    expect(canHeroMine(30, "sr")).toBe(true);
  });

  it("accumulates offline micro-diamonds proportionally and stops at 24h storage cap", () => {
    // 1 SR hero = 100/day; 12h offline => 50 exact diamonds
    const half = settleMiningMicro({ uncollectedMicro: 0, ratePerDay: 100, elapsedSeconds: 12 * 3600 });
    expect(half.uncollectedMicro).toBe(50 * MICRO_DIAMOND);
    // 48h offline => capped at 24h = 100 diamonds (no overflow beyond storage)
    const full = settleMiningMicro({ uncollectedMicro: 0, ratePerDay: 100, elapsedSeconds: 48 * 3600 });
    expect(full.uncollectedMicro).toBe(100 * MICRO_DIAMOND);
    expect(full.storageCapMicro).toBe(100 * MICRO_DIAMOND);
  });

  it("preserves accumulated fractions when swapping heroes or evolving rarity", () => {
    // 1 SR hero for 1000 seconds -> floor(100 * 1e6 * 1000 / 86400) = 1_157_407 micro (1.157407 diamonds)
    const first = settleMiningMicro({ uncollectedMicro: 0, ratePerDay: 100, elapsedSeconds: 1000 });
    expect(first.uncollectedMicro).toBe(1_157_407);
    // Evolve SR -> SSR (260/day) and mine another 1000 seconds -> preserves prior 1_157_407 micro
    const second = settleMiningMicro({ uncollectedMicro: first.uncollectedMicro, ratePerDay: 260, elapsedSeconds: 1000 });
    expect(second.uncollectedMicro).toBe(1_157_407 + Math.floor((260 * MICRO_DIAMOND * 1000) / 86_400));
    // Collecting whole diamonds leaves exact micro remainder
    const whole = Math.floor(second.uncollectedMicro / MICRO_DIAMOND);
    expect(whole).toBe(4);
    expect(second.uncollectedMicro - whole * MICRO_DIAMOND).toBeGreaterThan(0);
  });

  it("awards non-cumulative first-clear Campaign milestone diamonds (5 / 15 / 30)", () => {
    expect(campaignMilestoneDiamonds(1)).toBe(0);
    expect(campaignMilestoneDiamonds(4)).toBe(0);
    expect(campaignMilestoneDiamonds(5)).toBe(5);
    expect(campaignMilestoneDiamonds(10)).toBe(15);
    expect(campaignMilestoneDiamonds(15)).toBe(5);
    expect(campaignMilestoneDiamonds(20)).toBe(15);
    expect(campaignMilestoneDiamonds(50)).toBe(30);
    expect(campaignMilestoneDiamonds(100)).toBe(30);
    expect(stageRewards(1).diamonds).toBe(0);
    expect(stageRewards(5).diamonds).toBe(5);
    expect(stageRewards(10).diamonds).toBe(15);
    expect(stageRewards(50).diamonds).toBe(30);
  });

  it("computes live preview estimate capped at storage", () => {
    const status = { ...miningPreviewStatus({ stage: 50, vip: 0, vipExp: 0 }), ratePerDay: 100, storageCapMicro: 100 * MICRO_DIAMOND };
    const est = liveMiningEstimate(status, 3600_000 * 30);
    expect(est.claimable).toBe(100);
    expect(est.secondsToFull).toBe(0);
  });
});