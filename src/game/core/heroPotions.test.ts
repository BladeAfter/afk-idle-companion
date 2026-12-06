import { describe, expect, it } from "vitest";
import { HERO_POTIONS, HERO_XP_REWARDS, heroPotionReward, potionsForXp, addPotionReward } from "./heroPotions";
import { applyEconomyOps, initialCloudSave } from "@/lib/economy-policy";
const now = Date.UTC(2026, 11, 6, 12);
describe("approved Hero XP potions", () => {
  for (const [id, quantity, xp, gems, dailyLimit, chapter] of [
    ["basic",20,2000,200,10,1], ["medium",20,10000,900,8,2], ["advanced",10,25000,2000,5,5],
    ["superior",10,50000,3800,4,10], ["legendary",10,100000,7200,3,15], ["divine",5,250000,17000,2,25],
  ] as const) {
    it(`${id} has the approved pack, price, daily limit and chapter`, () => {
      const potion = HERO_POTIONS.find(p => p.id === id);
      expect(potion).toMatchObject({ quantity, gems, dailyLimit, chapter });
      expect(potion ? potion.xp * potion.quantity : 0).toBe(xp);
    });
  }
  for (const [activity, base, cap] of Object.entries(HERO_XP_REWARDS).map(([key, value]) => [key, value.base, value.cap] as const)) {
    it(`${activity} uses its approved base and ceiling`, () => {
      expect(heroPotionReward(activity as keyof typeof HERO_XP_REWARDS, 1)).toBe(base);
      expect(heroPotionReward(activity as keyof typeof HERO_XP_REWARDS, 100000)).toBe(cap);
    });
  }
  it("gives inactive participants no XP", () => { expect(heroPotionReward("guildBoss", 25, 0)).toBe(0); });
  it("partial contribution cannot earn full rewards", () => { expect(heroPotionReward("guildWarWin", 1, .5)).toBe(2500); });
  it("decomposes reward XP into actual approved potion units", () => { expect(potionsForXp(58500)).toEqual({ divine:1, superior:1, advanced:1, medium:2 }); });
  it("preserves existing potion quantities", () => { expect(addPotionReward({ basic:4 }, 200)).toEqual({ basic:6 }); });
  it("buys real items without converting them to XP", () => {
    const start = { ...initialCloudSave(now), diamonds: 200, exp: 70 };
    const first = applyEconomyOps(start, [{ kind:"purchase_potions", potionId:"basic" }], "purchase-1", now);
    expect(first.result.ok).toBe(true); expect(first.data["potionInv"]).toEqual({ basic:20 });
    expect(first.result.balances).toEqual({ gold:0, diamonds:0, exp:70 });
    expect(first.data["vipExp"]).toBe(200);
  });
  it("explicit use consumes items and credits XP exactly once", () => {
    const start = { ...initialCloudSave(now), potionInv:{ basic:20 }, exp:70 };
    const first = applyEconomyOps(start,[{kind:"use_potions",potionId:"basic",count:2}],"use-1",now);
    expect(first.result.balances.exp).toBe(270); expect(first.data["potionInv"]).toEqual({basic:18});
    const replay = applyEconomyOps({ ...first.data, economyApplied:[] },[{kind:"use_potions",potionId:"basic",count:2}],"use-1",now);
    expect(replay.result.balances.exp).toBe(270); expect(replay.data["potionInv"]).toEqual({basic:18});
  });
  it("rejects potion use above inventory quantity", () => {
    const start={...initialCloudSave(now),potionInv:{basic:1}};
    const outcome=applyEconomyOps(start,[{kind:"use_potions",potionId:"basic",count:2}],"use-low",now);
    expect(outcome.result.ok).toBe(false);expect(outcome.data["potionInv"]).toEqual({basic:1});expect(outcome.result.balances.exp).toBe(0);
  });
  it("enforces chapter locks", () => {
    const outcome=applyEconomyOps({...initialCloudSave(now),diamonds:100000},[{kind:"purchase_potions",potionId:"divine"}],"locked",now);
    expect(outcome.result.ok).toBe(false);expect(outcome.result.balances.diamonds).toBe(100000);
  });
  it("enforces daily purchase limits and resets on the next UTC day", () => {
    let data: Record<string, unknown>={...initialCloudSave(now),diamonds:100000};
    for(let i=0;i<10;i++) { const outcome=applyEconomyOps(data,[{kind:"purchase_potions",potionId:"basic"}],`buy-${i}`,now);expect(outcome.result.ok).toBe(true);data=outcome.data; }
    const over=applyEconomyOps(data,[{kind:"purchase_potions",potionId:"basic"}],"over",now);expect(over.result.ok).toBe(false);
    const tomorrow=applyEconomyOps(data,[{kind:"purchase_potions",potionId:"basic"}],"tomorrow",now+86400000);expect(tomorrow.result.ok).toBe(true);
  });
  it("preserves existing campaign Gold, Gems and EXP with complementary potion rewards", () => {
    const outcome=applyEconomyOps(initialCloudSave(now),[{kind:"stage_win"}],"campaign",now);
    expect(outcome.result.balances).toEqual({gold:2000,exp:500,diamonds:10});expect(outcome.data["potionInv"]).toEqual({basic:1});
  });
});