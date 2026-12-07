import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { verifyInitData } from "./telegram.server";

export interface AdminPerfSummary {
  days: number;
  samples: number;
  avgLoadMs: number;
  avgFps: number;
  avgTransferKb: number;
  loadFailures: number;
  connectionErrors: number;
  reconnects: number;
  qualityCounts: Partial<Record<"low" | "medium" | "high" | "ultra", number>>;
  topScreens: Array<{ screen: string; avg_ms: number; samples: number }>;
  topAssets: Array<{ asset: string; max_kb: number; samples: number }>;
}

const reportSchema = z.object({
  quality: z.enum(["low", "medium", "high", "ultra"]),
  dataSaver: z.boolean(),
  autoOptimize: z.boolean(),
  loadMs: z.number().int().min(0).max(600_000),
  avgFps: z.number().int().min(0).max(240),
  transferKb: z.number().int().min(0).max(500_000),
  loadFailures: z.number().int().min(0).max(1000),
  connectionErrors: z.number().int().min(0).max(1000),
  reconnects: z.number().int().min(0).max(1000),
  heaviestScreen: z.string().max(64),
  screenRenderMs: z.number().int().min(0).max(120_000),
  heaviestAsset: z.string().max(120),
  heaviestAssetKb: z.number().int().min(0).max(100_000),
});

/** Records one anonymized technical performance sample (no player identity or financial data). */
export const reportClientPerfMetric = createServerFn({ method: "POST" })
  .inputValidator((input) => reportSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("client_perf_metrics").insert({
      quality: data.quality,
      data_saver: data.dataSaver,
      auto_optimize: data.autoOptimize,
      load_ms: data.loadMs,
      avg_fps: data.avgFps,
      transfer_kb: data.transferKb,
      load_failures: data.loadFailures,
      connection_errors: data.connectionErrors,
      reconnects: data.reconnects,
      heaviest_screen: data.heaviestScreen || "/",
      screen_render_ms: data.screenRenderMs,
      heaviest_asset: data.heaviestAsset,
      heaviest_asset_kb: data.heaviestAssetKb,
    });
    return { ok: !error };
  });

/** Admin-only aggregated technical performance telemetry for /admin-economy. */
export const getAdminPerfTelemetry = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ initData: z.string().min(1).max(4096), days: z.number().int().min(1).max(90).optional() }).parse(input))
  .handler(async ({ data }): Promise<AdminPerfSummary> => {
    const token = process.env["TELEGRAM_BOT_TOKEN"];
    if (!token) throw new Error("Telegram não configurado");
    const user = await verifyInitData(data.initData, token);
    if (!user) throw new Error("Sessão do Telegram inválida");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: allowed } = await supabaseAdmin.rpc("is_admin_telegram_user", { p_telegram_id: user.id });
    if (!allowed) throw new Error("mining.err_admin_forbidden");
    const { data: summary, error } = await supabaseAdmin.rpc("get_perf_telemetry_summary", { p_days: data.days ?? 7 });
    if (error || !summary) throw new Error("mining.err_generic");
    return summary as unknown as AdminPerfSummary;
  });