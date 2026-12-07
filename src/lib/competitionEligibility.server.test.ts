import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { assertCompetitiveBattle, competitionExclusionFilter, competitiveRows, readCompetitionExclusions } from "./competitionEligibility.server";

describe("administrators excluded from competition", () => {
  const henry = 8118569391;
  const excluded = new Set([henry]);

  it("excludes HENRY NFT from every player leaderboard while retaining regular players and their order", () => {
    const rows = [{ telegram_id: 100, name: "Player A" }, { telegram_id: henry, name: "Henry ⚡NFT 💎" }, { telegram_id: 200, name: "Player B" }];
    expect(competitiveRows(rows, excluded).map((row) => row.telegram_id)).toEqual([100, 200]);
    expect(competitiveRows(rows, new Set()).map((row) => row.telegram_id)).toEqual([100, henry, 200]);
  });

  it("blocks a direct Arena challenge against the admin even when the opponent ID is supplied manually", () => {
    expect(() => assertCompetitiveBattle(100, henry, excluded)).toThrow("Oponente não encontrado");
    expect(() => assertCompetitiveBattle(100, 200, excluded)).not.toThrow();
  });

  it("prevents administrative accounts entering ranked battles as attackers", () => {
    expect(() => assertCompetitiveBattle(henry, 100, excluded)).toThrow("Oponente não encontrado");
  });

  it("filters by verified ID, never by an editable admin-like name", () => {
    expect(competitiveRows([{ telegram_id: 100, name: "Henry NFT" }], excluded)).toHaveLength(1);
    expect(competitiveRows([{ telegram_id: henry, name: "Renamed admin" }], excluded)).toEqual([]);
  });

  it("produces exclusion filters before rank and opponent query limits", () => {
    expect(competitionExclusionFilter(excluded)).toBe("(8118569391)");
    expect(competitionExclusionFilter(new Set())).toBe("(0)");
  });

  it("reads administrative membership fresh and includes admins beyond the first page", async () => {
    const range = vi.fn().mockResolvedValueOnce({ data: Array.from({ length: 500 }, (_, i) => ({ telegram_id: i + 1 })), error: null })
      .mockResolvedValueOnce({ data: [{ telegram_id: henry }], error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    const db = { from: () => ({ select: () => ({ order: () => ({ range }) }) }) } as unknown as SupabaseClient<Database>;
    const firstRead = await readCompetitionExclusions(db);
    expect(firstRead.size).toBe(501);
    expect(firstRead.has(henry)).toBe(true);
    expect(range).toHaveBeenNthCalledWith(2, 500, 999);
    expect(await readCompetitionExclusions(db)).toEqual(new Set());
  });

  it("fails closed if the administrative membership cannot be checked", async () => {
    const db = { from: () => ({ select: () => ({ order: () => ({ range: async () => ({ data: null, error: { message: "Unavailable" } }) }) }) }) } as unknown as SupabaseClient<Database>;
    await expect(readCompetitionExclusions(db)).rejects.toThrow("Não foi possível abrir a Arena");
  });
});