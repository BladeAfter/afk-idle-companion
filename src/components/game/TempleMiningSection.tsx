import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useI18n } from "@/i18n";
import { serverMessage } from "@/i18n/serverMessages";
import { heroById } from "@/game/heroes";
import { ownedHeroes } from "@/game/core/heroOwnership";
import { RARITY, currentRarity } from "@/game/core/rarity";
import { templePortrait } from "@/game/heroes/templePortraits";
import { flushCloudEconomy, replaceGame, useGame, type GameState } from "@/game/core/store";
import {
  MICRO_DIAMOND,
  canHeroMine,
  liveMiningEstimate,
  miningPreviewStatus,
  miningRateForRarity,
  type MiningStatus,
  type TempleMiningTheme,
} from "@/game/core/diamondMining";
import {
  collectMiningDiamonds,
  getMiningStatus,
  setMiningSlot,
  setMiningTempleTheme,
} from "@/lib/mining.functions";
import { compact } from "@/lib/format";
import miningAltarArt from "@/assets/temple/mining-altar.webp.asset.json";
import { GameArt } from "./GameArt";
import { VipBadge } from "./VipBadge";
import { HeroCompactCard } from "./HeroPresentation";
import "@/styles/temple-mining.css";

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function TempleMiningSection() {
  const g = useGame();
  const { t, n, locale } = useI18n();
  const fetchStatus = useServerFn(getMiningStatus);
  const assignSlotFn = useServerFn(setMiningSlot);
  const collectFn = useServerFn(collectMiningDiamonds);
  const themeFn = useServerFn(setMiningTempleTheme);

  const [status, setStatus] = useState<MiningStatus | null>(null);
  const [syncedAt, setSyncedAt] = useState(() => Date.now());
  const [tickNow, setTickNow] = useState(() => Date.now());
  const [online, setOnline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [pickerSlot, setPickerSlot] = useState<number | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const collectReqRef = useRef("");

  const preview = useMemo(() => miningPreviewStatus({ stage: g.stage, vip: g.vip, vipExp: g.vipExp }), [g.stage, g.vip, g.vipExp]);
  const current = status ?? preview;

  const load = useCallback(async () => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData) { setOnline(false); return; }
    setOnline(true);
    try {
      const res = await fetchStatus({ data: { initData } });
      setStatus(res);
      setSyncedAt(Date.now());
    } catch (err) {
      setNote(err instanceof Error ? serverMessage(t, err.message) : t("mining.err_generic"));
    }
  }, [fetchStatus, t]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const id = window.setInterval(() => setTickNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const live = useMemo(() => liveMiningEstimate(current, Math.max(0, tickNow - syncedAt)), [current, tickNow, syncedAt]);
  const fracDisplay = (live.uncollectedMicro / MICRO_DIAMOND).toFixed(2);
  const fillPct = current.storageCapMicro > 0 ? Math.min(100, Math.round((live.uncollectedMicro / current.storageCapMicro) * 100)) : 0;
  const isFull = current.storageCapMicro > 0 && live.uncollectedMicro >= current.storageCapMicro;
  const roster = useMemo(() => ownedHeroes(g), [g]);
  const eligibleCount = useMemo(() => roster.filter((h) => canHeroMine(g.heroLevels[h.id] ?? 1, currentRarity(h.rarity, g.ascend[h.id] ?? 0), current.minHeroLevel, current.ratesPerDay)).length, [roster, g.heroLevels, g.ascend, current.minHeroLevel, current.ratesPerDay]);
  const assignedIds = useMemo(() => new Set(current.slots.map((s) => s.heroId)), [current.slots]);

  const handleCollect = async () => {
    if (busy || !online || live.claimable <= 0) return;
    setBusy(true); setNote(null);
    if (!collectReqRef.current) collectReqRef.current = globalThis.crypto?.randomUUID?.() ?? `mine-${Date.now()}`;
    try {
      const initData = window.Telegram?.WebApp?.initData;
      if (!initData) throw new Error(t("mining.open_telegram"));
      await flushCloudEconomy();
      const res = await collectFn({ data: { initData, requestId: collectReqRef.current } });
      replaceGame(JSON.parse(res.save) as Partial<GameState>);
      setStatus(res.status);
      setSyncedAt(Date.now());
      collectReqRef.current = "";
      setNote(t("mining.collected_msg", { n: n(res.collected) }));
    } catch (err) {
      setNote(err instanceof Error ? serverMessage(t, err.message) : t("mining.err_generic"));
    } finally { setBusy(false); }
  };

  const handleAssign = async (slot: number, heroId: string | null) => {
    if (busy || !online) return;
    setBusy(true); setNote(null);
    try {
      const initData = window.Telegram?.WebApp?.initData;
      if (!initData) throw new Error(t("mining.open_telegram"));
      await flushCloudEconomy();
      const next = await assignSlotFn({ data: { initData, slot, heroId } });
      setStatus(next);
      setSyncedAt(Date.now());
      setPickerSlot(null);
      setNote(heroId ? t("mining.slot_saved") : t("mining.slot_cleared"));
    } catch (err) {
      setNote(err instanceof Error ? serverMessage(t, err.message) : t("mining.err_generic"));
    } finally { setBusy(false); }
  };

  const handleTheme = async (theme: TempleMiningTheme) => {
    if (busy || !online || current.vip < 5) return;
    setBusy(true); setNote(null);
    try {
      const initData = window.Telegram?.WebApp?.initData;
      if (!initData) return;
      const next = await themeFn({ data: { initData, theme } });
      setStatus(next);
      setSyncedAt(Date.now());
    } catch (err) {
      setNote(err instanceof Error ? serverMessage(t, err.message) : t("mining.err_generic"));
    } finally { setBusy(false); }
  };

  const activeSlotEntry = pickerSlot ? current.slots.find((s) => s.slot === pickerSlot) : undefined;

  return (
    <section className={`tmin is-theme-${current.templeTheme}`} aria-label={t("mining.title")}>
      <div className="tmin-hero-stage">
        <img src={miningAltarArt.url} alt="" aria-hidden className="tmin-altar-art" />
        <div className="tmin-altar-veil" aria-hidden />
        <div className="tmin-stage-head">
          <div>
            <h2>{t("mining.title")}</h2>
            <small>{t("mining.subtitle")}</small>
          </div>
          <div className="tmin-head-right">
            <VipBadge level={current.vip} clickable showZero />
            {current.vip >= 1 && live.claimable > 0 && online && (
              <button type="button" className="tmin-quick-btn" disabled={busy} onClick={() => void handleCollect()}>
                {t("mining.quick_collect")}
              </button>
            )}
          </div>
        </div>

        <div className="tmin-vault">
          <div className="tmin-vault-num">
            <GameArt name="diamond" className="tmin-gem-ico" />
            <strong dir="ltr">{fracDisplay}</strong>
            <span dir="ltr">/ {current.storageCapMicro > 0 ? compact(Math.round(current.storageCapMicro / MICRO_DIAMOND)) : "0"}</span>
          </div>
          <div className="tmin-bar" aria-hidden><i style={{ width: `${fillPct}%` }} /></div>
          <div className="tmin-vault-meta">
            <span>{isFull ? t("mining.storage_full") : current.ratePerDay > 0 ? t("mining.time_to_full", { time: formatDuration(live.secondsToFull) }) : t("mining.idle_hint")}</span>
            <span>{current.dailyCap > 0 ? t("mining.daily_cap_val", { cur: current.dailyCollected, max: current.dailyCap }) : t("mining.storage_hours", { h: current.storageCapHours })}</span>
          </div>
        </div>

        <div className="tmin-metrics">
          <p><span>{t("mining.per_hour")}</span><b dir="ltr">{current.ratePerHour.toFixed(1)}/h</b></p>
          <p><span>{t("mining.per_day")}</span><b dir="ltr">{n(current.ratePerDay)}/d</b></p>
          <p><span>{t("mining.active_slots")}</span><b dir="ltr">{current.slots.length}/{current.unlockedSlots}</b></p>
        </div>

        <button
          type="button"
          className="tmin-collect-btn"
          disabled={busy || !online || live.claimable <= 0}
          onClick={() => void handleCollect()}
        >
          <GameArt name="diamond" className="tmin-btn-gem" />
          <span>{busy ? t("common.saving") : live.claimable > 0 ? t("mining.collect_btn", { n: n(live.claimable) }) : t("mining.collect_wait")}</span>
        </button>
      </div>

      {current.unlockedSlots === 0 && (
        <div className="tmin-reqs">
          <h3>{t("mining.reqs_title")}</h3>
          <div className="tmin-req-grid">
            <p className={current.accountAgeDays >= current.minAccountAgeDays ? "is-ok" : ""}>
              <span>{t("mining.req_age", { d: current.minAccountAgeDays })}</span>
              <b dir="ltr">{current.accountAgeDays}/{current.minAccountAgeDays}d</b>
            </p>
            <p className={current.clearedStage >= current.minCampaignStage ? "is-ok" : ""}>
              <span>{t("mining.req_stage", { s: current.minCampaignStage })}</span>
              <b dir="ltr">{current.clearedStage}/{current.minCampaignStage}</b>
            </p>
            <p className={eligibleCount > 0 ? "is-ok" : ""}>
              <span>{t("mining.req_hero", { lv: current.minHeroLevel })}</span>
              <b dir="ltr">{eligibleCount}</b>
            </p>
          </div>
        </div>
      )}

      <div className="tmin-slots-box">
        <div className="tmin-slots-head">
          <h3>{t("mining.slots_title")}</h3>
          <small>{t("mining.rates_legend")}</small>
        </div>
        <div className="tmin-slots">
          {current.slotUnlockStages.map((reqStage, idx) => {
            const slotNum = idx + 1;
            const unlocked = slotNum <= current.unlockedSlots;
            const entry = current.slots.find((s) => s.slot === slotNum);
            const hero = entry ? heroById(entry.heroId) : undefined;
            const rColor = entry ? RARITY[entry.rarity].color : undefined;
            return (
              <button
                key={slotNum}
                type="button"
                className={`tmin-slot ${unlocked ? "is-open" : "is-locked"} ${hero ? "has-hero" : ""}`}
                style={rColor ? ({ "--slot-rarity": rColor } as CSSProperties) : undefined}
                disabled={!unlocked || busy}
                onClick={() => unlocked && setPickerSlot(slotNum)}
              >
                {hero && entry ? (
                  <>
                    <img src={templePortrait(hero.id) ?? hero.portraitAsset} alt={hero.name} />
                    <em>{RARITY[entry.rarity].label}</em>
                    <b>+{entry.ratePerDay}/d</b>
                  </>
                ) : unlocked ? (
                  <span className="tmin-slot-add">+</span>
                ) : (
                  <span className="tmin-slot-lock">
                    <GameArt name="lock" className="tmin-lock-ico" />
                    <small>{t("mining.slot_req", { s: reqStage })}</small>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="tmin-tools">
        <button type="button" className={showStats ? "is-on" : ""} onClick={() => setShowStats((v) => !v)}>{t("mining.stats_btn")}</button>
        <button type="button" className={showHistory ? "is-on" : ""} onClick={() => setShowHistory((v) => !v)}>{t("mining.history_btn")}</button>
        {current.vip >= 5 && (
          <div className="tmin-themes" aria-label={t("mining.theme_label")}>
            {(["default", "astral", "imperial"] as const).map((th) => (
              <button key={th} type="button" className={current.templeTheme === th ? "is-on" : ""} disabled={busy || !online} onClick={() => void handleTheme(th)}>
                {t(`mining.theme.${th}`)}
              </button>
            ))}
          </div>
        )}
      </div>

      {showStats && (
        <div className="tmin-panel">
          <p className="tmin-no-vip-note">{t("mining.vip_fair_note")}</p>
          <div className="tmin-stat-rows">
            <div><span>{t("mining.stat_total")}</span><b dir="ltr">{n(current.totalMined)}</b></div>
            <div><span>{t("mining.stat_week")}</span><b dir="ltr">{n(current.weekMined)}</b></div>
            <div><span>{t("mining.acc_mined")}</span><b dir="ltr">{n(current.accounting.mined)}</b></div>
            <div><span>{t("mining.acc_campaign")}</span><b dir="ltr">{n(current.accounting.campaign)}</b></div>
            <div><span>{t("mining.acc_purchased")}</span><b dir="ltr">{n(current.accounting.purchased)}</b></div>
            <div><span>{t("mining.acc_withdrawable")}</span><b dir="ltr">{n(current.accounting.withdrawable)}</b></div>
          </div>
        </div>
      )}

      {showHistory && (
        <div className="tmin-panel">
          {current.history.length === 0 ? (
            <p className="tmin-empty">{t("mining.history_empty")}</p>
          ) : (
            <div className="tmin-hist-list">
              {current.history.map((row) => (
                <article key={row.id}>
                  <span>{t(`mining.ev.${row.eventType}`)}</span>
                  <small>{new Date(row.at).toLocaleString(locale)}</small>
                  {row.diamondsDelta > 0 && <b dir="ltr">+{n(row.diamondsDelta)}</b>}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {!online && <p className="tmin-note">{t("mining.open_telegram")}</p>}
      {note && <p className="tmin-note is-active" role="status">{note}</p>}

      {pickerSlot !== null && (
        <div className="temple-modal" role="dialog" aria-modal="true" aria-label={t("mining.pick_title", { n: pickerSlot })} onClick={() => !busy && setPickerSlot(null)}>
          <section className="tmin-picker" onClick={(e) => e.stopPropagation()}>
            <header>
              <div>
                <h2>{t("mining.pick_title", { n: pickerSlot })}</h2>
                <p>{t("mining.pick_hint", { lv: current.minHeroLevel })}</p>
              </div>
              <button type="button" onClick={() => !busy && setPickerSlot(null)} aria-label={t("common.close")}>×</button>
            </header>
            {activeSlotEntry && (
              <button type="button" className="tmin-remove-btn" disabled={busy || !online} onClick={() => void handleAssign(pickerSlot, null)}>
                {t("mining.remove_hero")}
              </button>
            )}
            <div className="temple-roster">
              {roster
                .map((hero) => {
                  const lv = g.heroLevels[hero.id] ?? 1;
                  const effRarity = currentRarity(hero.rarity, g.ascend[hero.id] ?? 0);
                  const rate = miningRateForRarity(effRarity, current.ratesPerDay);
                  const eligible = canHeroMine(lv, effRarity, current.minHeroLevel, current.ratesPerDay);
                  const usedElsewhere = assignedIds.has(hero.id) && activeSlotEntry?.heroId !== hero.id;
                  return { hero, lv, effRarity, rate, eligible, usedElsewhere };
                })
                .sort((a, b) => Number(b.eligible && !b.usedElsewhere) - Number(a.eligible && !a.usedElsewhere) || b.rate - a.rate || b.lv - a.lv)
                .map(({ hero, lv, effRarity, rate, eligible, usedElsewhere }) => (
                  <div key={hero.id} className="hero-portrait-option">
                  <HeroCompactCard hero={hero} portraitSrc={templePortrait(hero.id) ?? hero.portraitAsset}
                    ascension={g.ascend[hero.id] ?? 0} starAscension={g.starAscend[hero.id] ?? 0}
                    disabled={busy || !online || !eligible || usedElsewhere}
                    selected={activeSlotEntry?.heroId === hero.id}
                    ariaLabel={`${hero.name}, ${RARITY[effRarity].label}, ${t("temple.level", { n: lv })}`}
                    onSelect={() => void handleAssign(pickerSlot, hero.id)} />
                    <small className={eligible && !usedElsewhere ? "text-gold-soft" : "text-ink-dim"}>
                      {usedElsewhere ? t("mining.already_mining") : eligible ? `+${rate}/d` : rate <= 0 ? t("mining.need_sr") : t("mining.need_lv", { lv: current.minHeroLevel })}
                    </small>
                  </div>
                ))}
            </div>
          </section>
        </div>
      )}
    </section>
  );
}