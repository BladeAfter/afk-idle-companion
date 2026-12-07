import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useI18n } from "@/i18n";
import { serverMessage } from "@/i18n/serverMessages";
import {
  finalizeAdminArenaSeason,
  getAdminArenaDashboard,
  updateAdminArenaConfig,
} from "@/lib/arena.functions";
import type { ArenaLeagueConfig, ArenaLeagueDef } from "@/game/core/arenaLeagues";

interface ArenaAdminData {
  config: ArenaLeagueConfig;
  activeSeason: { season_number: number; name: string; started_at: string; ends_at: string; duration_days: number };
  totalPlayers: number;
  battles24h: number;
  battlesSeason: number;
  promoGoldTotal: number;
  promoHonorTotal: number;
  seasonGoldTotal: number;
  seasonHonorTotal: number;
  leagueDistribution: { leagueId: string; count: number }[];
  vipMonitoring: { vip: number; players: number; avgRating: number; avgBattles: number }[];
  recentHistory: { id: string; telegram_id: number; event_type: string; delta: number; rating_after: number; league_after: string; created_at: string }[];
}

export function AdminArenaSection() {
  const { t, n, locale } = useI18n();
  const loadFn = useServerFn(getAdminArenaDashboard);
  const saveFn = useServerFn(updateAdminArenaConfig);
  const finalizeFn = useServerFn(finalizeAdminArenaSeason);

  const [data, setData] = useState<ArenaAdminData | null>(null);
  const [cfg, setCfg] = useState<ArenaLeagueConfig | null>(null);
  const [applyActive, setApplyActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData) return;
    setBusy(true);
    try {
      const res = (await loadFn({ data: { initData } })) as unknown as ArenaAdminData;
      setData(res);
      setCfg(res.config);
    } catch (err) {
      setMsg(err instanceof Error ? serverMessage(t, err.message) : t("common.error"));
    } finally { setBusy(false); }
  }, [loadFn, t]);

  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData || !cfg || busy) return;
    setBusy(true); setMsg(null);
    try {
      await saveFn({
        data: {
          initData,
          patch: {
            elo_k: cfg.elo_k,
            season_duration_days: cfg.season_duration_days,
            season_reset_ratio: cfg.season_reset_ratio,
            min_season_battles: cfg.min_season_battles,
            max_repeat_opponent_daily: cfg.max_repeat_opponent_daily,
            supreme_top_limit: cfg.supreme_top_limit,
            apply_duration_to_active_season: applyActive,
            leagues: cfg.leagues as unknown as Record<string, unknown>[],
          },
        },
      });
      setMsg(t("admin.saved"));
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? serverMessage(t, err.message) : t("common.error"));
    } finally { setBusy(false); }
  };

  const finalizeSeason = async () => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData || busy) return;
    setBusy(true); setMsg(null);
    try {
      await finalizeFn({ data: { initData } });
      setMsg(t("admin.arena_season_finalized"));
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? serverMessage(t, err.message) : t("common.error"));
    } finally { setBusy(false); }
  };

  const updateLeague = (index: number, patch: Partial<ArenaLeagueDef>) => {
    if (!cfg) return;
    const next = cfg.leagues.map((item, idx) => (idx === index ? { ...item, ...patch } : item));
    setCfg({ ...cfg, leagues: next });
  };

  if (!data || !cfg) return null;

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-bold text-primary">{t("admin.arena_title")}</h2>
        <span className="font-bold text-muted-foreground">
          S{data.activeSeason.season_number} · {data.activeSeason.duration_days}d
        </span>
      </div>
      {msg && <p className="rounded border border-primary/40 bg-primary/10 px-2 py-1 font-bold text-primary">{msg}</p>}

      <div className="grid grid-cols-2 gap-1.5">
        <div className="rounded border border-border bg-background p-2"><span>{t("admin.arena_players")}</span><b className="block text-sm text-primary">{n(data.totalPlayers)}</b></div>
        <div className="rounded border border-border bg-background p-2"><span>{t("admin.arena_battles")}</span><b className="block text-sm">{n(data.battles24h)} / {n(data.battlesSeason)}</b></div>
        <div className="rounded border border-border bg-background p-2"><span>{t("admin.arena_gold_out")}</span><b className="block text-sm text-primary">{n(data.promoGoldTotal + data.seasonGoldTotal)}</b></div>
        <div className="rounded border border-border bg-background p-2"><span>{t("admin.arena_honor_out")}</span><b className="block text-sm text-primary">{n(data.promoHonorTotal + data.seasonHonorTotal)}</b></div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1"><span>Elo K</span><input type="number" min={4} max={128} className="rounded border border-border bg-background px-2 py-1" value={cfg.elo_k} onChange={(e) => setCfg({ ...cfg, elo_k: Math.max(4, Number(e.target.value) || 32) })} /></label>
        <label className="flex flex-col gap-1"><span>{t("admin.arena_season_days")}</span><input type="number" min={1} max={90} className="rounded border border-border bg-background px-2 py-1" value={cfg.season_duration_days} onChange={(e) => setCfg({ ...cfg, season_duration_days: Math.max(1, Number(e.target.value) || 15) })} /></label>
        <label className="flex flex-col gap-1"><span>{t("admin.arena_reset_ratio")}</span><input type="number" step={0.05} min={0} max={1} className="rounded border border-border bg-background px-2 py-1" value={cfg.season_reset_ratio} onChange={(e) => setCfg({ ...cfg, season_reset_ratio: Math.min(1, Math.max(0, Number(e.target.value) || 0)) })} /></label>
        <label className="flex flex-col gap-1"><span>{t("admin.arena_min_battles")}</span><input type="number" min={0} max={500} className="rounded border border-border bg-background px-2 py-1" value={cfg.min_season_battles} onChange={(e) => setCfg({ ...cfg, min_season_battles: Math.max(0, Number(e.target.value) || 0) })} /></label>
        <label className="flex flex-col gap-1"><span>{t("admin.arena_repeat_cap")}</span><input type="number" min={1} max={20} className="rounded border border-border bg-background px-2 py-1" value={cfg.max_repeat_opponent_daily} onChange={(e) => setCfg({ ...cfg, max_repeat_opponent_daily: Math.max(1, Number(e.target.value) || 2) })} /></label>
        <label className="flex flex-col gap-1"><span>Top Supremo</span><input type="number" min={1} max={500} className="rounded border border-border bg-background px-2 py-1" value={cfg.supreme_top_limit} onChange={(e) => setCfg({ ...cfg, supreme_top_limit: Math.max(1, Number(e.target.value) || 50) })} /></label>
      </div>

      <label className="flex items-center justify-between">
        <span>{t("admin.arena_apply_active_days")}</span>
        <input type="checkbox" checked={applyActive} onChange={(e) => setApplyActive(e.target.checked)} />
      </label>

      <details className="rounded border border-border bg-background p-2">
        <summary className="cursor-pointer font-bold text-primary">{t("admin.arena_edit_leagues")} ({cfg.leagues.length})</summary>
        <div className="mt-2 flex flex-col gap-1.5">
          {cfg.leagues.map((lg, idx) => (
            <div key={lg.id} className="grid grid-cols-4 items-center gap-1 border-b border-border/50 pb-1">
              <b className="truncate">{t(`arena.league_name.${lg.id}`)}</b>
              <input type="number" min={0} title="Min pts" className="rounded border border-border bg-card px-1 py-0.5" value={lg.minRating} onChange={(e) => updateLeague(idx, { minRating: Math.max(0, Number(e.target.value) || 0) })} />
              <input type="number" min={0} title="Promo Gold" className="rounded border border-border bg-card px-1 py-0.5" value={lg.promoGold} onChange={(e) => updateLeague(idx, { promoGold: Math.max(0, Number(e.target.value) || 0) })} />
              <input type="number" min={0} title="Season Gold" className="rounded border border-border bg-card px-1 py-0.5" value={lg.seasonGold} onChange={(e) => updateLeague(idx, { seasonGold: Math.max(0, Number(e.target.value) || 0) })} />
            </div>
          ))}
        </div>
      </details>

      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={() => void save()} className="flex-1 rounded-full bg-primary py-2 font-bold text-primary-foreground">{t("admin.save_btn")}</button>
        <button type="button" disabled={busy} onClick={() => void finalizeSeason()} className="rounded-full border border-destructive px-3 py-2 font-bold text-destructive">{t("admin.arena_finalize_btn")}</button>
      </div>

      {data.vipMonitoring.length > 0 && (
        <div className="rounded border border-border bg-background p-2">
          <b className="mb-1 block text-primary">{t("admin.arena_vip_monitor")}</b>
          {data.vipMonitoring.map((v) => (
            <div key={v.vip} className="flex justify-between text-[11px]">
              <span>VIP {v.vip} ({v.players})</span>
              <span>{n(v.avgRating)} pts · {v.avgBattles} lutas</span>
            </div>
          ))}
        </div>
      )}

      {data.recentHistory.length > 0 && (
        <details className="rounded border border-border bg-background p-2">
          <summary className="cursor-pointer font-bold text-primary">{t("admin.arena_history_title")} ({data.recentHistory.length})</summary>
          <div className="mt-1 flex flex-col gap-1 text-[11px]">
            {data.recentHistory.slice(0, 10).map((h) => (
              <div key={h.id} className="flex justify-between gap-2 border-b border-border/40 pb-0.5">
                <span>#{h.telegram_id} · {h.event_type} ({h.league_after})</span>
                <span>{h.delta >= 0 ? `+${h.delta}` : h.delta} → {h.rating_after} · {new Date(h.created_at).toLocaleDateString(locale)}</span>
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}