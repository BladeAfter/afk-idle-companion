import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useI18n } from "@/i18n";
import { getAdminPerfTelemetry, type AdminPerfSummary } from "@/lib/perfTelemetry.functions";

export function AdminPerfMetricsSection() {
  const { t, n } = useI18n();
  const fetchPerf = useServerFn(getAdminPerfTelemetry);
  const [summary, setSummary] = useState<AdminPerfSummary | null>(null);
  const [days, setDays] = useState<7 | 30>(7);

  const load = useCallback(async (windowDays: 7 | 30) => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData) return;
    try {
      setSummary(await fetchPerf({ data: { initData, days: windowDays } }));
    } catch { /* non-admin or unavailable */ }
  }, [fetchPerf]);

  useEffect(() => { void load(days); }, [load, days]);

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-bold text-primary">{t("admin.perf_title")}</h2>
        <div className="flex gap-1">
          {([7, 30] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`rounded border px-2 py-0.5 ${days === d ? "border-primary text-primary font-bold" : "border-border text-muted-foreground"}`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>
      {!summary || summary.samples === 0 ? (
        <p className="text-muted-foreground">{t("admin.perf_empty")}</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-1.5">
            <div className="rounded border border-border bg-background/60 p-2"><span>{t("admin.perf_load")}</span><b className="block text-primary">{n(summary.avgLoadMs)} ms</b></div>
            <div className="rounded border border-border bg-background/60 p-2"><span>{t("admin.perf_fps")}</span><b className="block text-primary">{summary.avgFps} FPS</b></div>
            <div className="rounded border border-border bg-background/60 p-2"><span>{t("admin.perf_data")}</span><b className="block">{n(summary.avgTransferKb)} KB</b></div>
            <div className="rounded border border-border bg-background/60 p-2"><span>{t("admin.perf_errors")}</span><b className="block">{n(summary.loadFailures)} / {n(summary.connectionErrors)} / {n(summary.reconnects)}</b></div>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {(["low", "medium", "high", "ultra"] as const).map((q) => (
              <span key={q} className="rounded border border-border bg-background/60 px-2 py-0.5">
                {t(`gfx.q_${q}`)}: <b>{summary.qualityCounts[q] ?? 0}</b>
              </span>
            ))}
          </div>
          {summary.topScreens.length > 0 && (
            <div className="border-t border-border pt-1.5">
              <b className="text-muted-foreground">{t("admin.perf_screens")}</b>
              {summary.topScreens.map((s) => (
                <div key={s.screen} className="flex justify-between"><span>{s.screen}</span><b>{n(s.avg_ms)} ms</b></div>
              ))}
            </div>
          )}
          {summary.topAssets.length > 0 && (
            <div className="border-t border-border pt-1.5">
              <b className="text-muted-foreground">{t("admin.perf_assets")}</b>
              {summary.topAssets.map((a) => (
                <div key={a.asset} className="flex justify-between gap-2"><span className="truncate">{a.asset}</span><b className="shrink-0">{n(a.max_kb)} KB</b></div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}