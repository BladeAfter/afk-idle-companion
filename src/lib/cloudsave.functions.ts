import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { displayName, verifyInitData } from "./telegram.server";
import { preserveServerAscension } from "./cloudsave-policy";
import { clientGameSnapshot, initialCloudSave, ownsEconomy, syncServerEnergy } from "./economy-policy";

async function auth(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("Telegram not configured");
  const user = await verifyInitData(initData, token);
  if (!user) throw new Error("Invalid Telegram session");
  return user;
}

/** Loads (or creates) the save for the verified Telegram user; always refreshes the name from the profile. */
export const loadCloudSave = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: z.string().min(1).max(4096) }).parse(d))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const name = displayName(user).slice(0, 64);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.from("game_saves").select("data").eq("telegram_id", user.id).maybeSingle();
    if (error) throw new Error("Load failed");
    const saved = row?.data as Record<string, unknown> | undefined;
    const now = Date.now();
    if (!row || !saved || !Object.keys(saved).length) {
      const initial = initialCloudSave(now, name);
      const { error: upErr } = await supabaseAdmin
        .from("game_saves")
        .upsert({ telegram_id: user.id, player_name: name, data: initial as never, updated_at: new Date(now).toISOString() }, { onConflict: "telegram_id", ignoreDuplicates: true });
      if (upErr) throw new Error("Load failed");
      const { data: created, error: readErr } = await supabaseAdmin.from("game_saves").select("data").eq("telegram_id", user.id).single();
      if (readErr || !created) throw new Error("Load failed");
      return { name, data: JSON.stringify(clientGameSnapshot(created.data as Record<string, unknown>)) };
    }
    const { updateGameSaveJson } = await import("./game-save-json.server");
    const merged = await updateGameSaveJson(
      user.id,
      (current) => {
        const synced = syncServerEnergy(current, now);
        return ownsEconomy(synced) ? { ...synced, playerName: name } : { ...synced, playerName: name, economyOwned: true };
      },
      name,
    );
    return { name, data: JSON.stringify(clientGameSnapshot(merged)) };
  });

export const writeCloudSave = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: z.string().min(1).max(4096), data: z.string().max(200_000) }).parse(d))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const parsed = JSON.parse(data.data) as Record<string, unknown>;
    const { updateGameSaveJson } = await import("./game-save-json.server");
    await updateGameSaveJson(user.id, current => preserveServerAscension(parsed, current), displayName(user).slice(0, 64));
    return { ok: true };
  });
