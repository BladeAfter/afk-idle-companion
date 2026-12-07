import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Administrative membership is read fresh, server-side; names never decide eligibility. */
export async function readCompetitionExclusions(db: SupabaseClient<Database>): Promise<Set<number>> {
  const ids = new Set<number>();
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db.from("admin_telegram_users").select("telegram_id")
      .order("telegram_id").range(offset, offset + 499);
    if (error) throw new Error("Não foi possível abrir a Arena");
    for (const row of data ?? []) ids.add(row.telegram_id);
    if ((data?.length ?? 0) < 500) return ids;
  }
}

/** Applied before database limits, so excluded accounts never occupy a leaderboard slot. */
export function competitionExclusionFilter(ids: ReadonlySet<number>): string {
  return `(${[...ids].join(",") || "0"})`;
}

export function competitiveRows<T extends { telegram_id: number }>(rows: readonly T[], excluded: ReadonlySet<number>): T[] {
  return rows.filter((row) => !excluded.has(row.telegram_id));
}

export function assertCompetitiveBattle(attacker: number, defender: number, excluded: ReadonlySet<number>): void {
  if (excluded.has(attacker) || excluded.has(defender)) throw new Error("Oponente não encontrado");
}