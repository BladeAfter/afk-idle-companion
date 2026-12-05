import { journalCurrencySnapshot } from "@/game/core/currencyLedger";

/** Optimistic JSON update: retry against the latest progress instead of overwriting a concurrent save. */
export async function updateGameSaveJson(
  telegramId: number,
  transform: (current: Record<string, unknown>) => Record<string, unknown>,
  playerName?: string,
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: row, error } = await supabaseAdmin
      .from("game_saves")
      .select("data,updated_at")
      .eq("telegram_id", telegramId)
      .maybeSingle();
    if (error || !row) throw new Error("Save failed");
    const current = (row.data ?? {}) as Record<string, unknown>;
    const next = journalCurrencySnapshot(
      current,
      transform(current),
      crypto.randomUUID(),
      new Date().toISOString(),
    );
    const updatedAt = new Date(Math.max(Date.now(), Date.parse(row.updated_at) + 1)).toISOString();
    const result = await supabaseAdmin
      .from("game_saves")
      .update({
        data: next as never,
        updated_at: updatedAt,
        ...(playerName === undefined ? {} : { player_name: playerName }),
      })
      .eq("telegram_id", telegramId)
      .eq("updated_at", row.updated_at)
      .select("telegram_id");
    if (result.error) throw new Error("Save failed");
    if (result.data?.length) return next;
  }
  throw new Error("Save failed");
}
