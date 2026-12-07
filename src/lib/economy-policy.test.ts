import { describe, expect, it } from "vitest";
import { DAILY_LIMITS, applyEconomyOps, clientGameSnapshot, economyOpSchema, initialCloudSave, preserveServerEconomy } from "./economy-policy";
import { ENERGY_MAX, STAGE_ENERGY_COST, SUMMON_COST } from "@/game/core/economy";
import { GEAR, canEquip } from "@/game/equipment/catalog";
import { ALL_HEROES } from "@/game/heroes";
import { summonPool } from "@/game/core/summonPool";

const NOW = Date.UTC(2026, 11, 3, 12, 0, 0);
const DAY = "2026-12-03";
const base = () => ({
  gold: 1000, diamonds: 500, exp: 200, stage: 1, idleSince: NOW - 3_600_000,
  heroLevels: {} as Record<string, number>, shards: {} as Record<string, number>, stats: {} as Record<string, number>,
});

const run = (data: Record<string, unknown>, ops: Parameters<typeof applyEconomyOps>[1], id = "req-1") =>
  applyEconomyOps(data, ops, id, NOW);

describe("server-authoritative economy", () => {
  it("creates new accounts without acquired or equipped equipment", () => {
    expect(initialCloudSave(NOW)["gearInv"]).toEqual({});
    expect(initialCloudSave(NOW)["gearOn"]).toEqual({});
  });
  it("summoning grants no automatic equipment", () => {
    const { data, result } = applyEconomyOps({ ...initialCloudSave(NOW), diamonds: SUMMON_COST + 200 }, [{ kind: "summon" }], "no-summon-gear", NOW, () => 0);
    expect(result.ok).toBe(true);
    expect(data["gearInv"]).toEqual({});
    expect(data["gearOn"]).toEqual({});
  });
  it("keeps combat configuration and reward receipts private during normal save writes", () => {
    const receipts = {
      combatTuning: { units: { "bc-asta": { class: "Tank" } } },
      pveRequests: ["server-reward"], pveReplay: { requestId: "server-reward" }, guildBattleClaims: ["server-war"],
    };
    const merged = preserveServerEconomy({ ...base(), combatTuning: {}, pveRequests: [] }, { ...base(), ...receipts });
    expect(merged).toMatchObject(receipts);
    expect(merged["heroLevels"]).toEqual(base().heroLevels);
    for (const key of Object.keys(receipts)) expect(clientGameSnapshot(merged)).not.toHaveProperty(key);
    expect(preserveServerEconomy({ ...base(), ...receipts }, {})).not.toHaveProperty("combatTuning");
  });
  it("computes the AFK payout from the server's own stage and clock", () => {
    const { result } = run(base(), [{ kind: "afk" }]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.balances).toEqual({ gold: 4600, diamonds: 503, exp: 2000 });
  });

  it("computes a stage win from the server's stage and advances it", () => {
    const { data, result } = run(base(), [{ kind: "stage_win" }]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.balances.gold).toBe(3000);
    expect(result.balances.exp).toBe(700);
    expect(result.balances.diamonds).toBe(500);
    expect(data["stage"]).toBe(2);
  });

  it("rejects a hero upgrade the server balance cannot pay for and changes nothing", () => {
    const { data, result } = run({ ...base(), gold: 99 }, [{ kind: "upgrade_hero", heroId: "bc-noelle" }]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("Not enough gold");
    expect(data["gold"]).toBe(99);
    expect(data["heroLevels"]).toEqual({});
  });

  it("charges the server's own upgrade cost and raises the hero level", () => {
    const { data, result } = run({ ...base(), gold: 5000 }, [{ kind: "upgrade_hero", heroId: "bc-noelle" }]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.balances.gold).toBe(4900);
    expect(result.balances.exp).toBe(150);
    expect(data["heroLevels"]).toEqual({ "bc-noelle": 2 });
  });

  it("refuses insufficient EXP without deducting Gold", () => {
    const { data, result } = run({ ...base(), gold: 100, exp: 49 }, [{ kind: "upgrade_hero", heroId: "bc-noelle" }]);
    expect(result.ok).toBe(false);
    expect(data["gold"]).toBe(100);
    expect(data["exp"]).toBe(49);
    expect(data["heroLevels"]).toEqual({});
  });
  it("charges a five-level batch atomically and counts five upgrades", () => {
    const { data, result } = run({ ...base(), gold: 5200, exp: 2600, heroLevels: { "bc-noelle": 10 } }, [{ kind: "upgrade_hero", heroId: "bc-noelle", count: 5, expectedLevel: 10 }]);
    expect(result.ok).toBe(true);
    expect(result.balances).toEqual({ gold: 0, exp: 0, diamonds: 500 });
    expect(data["heroLevels"]).toEqual({ "bc-noelle": 15 });
    expect(data["stats"]).toMatchObject({ upgrades: 5 });
  });
  it("does not double-charge a repeated level request", () => {
    const first = run(base(), [{ kind: "upgrade_hero", heroId: "bc-noelle", count: 1, expectedLevel: 1 }]);
    const repeated = run(first.data, [{ kind: "upgrade_hero", heroId: "bc-noelle", count: 1, expectedLevel: 1 }]);
    expect(repeated.result.balances).toEqual(first.result.balances);
    expect(repeated.data["heroLevels"]).toEqual({ "bc-noelle": 2 });
  });
  it("rejects stale concurrent quotes instead of spending again", () => {
    const first = run(base(), [{ kind: "upgrade_hero", heroId: "bc-noelle", expectedLevel: 1 }]);
    const stale = run(first.data, [{ kind: "upgrade_hero", heroId: "bc-noelle", expectedLevel: 1 }], "other-request");
    expect(stale.result.ok).toBe(false);
    expect(stale.result.balances).toEqual(first.result.balances);
    expect(stale.data["heroLevels"]).toEqual({ "bc-noelle": 2 });
  });

  it("pays the daily reward once and refuses a second claim the same day", () => {
    const first = run(base(), [{ kind: "daily" }], "req-a");
    expect(first.result.ok).toBe(true);
    if (!first.result.ok) return;
    expect(first.result.balances.gold).toBe(51000);
    expect(first.result.balances.diamonds).toBe(600);
    const second = run(first.data, [{ kind: "daily" }], "req-b");
    expect(second.result.ok).toBe(false);
    if (second.result.ok) return;
    expect(second.result.error).toBe("Already claimed today");
    expect(second.result.balances.gold).toBe(51000);
  });

  it("applies the same request id only once", () => {
    const first = run(base(), [{ kind: "afk" }], "same");
    const again = run(first.data, [{ kind: "afk" }], "same");
    expect(again.result.ok).toBe(true);
    if (!again.result.ok) return;
    expect(again.result.balances.gold).toBe(4600);
  });

  it("blocks AFK claims past the daily limit", () => {
    let data: Record<string, unknown> = base();
    for (let i = 0; i < DAILY_LIMITS.afk; i++) {
      const r = run(data, [{ kind: "afk" }], `afk-${i}`);
      expect(r.result.ok).toBe(true);
      data = r.data;
    }
    const over = run(data, [{ kind: "afk" }], "afk-over");
    expect(over.result.ok).toBe(false);
    if (over.result.ok) return;
    expect(over.result.error).toBe("AFK limit reached for today");
  });

  it("never lets a save write set gold, gems, XP or hero levels", () => {
    const owned = {
      gold: 15_000, diamonds: 15_000, exp: 900, heroLevels: { "bc-noelle": 3 }, stage: 7,
      walletNet: -5_000, economyOwned: true,
    };
    const r = preserveServerEconomy(
      { gold: 999_999_999, diamonds: 999_999_999, exp: 999_999_999, heroLevels: { "bc-noelle": 999 }, stage: 999, walletNet: 0 },
      owned,
    );
    expect(r["gold"]).toBe(15_000);
    expect(r["diamonds"]).toBe(15_000);
    expect(r["exp"]).toBe(900);
    expect(r["heroLevels"]).toEqual({ "bc-noelle": 3 });
    expect(r["stage"]).toBe(7);
    expect(r["walletNet"]).toBe(-5_000);
    expect(r["economyOwned"]).toBe(true);
  });

  it("adopts the device values the first time the server takes ownership", () => {
    const r = preserveServerEconomy({ gold: 5000, diamonds: 300 }, {});
    expect(r["gold"]).toBe(5000);
    expect(r["diamonds"]).toBe(300);
    expect(r["economyOwned"]).toBe(true);
  });

  it("keeps the daily bucket on the server day it was earned", () => {
    const { data } = run(base(), [{ kind: "daily" }], "req-day");
    expect(data["lastDaily"]).toBe(DAY);
  });

  it("rolls the summon on the server and charges the summon cost", () => {
    const firstHeroId = summonPool("heroic", {})[0]!.id;
    const { data, result } = applyEconomyOps({ ...base(), diamonds: SUMMON_COST + 200 }, [{ kind: "summon" }], "req-sum", NOW, () => 0);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.balances.diamonds).toBe(200);
    expect(result.grants).toEqual([{ heroId: firstHeroId }]);
    expect(data["shards"]).toEqual({ [firstHeroId]: 10 });
  });

  it("refuses a summon the server balance cannot pay for", () => {
    const { result } = applyEconomyOps({ ...base(), diamonds: 100 }, [{ kind: "summon" }], "req-sum2", NOW, () => 0);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("Not enough gems");
    expect(result.balances.diamonds).toBe(100);
  });

  it("rolls Fortuna server-side and pays the prize it rolled", () => {
    const { data, result } = applyEconomyOps({ ...base(), diamonds: 10_500 }, [{ kind: "fortune", count: 1 }], "req-fort", NOW, () => 0);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.balances.diamonds).toBe(500);
    expect(result.grants).toEqual([{ slot: 0, label: "Herói SSR", heroId: "bc-noelle" }]);
    expect(data["shards"]).toEqual({ "bc-noelle": 10 });
    expect(data["fortuneSpins"]).toBe(1);
    expect(result.state["fortuneSpins"]).toBe(1);
    expect(result.state["shards"]).toEqual({ "bc-noelle": 10 });
  });

  it("charges exactly 85000 gems for ten Fortuna spins and rejects 84999", () => {
    const paid = run({ ...base(), diamonds: 85_500 }, [{ kind: "fortune", count: 10 }], "ten-fortune");
    expect(paid.result.ok).toBe(true);
    expect(paid.result.balances.diamonds).toBe(500);
    const insufficient = run({ ...base(), diamonds: 84_999 }, [{ kind: "fortune", count: 10 }], "ten-fortune-low");
    expect(insufficient.result.ok).toBe(false);
    expect(insufficient.result.balances.diamonds).toBe(84_999);
  });

  it("validates summon (1, 10, 100) and fortune (1, 10) through the runtime schema", () => {
    expect(economyOpSchema.safeParse({ kind: "summon", count: 1 }).success).toBe(true);
    expect(economyOpSchema.safeParse({ kind: "summon", count: 10 }).success).toBe(true);
    expect(economyOpSchema.safeParse({ kind: "summon", count: 100 }).success).toBe(true);
    expect(economyOpSchema.safeParse({ kind: "summon", count: 50 }).success).toBe(false);
    expect(economyOpSchema.safeParse({ kind: "fortune", count: 1 }).success).toBe(true);
    expect(economyOpSchema.safeParse({ kind: "fortune", count: 10 }).success).toBe(true);
    expect(economyOpSchema.safeParse({ kind: "fortune", count: 5 }).success).toBe(false);
  });

  it("executes a 100-pull summon atomically on the server and returns full state", () => {
    const firstHeroId = summonPool("heroic", {})[0]!.id;
    const startDiamonds = SUMMON_COST * 100 + 500;
    const { data, result } = applyEconomyOps({ ...base(), diamonds: startDiamonds }, [{ kind: "summon", count: 100 }], "req-sum-100", NOW, () => 0);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.balances.diamonds).toBe(500);
    expect(result.grants).toHaveLength(100);
    expect((data["stats"] as Record<string, number>)["summons"]).toBe(100);
    expect((result.state["shards"] as Record<string, number>)["bc-asta"]).toBeUndefined();
    expect((result.state["shards"] as Record<string, number>)[firstHeroId]).toBe(1000);
  });

  it("regenerates and deducts campaign energy on the server using the shared rules", () => {
    const tenMinsAgo = NOW - 10 * 60_000;
    const { data, result } = run({ ...base(), energy: 50, energyAt: tenMinsAgo }, [{ kind: "spend_energy", amount: STAGE_ENERGY_COST }], "req-en-1");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // 50 + 10 regenerated - 6 spent = 54
    expect(data["energy"]).toBe(54);
    expect(result.state["energy"]).toBe(54);
    const tooLow = run({ ...base(), energy: 2, energyAt: NOW }, [{ kind: "spend_energy", amount: STAGE_ENERGY_COST }], "req-en-2");
    expect(tooLow.result.ok).toBe(false);
  });

  it("validates gear ownership and class compatibility on the server", () => {
    const hero = ALL_HEROES[0]!;
    const validGear = GEAR.find((g) => canEquip(g, hero))!;
    const invalidGear = GEAR.find((g) => !canEquip(g, hero));
    const noItem = run({ ...base(), gearInv: {} }, [{ kind: "equip_gear", heroId: hero.id, gearId: validGear.id }], "req-eq-0");
    expect(noItem.result.ok).toBe(false);
    const equipped = run({ ...base(), gearInv: { [validGear.id]: 1 } }, [{ kind: "equip_gear", heroId: hero.id, gearId: validGear.id }], "req-eq-1");
    expect(equipped.result.ok).toBe(true);
    if (invalidGear) {
      const wrongClass = run({ ...base(), gearInv: { [invalidGear.id]: 1 } }, [{ kind: "equip_gear", heroId: hero.id, gearId: invalidGear.id }], "req-eq-2");
      expect(wrongClass.result.ok).toBe(false);
    }
  });

  it("saves unique validated formation and profile hero on the server and protects vip/playerLevel", () => {
    const { data, result } = run(base(), [
      { kind: "set_formation", formation: ["bc-asta", "bc-asta", "bc-yuno", null, "unknown-hero"] },
      { kind: "set_profile_hero", heroId: "bc-yuno" },
    ], "req-form-1");
    expect(result.ok).toBe(true);
    expect(data["formation"]).toEqual(["bc-asta", null, "bc-yuno", null, null]);
    expect(data["profileHeroId"]).toBe("bc-yuno");

    const guarded = preserveServerEconomy(
      { vip: 15, playerLevel: 999, gearOn: { "bc-asta": { weapon: "fake" } }, formation: ["bc-noelle", null, null, null, null] },
      { ...initialCloudSave(NOW), vip: 0, playerLevel: 1, gearOn: {}, formation: ["bc-asta", null, null, null, null] },
    );
    expect(guarded["vip"]).toBe(0);
    expect(guarded["playerLevel"]).toBe(1);
    expect(guarded["gearOn"]).toEqual({});
    expect(guarded["formation"]).toEqual(["bc-asta", null, null, null, null]);
    expect(guarded["energy"]).toBe(ENERGY_MAX);
  });
});
