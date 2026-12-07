import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useI18n } from "@/i18n";
import { DEFAULT_PVE_DIFFICULTY, PROPOSED_PVE_DIFFICULTY, type DifficultyModeConfig, type PveDifficultyConfig, type PveMode } from "@/game/core/difficulty";
import { getAdminPveDifficulty, savePveDifficulty, simulatePveDifficulty } from "@/lib/difficulty.functions";
import { publishPveDifficulty } from "@/game/core/difficultyClient";
import { serverMessage } from "@/i18n/serverMessages";

type Metrics = { attempts: number; wins: number; winRate: number; stuck: { mode: string; stage: number; attempts: number; wins: number; losses: number; winRate: number }[]; daily: { day: string; gold: number; exp: number; diamonds: number }[] };
type SimulationRow = { mode: PveMode; index: number; level: number; stars: number; equipment: number; playerPower: number; enemyPower: number; win: boolean };

export function AdminPveDifficultySection() {
  const { t, n } = useI18n();
  const loadFn = useServerFn(getAdminPveDifficulty);
  const saveFn = useServerFn(savePveDifficulty);
  const simulateFn = useServerFn(simulatePveDifficulty);
  const [draft, setDraft] = useState<PveDifficultyConfig>(DEFAULT_PVE_DIFFICULTY);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [rows, setRows] = useState<SimulationRow[]>([]);
  const [indexes, setIndexes] = useState("1, 10, 50, 100, 300, 600, 1000");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");

  const load = async () => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData) return;
    setBusy(true); setFeedback("");
    try {
      const result = await loadFn({ data: { initData } });
      setDraft(result.config); setMetrics(result.metrics);
    } catch (error) {
      setFeedback(error instanceof Error ? serverMessage(t, error.message) : t("common.error"));
    } finally { setBusy(false); }
  };
  useEffect(() => { void load(); }, []);

  const updateMode = (mode: PveMode, patch: Partial<DifficultyModeConfig>) => setDraft(current => ({ ...current, [mode]: { ...current[mode], ...patch } }));
  const runSimulation = async () => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData || busy) return;
    const parsed = [...new Set(indexes.split(/[^0-9]+/).map(Number).filter(value => Number.isInteger(value) && value >= 1 && value <= 10000))].slice(0, 12);
    if (!parsed.length) { setFeedback(t("pve.admin.invalid_stages")); return; }
    setBusy(true); setFeedback(""); setRows([]);
    try {
      const result = await simulateFn({ data: { initData, config: draft, indexes: parsed } });
      setRows(result);
      setFeedback(t("pve.admin.simulation_done", { count: result.length }));
    } catch (error) {
      setFeedback(error instanceof Error ? serverMessage(t, error.message) : t("common.error"));
    } finally { setBusy(false); }
  };
  const save = async () => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData || busy) return;
    setBusy(true); setFeedback("");
    try {
      const saved = await saveFn({ data: { initData, config: draft } });
      publishPveDifficulty(saved); setDraft(saved); setFeedback(t("admin.saved"));
    } catch (error) {
      setFeedback(error instanceof Error ? serverMessage(t, error.message) : t("common.error"));
    } finally { setBusy(false); }
  };

  const modeEditor = (mode: PveMode) => {
    const config = draft[mode];
    return (
      <fieldset className="flex flex-col gap-2 rounded-lg border border-border p-2">
        <legend className="px-1 font-display font-bold text-primary">{t(mode === "campaign" ? "nav.campaign" : "tower.title")}</legend>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1">{t("pve.admin.initial_power")}<input type="number" min={1} className="rounded border border-border bg-background px-2 py-1" value={config.initialPower} onChange={event => updateMode(mode, { initialPower: Number(event.target.value) })} /></label>
          <label className="flex flex-col gap-1">{t("pve.admin.boss_every")}<input type="number" min={0} className="rounded border border-border bg-background px-2 py-1" value={config.bossEvery} onChange={event => updateMode(mode, { bossEvery: Number(event.target.value) })} /></label>
          <label className="flex flex-col gap-1">{t("pve.admin.super_every")}<input type="number" min={0} className="rounded border border-border bg-background px-2 py-1" value={config.superEvery} onChange={event => updateMode(mode, { superEvery: Number(event.target.value) })} /></label>
          <label className="flex flex-col gap-1">{t("pve.admin.supreme_every")}<input type="number" min={0} className="rounded border border-border bg-background px-2 py-1" value={config.supremeEvery} onChange={event => updateMode(mode, { supremeEvery: Number(event.target.value) })} /></label>
        </div>
        <div className="flex flex-col gap-1">
          <span>{t("pve.admin.growth_bands")}</span>
          {config.bands.map((band, index) => (
            <div key={`${band.from}-${index}`} className="grid grid-cols-[1fr_1fr_1.2fr] items-center gap-1">
              <input aria-label={t("pve.admin.band_from")} type="number" min={1} className="min-w-0 rounded border border-border bg-background px-1 py-1" value={band.from} onChange={event => {
                const bands = config.bands.map((item, position) => position === index ? { ...item, from: Number(event.target.value) } : item);
                updateMode(mode, { bands });
              }} />
              <input aria-label={t("pve.admin.band_to")} type="number" min={1} placeholder="∞" disabled={index === config.bands.length - 1} className="min-w-0 rounded border border-border bg-background px-1 py-1" value={band.to ?? ""} onChange={event => {
                const bands = config.bands.map((item, position) => position === index ? { ...item, to: event.target.value ? Number(event.target.value) : null } : item);
                updateMode(mode, { bands });
              }} />
              <label className="flex items-center gap-1"><input aria-label={t("pve.admin.growth_percent")} type="number" min={0} max={10} step={0.1} className="min-w-0 rounded border border-border bg-background px-1 py-1" value={Number(((band.growth - 1) * 100).toFixed(3))} onChange={event => {
                const bands = config.bands.map((item, position) => position === index ? { ...item, growth: 1 + Number(event.target.value) / 100 } : item);
                updateMode(mode, { bands });
              }} /><span>%</span></label>
            </div>
          ))}
        </div>
      </fieldset>
    );
  };

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 text-xs">
      <div>
        <h2 className="font-display text-sm font-bold text-primary">{t("pve.admin.title")}</h2>
        <p className="mt-1 text-muted-foreground">{t("pve.admin.description")}</p>
      </div>
      <label className="flex items-center justify-between gap-3 rounded-lg border border-border p-2">
        <span><b>{t("pve.admin.active")}</b><small className="block text-muted-foreground">{t("pve.admin.active_hint")}</small></span>
        <input type="checkbox" checked={draft.active} onChange={event => setDraft(current => ({ ...current, active: event.target.checked }))} />
      </label>
      {modeEditor("campaign")}
      {modeEditor("tower")}
      <div className="grid grid-cols-3 gap-2">
        {(["boss", "grand", "mythic"] as const).map(category => (
          <label key={category} className="flex flex-col gap-1">{t(`boss.category.${category}`)}<input type="number" min={1} max={5} step={0.05} className="rounded border border-border bg-background px-2 py-1" value={draft.bossMultipliers[category]} onChange={event => setDraft(current => ({ ...current, bossMultipliers: { ...current.bossMultipliers, [category]: Number(event.target.value) } }))} /></label>
        ))}
      </div>
      <label className="flex flex-col gap-1">{t("pve.admin.simulation_stages")}<input className="rounded border border-border bg-background px-2 py-1" value={indexes} onChange={event => setIndexes(event.target.value)} /></label>
      <button type="button" disabled={busy} onClick={() => { setDraft({ ...PROPOSED_PVE_DIFFICULTY, active: draft.active }); setRows([]); setFeedback(t("pve.admin.proposal_loaded")); }} className="rounded-full border border-border py-2 font-bold">{t("pve.admin.load_proposal")}</button>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={busy} onClick={() => void runSimulation()} className="rounded-full border border-border py-2 font-bold">{t("pve.admin.simulate")}</button>
        <button type="button" disabled={busy} onClick={() => void save()} className="rounded-full bg-primary py-2 font-bold text-primary-foreground">{t("admin.save_btn")}</button>
      </div>
      {feedback && <p role="status" className="rounded-lg border border-border bg-background p-2 text-center">{feedback}</p>}
      {metrics && <div className="grid grid-cols-3 gap-2 rounded-lg border border-border p-2 text-center">
        <span>{t("pve.admin.attempts")}<b className="block">{n(metrics.attempts)}</b></span>
        <span>{t("pve.admin.wins")}<b className="block">{n(metrics.wins)}</b></span>
        <span>{t("pve.admin.win_rate")}<b className="block">{n(Math.round(metrics.winRate * 100))}%</b></span>
      </div>}
      {!!metrics?.stuck.length && <div><h3 className="font-bold text-primary">{t("pve.admin.stuck_points")}</h3><div className="mt-1 flex flex-col gap-1">{metrics.stuck.map(row => <div key={`${row.mode}-${row.stage}`} className="flex justify-between rounded border border-border px-2 py-1"><span>{t(row.mode === "campaign" ? "nav.campaign" : row.mode === "tower" ? "tower.title" : "nav.guild")} {row.stage}</span><b>{n(row.losses)} / {n(row.attempts)}</b></div>)}</div></div>}
      {!!metrics?.daily.length && <div><h3 className="font-bold text-primary">{t("pve.admin.daily_resources")}</h3><div className="mt-1 flex flex-col gap-1">{metrics.daily.map(row => <div key={row.day} className="grid grid-cols-4 gap-1 rounded border border-border px-2 py-1"><span>{row.day}</span><b>{n(row.gold)}</b><b>{n(row.exp)}</b><b>{n(row.diamonds)}</b></div>)}</div></div>}
      {!!rows.length && <div className="max-h-72 overflow-auto rounded-lg border border-border"><table className="w-full border-collapse text-left"><thead className="sticky top-0 bg-card"><tr><th className="p-1">{t("pve.admin.mode")}</th><th className="p-1">{t("pve.admin.stage")}</th><th className="p-1">{t("pve.admin.level")}</th><th className="p-1">{t("pve.admin.powers")}</th><th className="p-1">{t("pve.admin.result")}</th></tr></thead><tbody>{rows.map((row, index) => <tr key={`${row.mode}-${row.index}-${row.level}-${index}`} className="border-t border-border"><td className="p-1">{t(row.mode === "campaign" ? "nav.campaign" : "tower.title")}</td><td className="p-1">{n(row.index)}</td><td className="p-1">{t("temple.lv")}{n(row.level)} · {n(row.stars)}★ · +{n(row.equipment)}</td><td className="p-1">{n(row.playerPower)} / {n(row.enemyPower)}</td><td className="p-1">{t(row.win ? "battle.victory" : "battle.defeat")}</td></tr>)}</tbody></table></div>}
    </section>
  );
}
