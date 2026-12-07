import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { ArrowDownToLine, ArrowLeft, ArrowUpFromLine, ChevronRight, ExternalLink, ShieldCheck, WalletCards } from "lucide-react";
import { useTonAddress, useTonConnectUI } from "@tonconnect/ui-react";
import { applyWalletBalance, useGame } from "@/game/core/store";
import { depositQuote, GEMS_PER_TON, isWalletGems, MIN_WITHDRAW_GEMS, nanoToTon, WITHDRAW_FEE_PERCENT, withdrawQuote } from "@/game/core/walletRules";
import { withdrawalDisplayStatus } from "@/game/core/withdrawal";
import { createDeposit, createWalletProof, refreshWallet, requestWithdrawal } from "@/lib/wallet.functions";
import { useI18n } from "@/i18n";
import { serverMessage } from "@/i18n/serverMessages";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GameArt } from "./GameArt";
import "./wallet.css";

type Tx = { id: string; request_number?: number; kind: string; status: string; gems: number; gross_nano: number; fee_nano: number; net_nano: number; reference: string; tx_hash: string | null; created_at: string; paid_at?: string | null; destination?: string | null; network?: string };
type WalletProof = { address: string; network: string; publicKey?: string; proof: { timestamp: number; domain: { lengthBytes: number; value: string }; payload: string; signature: string; stateInit: string } };
const SUGGESTED = [10_000, 50_000, 100_000, 500_000];
const STATUSES = new Set(["pending", "processing", "confirmed", "failed", "cancelled", "reviewing", "approved", "awaiting_payment", "paid", "rejected"]);
const rid = () => crypto.randomUUID();
const initData = () => (typeof window === "undefined" ? "" : window.Telegram?.WebApp?.initData ?? "");

/** Premium Wallet: deposits and manually reviewed withdrawals, with real Mainnet verification. */
export function WalletScreen() {
  const game = useGame(), { t, n, locale } = useI18n();
  const [tonConnectUI] = useTonConnectUI();
  const address = useTonAddress(false), rawAddress = useTonAddress(true);
  const [mode, setMode] = useState<"deposit" | "withdraw">("deposit");
  const [gems, setGems] = useState(10_000);
  const [busy, setBusy] = useState(false), [connectionBusy, setConnectionBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null), [history, setHistory] = useState<Tx[]>([]);
  const [selected, setSelected] = useState<Tx | null>(null), [reviewing, setReviewing] = useState(false);
  const [proof, setProof] = useState<WalletProof | null>(null);
  const [reqId, setReqId] = useState(rid);
  const inTelegram = !!initData();

  useEffect(() => tonConnectUI.onStatusChange((wallet) => {
    const item = wallet?.connectItems?.tonProof;
    if (!wallet || !item || !("proof" in item)) { setProof(null); return; }
    setProof({
      address: wallet.account.address, network: wallet.account.chain,
      ...(wallet.account.publicKey ? { publicKey: wallet.account.publicKey } : {}),
      proof: { ...item.proof, stateInit: wallet.account.walletStateInit },
    });
  }), [tonConnectUI]);

  const apply = useCallback((r: { history: unknown[]; walletNet: number }) => { setHistory(r.history as Tx[]); applyWalletBalance(r.walletNet); }, []);
  const refresh = useCallback(async () => { if (initData()) apply(await refreshWallet({ data: { initData: initData() } })); }, [apply]);
  useEffect(() => { void refresh().catch(() => {}); }, [refresh]);
  const hasPending = history.some((h) => h.status === "pending" || h.status === "processing");
  useEffect(() => { if (!hasPending) return; const id = setInterval(() => void refresh().catch(() => {}), 12_000); return () => clearInterval(id); }, [hasPending, refresh]);

  const ton = (nano: bigint | number | string) => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 9 }).format(Number(nanoToTon(nano)));
  const valid = isWalletGems(gems), dq = valid ? depositQuote(gems) : null, wq = valid ? withdrawQuote(gems) : null;
  const fail = (e: unknown) => {
    const message = (e as Error).message || "error";
    setMsg(message.startsWith("WALLET_PROOF_") ? t(`wallet.${message.toLowerCase()}`) : serverMessage(t, message));
  };
  const statusKey = (status: string, kind = "withdrawal") => {
    const normalized = kind === "withdrawal" ? withdrawalDisplayStatus(status) : status;
    return `wallet.status_${STATUSES.has(normalized) ? normalized : "pending"}`;
  };

  async function openConnection() {
    setConnectionBusy(true); setMsg(null);
    try {
      if (inTelegram) {
        const challenge = await createWalletProof({ data: { initData: initData(), domain: window.location.host } });
        tonConnectUI.setConnectRequestParameters({ state: "ready", value: { tonProof: challenge.payload } });
      }
      await tonConnectUI.openModal();
    } catch (e) { fail(e); } finally { setConnectionBusy(false); }
  }
  async function toggleConnection() {
    if (!address) { await openConnection(); return; }
    setConnectionBusy(true); setMsg(null);
    try { await tonConnectUI.disconnect(); tonConnectUI.setConnectRequestParameters(undefined); setProof(null); }
    catch (e) { fail(e); } finally { setConnectionBusy(false); }
  }
  async function reconnectVerified() {
    setConnectionBusy(true); setMsg(null);
    try {
      await tonConnectUI.disconnect(); setProof(null);
      const challenge = await createWalletProof({ data: { initData: initData(), domain: window.location.host } });
      tonConnectUI.setConnectRequestParameters({ state: "ready", value: { tonProof: challenge.payload } });
      await tonConnectUI.openModal();
    } catch (e) { fail(e); } finally { setConnectionBusy(false); }
  }

  async function deposit() {
    if (!dq || !inTelegram) return;
    if (!address) { await openConnection(); return; }
    setBusy(true); setMsg(null);
    try {
      const d = await createDeposit({ data: { initData: initData(), gems, requestId: reqId } });
      await tonConnectUI.sendTransaction({ validUntil: d.validUntil, network: "-239" as never, messages: [{ address: d.address, amount: d.amount, payload: d.payload }] });
      setMsg(t("wallet.deposit_sent")); setReqId(rid()); await refresh();
    } catch (e) { fail(e); setReqId(rid()); await refresh().catch(() => {}); } finally { setBusy(false); }
  }

  function reviewWithdrawal() {
    if (!wq?.eligible || !inTelegram || gems > game.diamonds) return;
    if (!address) { void openConnection(); return; }
    if (!proof || proof.address !== rawAddress) { void reconnectVerified(); return; }
    setReviewing(true);
  }
  async function submitWithdrawal() {
    if (!wq?.eligible || !proof) return;
    setBusy(true); setMsg(null);
    try {
      apply(await requestWithdrawal({ data: { initData: initData(), gems, destination: address, requestId: reqId, proof } }));
      setMsg(t("wallet.withdraw_sent")); setReqId(rid()); setReviewing(false); setProof(null);
      tonConnectUI.setConnectRequestParameters(undefined);
    } catch (e) { fail(e); } finally { setBusy(false); }
  }

  return (
    <div className="reference-viewport">
      <main className="reference-stage virtual-wallet" aria-label={t("wallet.title")}>
        <header className="wallet-heading"><Link to="/" className="wallet-back" aria-label={t("common.back_home")}><ArrowLeft aria-hidden="true" /></Link><div className="wallet-heading-copy"><span>IDLE MULTIVERSE</span><h1>{t("wallet.title")}</h1></div></header>
        <div className="wallet-scroll">
          <section className="wallet-wealth" aria-labelledby="wallet-wealth-title">
            <div className="wallet-wealth-heading"><div><span className="wallet-kicker">{t("wallet.wealth")}</span><h2 id="wallet-wealth-title">{t("wallet.gem_balance")}</h2></div><GameArt name="diamond" className="wallet-resource-icon is-gems" /></div>
            <strong className="wallet-gem-total">{n(game.diamonds)}</strong><p className="wallet-ton-equivalent">{t("wallet.gems")} · ≈ {ton(BigInt(game.diamonds) * 100_000n)} TON</p><p className="wallet-rate">{t("wallet.fixed_rate", { n: n(GEMS_PER_TON) })}</p>
          </section>
          <section className={`wallet-connect${address ? " is-connected" : ""}`} aria-label={t("wallet.ton_connection")}>
            <div className="wallet-connection-copy"><WalletCards aria-hidden="true" /><div><small>{t("wallet.ton_connection")} · TON Mainnet</small><strong><i aria-hidden="true" />{address ? t("wallet.connected") : t("wallet.disconnected")}</strong></div></div>
            <button type="button" className="wallet-connect-button" disabled={connectionBusy} onClick={toggleConnection}>{connectionBusy ? t("wallet.processing") : address ? t("wallet.disconnect") : t("wallet.connect_short")}</button>
            {address && <code className="wallet-connected-address">{address}</code>}
            {address && mode === "withdraw" && !proof && <p className="wallet-proof-note">{t("wallet.proof_required")}</p>}
          </section>
          {!inTelegram && <p className="wallet-note">{t("wallet.telegram_only")}</p>}
          <section className="wallet-operation" aria-label={t("wallet.title")}>
            <div className="wallet-actions" role="tablist" aria-label={t("wallet.title")}>
              <button type="button" role="tab" aria-selected={mode === "deposit"} aria-controls="wallet-operation-panel" className={`wallet-action${mode === "deposit" ? " is-on" : ""}`} onClick={() => { setMode("deposit"); setMsg(null); }}><ArrowDownToLine aria-hidden="true" />{t("wallet.deposit_short")}</button>
              <button type="button" role="tab" aria-selected={mode === "withdraw"} aria-controls="wallet-operation-panel" className={`wallet-action${mode === "withdraw" ? " is-on" : ""}`} onClick={() => { setMode("withdraw"); setMsg(null); }}><ArrowUpFromLine aria-hidden="true" />{t("wallet.withdraw_short")}</button>
            </div>
            <div className="wallet-panel" id="wallet-operation-panel" role="tabpanel">
              <label className="wallet-field"><span>{t("wallet.amount_gems")}</span><span className="wallet-input-wrap"><input aria-label={t("wallet.amount_gems")} inputMode="numeric" value={Number.isFinite(gems) ? String(gems) : ""} onChange={(e) => setGems(Number(e.target.value.replace(/\D/g, "").slice(0, 9)) || 0)} /><GameArt name="diamond" className="wallet-input-icon" /></span></label>
              <div className="wallet-chips" aria-label={t("wallet.amount_gems")}>{SUGGESTED.map((g) => <button type="button" key={g} onClick={() => setGems(g)} className={g === gems ? "is-on" : ""}>{n(g)}</button>)}</div>
              {!valid && <p className="wallet-error" role="alert">{t("wallet.invalid_amount")}</p>}
              {mode === "deposit" ? <>
                <dl className="wallet-quote"><dt>{t("wallet.you_pay")}</dt><dd>{dq ? ton(dq.tonNano) : "—"} TON</dd></dl>
                <button type="button" className="wallet-confirm" disabled={!dq || busy || connectionBusy || !inTelegram} onClick={deposit}>{busy ? t("wallet.processing") : address ? t("wallet.confirm_deposit") : t("wallet.connect_short")}</button><p className="wallet-note">{t("wallet.deposit_hint")}</p>
              </> : <>
                <dl className="wallet-quote"><dt>{t("wallet.gross")}</dt><dd>{wq ? ton(wq.grossNano) : "—"} TON</dd><dt>{t("wallet.fee", { n: WITHDRAW_FEE_PERCENT })}</dt><dd>−{wq ? ton(wq.feeNano) : "—"} TON</dd><dt className="is-net">{t("wallet.net")}</dt><dd className="is-net">{wq ? ton(wq.netNano) : "—"} TON</dd></dl>
                {valid && gems < MIN_WITHDRAW_GEMS && <p className="wallet-error" role="alert">{t("wallet.min_error", { n: n(MIN_WITHDRAW_GEMS) })}</p>}
                {valid && gems > game.diamonds && <p className="wallet-error" role="alert">{t("server.m22")}</p>}
                <button type="button" className="wallet-confirm" disabled={!wq?.eligible || gems > game.diamonds || busy || connectionBusy || !inTelegram} onClick={reviewWithdrawal}>{busy ? t("wallet.processing") : !address ? t("wallet.connect_short") : !proof ? t("wallet.verify_wallet") : t("wallet.confirm_withdrawal")}</button>
              </>}
            </div>
          </section>
          {msg && <p className="wallet-msg" role="status">{msg}</p>}
          <section className="wallet-history" aria-labelledby="wallet-history-title"><div className="wallet-section-heading"><h2 id="wallet-history-title">{t("wallet.history")}</h2><span>{n(history.length)}</span></div>
            {history.length === 0 ? <p className="wallet-empty">{t("wallet.no_history")}</p> : history.map((h) => <button type="button" key={h.id} className="wallet-tx" onClick={() => setSelected(h)} aria-label={`${t(h.kind === "deposit" ? "wallet.deposit_short" : "wallet.withdraw_short")} ${n(h.gems)} ${t("wallet.gems")}`}>
              <span className={`wallet-tx-icon is-${h.kind}`} aria-hidden="true">{h.kind === "deposit" ? <ArrowDownToLine /> : <ArrowUpFromLine />}</span><span className="wallet-tx-main"><b>{t(h.kind === "deposit" ? "wallet.deposit_short" : "wallet.withdraw_short")}</b><small>{new Date(h.created_at).toLocaleString(locale)}</small></span><span className="wallet-tx-amt"><b>{h.kind === "deposit" ? "+" : "−"}{n(h.gems)}</b><small>{ton(h.net_nano)} TON</small></span><span className={`wallet-status is-${h.kind === "withdrawal" ? withdrawalDisplayStatus(h.status) : h.status}`}>{t(statusKey(h.status, h.kind))}</span><ChevronRight className="wallet-tx-chevron" aria-hidden="true" />
            </button>)}
          </section>
          <footer className="wallet-footer" style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}><ShieldCheck aria-hidden="true" /><span>{t("wallet.powered_by")}</span></footer>
        </div>
      </main>

      <Dialog open={reviewing} onOpenChange={setReviewing}><DialogContent className="wallet-dialog"><DialogHeader><DialogTitle>{t("wallet.review_withdrawal")}</DialogTitle><DialogDescription>{t("wallet.review_withdrawal_desc")}</DialogDescription></DialogHeader>
        {wq && <dl className="wallet-dialog-details"><div><dt>{t("wallet.amount_gems")}</dt><dd>{n(gems)} {t("wallet.gems")}</dd></div><div><dt>{t("wallet.gross")}</dt><dd>{ton(wq.grossNano)} TON</dd></div><div><dt>{t("wallet.fee", { n: WITHDRAW_FEE_PERCENT })}</dt><dd>−{ton(wq.feeNano)} TON</dd></div><div><dt>{t("wallet.net")}</dt><dd>{ton(wq.netNano)} TON</dd></div><div><dt>{t("wallet.destination_wallet")}</dt><dd className="wallet-dialog-id">{address}</dd></div><div><dt>{t("wallet.network")}</dt><dd>TON Mainnet</dd></div></dl>}
        <button type="button" className="wallet-confirm" disabled={busy} onClick={submitWithdrawal}>{busy ? t("wallet.processing") : t("wallet.send_withdrawal_request")}</button>
      </DialogContent></Dialog>

      <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null); }}>{selected && <DialogContent className="wallet-dialog"><DialogHeader><DialogTitle>{t("wallet.transaction_details")}</DialogTitle><DialogDescription>{new Date(selected.created_at).toLocaleString(locale)}</DialogDescription></DialogHeader>
        <dl className="wallet-dialog-details"><div><dt>{t("wallet.history")}</dt><dd>{t(selected.kind === "deposit" ? "wallet.deposit_short" : "wallet.withdraw_short")}</dd></div><div><dt>{t("wallet.amount_gems")}</dt><dd>{n(selected.gems)} {t("wallet.gems")}</dd></div><div><dt>{t("wallet.gross")}</dt><dd>{ton(selected.gross_nano)} TON</dd></div>{selected.fee_nano > 0 && <div><dt>{t("wallet.fee", { n: WITHDRAW_FEE_PERCENT })}</dt><dd>−{ton(selected.fee_nano)} TON</dd></div>}<div><dt>{t("wallet.net")}</dt><dd>{ton(selected.net_nano)} TON</dd></div><div><dt>{t("wallet.reference_id")}</dt><dd className="wallet-dialog-id">{selected.reference}</dd></div>{selected.destination && <div><dt>{t("wallet.destination_wallet")}</dt><dd className="wallet-dialog-id">{selected.destination}</dd></div>}<div><dt>{t("wallet.network")}</dt><dd>TON Mainnet</dd></div>{selected.tx_hash && <div><dt>{t("wallet.transaction_id")}</dt><dd className="wallet-dialog-id">{selected.tx_hash}</dd></div>}<div><dt>{t("wallet.status")}</dt><dd><span className={`wallet-status is-${selected.kind === "withdrawal" ? withdrawalDisplayStatus(selected.status) : selected.status}`}>{t(statusKey(selected.status, selected.kind))}</span></dd></div></dl>
        {selected.tx_hash && <a className="wallet-explorer" href={`https://tonviewer.com/transaction/${encodeURIComponent(selected.tx_hash)}`} target="_blank" rel="noreferrer">{t("wallet.view_chain")}<ExternalLink aria-hidden="true" /></a>}
      </DialogContent>}</Dialog>
    </div>
  );
}
