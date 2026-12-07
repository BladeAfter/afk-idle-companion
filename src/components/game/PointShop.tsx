import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useI18n } from "@/i18n";
import { gearName } from "@/i18n/gameText";
import { serverMessage } from "@/i18n/serverMessages";
import { enqueueCloudEconomy, replaceGame, useGame } from "@/game/core/store";
import { HERO_POTIONS } from "@/game/core/heroPotions";
import { RARITY, currentRarity } from "@/game/core/rarity";
import { HeroArtFrame } from "./HeroInsignia";
import { gearArt, gearById } from "@/game/equipment/catalog";
import { heroById } from "@/game/heroes";
import type { Rarity } from "@/game/heroes/types";
import { POINT_RULES, shopCurrency, type PointShopId, type PointShopOfferView, type PointShopView } from "@/game/core/pointShop";
import { buyPointOffer, getPointShop, guildCheckIn } from "@/lib/point-shop.functions";
import { HERO_POTION_ART } from "./HeroPotionArt";
import { tgInitData } from "./GuildOnline";
import honorArt from "@/assets/currency/honor-coin.webp.asset.json";
import guildArt from "@/assets/currency/guild-coin.webp.asset.json";
import "./point-shop-store.css";
import { ShopStockIndicator, useShopStock } from "./ShopStock";
import { stockRemaining } from "@/game/core/shopStock";
import { Button } from "@/components/ui/button";

export const POINT_CURRENCY_ART = { honor: honorArt.url, guild: guildArt.url } as const;

type Display = { name: string; art: string; rarity: Rarity; fragment: boolean; classes: string[] };

function useDisplay() {
  const { t } = useI18n();
  const g = useGame();
  return (offer: PointShopOfferView): Display => {
    if (offer.itemKind === "potion") {
      const potion = HERO_POTIONS.find((p) => p.id === offer.itemRef);
      return { name: t(`potion.${offer.itemRef}`), art: HERO_POTION_ART[potion?.id ?? "basic"], rarity: potion?.rarity ?? "n", fragment: false, classes: [] };
    }
    if (offer.itemKind === "fragment") {
      const hero = heroById(offer.itemRef);
      return { name: t("point.fragment_of", { name: hero?.name ?? offer.itemRef }), art: hero?.portraitAsset ?? "", rarity: hero ? currentRarity(hero.rarity, g.ascend[hero.id] ?? 0) : "r", fragment: true, classes: [] };
    }
    const gear = gearById(offer.itemRef);
    return gear
      ? { name: gearName(gear, t), art: gearArt(gear), rarity: gear.rarity, fragment: false, classes: gear.classes.map((c) => t(`class.${c}`)) }
      : { name: offer.itemRef, art: "", rarity: "n", fragment: false, classes: [] };
  };
}

function useCountdown(target: string | undefined, serverNow: string | undefined) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => { const start = performance.now(); setElapsed(0); const id = setInterval(() => setElapsed(performance.now() - start), 1000); return () => clearInterval(id); }, [target, serverNow]);
  const left = target && serverNow ? Math.max(0, Math.ceil((Date.parse(target) - Date.parse(serverNow) - elapsed) / 1000)) : 0;
  const d = Math.floor(left / 86400);
  const hms = [Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60].map((v) => String(v).padStart(2, "0")).join(":");
  return { expired: target !== undefined && serverNow !== undefined && left === 0, label: !serverNow ? "—" : d > 0 ? `${d}d ${hms}` : hms };
}

export function PointShop({ shop }: { shop: PointShopId }) {
  const { t, n } = useI18n();
  const display = useDisplay();
  const load = useServerFn(getPointShop);
  const buy = useServerFn(buyPointOffer);
  const checkIn = useServerFn(guildCheckIn);
  const [view, setView] = useState<PointShopView | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<PointShopOfferView | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const requestId = useRef("");
  const currency = shopCurrency(shop);
  const stock = useShopStock();
  const daily = stock.clock;
  const weekly = useCountdown(view?.weeklyResetAt, stock.view?.serverNow);

  const refresh = async () => {
    try {
      const initData = tgInitData();
      setView(await load({ data: initData ? { initData } : {} }));
      setError("");
    } catch (cause) { setError(cause instanceof Error ? serverMessage(t, cause.message) : t("point.failed")); }
  };
  useEffect(() => { void refresh(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (daily.expired || weekly.expired) void refresh(); }, [daily.expired, weekly.expired]); // eslint-disable-line react-hooks/exhaustive-deps

  const confirm = async () => {
    if (!selected || busy) return;
    const initData = tgInitData();
    if (!initData) { setNote(t("point.telegram_only")); return; }
    if (!requestId.current) requestId.current = crypto.randomUUID();
    setBusy(true); setNote("");
    try {
      await enqueueCloudEconomy(async () => {
        const result = await buy({ data: { initData, offerId: selected.id, requestId: requestId.current } });
        replaceGame(JSON.parse(result.save) as Record<string, unknown>);
        setView(result.view);
        await stock.refresh();
      });
      window.__lovableEvents?.track?.("project.point_shop_purchase", { offer_id: selected.id, shop, price: selected.price });
      setNote(t("point.done", { name: display(selected).name }));
      setSelected(null); requestId.current = "";
    } catch (cause) {
      setNote(cause instanceof Error ? serverMessage(t, cause.message) : t("point.failed"));
      await stock.refresh();
    } finally { setBusy(false); }
  };

  const doCheckIn = async () => {
    const initData = tgInitData();
    if (!initData || busy) { if (!initData) setNote(t("point.telegram_only")); return; }
    setBusy(true); setNote("");
    try {
      await enqueueCloudEconomy(async () => {
        const result = await checkIn({ data: { initData } });
        replaceGame(JSON.parse(result.save) as Record<string, unknown>);
        setView(result.view);
        setNote(result.duplicate ? t("point.checkin_done_already") : t("point.checkin_done", { n: n(result.granted) }));
      });
    } catch (cause) {
      setNote(cause instanceof Error ? serverMessage(t, cause.message) : t("point.failed"));
    } finally { setBusy(false); }
  };

  const offers = (view?.offers ?? []).filter((offer) => offer.shop === shop);
  const balance = view?.balances[currency] ?? 0;
  const earned = view?.earnedToday[currency] ?? 0;
  const cap = currency === "honor" ? POINT_RULES.honor.dailyCap : POINT_RULES.guild.dailyCap;
  const history = (view?.history ?? []).filter((entry) => entry.currency === currency).slice(0, 12);

  return (
    <section className="pts" aria-label={t(`point.shop.${shop}`)}>
      <header className="pts-head">
        <span className="pts-balance"><img src={POINT_CURRENCY_ART[currency]} alt="" /><span><small>{t(`point.currency.${currency}`)}</small><b>{n(balance)}</b></span></span>
        <span className="pts-cap"><small>{t("point.today")}</small><b>{n(earned)}/{n(cap)}</b></span>
        <span className="pts-timers"><small>{t("point.daily_reset")} <b>{daily.label}</b></small><small>{t("point.weekly_reset")} <b>{weekly.label}</b></small></span>
      </header>
      <p className="pts-rule">{t(`point.rule.${shop}`)}</p>
      {shop === "guild" && <button type="button" className="pts-checkin" disabled={busy || !view || view.guest} onClick={() => void doCheckIn()}>
        <img src={guildArt.url} alt="" />{t("point.checkin", { n: n(POINT_RULES.guild.checkin) })}
      </button>}
      {view?.guest && <p className="pts-note">{t("point.telegram_only")}</p>}
      {error && <p className="pts-note is-error" role="alert">{error}</p>}
      {!view && !error && <p className="pts-note">{t("point.loading")}</p>}
      <div className="pts-grid">
        {offers.map((offer) => {
          const item = display(offer);
          const hero = item.fragment ? heroById(offer.itemRef) : undefined;
          const tone = RARITY[item.rarity];
          const product = stock.product(offer.id);
          const soldOut = product ? stockRemaining(product) === 0 : offer.remaining === 0;
          const locked = offer.locked || product?.locked || !product?.active;
          return (
            <article key={offer.id} className={`pts-card${offer.locked ? " is-locked" : ""}${soldOut ? " is-soldout" : ""}`} style={{ ["--pts-tone" as string]: tone.color }}>
              <span className={`pts-tag is-${offer.rotation}`}>{offer.rotation === "vip" ? `VIP ${offer.vipRequired}` : t(`point.rotation.${offer.rotation}`)}</span>
              <span className={`pts-art${hero ? " pts-fragment-art" : ""}`}>{hero ? <HeroArtFrame hero={hero} /> : item.art && <img src={item.art} alt="" loading="lazy" />}<em>×{n(product?.quantity ?? offer.quantity)}</em></span>
              <strong title={item.name}>{item.name}</strong>
              {!hero && <small className="pts-rarity" style={{ color: tone.color }}>{tone.label}</small>}
              {item.classes.length > 0 && <small className="pts-classes" title={item.classes.join(" · ")}>{item.classes.join(" · ")}</small>}
              {product && <ShopStockIndicator product={product} />}
              <Button variant="ghost" disabled={busy || locked || soldOut || !view || view.guest || !product || !!stock.error} onClick={() => { if (!product) return; setSelected({ ...offer, price: product.price, quantity: product.quantity }); requestId.current = ""; setNote(""); }}>
                {locked ? offer.locked ? <>🔒 VIP {offer.vipRequired}</> : t("shop.locked") : soldOut ? t("shop.sold_out") : <><img src={POINT_CURRENCY_ART[currency]} alt="" />{n(product?.price ?? offer.price)}</>}
              </Button>
            </article>
          );
        })}
      </div>
      {note && <p className="pts-note" role="status">{note}</p>}
      <button type="button" className="pts-history-toggle" onClick={() => setShowHistory((v) => !v)} aria-expanded={showHistory}>{t("point.history")}</button>
      {showHistory && <ul className="pts-history">
        {history.length === 0 && <li>{t("point.history_empty")}</li>}
        {history.map((entry) => <li key={`${entry.at}-${entry.source}-${entry.delta}`}>
          <span>{t(`point.source.${entry.source}`)}<time dateTime={entry.at}>{new Date(entry.at).toLocaleString(undefined, { timeZone: "UTC", dateStyle: "short", timeStyle: "short" })} UTC</time></span>
          <b className={entry.delta > 0 ? "is-plus" : "is-minus"}>{entry.delta > 0 ? "+" : "−"}{n(Math.abs(entry.delta))}</b>
        </li>)}
      </ul>}
      {selected && <div className="market-modal-backdrop" onClick={() => !busy && setSelected(null)}>
        <section className="market-modal pts-confirm" role="dialog" aria-modal="true" aria-label={t("point.confirm_title")} onClick={(event) => event.stopPropagation()}>
          {(() => { const item = display(selected); return <>
            <span className={`pts-art is-big${item.fragment ? " pts-fragment-art" : ""}`} style={{ ["--pts-tone" as string]: RARITY[item.rarity].color }}>{(() => { const hero = item.fragment ? heroById(selected.itemRef) : undefined; return hero ? <HeroArtFrame hero={hero} /> : item.art && <img src={item.art} alt="" />; })()}<em>×{n(selected.quantity)}</em></span>
            <h2>{item.name}</h2>
            <p>{t("point.confirm_body", { n: n(selected.price), currency: t(`point.currency.${currency}`) })}</p>
            <p className="pts-bound">{t("point.bound")}</p>
          </>; })()}
          <button className="market-confirm" disabled={busy || balance < selected.price} onClick={() => void confirm()}>
            {busy ? t("market.confirming") : balance < selected.price ? t("point.insufficient") : t("market.confirm")}
          </button>
        </section>
      </div>}
    </section>
  );
}
