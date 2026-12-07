import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDownToLine, ArrowLeft, ArrowUpFromLine, ChevronRight, ExternalLink, ShieldCheck, WalletCards } from "lucide-react";
import { useTonAddress, useTonConnectUI } from "@tonconnect/ui-react";
import { applyWalletBalance, useGame } from "@/game/core/store";
import { depositQuote, GEMS_PER_TON, isWalletGems, MIN_WITHDRAW_GEMS, nanoToTon, WITHDRAW_FEE_PERCENT, withdrawQuote } from "@/game/core/walletRules";
import { withdrawalDisplayStatus } from "@/game/core/withdrawal";
import { createDeposit, createWalletProof, linkTelegramWallet, refreshWallet, requestWithdrawal } from "@/lib/wallet.functions";
import { NO_WALLET, type WalletSecurity } from "@/lib/walletSecurity";
import { useI18n } from "@/i18n";
import { serverMessage } from "@/i18n/serverMessages";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GameArt } from "./GameArt";
import { PromoTonPay } from "./PromoTonPay";
import "./wallet.css";

type Tx = { id: string; request_number?: number; kind: string; status: string; gems: number; gross_nano: number; fee_nano: number; net_nano: number; reference: string; tx_hash: string | null; created_at: string; paid_at?: string | null; destination?: string | null; network?: string };
type WalletProof = { address: string; network: string; publicKey?: string; proof: { timestamp: number; domain: { lengthBytes: number; value: string }; payload: string; signature: string; stateInit: string } };
type WalletResult = { history: unknown[]; walletNet: number; withdrawable?: number; wallet: WalletSecurity };
const SUGGESTED = [10_000, 50_000, 100_000, 500_000];
const STATUSES = new Set(["pending", "processing", "confirmed", "failed", "cancelled", "reviewing", "approved", "awaiting_payment", "paid", "rejected"]);
const rid = () => crypto.randomUUID();
const initData = () => (typeof window === "undefined" ? "" : window.Telegram?.WebApp?.initData ?? "");

/** Premium Wallet: deposits and manually reviewed withdrawals, with real Mainnet verification. */
export function WalletScreen({ initialSecurity = NO_WALLET, promo }: { initialSecurity?: WalletSecurity; promo?: string | undefined }) {
  const game = useGame(), { t, n, locale } = useI18n();
  const [tonConnectUI] = useTonConnectUI();
  const address = useTonAddress(false), rawAddress = useTonAddress(true);
  const [mode, setMode] = useState<"deposit" | "withdraw">("deposit");
  const [gems, setGems] = useState(10_000);
  const [busy, setBusy] = useState(false), [connectionBusy, setConnectionBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null), [history, setHistory] = useState<Tx[]>([]), [withdrawable, setWithdrawable] = useState<number | null>(null);
  const [selected, setSelected] = useState<Tx | null>(null), [reviewing, setReviewing] = useState(false);
  const [changeConfirm, setChangeConfirm] = useState(false);
  const [proof, setProof] = useState<WalletProof | null>(null);
  const [security, setSecurity] = useState<WalletSecurity>(initialSecurity);
  const proofRequest = useRef("");
  const [reqId, setReqId] = useState(rid);
  const inTelegram = !!initData();

  const apply = useCallback((result: WalletResult) => {
    setHistory(result.history as Tx[]);
    if (typeof result.withdrawable === "number") setWithdrawable(result.withdrawable);
    setSecurity(result.wallet);
    applyWalletBalance(result.walletNet);
  }, []);
  const refresh = useCallback(async (sessionAddress?: string) => {
    const session = initData();
    if (!session) return;
    apply(await refreshWallet({ data: { initData: session, ...(sessionAddress ? { sessionAddress } : {}) } }));
  }, [apply]);

  function fail(error: unknown) {
    const message = (error as Error).message || "error";
    setMsg(message.startsWith("WALLET_") ? t(`wallet.${message.toLowerCase()}`) : serverMessage(t, message));
  }

  useEffect(() => tonConnectUI.onStatusChange((wallet) => {
    const item = wallet?.connectItems?.tonProof;
    if (!wallet || !item || !("proof" in item)) { setProof(null); return; }
    const nextProof: WalletProof = {
      address: wallet.account.address, network: wallet.account.chain,
      ...(wallet.account.publicKey ? { publicKey: wallet.account.publicKey } : {}),
      proof: { ...item.proof, stateInit: wallet.account.walletStateInit },
    };
    if (proofRequest.current === nextProof.proof.payload) return;
    proofRequest.current = nextProof.proof.payload;
    setProof(nextProof); setConnectionBusy(true); setMsg(null);
    void linkTelegramWallet({ data: { initData: initData(), requestId: rid(), proof: nextProof } })
      .then(async (linked) => { setSecurity(linked); await refresh(wallet.account.address); })
      .catch(fail)
      .finally(() => setConnectionBusy(false));
  }), [tonConnectUI, refresh]);

  useEffect(() => { void refresh(rawAddress || undefined).catch(fail); }, [refresh, rawAddress]);
  const hasPending = history.some((item) => item.status === "pending" || item.status === "processing");
  useEffect(() => { if (!hasPending) return; const id = setInterval(() => void refresh(rawAddress || undefined).catch(() => {}), 12_000); return () => clearInterval(id); }, [hasPending, refresh, rawAddress]);

  const ton = (nano: bigint | number | string) => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 9 }).format(Number(nanoToTon(nano)));
  const valid = isWalletGems(gems), dq = valid ? depositQuote(gems) : null, wq = valid ? withdrawQuote(gems) : null;
  const linked = security.status === "verified";
  const connected = linked && security.sessionMatches && !!rawAddress;
  const withdrawalLocked = !!security.withdrawalLockedUntil && Date.parse(security.withdrawalLockedUntil) > Date.now();
  const statusKey = (status: string, kind = "withdrawal") => {
    const normalized = kind === "withdrawal" ? withdrawalDisplayStatus(status) : status;
    return `wallet.status_${STATUSES.has(normalized) ? normalized : "pending"}`;
  };

  async function openConnection() {
    if (!inTelegram) return;
    setConnectionBusy(true); setMsg(null); setChangeConfirm(false);
    try {
      await tonConnectUI.disconnect().catch(() => {});
      proofRequest.current = ""; setProof(null);
      const challenge = await createWalletProof({ data: { initData: initData(), domain: window.location.host } });
      tonConnectUI.setConnectRequestParameters({ state: "ready", value: { tonProof: challenge.payload } });
      await tonConnectUI.openModal();
    } catch (error) { fail(error); } finally { setConnectionBusy(false); }
  }
  function requestConnection() {
    if (linked) { setChangeConfirm(true); return; }
    void openConnection();
  }
  async function toggleConnection() {
    if (!connected) { requestConnection(); return; }
    setConnectionBusy(true); setMsg(null);
    try {
      await tonConnectUI.disconnect();
      tonConnectUI.setConnectRequestParameters(undefined);
      proofRequest.current = ""; setProof(null);
      setSecurity((current) => ({ ...current, sessionMatches: false }));
    } catch (error) { fail(error); } finally { setConnectionBusy(false); }
  }

  async function deposit() {
    if (!dq || !inTelegram) return;
    if (!connected) { requestConnection(); return; }
    setBusy(true); setMsg(null);
    try {
      const depositData = await createDeposit({ data: { initData: initData(), gems, requestId: reqId, walletAddress: rawAddress } });
      await tonConnectUI.sendTransaction({ validUntil: depositData.validUntil, network: "-239" as never, messages: [{ address: depositData.address, amount: depositData.amount, payload: depositData.payload }] });
      setMsg(t("wallet.deposit_sent")); setReqId(rid()); await refresh(rawAddress);
    } catch (error) { fail(error); setReqId(rid()); await refresh(rawAddress).catch(() => {}); } finally { setBusy(false); }
  }

  function reviewWithdrawal() {
    if (!wq?.eligible || !inTelegram || gems > game.diamonds || withdrawalLocked) return;
    if (!connected || !proof || proof.address !== rawAddress) { requestConnection(); return; }
    setReviewing(true);
  }
  async function submitWithdrawal() {
    if (!wq?.eligible || !proof || !connected) return;
    setBusy(true); setMsg(null);
    try {
      apply(await requestWithdrawal({ data: { initData: initData(), gems, destination: rawAddress, requestId: reqId, proof } }));
      setMsg(t("wallet.withdraw_sent")); setReqId(rid()); setReviewing(false); setProof(null); proofRequest.current = "";
      tonConnectUI.setConnectRequestParameters(undefined);
    } catch (error) { fail(error); } finally { setBusy(false); }
  }

  const connectionLabel = connectionBusy ? t("wallet.connecting") : connected ? t("wallet.connected") : linked ? t("wallet.linked_disconnected") : t("wallet.disconnected");
  return (
    <div className="reference-viewport">
      <main className="reference-stage virtual-wallet" aria-label={t("wallet.title")}>
        <header className="wallet-heading"><Link to="/" className="wallet-back" aria-label={t("common.back_home")}><ArrowLeft aria-hidden="true" /></Link><div className="wallet-heading-copy"><span>IDLE MULTIVERSE</span><h1>{t("wallet.title")}</h1></div></header>
        <div className="wallet-scroll">
          <section className="wallet-wealth" aria-labelledby="wallet-wealth-title">
            <div className="wallet-wealth-heading"><div><span className="wallet-kicker">{t("wallet.wealth")}</span><h2 id="wallet-wealth-title">{t("wallet.gem_balance")}</h2></div><GameArt name="diamond" className="wallet-resource-icon is-gems" /></div>
            <strong className="wallet-gem-total">{n(game.diamonds)}</strong><p className="wallet-ton-equivalent">{t("wallet.gems")} · ≈ {ton(BigInt(game.diamonds) * 100_000n)} TON</p><p className="wallet-rate">{t("wallet.fixed_rate", { n: n(GEMS_PER_TON) })}</p>
          </section>
          {promo && <PromoTonPay packId={promo} connected={connected} rawAddress={rawAddress} onConnect={requestConnection} />}
          <section className={`wallet-connect${connected ? " is-connected" : ""}`} aria-label={t("wallet.ton_connection")}>
            <div className="wallet-connection-copy"><WalletCards aria-hidden="true" /><div><small>{t("wallet.ton_connection")} · TON Mainnet</small><strong><i aria-hidden="true" />{security.status === "conflict" ? t("wallet.conflict") : connectionLabel}</strong></div></div>
            <button type="button" className="wallet-connect-button" disabled={connectionBusy || !inTelegram} onClick={toggleConnection}>{connectionBusy ? t("wallet.processing") : connected ? t("wallet.disconnect") : t("wallet.connect_short")}</button>
            {linked && !connected && <p className="wallet-proof-note">{t("wallet.reconnect_owned")}</p>}
            {security.status === "conflict" && <p className="wallet-error" role="alert">{t("wallet.conflict")}</p>}
            {withdrawalLocked && <p className="wallet-proof-note" role="status">{t("wallet.withdrawal_locked", { date: new Date(security.withdrawalLockedUntil!).toLocaleString(locale) })}</p>}
            {connected && mode === "withdraw" && !proof && <p className="wallet-proof-note">{t("wallet.proof_required")}</p>}
          </section>
          {!inTelegram && <p className="wallet-note">{t("wallet.telegram_only")}</p>}
          <section className="wallet-operation" aria-label={t("wallet.title")}>
            <div className="wallet-actions" role="tablist" aria-label={t("wallet.title")}>
              <button type="button" role="tab" aria-selected={mode === "deposit"} aria-controls="wallet-operation-panel" className={`wallet-action${mode === "deposit" ? " is-on" : ""}`} onClick={() => { setMode("deposit"); setMsg(null); }}><ArrowDownToLine aria-hidden="true" />{t("wallet.deposit_short")}</button>
              <button type="button" role="tab" aria-selected={mode === "withdraw"} aria-controls="wallet-operation-panel" className={`wallet-action${mode === "withdraw" ? " is-on" : ""}`} onClick={() => { setMode("withdraw"); setMsg(null); }}><ArrowUpFromLine aria-hidden="true" />{t("wallet.withdraw_short")}</button>
            </div>
            <div className="wallet-panel" id="wallet-operation-panel" role="tabpanel">
              <label className="wallet-field"><span>{t("wallet.amount_gems")}</span><span className="wallet-input-wrap"><input aria-label={t("wallet.amount_gems")} inputMode="numeric" value={Number.isFinite(gems) ? String(gems) : ""} onChange={(event) => setGems(Number(event.target.value.replace(/\D/g, "").slice(0, 9)) || 0)} /><GameArt name="diamond" className="wallet-input-icon" /></span></label>
              <div className="wallet-chips" aria-label={t("wallet.amount_gems")}>{SUGGESTED.map((amount) => <button type="button" key={amount} onClick={() => setGems(amount)} className={amount === gems ? "is-on" : ""}>{n(amount)}</button>)}</div>
              {!valid && <p className="wallet-error" role="alert">{t("wallet.invalid_amount")}</p>}
              {mode === "deposit" ? <>
                <dl className="wallet-quote"><dt>{t("wallet.you_pay")}</dt><dd>{dq ? ton(dq.tonNano) : "—"} TON</dd></dl>
                <button type="button" className="wallet-confirm" disabled={!dq || busy || connectionBusy || !inTelegram || security.status === "conflict"} onClick={deposit}>{busy ? t("wallet.processing") : connected ? t("wallet.confirm_deposit") : t("wallet.connect_short")}</button><p className="wallet-note">{t("wallet.deposit_hint")}</p>
              </> : <>
                <p className="wallet-note"><b>{t("wallet.withdrawable", { n: withdrawable === null ? "—" : n(withdrawable) })}</b> {t("wallet.withdrawable_hint")}</p>
                <dl className="wallet-quote"><dt>{t("wallet.gross")}</dt><dd>{wq ? ton(wq.grossNano) : "—"} TON</dd><dt>{t("wallet.fee", { n: WITHDRAW_FEE_PERCENT })}</dt><dd>−{wq ? ton(wq.feeNano) : "—"} TON</dd><dt className="is-net">{t("wallet.net")}</dt><dd className="is-net">{wq ? ton(wq.netNano) : "—"} TON</dd></dl>
                {valid && gems < MIN_WITHDRAW_GEMS && <p className="wallet-error" role="alert">{t("wallet.min_error", { n: n(MIN_WITHDRAW_GEMS) })}</p>}
                {valid && gems > game.diamonds && <p className="wallet-error" role="alert">{t("server.m22")}</p>}
                {valid && gems <= game.diamonds && withdrawable !== null && gems > withdrawable && <p className="wallet-error" role="alert">{t("mining.err_non_withdrawable")}</p>}
                <button type="button" className="wallet-confirm" disabled={!wq?.eligible || gems > game.diamonds || (withdrawable !== null && gems > withdrawable) || busy || connectionBusy || !inTelegram || withdrawalLocked || security.status === "conflict"} onClick={reviewWithdrawal}>{busy ? t("wallet.processing") : withdrawalLocked ? t("wallet.withdrawal_locked_short") : !connected ? t("wallet.connect_short") : !proof ? t("wallet.verify_wallet") : t("wallet.confirm_withdrawal")}</button>
              </>}
            </div>
          </section>
          {msg && <p className="wallet-msg" role="status">{msg}</p>}
          <section className="wallet-history" aria-labelledby="wallet-history-title"><div className="wallet-section-heading"><h2 id="wallet-history-title">{t("wallet.history")}</h2><span>{n(history.length)}</span></div>
            {history.length === 0 ? <p className="wallet-empty">{t("wallet.no_history")}</p> : history.map((item) => <button type="button" key={item.id} className="wallet-tx" onClick={() => setSelected(item)} aria-label={`${t(item.kind === "deposit" ? "wallet.deposit_short" : "wallet.withdraw_short")} ${n(item.gems)} ${t("wallet.gems")}`}>
              <span className={`wallet-tx-icon is-${item.kind}`} aria-hidden="true">{item.kind === "deposit" ? <ArrowDownToLine /> : <ArrowUpFromLine />}</span><span className="wallet-tx-main"><b>{t(item.kind === "deposit" ? "wallet.deposit_short" : "wallet.withdraw_short")}</b><small>{new Date(item.created_at).toLocaleString(locale)}</small></span><span className="wallet-tx-amt"><b>{item.kind === "deposit" ? "+" : "−"}{n(item.gems)}</b><small>{ton(item.net_nano)} TON</small></span><span className={`wallet-status is-${item.kind === "withdrawal" ? withdrawalDisplayStatus(item.status) : item.status}`}>{t(statusKey(item.status, item.kind))}</span><ChevronRight className="wallet-tx-chevron" aria-hidden="true" />
            </button>)}
          </section>
          <footer className="wallet-footer" style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}><ShieldCheck aria-hidden="true" /><span>{t("wallet.powered_by")}</span></footer>
        </div>
      </main>

      <Dialog open={changeConfirm} onOpenChange={setChangeConfirm}><DialogContent className="wallet-dialog"><DialogHeader><DialogTitle>{t("wallet.change_title")}</DialogTitle><DialogDescription>{t("wallet.change_description")}</DialogDescription></DialogHeader><button type="button" className="wallet-confirm" onClick={() => void openConnection()}>{t("wallet.change_confirm")}</button></DialogContent></Dialog>
      <Dialog open={reviewing} onOpenChange={setReviewing}><DialogContent className="wallet-dialog"><DialogHeader><DialogTitle>{t("wallet.review_withdrawal")}</DialogTitle><DialogDescription>{t("wallet.review_withdrawal_desc")}</DialogDescription></DialogHeader>
        {wq && <dl className="wallet-dialog-details"><div><dt>{t("wallet.amount_gems")}</dt><dd>{n(gems)} {t("wallet.gems")}</dd></div><div><dt>{t("wallet.gross")}</dt><dd>{ton(wq.grossNano)} TON</dd></div><div><dt>{t("wallet.fee", { n: WITHDRAW_FEE_PERCENT })}</dt><dd>−{ton(wq.feeNano)} TON</dd></div><div><dt>{t("wallet.net")}</dt><dd>{ton(wq.netNano)} TON</dd></div><div><dt>{t("wallet.destination_wallet")}</dt><dd>{t("wallet.connected")}</dd></div><div><dt>{t("wallet.network")}</dt><dd>TON Mainnet</dd></div></dl>}
        <button type="button" className="wallet-confirm" disabled={busy} onClick={submitWithdrawal}>{busy ? t("wallet.processing") : t("wallet.send_withdrawal_request")}</button>
      </DialogContent></Dialog>
      <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null); }}>{selected && <DialogContent className="wallet-dialog"><DialogHeader><DialogTitle>{t("wallet.transaction_details")}</DialogTitle><DialogDescription>{new Date(selected.created_at).toLocaleString(locale)}</DialogDescription></DialogHeader>
        <dl className="wallet-dialog-details"><div><dt>{t("wallet.history")}</dt><dd>{t(selected.kind === "deposit" ? "wallet.deposit_short" : "wallet.withdraw_short")}</dd></div><div><dt>{t("wallet.amount_gems")}</dt><dd>{n(selected.gems)} {t("wallet.gems")}</dd></div><div><dt>{t("wallet.gross")}</dt><dd>{ton(selected.gross_nano)} TON</dd></div>{selected.fee_nano > 0 && <div><dt>{t("wallet.fee", { n: WITHDRAW_FEE_PERCENT })}</dt><dd>−{ton(selected.fee_nano)} TON</dd></div>}<div><dt>{t("wallet.net")}</dt><dd>{ton(selected.net_nano)} TON</dd></div><div><dt>{t("wallet.reference_id")}</dt><dd className="wallet-dialog-id">{selected.reference}</dd></div>{selected.destination && <div><dt>{t("wallet.destination_wallet")}</dt><dd>{t("wallet.connected")}</dd></div>}<div><dt>{t("wallet.network")}</dt><dd>TON Mainnet</dd></div>{selected.tx_hash && <div><dt>{t("wallet.transaction_id")}</dt><dd className="wallet-dialog-id">{selected.tx_hash}</dd></div>}<div><dt>{t("wallet.status")}</dt><dd><span className={`wallet-status is-${selected.kind === "withdrawal" ? withdrawalDisplayStatus(selected.status) : selected.status}`}>{t(statusKey(selected.status, selected.kind))}</span></dd></div></dl>
        {selected.tx_hash && <a className="wallet-explorer" href={`https://tonviewer.com/transaction/${encodeURIComponent(selected.tx_hash)}`} target="_blank" rel="noreferrer">{t("wallet.view_chain")}<ExternalLink aria-hidden="true" /></a>}
      </DialogContent>}</Dialog>
    </div>
  );
}
