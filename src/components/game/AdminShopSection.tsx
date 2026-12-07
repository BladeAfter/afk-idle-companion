import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw, Save, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import { serverMessage } from "@/i18n/serverMessages";
import { gearName } from "@/i18n/gameText";
import { heroById } from "@/game/heroes";
import { gearById } from "@/game/equipment/catalog";
import type { ShopProduct } from "@/game/core/shopStock";
import { getAdminShopDashboard, updateAdminShopProduct } from "@/lib/shop-stock.functions";
import { tgInitData } from "./GuildOnline";
import "./shop-stock.css";

type Dashboard = Awaited<ReturnType<typeof getAdminShopDashboard>>;
type Editable = "price" | "quantity" | "daily_limit" | "weekly_limit" | "monthly_limit" | "min_level" | "min_stage" | "min_tower" | "vip_daily_step";
const FIELDS: Editable[] = ["price", "quantity", "daily_limit", "weekly_limit", "monthly_limit", "vip_daily_step", "min_level", "min_stage", "min_tower"];
export function AdminShopSection() {
  const { t, n, locale } = useI18n();
  const loadFn = useServerFn(getAdminShopDashboard); const saveFn = useServerFn(updateAdminShopProduct);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [selected, setSelected] = useState(""); const [edit, setEdit] = useState<ShopProduct | null>(null);
  const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false); const [confirmReset, setConfirmReset] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const request = useRef(""); const sending = useRef(false);
  const name = (product: ShopProduct) => {
    if (product.item_kind === "potion") return t(`potion.${product.item_ref}`);
    if (product.item_kind === "fragment") return t("point.fragment_of", { name: heroById(product.item_ref)?.name ?? product.item_ref });
    if (product.item_kind === "gear") { const gear = gearById(product.item_ref); return gear ? gearName(gear, t) : product.item_ref; }
    if (product.id === "fragment-bundle") return t("market.bundle");
    return t(product.id.startsWith("ref-") ? `market.item.${product.item_ref}` : `market.offer.${product.id}`);
  };
  const load = useCallback(async () => {
    const initData = tgInitData(); if (!initData) return;
    try {
      const result = await loadFn({ data: { initData, ...(selected ? { productId: selected } : {}) } });
      setDashboard(result);
      setEdit(result.view.products.find(p => p.id === selected) ?? null);
    } catch (error) { setMessage(error instanceof Error ? serverMessage(t, error.message) : t("shop.failed")); }
  }, [loadFn, selected, locale]); // Keep unsaved edits intact while the form rerenders.
  useEffect(() => { void load(); }, [load]);
  const save = async (reset: boolean) => {
    const initData = tgInitData(); if (!initData || !edit || sending.current) return;
    if (!form.current?.reportValidity()) return;
    const values = new FormData(form.current);
    const reason = String(values.get("reason") ?? "");
    const numeric = (field: Editable) => Number(values.get(field));
    const limit = (field: Editable) => values.get(field) === "" ? null : numeric(field);
    sending.current = true; setBusy(true); setMessage("");
    if (!request.current) request.current = crypto.randomUUID();
    try {
      const patch = reset ? {} : { price: numeric("price"), quantity: numeric("quantity"), daily_limit: limit("daily_limit"), weekly_limit: limit("weekly_limit"), monthly_limit: limit("monthly_limit"), shared_key: String(values.get("shared_key") ?? "") || null, active: values.get("active") === "on", min_level: numeric("min_level"), min_stage: numeric("min_stage"), min_tower: numeric("min_tower"), vip_daily_step: numeric("vip_daily_step") };
      await saveFn({ data: { initData, productId: edit.id, patch, reset, reason, requestId: request.current } });
      request.current = ""; setConfirmReset(false); setMessage(t("admin.saved")); await load();
    } catch (error) { setMessage(error instanceof Error ? serverMessage(t, error.message) : t("shop.failed")); }
    finally { sending.current = false; setBusy(false); }
  };
  const metrics = dashboard?.metrics.filter(row => !selected || row.product_id === selected) ?? [];
  return <section className="shop-admin text-xs" aria-label={t("shop.admin_title")}>
    <header className="flex items-center justify-between gap-2"><h2 className="font-display text-sm font-bold text-primary">{t("shop.admin_title")}</h2><Button size="icon" variant="ghost" aria-label={t("arena.refresh")} disabled={busy} onClick={() => void load()}><RefreshCw size={16} /></Button></header>
    <select aria-label={t("shop.product")} value={selected} disabled={busy} onChange={event => { setSelected(event.target.value); request.current = ""; }}>
      <option value="">{t("market.cat.todos")}</option>
      {dashboard?.view.products.map(product => <option key={product.id} value={product.id}>{t(`shop.store.${product.shop}`)} · {name(product)} · {product.id}</option>)}
    </select>
    {edit && <form ref={form} key={edit.id} className="grid gap-2" onSubmit={event => event.preventDefault()} onInput={() => { request.current = ""; }}>
      <div className="shop-admin-fields">{FIELDS.map(field => <label key={field}><span>{t(`shop.field.${field}`)}</span><input name={field} type="number" min={field === "min_tower" || field === "vip_daily_step" ? 0 : 1} defaultValue={edit[field] ?? ""} required={!field.endsWith("_limit")} disabled={busy} /></label>)}</div>
      <label className="flex items-center gap-2"><input name="active" className="!w-auto" type="checkbox" defaultChecked={edit.active} disabled={busy || !edit.deliverable} />{t("shop.active")}</label>
      <label>{t("shop.shared")}<select name="shared_key" defaultValue={edit.shared_key ?? ""} disabled={busy}>
        <option value="">{t("shop.individual")}</option>
        <option value={`shared-${edit.item_kind}-${edit.item_ref}`}>{t("shop.shared")}</option>
        {edit.shared_key && edit.shared_key !== `shared-${edit.item_kind}-${edit.item_ref}` && <option value={edit.shared_key}>{edit.shared_key}</option>}
      </select></label>
      <label>{t("shop.reason")}<input name="reason" required minLength={3} disabled={busy} maxLength={300} /></label>
      <div className="flex flex-wrap gap-2"><Button type="button" disabled={busy} onClick={() => void save(false)}><Save size={15} />{t("admin.save_btn")}</Button><Button type="button" variant="outline" disabled={busy} onClick={() => { if (!form.current?.reportValidity()) return; request.current = ""; setConfirmReset(true); }}><RotateCcw size={15} />{t("shop.reset")}</Button></div>
    </form>}
    <h3 className="font-bold">{t("shop.metrics")}</h3>
    <div className="grid grid-cols-2 gap-2">{(["gold", "diamonds", "honor", "guild"] as const).map(currency => <div key={currency} className="border-b border-border py-1"><span>{t(`shop.currency.${currency}`)}</span><b className="block">{n(metrics.filter(row => row.currency === currency).reduce((sum, row) => sum + row.spent, 0))}</b></div>)}</div>
    <p>{t("shop.purchases")}: <b>{n(metrics.reduce((sum, row) => sum + row.purchases, 0))}</b></p>
    <details><summary className="cursor-pointer font-bold">{t("point.history")}</summary><ul className="shop-admin-history mt-2">{dashboard?.receipts.map(row => <li key={row.id}><span>{row.product_id} · ID {row.telegram_id}<time className="block">{new Date(row.created_at).toLocaleString(locale, { timeZone: "UTC" })} UTC</time></span><b>×{n(row.packages)} · {n(row.spent)} {t(`shop.currency.${row.currency}`)}</b></li>)}</ul></details>
    <details><summary className="cursor-pointer font-bold">{t("shop.audit")}</summary><ul className="shop-admin-history mt-2">{dashboard?.audit.map(row => <li key={row.id}><span>{t(row.action === "reset" ? "shop.reset" : "admin.saved")} · {row.product_id} · ID {row.actor_id}<time className="block">{new Date(row.created_at).toLocaleString(locale, { timeZone: "UTC" })} UTC</time><span className="block">{row.reason}</span></span></li>)}</ul></details>
    {message && <p role="status">{message}</p>}
    {confirmReset && edit && <div className="market-modal-backdrop"><section className="market-modal" role="dialog" aria-modal="true" aria-label={t("shop.reset")}><h2>{name(edit)}</h2><p>{t("shop.reset_confirm")}</p><div className="flex justify-center gap-2"><Button variant="outline" disabled={busy} onClick={() => setConfirmReset(false)}>{t("common.cancel")}</Button><Button disabled={busy} onClick={() => void save(true)}>{t("market.confirm")}</Button></div></section></div>}
  </section>;
}