import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { TonConnectButton, useTonAddress, useTonConnectUI } from "@tonconnect/ui-react";
import { applyWalletBalance, useGame } from "@/game/core/store";
import { depositQuote, GEMS_PER_TON, isWalletGems, MIN_WITHDRAW_GEMS, nanoToTon, WITHDRAW_FEE_PERCENT, withdrawQuote } from "@/game/core/walletRules";
import { createDeposit, refreshWallet, requestWithdrawal } from "@/lib/wallet.functions";
import { useI18n } from "@/i18n";
import { serverMessage } from "@/i18n/serverMessages";
import { GameArt } from "./GameArt";
import "./wallet.css";

type Tx = { id: string; kind: string; status: string; gems: number; gross_nano: number; fee_nano: number; net_nano: number; reference: string; created_at: string };
const SUGGESTED = [10_000, 50_000, 100_000, 500_000];
const rid = () => crypto.randomUUID();
const initData = () => (typeof window === "undefined" ? "" : window.Telegram?.WebApp?.initData ?? "");

/** Premium Wallet: deposit/withdraw Gems in TON. Balances change only after server verification. */
export function WalletScreen() {
  const game = useGame(), { t, n, locale } = useI18n();
  const [tonConnectUI] = useTonConnectUI();
  const address = useTonAddress(false);
  const [mode, setMode] = useState<"deposit" | "withdraw" | null>(null);
  const [gems, setGems] = useState(10_000);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [history, setHistory] = useState<Tx[]>([]);
  const [reqId, setReqId] = useState(rid);
  const inTelegram = !!initData();

  const apply = useCallback((r: { history: unknown[]; walletNet: number }) => { setHistory(r.history as Tx[]); applyWalletBalance(r.walletNet); }, []);
  const refresh = useCallback(async () => { if (initData()) apply(await refreshWallet({ data: { initData: initData() } })); }, [apply]);
  useEffect(() => { void refresh().catch(() => {}); }, [refresh]);
  const hasPending = history.some((h) => h.status === "pending");
  useEffect(() => { if (!hasPending) return; const id = setInterval(() => void refresh().catch(() => {}), 12_000); return () => clearInterval(id); }, [hasPending, refresh]);

  const ton = (nano: bigint | number | string) => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 9 }).format(Number(nanoToTon(nano)));
  const valid = isWalletGems(gems);
  const dq = valid ? depositQuote(gems) : null;
  const wq = valid ? withdrawQuote(gems) : null;
  const fail = (e: unknown) => setMsg(serverMessage(t, (e as Error).message || "error"));

  async function deposit() {
    if (!dq || !inTelegram) return;
    if (!address) { await tonConnectUI.openModal(); return; }
    setBusy(true); setMsg(null);
    try {
      const d = await createDeposit({ data: { initData: initData(), gems, requestId: reqId } });
      await tonConnectUI.sendTransaction({ validUntil: d.validUntil, messages: [{ address: d.address, amount: d.amount, payload: d.payload }] });
      setMsg(t("wallet.deposit_sent")); setReqId(rid()); setMode(null); await refresh();
    } catch (e) { fail(e); setReqId(rid()); await refresh().catch(() => {}); } finally { setBusy(false); }
  }
  async function withdraw() {
    if (!wq?.eligible || !inTelegram || gems > game.diamonds) return;
    if (!address) { await tonConnectUI.openModal(); return; }
    if (!window.confirm(t("wallet.confirm_withdraw", { net: ton(wq.netNano), gems: n(gems) }))) return;
    setBusy(true); setMsg(null);
    try { apply(await requestWithdrawal({ data: { initData: initData(), gems, destination: address, requestId: reqId } })); setMsg(t("wallet.withdraw_sent")); setReqId(rid()); setMode(null); }
    catch (e) { fail(e); } finally { setBusy(false); }
  }

  return (
    <div className="reference-viewport">
      <main className="reference-stage virtual-wallet" aria-label={t("nav.wallet")}>
        <header className="wallet-heading">
          <Link to="/" className="wallet-back" aria-label={t("common.back_home")}>‹</Link>
          <h1>{t("nav.wallet")}</h1>
        </header>
        <div className="wallet-scroll">
          <div className="wallet-balances">
            <section className="wallet-balance" data-currency="gold">
              <GameArt name="gold" className="wallet-resource-icon" />
              <div><h2>{t("wallet.gold_balance")}</h2><strong>{n(game.gold)}</strong></div>
            </section>
            <section className="wallet-balance is-gems" data-currency="gems">
              <GameArt name="diamond" className="wallet-resource-icon" />
              <div><h2>{t("wallet.gem_balance")}</h2><strong>{n(game.diamonds)}</strong>
                <p>≈ {ton(BigInt(game.diamonds) * 100_000n)} TON</p></div>
            </section>
          </div>
          <p className="wallet-rate">{t("wallet.fixed_rate", { n: n(GEMS_PER_TON) })}</p>
          <div className="wallet-connect"><TonConnectButton /></div>
          {!inTelegram && <p className="wallet-note">{t("wallet.telegram_only")}</p>}
          <div className="wallet-actions">
            <button type="button" className={`wallet-action is-deposit${mode === "deposit" ? " is-on" : ""}`} onClick={() => setMode(mode === "deposit" ? null : "deposit")}>{t("wallet.deposit")}</button>
            <button type="button" className={`wallet-action is-withdraw${mode === "withdraw" ? " is-on" : ""}`} onClick={() => setMode(mode === "withdraw" ? null : "withdraw")}>{t("wallet.withdraw")}</button>
          </div>
          {mode && (
            <section className="wallet-panel">
              <label className="wallet-field">
                <span>{t("wallet.amount_gems")}</span>
                <input inputMode="numeric" value={Number.isFinite(gems) ? String(gems) : ""} onChange={(e) => setGems(Number(e.target.value.replace(/\D/g, "").slice(0, 9)) || 0)} />
              </label>
              {mode === "deposit" ? (
                <>
                  <div className="wallet-chips">{SUGGESTED.map((g) => <button type="button" key={g} onClick={() => setGems(g)} className={g === gems ? "is-on" : ""}>{n(g)}</button>)}</div>
                  <dl className="wallet-quote"><dt>{t("wallet.you_pay")}</dt><dd>{dq ? ton(dq.tonNano) : "—"} TON</dd></dl>
                  <button type="button" className="wallet-confirm" disabled={!dq || busy || !inTelegram} onClick={deposit}>{address ? t("wallet.pay_ton") : t("wallet.connect")}</button>
                  <p className="wallet-note">{t("wallet.deposit_hint")}</p>
                </>
              ) : (
                <>
                  <div className="wallet-chips"><button type="button" onClick={() => setGems(MIN_WITHDRAW_GEMS)}>{t("wallet.min")}</button><button type="button" onClick={() => setGems(game.diamonds)}>{t("wallet.max")}</button></div>
                  <dl className="wallet-quote">
                    <dt>{t("wallet.gross")}</dt><dd>{wq ? ton(wq.grossNano) : "—"} TON</dd>
                    <dt>{t("wallet.fee", { n: WITHDRAW_FEE_PERCENT })}</dt><dd>−{wq ? ton(wq.feeNano) : "—"} TON</dd>
                    <dt className="is-net">{t("wallet.net")}</dt><dd className="is-net">{wq ? ton(wq.netNano) : "—"} TON</dd>
                  </dl>
                  {valid && gems < MIN_WITHDRAW_GEMS && <p className="wallet-error">{t("wallet.min_error", { n: n(MIN_WITHDRAW_GEMS) })}</p>}
                  {valid && gems > game.diamonds && <p className="wallet-error">{t("server.m22")}</p>}
                  <button type="button" className="wallet-confirm" disabled={!wq?.eligible || gems > game.diamonds || busy || !inTelegram} onClick={withdraw}>{address ? t("wallet.withdraw_to", { w: `${address.slice(0, 4)}…${address.slice(-4)}` }) : t("wallet.connect")}</button>
                </>
              )}
            </section>
          )}
          {msg && <p className="wallet-msg" role="status">{msg}</p>}
          <section className="wallet-history">
            <h2>{t("wallet.history")}</h2>
            {history.length === 0 ? <p className="wallet-note">{t("wallet.no_history")}</p> : history.map((h) => (
              <article key={h.id} className="wallet-tx">
                <div><b>{t(h.kind === "deposit" ? "wallet.deposit" : "wallet.withdraw")}</b><small>{new Date(h.created_at).toLocaleString(locale)}</small><small className="wallet-ref">{h.reference}</small></div>
                <div className="wallet-tx-amt"><b>{h.kind === "deposit" ? "+" : "−"}{n(h.gems)}</b><small>{ton(h.net_nano)} TON{h.fee_nano > 0 ? ` · ${t("wallet.fee_short")} ${ton(h.fee_nano)}` : ""}</small>
                  <span className={`wallet-status is-${h.status}`}>{t(`wallet.status_${h.status}`)}</span></div>
              </article>
            ))}
          </section>
        </div>
      </main>
    </div>
  );
}