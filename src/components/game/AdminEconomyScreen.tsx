import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useI18n } from "@/i18n";
import { serverMessage } from "@/i18n/serverMessages";
import {
  getAdminEconomyDashboard,
  reviewAdminSuspiciousFlag,
  updateAdminDiamondConfig,
} from "@/lib/mining.functions";
import type { AdminDiamondConfig, AdminEconomyMetrics, AdminSuspiciousFlag } from "@/game/core/diamondMining";
import { AdminSocialMissionsSection } from "./AdminSocialMissionsSection";
import { AdminPerfMetricsSection } from "./AdminPerfMetricsSection";
import { AdminPveDifficultySection } from "./AdminPveDifficultySection";
import { AdminSummonSection } from "./AdminSummonSection";
import { AdminArenaSection } from "./AdminArenaSection";
import { AdminWithdrawalsSection } from "./AdminWithdrawalsSection";
import { AdminShopSection } from "./AdminShopSection";
import { AdminPromoPacksSection } from "./AdminPromoPacksSection";
import { GameArt } from "./GameArt";

export function AdminEconomyScreen() {
  const { t, n, locale } = useI18n();
  const loadFn = useServerFn(getAdminEconomyDashboard);
  const saveFn = useServerFn(updateAdminDiamondConfig);
  const reviewFn = useServerFn(reviewAdminSuspiciousFlag);

  const [metrics, setMetrics] = useState<AdminEconomyMetrics | null>(null);
  const [cfg, setCfg] = useState<AdminDiamondConfig | null>(null);
  const [flags, setFlags] = useState<AdminSuspiciousFlag[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData) { setError(t("mining.err_admin_forbidden")); return; }
    setBusy(true); setError(null);
    try {
      const res = await loadFn({ data: { initData } });
      setMetrics(res.metrics);
      setCfg(res.metrics.config ?? null);
      setFlags(res.flags);
    } catch (err) {
      setError(err instanceof Error ? serverMessage(t, err.message) : t("mining.err_admin_forbidden"));
    } finally { setBusy(false); }
  }, [loadFn, locale]); // Translation functions change on render; reload only when the language changes.

  useEffect(() => { void load(); }, [load]);

  const saveConfig = async () => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData || !cfg || busy) return;
    setBusy(true); setNote(null); setError(null);
    try {
      await saveFn({ data: { initData, patch: cfg } });
      setNote(t("admin.saved"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? serverMessage(t, err.message) : t("mining.err_generic"));
    } finally { setBusy(false); }
  };

  const reviewFlag = async (flagId: string, status: "cleared" | "confirmed") => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData || busy) return;
    setBusy(true);
    try {
      await reviewFn({ data: { initData, flagId, status } });
      await load();
    } catch (err) {
      setError(err instanceof Error ? serverMessage(t, err.message) : t("mining.err_generic"));
    } finally { setBusy(false); }
  };

  const numVal = (val: number | undefined) => n(Number(val ?? 0));

  return (
    <div className="reference-viewport">
      <main className="reference-stage flex flex-col gap-3 overflow-y-auto bg-background p-4 text-foreground" aria-label={t("admin.title")}>
        <header className="flex items-center justify-between gap-2 border-b border-border pb-2">
          <Link to="/" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border" aria-label={t("common.back")}><GameArt name="back" className="h-5 w-5" /></Link>
          <h1 className="font-display text-base font-bold text-primary">{t("admin.title")}</h1>
          <button type="button" disabled={busy} onClick={() => void load()} aria-label={t("arena.refresh")} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border text-sm font-bold">↻</button>
        </header>

        {error && <p className="rounded-lg border border-destructive/50 bg-destructive/15 p-3 text-center text-xs font-bold text-destructive-foreground">{error}</p>}
        {note && <p className="rounded-lg border border-primary/50 bg-primary/15 p-2 text-center text-xs font-bold text-primary">{note}</p>}

        {metrics && cfg && (
          <>
            <AdminWithdrawalsSection />
            <AdminShopSection />
            <AdminPromoPacksSection />
            <section className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg border border-border bg-card p-2"><span>{t("admin.gen_24h")}</span><b className="block text-sm text-primary">{numVal(metrics.generated24h)}</b></div>
              <div className="rounded-lg border border-border bg-card p-2"><span>{t("admin.gen_7d_30d")}</span><b className="block text-sm text-primary">{numVal(metrics.generated7d)} / {numVal(metrics.generated30d)}</b></div>
              <div className="rounded-lg border border-border bg-card p-2"><span>{t("admin.consumed")}</span><b className="block text-sm">{numVal(metrics.consumed24h)} / {numVal(metrics.consumed30d)}</b></div>
              <div className="rounded-lg border border-border bg-card p-2"><span>{t("admin.circulating")}</span><b className="block text-sm">{numVal(metrics.circulatingTotal)}</b></div>
              <div className="rounded-lg border border-border bg-card p-2"><span>{t("admin.active_miners")}</span><b className="block text-sm">{numVal(metrics.activeMiners)}</b></div>
              <div className="rounded-lg border border-border bg-card p-2"><span>{t("admin.ton_exposure")}</span><b className="block text-sm text-primary">{metrics.tonExposure} TON</b></div>
            </section>

            <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 text-xs">
              <h2 className="font-display text-sm font-bold text-primary">{t("admin.config_title")}</h2>
              <label className="flex items-center justify-between"><span>{t("admin.mining_on")}</span><input type="checkbox" checked={cfg.mining_enabled} onChange={(e) => setCfg({ ...cfg, mining_enabled: e.target.checked })} /></label>
              <label className="flex items-center justify-between"><span>{t("admin.campaign_on")}</span><input type="checkbox" checked={cfg.campaign_milestones_enabled} onChange={(e) => setCfg({ ...cfg, campaign_milestones_enabled: e.target.checked })} /></label>
              <label className="flex items-center justify-between"><span>{t("admin.free_withdraw")}</span><input type="checkbox" checked={cfg.free_diamonds_withdrawable} onChange={(e) => setCfg({ ...cfg, free_diamonds_withdrawable: e.target.checked })} /></label>
              <div className="grid grid-cols-2 gap-2">
                {(["sr", "ssr", "ur", "lr"] as const).map((r) => (
                  <label key={r} className="flex flex-col gap-1">
                    <span>{r.toUpperCase()} /d</span>
                    <input type="number" min={0} className="rounded border border-border bg-background px-2 py-1" value={cfg.rates_per_day[r]} onChange={(e) => setCfg({ ...cfg, rates_per_day: { ...cfg.rates_per_day, [r]: Math.max(0, Number(e.target.value) || 0) } })} />
                  </label>
                ))}
                <label className="flex flex-col gap-1"><span>{t("admin.daily_cap")}</span><input type="number" min={0} className="rounded border border-border bg-background px-2 py-1" value={cfg.daily_account_cap} onChange={(e) => setCfg({ ...cfg, daily_account_cap: Math.max(0, Number(e.target.value) || 0) })} /></label>
                <label className="flex flex-col gap-1"><span>{t("admin.storage_h")}</span><input type="number" min={1} max={168} className="rounded border border-border bg-background px-2 py-1" value={cfg.storage_cap_hours} onChange={(e) => setCfg({ ...cfg, storage_cap_hours: Math.max(1, Number(e.target.value) || 24) })} /></label>
                <label className="flex flex-col gap-1"><span>{t("admin.min_days")}</span><input type="number" min={0} className="rounded border border-border bg-background px-2 py-1" value={cfg.min_account_age_days} onChange={(e) => setCfg({ ...cfg, min_account_age_days: Math.max(0, Number(e.target.value) || 0) })} /></label>
                <label className="flex flex-col gap-1"><span>{t("admin.min_lv")}</span><input type="number" min={1} className="rounded border border-border bg-background px-2 py-1" value={cfg.min_hero_level} onChange={(e) => setCfg({ ...cfg, min_hero_level: Math.max(1, Number(e.target.value) || 1) })} /></label>
                <label className="flex flex-col gap-1"><span>F5 / F10 / F50</span>
                  <div className="grid grid-cols-3 gap-1">
                    <input type="number" min={0} className="rounded border border-border bg-background px-1 py-1" value={cfg.campaign_reward_5} onChange={(e) => setCfg({ ...cfg, campaign_reward_5: Math.max(0, Number(e.target.value) || 0) })} />
                    <input type="number" min={0} className="rounded border border-border bg-background px-1 py-1" value={cfg.campaign_reward_10} onChange={(e) => setCfg({ ...cfg, campaign_reward_10: Math.max(0, Number(e.target.value) || 0) })} />
                    <input type="number" min={0} className="rounded border border-border bg-background px-1 py-1" value={cfg.campaign_reward_50} onChange={(e) => setCfg({ ...cfg, campaign_reward_50: Math.max(0, Number(e.target.value) || 0) })} />
                  </div>
                </label>
              </div>
              <button type="button" disabled={busy} onClick={() => void saveConfig()} className="mt-1 rounded-full bg-primary py-2 font-bold text-primary-foreground">{t("admin.save_btn")}</button>
            </section>

            <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 text-xs">
              <h2 className="font-display text-sm font-bold text-primary">{t("admin.flags_title")} ({flags.length})</h2>
              {flags.length === 0 ? <p className="text-muted-foreground">{t("admin.flags_empty")}</p> : flags.map((f) => (
                <div key={f.id} className="flex items-center justify-between gap-2 rounded border border-border p-2">
                  <div><b>ID {f.telegram_id}</b> · {f.reason}<small className="block text-muted-foreground">{f.status} · {new Date(f.created_at).toLocaleString(locale)}</small></div>
                  <div className="flex gap-1">
                    <button type="button" disabled={busy} onClick={() => void reviewFlag(f.id, "cleared")} className="rounded border border-border px-2 py-1">{t("admin.clear")}</button>
                    <button type="button" disabled={busy} onClick={() => void reviewFlag(f.id, "confirmed")} className="rounded border border-destructive px-2 py-1 text-destructive">{t("admin.confirm")}</button>
                  </div>
                </div>
              ))}
            </section>
            <AdminPveDifficultySection />
            <AdminSummonSection />
            <AdminSocialMissionsSection />
            <AdminArenaSection />
            <AdminPerfMetricsSection />
          </>
        )}
      </main>
    </div>
  );
}