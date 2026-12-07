import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ARENA_PURCHASE_COSTS,
  arenaNextVipAttemptBenefit,
  type ArenaAttemptStatus,
} from "@/game/core/arena";
import { useI18n } from "@/i18n";
import { GameArt } from "./GameArt";
import { VipBadge } from "./VipBadge";

function formatHms(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function useArenaResetCountdown(
  resetsAt: string,
  serverOffsetMs: number,
  online: boolean,
  onResetReached: () => void,
): string {
  const [resetLabel, setResetLabel] = useState("—");
  const resetFiredRef = useRef(false);

  useEffect(() => {
    resetFiredRef.current = false;
    const resetAtMs = Date.parse(resetsAt);
    const tick = () => {
      const serverNowMs = Date.now() + serverOffsetMs;
      const remaining = resetAtMs - serverNowMs;
      setResetLabel(formatHms(remaining));
      if (remaining <= 0 && online && !resetFiredRef.current) {
        resetFiredRef.current = true;
        onResetReached();
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [resetsAt, serverOffsetMs, online, onResetReached]);

  return resetLabel;
}

export function ArenaAttemptsBar({
  attempts,
  resetLabel,
  busy,
  onOpenBuy,
}: {
  attempts: ArenaAttemptStatus;
  resetLabel: string;
  busy: boolean;
  onOpenBuy: () => void;
}) {
  const { t, n } = useI18n();

  const nextVip = useMemo(() => arenaNextVipAttemptBenefit(attempts.vip), [attempts.vip]);
  const totalCapacity = Math.max(1, attempts.dailyLimit + attempts.extraPurchased);
  const fillPct = Math.min(100, Math.max(0, Math.round((attempts.available / totalCapacity) * 100)));
  const canBuyMore = attempts.purchasesRemaining > 0 && attempts.nextPurchaseCost !== null;
  const nextCost = attempts.nextPurchaseCost ?? 0;

  return (
    <div className={`arn-attempts${attempts.available === 0 ? " is-empty" : ""}`} aria-label={t("arena.attempts_label")}>
      <div className="arn-att-row">
        <div className="arn-att-count">
          <GameArt name="swords" className="arn-att-ico" />
          <div className="arn-att-nums">
            <span className="arn-att-label">{t("arena.attempts_short")}</span>
            <strong dir="ltr">
              {attempts.available}
              <em>/{attempts.dailyLimit}</em>
            </strong>
            {attempts.extraPurchased > 0 && (
              <small className="arn-att-extra" dir="ltr">+{attempts.extraPurchased}</small>
            )}
          </div>
          <VipBadge level={attempts.vip} clickable showZero />
        </div>
        <button
          type="button"
          className={`arn-att-buy${attempts.available === 0 && canBuyMore ? " is-pulse" : ""}`}
          disabled={busy || !canBuyMore}
          onClick={onOpenBuy}
          aria-label={t("arena.buy_attempt_btn")}
        >
          {canBuyMore ? (
            <>
              <GameArt name="diamond" className="arn-att-gem" />
              <span dir="ltr">+1 · {n(nextCost)}</span>
            </>
          ) : (
            <span>{t("arena.attempts_cap")}</span>
          )}
        </button>
      </div>

      <div className="arn-att-bar" aria-hidden>
        <i style={{ width: `${fillPct}%` }} />
      </div>

      <div className="arn-att-meta">
        <span>{t("arena.attempts_extras", { left: attempts.purchasesRemaining, max: attempts.maxPurchases })}</span>
        <span dir="ltr">{t("arena.attempts_reset", { time: resetLabel })}</span>
        <Link to="/vip" className="arn-att-vip-next">
          {nextVip
            ? nextVip.dailyDiff > 0
              ? t("arena.attempts_next_vip", { vip: nextVip.nextVip, limit: nextVip.dailyLimit })
              : t("arena.attempts_next_vip_buy", { vip: nextVip.nextVip, buys: nextVip.maxPurchases })
            : t("arena.attempts_vip_max")}
        </Link>
      </div>
    </div>
  );
}

export function ArenaBuyAttemptModal({
  attempts,
  diamonds,
  online,
  busy,
  resetLabel,
  onClose,
  onBuyAttempt,
}: {
  attempts: ArenaAttemptStatus;
  diamonds: number;
  online: boolean;
  busy: boolean;
  resetLabel: string;
  onClose: () => void;
  onBuyAttempt: (requestId: string) => Promise<void>;
}) {
  const { t, n } = useI18n();
  const requestRef = useRef("");
  const canBuyMore = attempts.purchasesRemaining > 0 && attempts.nextPurchaseCost !== null;
  const nextCost = attempts.nextPurchaseCost ?? 0;
  const hasEnoughDiamonds = diamonds >= nextCost;

  const confirmBuy = async () => {
    if (busy || !canBuyMore || !online || !hasEnoughDiamonds) return;
    if (!requestRef.current) {
      requestRef.current = globalThis.crypto?.randomUUID?.() ?? `arn-buy-${Date.now()}`;
    }
    try {
      await onBuyAttempt(requestRef.current);
      requestRef.current = "";
      onClose();
    } catch {
      // Preserve requestId for idempotent retry; parent shows server error.
    }
  };

  return (
    <div className="arn-modal" role="dialog" aria-modal="true" aria-label={t("arena.buy_title")} onClick={() => !busy && onClose()}>
      <section className="arn-modal-card is-buy" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>{t("arena.buy_title")}</h2>
          <button type="button" onClick={() => !busy && onClose()} aria-label={t("common.close")}>×</button>
        </header>
        <div className="arn-buy-body">
          <div className="arn-buy-exchange">
            <div className="arn-buy-pill">
              <GameArt name="swords" className="arn-buy-art" />
              <strong dir="ltr">+1</strong>
              <small>{t("arena.attempts_short")}</small>
            </div>
            <span className="arn-buy-arrow" aria-hidden>⇄</span>
            <div className="arn-buy-pill is-gem">
              <GameArt name="diamond" className="arn-buy-art" />
              <strong dir="ltr">{canBuyMore ? n(nextCost) : "—"}</strong>
              <small>{t("arena.buy_cost_label")}</small>
            </div>
          </div>

          <div className="arn-buy-stats">
            <p><span>{t("arena.attempts_short")}</span><b dir="ltr">{attempts.available} → {attempts.available + (canBuyMore ? 1 : 0)}</b></p>
            <p><span>{t("arena.buy_remaining_label")}</span><b dir="ltr">{attempts.purchasesRemaining}/{attempts.maxPurchases}</b></p>
            <p><span>{t("arena.buy_balance_label")}</span><b dir="ltr">{n(diamonds)}</b></p>
            <p><span>{t("arena.attempts_reset_label")}</span><b dir="ltr">{resetLabel}</b></p>
          </div>

          <div className="arn-buy-steps" aria-label={t("arena.buy_tiers_label")}>
            {ARENA_PURCHASE_COSTS.slice(0, attempts.maxPurchases).map((cost, idx) => {
              const step = idx + 1;
              const state = step <= attempts.extraPurchased ? "is-done" : step === attempts.extraPurchased + 1 ? "is-next" : "";
              return (
                <span key={step} className={`arn-buy-step ${state}`} dir="ltr">
                  <em>#{step}</em>
                  <b>{cost}</b>
                </span>
              );
            })}
          </div>

          {!online && <p className="arn-buy-warn">{t("arena.open_telegram")}</p>}
          {online && !canBuyMore && <p className="arn-buy-warn">{t("arena.err_buy_limit")}</p>}
          {online && canBuyMore && !hasEnoughDiamonds && <p className="arn-buy-warn">{t("common.no_diamonds")}</p>}

          <div className="arn-buy-actions">
            <button type="button" className="arn-buy-cancel" disabled={busy} onClick={onClose}>{t("common.close")}</button>
            <button
              type="button"
              className="arn-buy-confirm"
              disabled={busy || !online || !canBuyMore || !hasEnoughDiamonds}
              onClick={() => void confirmBuy()}
            >
              {busy ? t("common.saving") : t("arena.buy_confirm", { cost: n(nextCost) })}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}