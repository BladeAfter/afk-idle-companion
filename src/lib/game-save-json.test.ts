import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateGameSaveJson } from "./game-save-json.server";
import { initialCloudSave } from "./economy-policy";
import { applyTutorialIntent, tutorialState } from "@/game/core/tutorial";
import { GUILD_CREATION_COST } from "@/game/core/guildEconomy";
import { guildCreationPayment, recordGuildCreationPayment } from "./guild-creation-policy";
const db = vi.hoisted(() => ({
  row: { data: { gold: 50 } as Record<string, unknown>, updated_at: "2026-12-02T12:00:00.000Z" },
  conflict: false,
  alwaysConflict: false,
  concurrentData: null as Record<string, unknown> | null,
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: structuredClone(db.row), error: null }) }),
      }),
      update: (patch: typeof db.row) => {
        const filters: Record<string, unknown> = {};
        const builder = {
          eq: (key: string, value: unknown) => {
            filters[key] = value;
            return builder;
          },
          select: async () => {
            if (db.conflict || db.alwaysConflict) {
              db.conflict = false;
              db.row = { data: db.concurrentData ?? { gold: 999 }, updated_at: "2026-12-02T12:00:00.010Z" };
              return { data: [], error: null };
            }
            if (filters["updated_at"] !== db.row.updated_at) return { data: [], error: null };
            db.row = patch;
            return { data: [{ telegram_id: 1 }], error: null };
          },
        };
        return builder;
      },
    }),
  },
}));
beforeEach(() => {
  db.row = { data: { gold: 50 }, updated_at: "2026-12-02T12:00:00.000Z" };
  db.conflict = false;
  db.alwaysConflict = false;
  db.concurrentData = null;
});

describe("guild creation charge", () => {
  it("charges exactly 30,000 gems at the balance boundary and journals the debit", async () => {
    expect(GUILD_CREATION_COST).toBe(30_000);
    db.row.data = { gold: 50, diamonds: 30_000 };
    const save = await updateGameSaveJson(1, current => recordGuildCreationPayment(current, "guild-one", undefined));
    expect(save["diamonds"]).toBe(0);
    expect(save["gold"]).toBe(50);
    expect(guildCreationPayment(save)).toEqual({ guildId: "guild-one", paid: true });
    expect(save["virtualCurrencyHistory"]).toEqual([expect.objectContaining({ currency: "gems", delta: -30_000 })]);
  });

  it("reuses an existing debit after a simultaneous request settles the same guild", async () => {
    db.row.data = { diamonds: 60_000 };
    db.conflict = true;
    db.concurrentData = {
      ...recordGuildCreationPayment(db.row.data, "guild-one", undefined),
      virtualCurrencyHistory: [{ currency: "gems", delta: -30_000 }],
    };
    const save = await updateGameSaveJson(1, current => recordGuildCreationPayment(current, "guild-one", undefined));
    expect(save["diamonds"]).toBe(30_000);
    expect(save["virtualCurrencyHistory"]).toHaveLength(1);
    expect(guildCreationPayment(save)?.paid).toBe(true);
  });

  it("rejects consistently if a concurrent spend leaves fewer than 30,000 gems", async () => {
    db.row.data = { diamonds: 30_000 };
    db.conflict = true;
    db.concurrentData = { diamonds: 29_999 };
    const save = await updateGameSaveJson(1, current => recordGuildCreationPayment(current, "guild-one", undefined));
    expect(save["diamonds"]).toBe(29_999);
    expect(guildCreationPayment(save)).toEqual({ guildId: "guild-one", paid: false });
    expect(save["virtualCurrencyHistory"]).toEqual([]);
    const replenished = { ...save, diamonds: 60_000 };
    expect(recordGuildCreationPayment(replenished, "guild-one", "guild-one")).toBe(replenished);
  });

  it("rejects an action superseded by a different founding receipt", () => {
    const current = { diamonds: 60_000, guildCreationPayment: { guildId: "new-guild", paid: true } };
    expect(() => recordGuildCreationPayment(current, "old-guild", undefined)).toThrow("guild.operation_failed");
    expect(current.diamonds).toBe(60_000);
  });
});
describe("account preference JSON concurrency", () => {
  it("re-reads a concurrent starter claim instead of crediting another five heroes", async () => {
    await updateGameSaveJson(1, current => ({ ...current }));
    db.row.data = initialCloudSave(1000);
    const claimed = applyTutorialIntent(db.row.data, "starter", undefined, 2000, () => 0);
    db.concurrentData = claimed;
    db.conflict = true;
    const result = await updateGameSaveJson(1, current => applyTutorialIntent(current, "starter", undefined, 2000, () => .55));
    const tutorial = tutorialState(db.row.data["tutorial"]);
    expect(tutorial?.starterHeroIds).toHaveLength(5);
    expect(Object.values(db.row.data["shards"] as Record<string, number>)).toEqual([10,10,10,10,10]);
    expect(tutorialState(result["tutorial"])?.starterHeroIds).toEqual(tutorialState(claimed["tutorial"])?.starterHeroIds);
    expect(db.row.data["gold"]).toBe(0);
    expect(db.row.data["diamonds"]).toBe(0);
  });
  it("re-reads a concurrent progress update and changes only language metadata", async () => {
    db.conflict = true;
    await updateGameSaveJson(1, (current) => ({
      ...current,
      languagePreference: { preferred_language: "de-DE" },
    }));
    expect(db.row.data["gold"]).toBe(999);
    expect(db.row.data["languagePreference"]).toEqual({ preferred_language: "de-DE" });
  });
  it("fails safely rather than overwriting another writer after repeated conflicts", async () => {
    db.alwaysConflict = true;
    await expect(
      updateGameSaveJson(1, (current) => ({ ...current, languagePreference: {} })),
    ).rejects.toThrow("Save failed");
    expect(db.row.data["languagePreference"]).toBeUndefined();
  });
});
