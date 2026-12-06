import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { actions, flushCloudEconomy, replaceGame, useGame } from "@/game/core/store";
import {
  effectiveVipLevel,
  VIP_MAX_LEVEL,
  vipDef,
  vipDirectCost,
  vipProgress,
  vipUnclaimedGiftLevels,
} from "@/game/core/vip";
import { heroById } from "@/game/heroes";
import { gearArt, gearById } from "@/game/equipment/catalog";
import { buyVipDirectCloud, claimVipGiftCloud, getVipHistory, type VipLedgerRow } from "@/lib/vip.functions";
import { canManageVip, getVipAdminOverview, type VipAdminOverview } from "@/lib/vip-admin.functions";
import { useI18n } from "@/i18n";
import { gearName, heroName } from "@/i18n/gameText";
import { serverMessage } from "@/i18n/serverMessages";
import { compact } from "@/lib/format";
import { GameArt } from "./GameArt";
import { VIP_TIER_ART } from "./VipBadge";
import { VipAdminModal, VipGuideModal, VipHistoryModal } from "./VipExtrasModal";
import vipBg from "@/assets/vip/vip-bg.webp.asset.json";

const LEVELS = Array.from({ length: VIP_MAX_LEVEL }, (_, i) => i + 1);

export function VipScreen() {
  const { t, n } = useI18n();
  const g = useGame();
  const currentVip = effectiveVipLevel(g.vip, g.vipExp);
  const progress = vipProgress(g.vipExp);
  const [selected, setSelected] = useState<number>(() => Math.min(VIP_MAX_LEVEL, Math.max(1, currentVip || 1)));
  const [confirmUnlock, setConfirmUnlock] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRows, setHistoryRows] = useState<VipLedgerRow[]>([]);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminData, setAdminData] = useState<VipAdminOverview | null>(null);
  const [adminBusy, setAdminBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const touchStartX = useRef<number | null>(null);
  const requestRef = useRef("");

  const buyDirectFn = useServerFn(buyVipDirectCloud);
  const claimGiftFn = useServerFn(claimVipGiftCloud);
  const historyFn = useServerFn(getVipHistory);
  const canAdminFn = useServerFn(canManageVip);
  const adminOverviewFn = useServerFn(getVipAdminOverview);

  useEffect(() => {
    const init = window.Telegram?.WebApp?.initData;
    if (!init) return;
    canAdminFn({ data: { initData: init } }).then((res) => setIsAdmin(res.allowed)).catch(() => setIsAdmin(false));
  }, [canAdminFn]);

  useEffect(() => {
    if (!note) return;
    const id = window.setTimeout(() => setNote(null), 2800);
    return () => window.clearTimeout(id);
  }, [note]);

  const curDef = vipDef(currentVip);
  const selDef = vipDef(selected);
  const directCost = vipDirectCost(g.vipExp, selected);
  const isUnlocked = currentVip >= selected;
  const isClaimed = g.vipClaimedGifts.includes(selected);
  const canClaim = isUnlocked && !isClaimed;
  const unclaimedCount = vipUnclaimedGiftLevels(currentVip, g.vipClaimedGifts).length;
  const gift = selDef.gift;
  const giftHero = gift ? heroById(gift.heroId) : undefined;
  const giftGear = gift ? gearById(gift.gearId) : undefined;

  const stepLevel = (dir: -1 | 1) => {
    setConfirmUnlock(false);
    requestRef.current = "";
    setSelected((prev) => Math.min(VIP_MAX_LEVEL, Math.max(1, prev + dir)));
  };

  const openHistory = async () => {
    setHistoryOpen(true);
    const init = window.Telegram?.WebApp?.initData;
    if (!init) { setHistoryRows([]); return; }
    setHistoryBusy(true);
    try {
      const res = await historyFn({ data: { initData: init } });
      setHistoryRows(res.entries);
    } catch { setHistoryRows([]); }
    finally { setHistoryBusy(false); }
  };

  const openAdmin = async () => {
    const init = window.Telegram?.WebApp?.initData;
    if (!init) return;
    setAdminOpen(true);
    setAdminBusy(true);
    try { setAdminData(await adminOverviewFn({ data: { initData: init } })); }
    catch { setAdminData(null); }
    finally { setAdminBusy(false); }
  };

  const unlockSelected = async () => {
    if (busy || directCost <= 0) return;
    if (g.diamonds < directCost) { setNote(t("common.no_diamonds")); setConfirmUnlock(false); return; }
    setBusy(true);
    if (!requestRef.current) requestRef.current = globalThis.crypto?.randomUUID?.() ?? `vip-${Date.now()}-${selected}`;
    try {
      const init = window.Telegram?.WebApp?.initData;
      if (init) {
        await flushCloudEconomy();
        const res = await buyDirectFn({ data: { initData: init, targetLevel: selected, requestId: requestRef.current } });
        replaceGame(JSON.parse(res.data) as Record<string, unknown>);
      } else {
        const err = actions.buyVipDirectLocal(selected);
        if (err) throw new Error(err);
      }
      requestRef.current = "";
      setConfirmUnlock(false);
      setNote(t("vip.unlocked_msg", { n: selected }));
    } catch (error) {
      setNote(error instanceof Error ? serverMessage(t, error.message) : t("vip.err_claim_failed"));
    } finally { setBusy(false); }
  };

  const claimGift = async () => {
    if (busy || !canClaim) return;
    setBusy(true);
    try {
      const init = window.Telegram?.WebApp?.initData;
      if (init) {
        await flushCloudEconomy();
        const res = await claimGiftFn({ data: { initData: init, level: selected } });
        replaceGame(JSON.parse(res.data) as Record<string, unknown>);
      } else {
        const err = actions.claimVipGiftLocal(selected);
        if (err) throw new Error(err);
      }
      setNote(t("vip.gift_claimed_msg", { n: selected }));
    } catch (error) {
      setNote(error instanceof Error ? serverMessage(t, error.message) : t("vip.err_claim_failed"));
    } finally { setBusy(false); }
  };

  const benefitRows = [
    { key: "gold", label: t("vip.perk_afk_gold"), cur: `+${curDef.afkGoldPct}%`, next: `+${selDef.afkGoldPct}%`, up: selDef.afkGoldPct > curDef.afkGoldPct },
    { key: "exp", label: t("vip.perk_afk_exp"), cur: `+${curDef.afkExpPct}%`, next: `+${selDef.afkExpPct}%`, up: selDef.afkExpPct > curDef.afkExpPct },
    { key: "cap", label: t("vip.perk_afk_cap"), cur: `${curDef.afkCapHours}h`, next: `${selDef.afkCapHours}h`, up: selDef.afkCapHours > curDef.afkCapHours },
    { key: "dung", label: t("vip.perk_dungeon"), cur: `+${curDef.extraDungeonAttempts}`, next: `+${selDef.extraDungeonAttempts}`, up: selDef.extraDungeonAttempts > curDef.extraDungeonAttempts },
  ];

  return (
    <div className="reference-viewport">
      <img src={vipBg.url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-55 blur-2xl" />
      <main
        className={`reference-stage vip-stage is-t${selDef.tier}`}
        aria-label={t("vip.title")}
        onTouchStart={(e) => { touchStartX.current = e.touches[0]?.clientX ?? null; }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const dx = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
          touchStartX.current = null;
          if (Math.abs(dx) >= 42) stepLevel(dx < 0 ? 1 : -1);
        }}
      >
        <img src={vipBg.url} alt="" aria-hidden className="vip-bg" />
        <div className="vip-overlay" aria-hidden />

        <header className="vip-top">
          <Link to="/" className="vip-circle-btn" aria-label={t("pf.back")}><GameArt name="back" className="h-full w-full" /></Link>
          <h1>{t("vip.title")}</h1>
          <div className="vip-top-tools">
            <button type="button" className="vip-tool-btn" onClick={openHistory} aria-label={t("vip.history_title")}>{t("vip.history_short")}</button>
            <button type="button" className="vip-tool-btn is-help" onClick={() => setGuideOpen(true)} aria-label={t("vip.guide_title")}>?</button>
            {isAdmin && <button type="button" className="vip-tool-btn" onClick={openAdmin} aria-label={t("vip.admin_title")}>ADM</button>}
          </div>
        </header>

        <section className="vip-progress-card">
          <div className="vip-progress-head">
            <span className="vip-cur-tag">VIP {currentVip}</span>
            <span className="vip-diamond-bal"><GameArt name="diamond" /><b dir="ltr">{n(g.diamonds)}</b></span>
          </div>
          <div className="vip-bar-track"><i style={{ width: `${Math.round(progress.ratio * 100)}%` }} /></div>
          <div className="vip-progress-foot">
            <small dir="ltr">{n(progress.exp)} / {n(progress.nextThreshold)} EXP</small>
            <small>
              {progress.nextLevel !== null
                ? t("vip.exp_to_next", { n: n(progress.remaining), next: progress.nextLevel })
                : t("vip.max_reached")}
            </small>
          </div>
        </section>

        <nav className="vip-rail" aria-label={t("vip.levels_nav")}>
          {LEVELS.map((lvl) => {
            const unlocked = currentVip >= lvl;
            const claimable = unlocked && !g.vipClaimedGifts.includes(lvl);
            return (
              <button
                key={lvl}
                type="button"
                className={`vip-rail-btn ${selected === lvl ? "is-sel" : ""} ${unlocked ? "is-open" : ""}`}
                onClick={() => { setSelected(lvl); setConfirmUnlock(false); requestRef.current = ""; }}
                aria-pressed={selected === lvl}
              >
                VIP {lvl}
                {claimable && <i className="vip-rail-dot" aria-hidden />}
              </button>
            );
          })}
        </nav>

        <section className="vip-showcase">
          <button type="button" className="vip-arrow" disabled={selected <= 1} onClick={() => stepLevel(-1)} aria-label={t("temple.prev")}>‹</button>
          <div className={`vip-crest is-t${selDef.tier}`}>
            <span className="vip-crest-aura" aria-hidden />
            <img src={VIP_TIER_ART[selDef.tier]} alt={`VIP ${selected}`} className="vip-crest-art" />
            <div className="vip-crest-plate">
              <strong>VIP {selected}</strong>
              {selDef.subRank > 0 && selDef.tier < 6 && (
                <span className="vip-pips" aria-hidden>
                  {Array.from({ length: selDef.subRank }).map((_, idx) => <i key={idx} />)}
                </span>
              )}
            </div>
            <small className="vip-tier-label">{t(`vip.tier.${selDef.tier}`)} · {t(`vip.title.${selected}`)}</small>
          </div>
          <button type="button" className="vip-arrow" disabled={selected >= VIP_MAX_LEVEL} onClick={() => stepLevel(1)} aria-label={t("temple.next")}>›</button>
        </section>

        <div className="vip-panels">
          <section className="vip-box">
            <header>
              <h2>{t("vip.benefits_title", { n: selected })}</h2>
              <span>{isUnlocked ? t("vip.status_unlocked") : t("vip.status_locked")}</span>
            </header>
            <div className="vip-perks">
              {benefitRows.map((row) => (
                <div key={row.key} className="vip-perk-row">
                  <span>{row.label}</span>
                  <div className="vip-perk-val">
                    {selected !== currentVip && <small>{row.cur} →</small>}
                    <b className={row.up ? "is-up" : ""}>{row.next}</b>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {gift && (
            <section className="vip-box is-gift">
              <header>
                <h2>{t("vip.gift_title", { n: selected })}</h2>
                <span>{isClaimed ? t("vip.gift_claimed") : unclaimedCount > 0 && canClaim ? t("vip.gift_ready") : t("vip.gift_once")}</span>
              </header>
              <div className="vip-gift-grid">
                <div className="vip-gift-item"><GameArt name="gold" /><b>{compact(gift.gold)}</b><small>{t("temple.gold")}</small></div>
                <div className="vip-gift-item"><GameArt name="exp" /><b>{compact(gift.exp)}</b><small>EXP</small></div>
                <div className="vip-gift-item"><GameArt name="energy" /><b>+{gift.energy}</b><small>{t("inventory.energy")}</small></div>
                {giftHero && (
                  <div className="vip-gift-item">
                    <img src={giftHero.portraitAsset} alt="" className="is-round" />
                    <b>×{gift.shards}</b>
                    <small>{heroName(giftHero, t)}</small>
                  </div>
                )}
                {giftGear && (
                  <div className="vip-gift-item">
                    <img src={gearArt(giftGear)} alt="" />
                    <b>×1</b>
                    <small>{gearName(giftGear, t)}</small>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        {note && <p className="vip-note" role="status">{note}</p>}

        <footer className="vip-footer">
          {!isUnlocked ? (
            confirmUnlock ? (
              <div className="vip-confirm-bar">
                <span>{t("vip.confirm_spend", { cost: n(directCost), n: selected })}</span>
                <div>
                  <button type="button" className="vip-btn is-muted" onClick={() => setConfirmUnlock(false)}>{t("equip.best_cancel")}</button>
                  <button type="button" className="vip-btn is-gold" disabled={busy} onClick={unlockSelected}>{t("equip.best_confirm")}</button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="vip-btn is-gold"
                disabled={busy}
                onClick={() => setConfirmUnlock(true)}
              >
                <span>{t("vip.unlock_btn", { n: selected })}</span>
                <em dir="ltr"><GameArt name="diamond" />{n(directCost)}</em>
              </button>
            )
          ) : (
            <button
              type="button"
              className={`vip-btn ${canClaim ? "is-gold" : "is-claimed"}`}
              disabled={busy || !canClaim}
              onClick={claimGift}
            >
              {isClaimed ? t("vip.gift_claimed") : t("vip.claim_gift_btn")}
            </button>
          )}
        </footer>

        {guideOpen && <VipGuideModal onClose={() => setGuideOpen(false)} />}
        {historyOpen && <VipHistoryModal entries={historyRows} loading={historyBusy} onClose={() => setHistoryOpen(false)} />}
        {adminOpen && <VipAdminModal overview={adminData} loading={adminBusy} onClose={() => setAdminOpen(false)} />}
      </main>
    </div>
  );
}