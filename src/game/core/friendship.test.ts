import { describe, expect, it } from "vitest";
import { DAILY_HEARTS_LIMIT, FRIEND_GIFT, FRIEND_LIMIT, FRIEND_ODDS, friendshipCost, friendshipPick } from "./friendship";
describe("approved friendship rules", () => {
  it("costs 100, 1000 and 10000 hearts", () => { expect([friendshipCost(1),friendshipCost(10),friendshipCost(100)]).toEqual([100,1000,10000]); });
  it("allows 30 friends", () => { expect(FRIEND_LIMIT).toBe(30); });
  it("gifts 10 hearts", () => { expect(FRIEND_GIFT).toBe(10); });
  it("collects at most 300 per day", () => { expect(DAILY_HEARTS_LIMIT).toBe(300); });
  it("uses exactly 75/23/2 percent from existing pools", () => {
    expect(FRIEND_ODDS.map(x=>x.chance)).toEqual([75,23,2]);
    for (const [roll,rarity] of [[0,"n"],[0.74999,"n"],[0.75,"r"],[0.97999,"r"],[0.98,"sr"],[0.999,"sr"]] as const) {
      let call=0;
      const picked = friendshipPick(()=>call++===0?roll:0);
      expect(picked.rarity).toBe(rarity);
      expect(picked.universe).not.toBe("black-clover");
      expect(picked.universe).not.toBe("dragon-ball");
    }
  });
});