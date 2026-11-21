import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { displayName, verifyInitData } from "./telegram.server";
import { preserveServerAscension } from "./cloudsave-policy";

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
    await supabaseAdmin.from("game_saves").upsert({ telegram_id: user.id, player_name: name, ...(row ? {} : { data: {} }), updated_at: new Date().toISOString() });
    const saved = row?.data as Record<string, unknown> | undefined;
    return { name, data: saved && Object.keys(saved).length ? JSON.stringify(saved) : null };
  });

export const writeCloudSave = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ initData: z.string().min(1).max(4096), data: z.string().max(200_000) }).parse(d))
  .handler(async ({ data }) => {
    const user = await auth(data.initData);
    const parsed = JSON.parse(data.data) as Record<string, unknown>;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error: readError } = await supabaseAdmin.from("game_saves").select("data").eq("telegram_id", user.id).maybeSingle();
    if (readError) throw new Error("Save failed");
    const protectedData = preserveServerAscension(parsed, (row?.data ?? {}) as Record<string, unknown>);
    const { error } = await supabaseAdmin.from("game_saves").update({ data: protectedData as never, player_name: displayName(user).slice(0, 64), updated_at: new Date().toISOString() }).eq("telegram_id", user.id);
    if (error) throw new Error("Save failed");
    return { ok: true };
  });
