import { useCallback, useEffect, useState } from "react";
import { Check, Clipboard, Download, ExternalLink, Search, ShieldCheck, X } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useI18n } from "@/i18n";
import { nanoToTon, WITHDRAW_FEE_PERCENT } from "@/game/core/walletRules";
import { tonTransferLink, withdrawalDisplayStatus } from "@/game/core/withdrawal";
import { getAdminWithdrawals, updateAdminWithdrawal } from "@/lib/walletAdmin.functions";
import { PlayerAvatar } from "./PlayerAvatar";
import "./admin-withdrawals.css";

type Row = {
  id: string; requestNumber: number; telegramId: number; playerName: string; profileHeroId: string; accountLevel: number; vipLevel: number;
  gems: number; grossNano: number; feeNano: number; netNano: number; destination: string; network: string; addressValid: boolean;
  addressReviewReason: string | null; status: string; reference: string; txHash: string | null; createdAt: string; paidAt: string | null;
  reviewedBy: number | null; adminNote: string | null;
};
type EventRow = { id: string; action: string; from_status: string | null; to_status: string; actor_telegram_id: number; tx_hash: string | null; created_at: string; details: unknown };
type Metrics = { pendingCount: number; grossNano: number; feeNano: number; netNano: number; paidTodayNano: number; paid7dNano: number; paid30dNano: number; rejectedCount: number; reservedGems: number };
type Filters = { player: string; telegramId: string; address: string; status: string; from: string; to: string; minGems: string; maxGems: string };
const EMPTY: Filters = { player: "", telegramId: "", address: "", status: "all", from: "", to: "", minGems: "", maxGems: "" };
const OPEN = new Set(["pending", "processing", "reviewing", "approved", "awaiting_payment"]);
const initData = () => window.Telegram?.WebApp?.initData ?? "";

export function AdminWithdrawalsSection() {
  const { t, n, locale } = useI18n();
  const loadFn = useServerFn(getAdminWithdrawals), actionFn = useServerFn(updateAdminWithdrawal);
  const [rows, setRows] = useState<Row[]>([]), [events, setEvents] = useState<Record<string, EventRow[]>>({});
  const [metrics, setMetrics] = useState<Metrics | null>(null), [filters, setFilters] = useState(EMPTY);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [note, setNote] = useState("");
  const [hashes, setHashes] = useState<Record<string, string>>({}), [notes, setNotes] = useState<Record<string, string>>({});
  const ton = (value: number) => nanoToTon(value);
  const status = (value: string) => t(`wallet.status_${withdrawalDisplayStatus(value)}`);

  const load = useCallback(async (next = filters) => {
    if (!initData()) { setError(t("mining.err_admin_forbidden")); return; }
    setBusy(true); setError("");
    try {
      const result = await loadFn({ data: { initData: initData(), filters: {
        player: next.player || undefined, telegramId: next.telegramId || undefined, address: next.address || undefined, status: next.status,
        from: next.from ? new Date(next.from).toISOString() : undefined, to: next.to ? new Date(next.to).toISOString() : undefined,
        minGems: next.minGems ? Number(next.minGems) : undefined, maxGems: next.maxGems ? Number(next.maxGems) : undefined,
      } } }) as unknown as { rows: Row[]; events: Record<string, EventRow[]>; metrics: Metrics };
      setRows(result.rows); setEvents(result.events); setMetrics(result.metrics);
    } catch (e) { setError(t(`wallet.admin_err_${(e as Error).message}`) || t("admin.withdraw_load_failed")); }
    finally { setBusy(false); }
  }, [filters, loadFn, t]);
  useEffect(() => { void load(EMPTY); }, []); // Initial admin read; subsequent searches use the current filters.

  async function action(row: Row, name: "review" | "approve" | "await_payment" | "pay" | "reject" | "cancel") {
    setBusy(true); setError(""); setNote("");
    try {
      await actionFn({ data: { initData: initData(), id: row.id, action: name, note: notes[row.id] || undefined, txHash: hashes[row.id] || undefined } });
      setNote(t("admin.withdraw_updated")); await load();
    } catch (e) { setError(t(`wallet.admin_err_${(e as Error).message}`) || t("admin.withdraw_action_failed")); }
    finally { setBusy(false); }
  }
  async function copy(value: string) {
    try { await navigator.clipboard.writeText(value); setNote(t("admin.copied")); } catch { setError(t("admin.copy_failed")); }
  }
  function paymentData(row: Row) {
    return [ `#${String(row.requestNumber).padStart(6, "0")}`, row.playerName, `Telegram ID: ${row.telegramId}`, `${t("wallet.amount_gems")}: ${row.gems}`, `${t("wallet.gross")}: ${ton(row.grossNano)} TON`, `${t("wallet.fee", { n: WITHDRAW_FEE_PERCENT })}: ${ton(row.feeNano)} TON`, `${t("admin.net_to_pay")}: ${ton(row.netNano)} TON`, `TON Mainnet: ${row.destination}`, `Ref: ${row.reference}` ].join("\n");
  }
  function exportCsv() {
    const headings = ["request_id", "player", "telegram_id", "level", "vip", "diamonds", "gross_ton", "fee_ton", "net_ton", "wallet", "network", "created_at", "status", "paid_at", "tx_hash"];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = rows.map((r) => [r.requestNumber, r.playerName, r.telegramId, r.accountLevel, r.vipLevel, r.gems, ton(r.grossNano), ton(r.feeNano), ton(r.netNano), r.destination, r.network, r.createdAt, r.status, r.paidAt, r.txHash].map(esc).join(","));
    const url = URL.createObjectURL(new Blob([[headings.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `idle-multiverse-withdrawals-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(url);
  }
  const set = (key: keyof Filters, value: string) => setFilters((old) => ({ ...old, [key]: value }));
  const cards: [string, string][] = metrics ? [
    ["admin.withdraw_pending", n(metrics.pendingCount)], ["admin.withdraw_gross", `${ton(metrics.grossNano)} TON`], ["admin.withdraw_fees", `${ton(metrics.feeNano)} TON`],
    ["admin.net_to_pay", `${ton(metrics.netNano)} TON`], ["admin.paid_today", `${ton(metrics.paidTodayNano)} TON`], ["admin.paid_7d", `${ton(metrics.paid7dNano)} TON`],
    ["admin.paid_30d", `${ton(metrics.paid30dNano)} TON`], ["admin.withdraw_rejected", n(metrics.rejectedCount)], ["admin.reserved_diamonds", n(metrics.reservedGems)],
  ] : [];

  return <section className="admin-withdrawals" aria-labelledby="admin-withdrawals-title">
    <div className="aw-heading"><div><span>TON MAINNET</span><h2 id="admin-withdrawals-title">{t("admin.withdrawals_title")}</h2></div><button type="button" disabled={!rows.length} onClick={exportCsv}><Download aria-hidden="true" />CSV</button></div>
    {metrics && <div className="aw-metrics">{cards.map(([key, value]) => <div key={key}><span>{t(key)}</span><strong>{value}</strong></div>)}</div>}
    <div className="aw-filters">
      <input aria-label={t("admin.filter_player")} placeholder={t("admin.filter_player")} value={filters.player} onChange={(e) => set("player", e.target.value)} />
      <input aria-label="Telegram ID" inputMode="numeric" placeholder="Telegram ID" value={filters.telegramId} onChange={(e) => set("telegramId", e.target.value.replace(/\D/g, ""))} />
      <input aria-label={t("admin.filter_wallet")} placeholder={t("admin.filter_wallet")} value={filters.address} onChange={(e) => set("address", e.target.value)} />
      <select aria-label={t("wallet.status")} value={filters.status} onChange={(e) => set("status", e.target.value)}><option value="all">{t("admin.all_statuses")}</option>{["pending", "reviewing", "approved", "awaiting_payment", "paid", "rejected", "cancelled"].map((s) => <option key={s} value={s}>{status(s)}</option>)}</select>
      <label><span>{t("admin.filter_from")}</span><input type="datetime-local" value={filters.from} onChange={(e) => set("from", e.target.value)} /></label>
      <label><span>{t("admin.filter_to")}</span><input type="datetime-local" value={filters.to} onChange={(e) => set("to", e.target.value)} /></label>
      <input aria-label={t("admin.filter_min")} inputMode="numeric" placeholder={t("admin.filter_min")} value={filters.minGems} onChange={(e) => set("minGems", e.target.value.replace(/\D/g, ""))} />
      <input aria-label={t("admin.filter_max")} inputMode="numeric" placeholder={t("admin.filter_max")} value={filters.maxGems} onChange={(e) => set("maxGems", e.target.value.replace(/\D/g, ""))} />
      <button type="button" disabled={busy} onClick={() => void load()}><Search aria-hidden="true" />{t("admin.filter_apply")}</button>
    </div>
    {error && <p className="aw-error" role="alert">{error}</p>}{note && <p className="aw-note" role="status">{note}</p>}
    {busy && <p className="aw-loading">{t("wallet.processing")}</p>}
    {!busy && !rows.length && <p className="aw-empty">{t("admin.withdraw_empty")}</p>}
    <div className="aw-list">{rows.map((row) => <article className="aw-request" key={row.id}>
      <header><PlayerAvatar heroId={row.profileHeroId || null} name={row.playerName} fallbackInitial={row.playerName.slice(0, 1)} size="sm" framed /><div><span>#{String(row.requestNumber).padStart(6, "0")}</span><h3>{row.playerName}</h3><small>Telegram ID {row.telegramId} · {t("admin.account_level")} {n(row.accountLevel)} · VIP {n(row.vipLevel)}</small></div><b className={`is-${withdrawalDisplayStatus(row.status)}`}>{status(row.status)}</b></header>
      {!row.addressValid && <p className="aw-error">{t("admin.invalid_wallet_review")} · {row.addressReviewReason}</p>}
      <dl className="aw-quote"><div><dt>{t("wallet.amount_gems")}</dt><dd>{n(row.gems)}</dd></div><div><dt>{t("wallet.gross")}</dt><dd>{ton(row.grossNano)} TON</dd></div><div><dt>{t("wallet.fee", { n: WITHDRAW_FEE_PERCENT })}</dt><dd>−{ton(row.feeNano)} TON</dd></div><div className="is-net"><dt>{t("admin.net_to_pay")}</dt><dd>{ton(row.netNano)} TON</dd></div></dl>
      <div className="aw-wallet"><span>{t("admin.applicant_wallet")} · TON Mainnet</span><code>{row.destination || "—"}</code><small>{new Date(row.createdAt).toLocaleString(locale)}{row.paidAt ? ` · ${new Date(row.paidAt).toLocaleString(locale)}` : ""}</small></div>
      <div className="aw-copy-row"><button type="button" onClick={() => void copy(row.destination)}><Clipboard />{t("admin.copy_wallet")}</button><button type="button" onClick={() => void copy(ton(row.netNano))}><Clipboard />{t("admin.copy_net")}</button><button type="button" onClick={() => void copy(paymentData(row))}><Clipboard />{t("admin.copy_payment")}</button></div>
      {OPEN.has(row.status) && row.addressValid && <a className="aw-gram" href={tonTransferLink(row.destination, row.netNano, row.reference)}>{t("admin.open_gram")}<ExternalLink /></a>}
      <a className="aw-explorer" href={`https://tonviewer.com/${encodeURIComponent(row.destination)}`} target="_blank" rel="noreferrer">{t("admin.view_wallet_chain")}<ExternalLink /></a>
      {row.txHash && <a className="aw-explorer" href={`https://tonviewer.com/transaction/${encodeURIComponent(row.txHash)}`} target="_blank" rel="noreferrer">{t("wallet.view_chain")}<ExternalLink /></a>}
      {OPEN.has(row.status) && <div className="aw-review">
        <textarea aria-label={t("admin.review_note")} placeholder={t("admin.review_note")} value={notes[row.id] ?? ""} onChange={(e) => setNotes((old) => ({ ...old, [row.id]: e.target.value }))} />
        <input aria-label={t("admin.payment_hash")} placeholder={t("admin.payment_hash")} value={hashes[row.id] ?? ""} onChange={(e) => setHashes((old) => ({ ...old, [row.id]: e.target.value.trim() }))} />
        <div className="aw-actions">
          {row.status === "pending" && <button type="button" disabled={busy} onClick={() => void action(row, "review")}><Search />{t("admin.review")}</button>}
          {["pending", "reviewing"].includes(row.status) && <button type="button" disabled={busy} onClick={() => void action(row, "approve")}><Check />{t("admin.approve")}</button>}
          {["pending", "reviewing", "approved"].includes(row.status) && <button type="button" disabled={busy} onClick={() => void action(row, "await_payment")}><ShieldCheck />{t("admin.await_payment")}</button>}
          <button type="button" className="is-pay" disabled={busy || !hashes[row.id]} onClick={() => void action(row, "pay")}><Check />{t("admin.confirm_payment")}</button>
          <button type="button" className="is-danger" disabled={busy} onClick={() => void action(row, "reject")}><X />{t("admin.reject_withdrawal")}</button>
          <button type="button" className="is-danger" disabled={busy} onClick={() => void action(row, "cancel")}><X />{t("admin.cancel_withdrawal")}</button>
        </div>
      </div>}
      {row.adminNote && <p className="aw-admin-note">{row.adminNote}</p>}
      {!!events[row.id]?.length && <details className="aw-events"><summary>{t("admin.withdraw_history")} ({events[row.id]!.length})</summary>{events[row.id]!.map((event) => <div key={event.id}><b>{t(`admin.event_${event.action}`)}</b><span>{status(event.to_status)} · {new Date(event.created_at).toLocaleString(locale)}</span><small>ID {event.actor_telegram_id}{event.tx_hash ? ` · ${event.tx_hash}` : ""}</small></div>)}</details>}
    </article>)}</div>
  </section>;
}
