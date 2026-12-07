import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getShopStock } from "@/lib/shop-stock.functions";
import { stockCountdown, stockPeriods, stockRemaining, type ShopProduct, type ShopView } from "@/game/core/shopStock";
import { useI18n } from "@/i18n";
import { tgInitData } from "./GuildOnline";
import "./shop-stock.css";

export function useServerStockClock(view: Pick<ShopView, "serverNow" | "dailyResetAt"> | null) {
  const anchor = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    anchor.current = performance.now(); setElapsed(0);
    const id = setInterval(() => setElapsed(performance.now() - anchor.current), 1000);
    return () => clearInterval(id);
  }, [view]);
  return view ? stockCountdown(view.serverNow, view.dailyResetAt, elapsed) : { expired: false, label: "—" };
}

export function useShopStock() {
  const load = useServerFn(getShopStock);
  const [view, setView] = useState<ShopView | null>(null);
  const [error, setError] = useState("");
  const refreshing = useRef(false);
  const refresh = useCallback(async () => {
    if (refreshing.current) return;
    refreshing.current = true;
    try {
      const initData = tgInitData();
      setView(await load({ data: initData ? { initData } : {} })); setError("");
    } catch { setError("shop.failed"); } finally { refreshing.current = false; }
  }, [load]);
  const clock = useServerStockClock(view);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    const focus = () => { void refresh(); };
    window.addEventListener("focus", focus);
    const interval = setInterval(focus, 60000);
    return () => { window.removeEventListener("focus", focus); clearInterval(interval); };
  }, [refresh]);
  useEffect(() => { if (clock.expired) void refresh(); }, [clock.expired, refresh]);
  return { view, setView, refresh, clock, error, product: (id: string) => view?.products.find(p => p.id === id) };
}

export function ShopStockIndicator({ product }: { product: ShopProduct }) {
  const { t, n } = useI18n();
  const periods = stockPeriods(product);
  if (periods.length === 0) return null;
  const tightest = periods.reduce((a, b) => a.remaining / a.limit < b.remaining / b.limit ? a : b);
  return <span className={`shop-stock${stockRemaining(product) === 0 ? " is-empty" : ""}`}>
    <span>{periods.map(p => <small key={p.period}>{t(`shop.${p.period}`, { n: n(p.remaining), max: n(p.limit) })}</small>)}</span>
    <meter min={0} max={tightest.limit} value={tightest.remaining} aria-label={t("shop.stock")} />
  </span>;
}