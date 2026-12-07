import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import { getAdminPromoPacks, saveAdminPromoPack } from "@/lib/promo.functions";
import type { PromoPack } from "@/game/core/promoPack";
import { tgInitData } from "./GuildOnline";

type Data = Awaited<ReturnType<typeof getAdminPromoPacks>>;
const blank = (): PromoPack => ({ id: "", title: "", heroId: null, priceStars: 100, priceTonNano: null, referenceValue: "", rewards: {}, imageUrl: null, startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 7 * 864e5).toISOString(), purchaseLimit: 1, popupEveryHours: 24, active: false });
const local = (iso: string) => new Date(iso).toISOString().slice(0, 16);

export function AdminPromoPacksSection() {
  const { t, n } = useI18n();
  const load = useServerFn(getAdminPromoPacks); const save = useServerFn(saveAdminPromoPack);
  const [data, setData] = useState<Data | null>(null); const [edit, setEdit] = useState<PromoPack | null>(null);
  const [rewards, setRewards] = useState("{}"); const [msg, setMsg] = useState("");
  const refresh = useCallback(async () => { const initData = tgInitData(); if (!initData) return; try { setData(await load({ data: { initData } })); } catch (e) { setMsg(e instanceof Error ? e.message : "error"); } }, [load]);
  useEffect(() => { void refresh(); }, [refresh]);
  const pick = (p: PromoPack) => { setEdit(p); setRewards(JSON.stringify(p.rewards, null, 1)); setMsg(""); };
  const submit = async () => {
    const initData = tgInitData(); if (!initData || !edit) return;
    try { await save({ data: { initData, pack: { ...edit, rewards: JSON.parse(rewards) } } }); setMsg(t("admin.saved")); await refresh(); }
    catch (e) { setMsg(e instanceof Error ? e.message : "error"); }
  };
  const field = (label: string, input: React.ReactNode) => <label className="grid gap-1"><span>{label}</span>{input}</label>;
  const cls = "rounded border border-border bg-background/60 px-2 py-1";
  return <section className="shop-admin text-xs grid gap-2" aria-label={t("promo.admin_title")}>
    <h2 className="font-display text-sm font-bold text-primary">{t("promo.admin_title")}</h2>
    <div className="flex flex-wrap gap-1">{data?.packs.map(p => <Button key={p.id} size="sm" variant={edit?.id === p.id ? "default" : "outline"} onClick={() => pick(p)}>{p.title}</Button>)}<Button size="sm" variant="ghost" onClick={() => pick(blank())}>{t("promo.admin_new")}</Button></div>
    {edit && <div className="grid grid-cols-2 gap-2">
      {field("id", <input className={cls} value={edit.id} onChange={e => setEdit({ ...edit, id: e.target.value })} />)}
      {field("title", <input className={cls} value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })} />)}
      {field(t("promo.admin_hero"), <input className={cls} value={edit.heroId ?? ""} onChange={e => setEdit({ ...edit, heroId: e.target.value || null })} />)}
      {field(t("promo.admin_price"), <input type="number" min={1} className={cls} value={edit.priceStars} onChange={e => setEdit({ ...edit, priceStars: Number(e.target.value) })} />)}
      {field("TON", <input className={cls} value={edit.referenceValue} onChange={e => setEdit({ ...edit, referenceValue: e.target.value })} />)}
      {field(t("promo.admin_limit"), <input type="number" min={1} className={cls} value={edit.purchaseLimit} onChange={e => setEdit({ ...edit, purchaseLimit: Number(e.target.value) })} />)}
      {field(t("promo.admin_frequency"), <input type="number" min={1} className={cls} value={edit.popupEveryHours} onChange={e => setEdit({ ...edit, popupEveryHours: Number(e.target.value) })} />)}
      {field(t("promo.admin_image"), <input className={cls} value={edit.imageUrl ?? ""} onChange={e => setEdit({ ...edit, imageUrl: e.target.value || null })} />)}
      {field("start", <input type="datetime-local" className={cls} value={local(edit.startsAt)} onChange={e => setEdit({ ...edit, startsAt: new Date(`${e.target.value}Z`).toISOString() })} />)}
      {field(t("promo.admin_ends"), <input type="datetime-local" className={cls} value={local(edit.endsAt)} onChange={e => setEdit({ ...edit, endsAt: new Date(`${e.target.value}Z`).toISOString() })} />)}
      <label className="col-span-2 grid gap-1"><span>{t("promo.admin_rewards")}</span><textarea rows={5} className={`${cls} font-mono`} value={rewards} onChange={e => setRewards(e.target.value)} /></label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={edit.active} onChange={e => setEdit({ ...edit, active: e.target.checked })} />{t("promo.admin_active")}</label>
      <Button size="sm" onClick={() => void submit()}>{t("promo.admin_save")}</Button>
    </div>}
    {msg && <p role="status">{msg}</p>}
    {data && data.packs.map(p => { const s = data.sales.filter(x => x.packId === p.id && x.status === "delivered"); return <div key={p.id} className="grid gap-1">
      <strong>{p.title} · {t("promo.admin_sales")}: {n(s.length)} · {t("promo.admin_revenue")}: {n(s.reduce((a, x) => a + x.stars, 0))} ⭐</strong>
      <ul className="grid gap-0.5">{s.slice(0, 50).map((x, i) => <li key={i}>{x.player || x.telegramId} · {x.telegramId} · {x.paidAt?.slice(0, 16)}</li>)}</ul>
    </div>; })}
  </section>;
}
