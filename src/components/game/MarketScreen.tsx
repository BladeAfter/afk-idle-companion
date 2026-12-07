import { useI18n as useInterfaceLanguage } from "@/i18n";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { actions, enqueueCloudEconomy, flushCloudEconomy, replaceGame, useGame } from "@/game/core/store";
import { FRAGMENT_BUNDLE, MARKET_OFFERS, canBuyMarketOffer, marketTotal, type MarketOffer } from "@/game/core/market";
import { purchaseMarketOfferCloud } from "@/lib/market.functions";
import { buyShopProduct } from "@/lib/shop-stock.functions";
import { MARKET_PRODUCT_RULES, marketProductAvailable, marketProductMatches, marketProductRule } from "@/game/core/marketCatalog";
import { stockRemaining } from "@/game/core/shopStock";
import { compact } from "@/lib/format";
import { useHydrated } from "@/lib/useHydrated";
import { useI18n } from "@/i18n";
import { serverMessage } from "@/i18n/serverMessages";
import { GameArt } from "./GameArt";
import marketArt from "@/assets/market/market-plaza.webp.asset.json";
import essenceArt from "@/assets/market/items/essence.webp.asset.json";
import chestArt from "@/assets/market/items/chest.webp.asset.json";
import armorArt from "@/assets/market/items/armor.webp.asset.json";
import ticketArt from "@/assets/market/items/ticket.webp.asset.json";
import potionArt from "@/assets/market/items/potion.webp.asset.json";
import coinArt from "@/assets/market/items/coin.webp.asset.json";
import { heroById } from "@/game/heroes";
import { Button } from "@/components/ui/button";
import { PotionShop } from "./PotionShop";
import { PromoPackMarketCards } from "./PromoPack";
import { PointShop } from "./PointShop";
import { ShopStockIndicator, useShopStock } from "./ShopStock";
import { tgInitData } from "./GuildOnline";
import { HeroArtFrame } from "./HeroInsignia";
const REF_ITEMS = [
  { id: "frag", name: "Fragmento de Herói", qty: "x10", price: "500.000", cur: "gold", art: "hero", cat: "herois" },
  { id: "asc", name: "Fragmentos de Kael", qty: "x10", price: "120.000", cur: "gold", art: "hero", cat: "materiais" },
  { id: "awk", name: "Fragmentos de Orven", qty: "x5", price: "350.000", cur: "gold", art: "hero", cat: "materiais" },
  { id: "book", name: "Fragmento de Solara", qty: "x1", price: "750.000", cur: "gold", art: "hero", cat: "materiais" },
  { id: "ess", name: "Essência Épica", qty: "x20", price: "200.000", cur: "gold", art: essenceArt.url, cat: "materiais" },
  { id: "chest", name: "Baú de Equipamento SSR", qty: "x1", price: "1.500.000", cur: "gold", art: chestArt.url, cat: "equipamentos" },
  { id: "armor", name: "Equipamento SSR", qty: "x1", price: "2.000.000", cur: "gold", art: armorArt.url, cat: "equipamentos" },
  { id: "ticket", name: "Ticket de Herói", qty: "x1", price: "1.000.000", cur: "gold", art: ticketArt.url, cat: "herois" },
  { id: "exp", name: "Poção de EXP (G)", qty: "x10", price: "80.000", cur: "gold", art: potionArt.url, cat: "outros" },
  { id: "gold", name: "Ouro", qty: "x500K", price: "300", cur: "diamond", art: coinArt.url, cat: "outros" },
] as const;


const CATEGORIES = [["todos", "Todos"], ["herois", "Heróis"], ["equipamentos", "Equipamentos"], ["materiais", "Materiais"], ["outros", "Outros"]] as const;
const TABS = [["buy", "Mercado Geral"], ["arena", "Loja da Arena"], ["guild", "Loja da Guilda"]] as const;
type Tab = (typeof TABS)[number][0];

export function MarketScreen() {
  const {t:uiT}=useInterfaceLanguage();
  const g = useGame();
  const { t, n: fmt } = useI18n();
  const offerName = (o: MarketOffer) => t(`market.offer.${o.id}`) || o.name;
  const cloudPurchase = useServerFn(purchaseMarketOfferCloud);
  const shopPurchase = useServerFn(buyShopProduct);
  const [tab, setTab] = useState<Tab>("buy");
  const [showPotions, setShowPotions] = useState(false);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number][0]>("todos");
  const [selected, setSelected] = useState<MarketOffer | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [quantityText, setQuantityText] = useState("1");
  const [note, setNote] = useState("");
  const [guide, setGuide] = useState(false);
  const stock = useShopStock();
  const [busy, setBusy] = useState(false);
  const [busyRef, setBusyRef] = useState("");
  const requestId = useRef("");
  const refRequest = useRef({ productId: "", requestId: "" });
  const hydrated = useHydrated();
  if (!hydrated) return <div className="reference-viewport" aria-label={t("market.loading")} />;

  const selectOffer = (offer: MarketOffer) => {
    setSelected(offer); setQuantity(1); setQuantityText("1"); setNote(""); requestId.current = "";
  };
  const changeQuantity = (value: number) => {
    const safe = Math.max(1, Math.min(99, Math.trunc(value) || 1));
    setQuantity(safe); setQuantityText(String(safe)); requestId.current = "";
  };
  const buy = async () => {
    if (!selected || busy || !canBuyMarketOffer(selected, quantity, g.diamonds)) return;
    setBusy(true); setNote("");
    if (!requestId.current) requestId.current = globalThis.crypto.randomUUID();
    try {
      const initData = window.Telegram?.WebApp?.initData;
      if (initData) {
        await flushCloudEconomy();
        const result = await cloudPurchase({ data: { initData, offerId: selected.id, quantity, requestId: requestId.current } });
        replaceGame(JSON.parse(result.data) as Record<string, unknown>);
      } else {
        const give = { gold: selected.gold * quantity, energy: selected.energy * quantity };
        if (!actions.buy(marketTotal(selected, quantity), give)) throw new Error(t("common.no_diamonds"));
      }
      window.__lovableEvents?.track?.("project.market_purchase", { offer_id: selected.id, quantity, diamonds: marketTotal(selected, quantity) });
      setNote(t("market.done", { n: quantity, name: offerName(selected) }));
      setSelected(null);
    } catch (error) {
      setNote(error instanceof Error ? serverMessage(t, error.message) : t("market.failed"));
    } finally { setBusy(false); }
  };

  const refState = (productId: string) => {
    const product = stock.product(productId);
    const rule = marketProductRule(productId);
    const matches = !!product && !!rule && marketProductMatches(product, rule);
    const available = marketProductAvailable(product, rule);
    const remaining = product ? stockRemaining(product) : 0;
    const insufficient = !!product && (product.currency === "gold" ? g.gold : g.diamonds) < product.price;
    const enabled = available && !product.locked && remaining > 0 && !insufficient && !stock.view?.guest && !stock.error;
    return { product, rule, matches, available, remaining, insufficient, enabled };
  };
  const buyRef = async (productId: string) => {
    if (busyRef || !refState(productId).enabled) return;
    const initData = tgInitData();
    if (!initData) { setNote(t("point.telegram_only")); return; }
    setBusyRef(productId); setNote("");
    if (refRequest.current.productId !== productId || !refRequest.current.requestId) refRequest.current = { productId, requestId: crypto.randomUUID() };
    try {
      await enqueueCloudEconomy(async () => {
        const result = await shopPurchase({ data: { initData, ...refRequest.current, packages: 1 } });
        replaceGame(JSON.parse(result.save) as Record<string, unknown>); stock.setView(result.view);
      });
      const name = t(productId === "fragment-bundle" ? "market.bundle" : `market.item.${productId.replace("ref-", "")}`);
      const product = stock.product(productId);
      window.__lovableEvents?.track?.("project.market_purchase", { offer_id: productId, quantity: 1, currency: product?.currency, price: product?.price });
      setNote(t("market.done", { n: 1, name }));
      refRequest.current = { productId: "", requestId: "" };
    } catch (error) {
      setNote(error instanceof Error ? serverMessage(t, error.message) : t("market.failed"));
      await stock.refresh();
    } finally { setBusyRef(""); }
  };
  const offerHero = heroById(MARKET_PRODUCT_RULES["fragment-bundle"].heroId);
  const bundleArt = offerHero?.portraitAsset;
  const specialState = refState("fragment-bundle");
  const hhmmss = stock.clock.label;
  const refShown = category === "todos" ? REF_ITEMS : REF_ITEMS.filter((i) => i.cat === category);

  return (
    <div className="reference-viewport">
      <img src={marketArt.url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" />
      <main className="reference-stage market-stage mk2" aria-label={t("market.title")}>
        <img src={marketArt.url} alt={t("market.scene")} className="absolute inset-0 h-full w-full object-cover" />
        <div className="market-ambience" aria-hidden />
        <header className="mk2-header">
          <Link to="/" className="mk2-round" aria-label={t("common.back")}><GameArt name="back" /></Link>
          <span className="mk2-round mk2-cart" aria-hidden><img src={chestArt.url} alt="" /></span>
          <h1>{t("market.title")}</h1>
          <button className="mk2-round is-small" aria-label={t("market.help")} onClick={() => setGuide(true)}><GameArt name="help" /></button>
          <div className="mk2-res"><span><GameArt name="gold" /><b>{fmt(g.gold)}</b><i>+</i></span><span><GameArt name="diamond" /><b>{fmt(g.diamonds)}</b><i>+</i></span></div>
          <Link to="/" className="mk2-round" aria-label={t("nav.home")}><GameArt name="home" /></Link>
        </header>

        <nav className="mk2-side" aria-label={t("market.sections")}>
          {TABS.map(([id, label]) => <button key={id} className={tab === id ? "is-active" : ""} onClick={() => { setTab(id); setNote(""); }}><span>{t(`point.tab.${id}`) || label}</span></button>)}
        </nav>

        {tab === "buy" ? <>
          <PromoPackMarketCards />
          <section className="mk2-catalog" aria-label={t("market.catalog")}>
            <div className="mk2-cats">{CATEGORIES.map(([id, label]) => <button key={id} className={!showPotions && category === id ? "is-active" : ""} onClick={() => { setCategory(id); setShowPotions(false); }}>{t(`market.cat.${id}`) || label}</button>)}<Button variant="ghost" className={showPotions ? "is-active" : ""} onClick={() => setShowPotions(true)}>{t("potion.shop")}</Button></div>
            {showPotions ? <PotionShop /> : <>
            <div className="mk2-grid">
              {refShown.map((item) => {
                const productId = `ref-${item.id}`;
                const state = refState(productId);
                const itemHero = state.rule?.heroId ? heroById(state.rule.heroId) : undefined;
                return <Button variant="ghost" key={item.id} className="mk2-item" disabled={!!busyRef || !state.enabled} onClick={() => void buyRef(productId)}>
                  <span className="mk2-art">{item.art === "hero" ? itemHero && <HeroArtFrame hero={itemHero} fullBody /> : <img src={item.art} alt="" />}</span>
                  <strong>{t(`market.item.${item.id}`)}</strong>
                  <small>×{fmt(state.product?.quantity ?? Number(item.qty.replace("x", "")))}</small>
                  {state.product && <ShopStockIndicator product={state.product} />}
                  <span className="mk2-price">{busyRef === productId ? t("market.confirming") : !state.product ? t("point.loading") : !state.matches || !state.product.active || !state.product.deliverable ? t("shop.unavailable") : state.product.locked ? t("shop.locked") : state.remaining === 0 ? t("shop.sold_out") : <><GameArt name={state.product.currency === "gold" ? "gold" : "diamond"} />{fmt(state.product.price)}</>}</span>
                </Button>;
              })}
            </div>
            </>}
          </section>
          <aside className="mk2-offer">
            <div className="mk2-offer-hero">{offerHero && <HeroArtFrame hero={offerHero} fullBody />}</div>
            <div className="mk2-offer-copy"><h2>{t("market.special")}</h2><h3>{t("market.bundle")}</h3></div>
            <div className="mk2-bundle">
              <span>{bundleArt && <img src={bundleArt} alt="" />}<i>×{fmt(specialState.product?.quantity ?? 50)}</i></span>
            </div>
            <div className="mk2-offer-purchase">
              <Button variant="ghost" className="mk2-buy" disabled={!!busyRef || !specialState.enabled} onClick={() => void buyRef("fragment-bundle")} aria-label={`${t("market.bundle")} · ${fmt(specialState.product?.price ?? FRAGMENT_BUNDLE.diamonds)}`}>
                {busyRef === "fragment-bundle" ? t("market.confirming") : !specialState.matches || !specialState.available ? t("shop.unavailable") : specialState.remaining === 0 ? t("shop.sold_out") : <><GameArt name="diamond" />{fmt(specialState.product?.price ?? FRAGMENT_BUNDLE.diamonds)}</>}
              </Button>
              {specialState.product && <ShopStockIndicator product={specialState.product} />}
            </div>
          </aside>
          <div className="mk2-timer"><span className="mk2-hourglass" aria-hidden /><p>{t("market.refresh")}<b>{hhmmss}</b></p></div>
        </> : <section className="mk2-catalog mk2-points"><PointShop key={tab} shop={tab} /></section>}

        {note && <p className="market-note" role="status">{note}</p>}
        {stock.error && <p className="market-note" role="alert">{t(stock.error)}</p>}
        {selected && <div className="market-modal-backdrop" onClick={() => !busy && setSelected(null)}>
          <section className="market-modal" role="dialog" aria-modal="true" aria-label={t("market.buy_x", { name: offerName(selected) })} onClick={(event) => event.stopPropagation()}>
            <GameArt name={selected.gold ? "gold" : "energy"} />
            <h2>{offerName(selected)}</h2><p>{t(`market.offer.${selected.id}.desc`) || selected.description}</p>
            <div className="market-quantity"><button onClick={() => changeQuantity(quantity - 1)} disabled={quantity <= 1 || busy}>−</button><label>{t("market.quantity")}<input aria-label={t("market.quantity_wanted")} inputMode="numeric" value={quantityText} disabled={busy} onChange={(e) => { setQuantityText(e.target.value); const n = Number(e.target.value); if (Number.isInteger(n) && n >= 1 && n <= 99) { setQuantity(n); requestId.current = ""; } }} onBlur={() => changeQuantity(Number(quantityText))} /></label><button onClick={() => changeQuantity(quantity + 1)} disabled={quantity >= 99 || busy}>+</button></div>
            <p className="market-total">{t("market.total")} <GameArt name="diamond" />{fmt(marketTotal(selected, quantity))}</p>
            <button className="market-confirm" disabled={busy || !canBuyMarketOffer(selected, quantity, g.diamonds)} onClick={() => void buy()}>{busy ? t("market.confirming") : g.diamonds < marketTotal(selected, quantity) ? t("market.no_diamonds") : t("market.confirm")}</button>
          </section>
        </div>}
        {guide && <div className="market-modal-backdrop" onClick={() => setGuide(false)}><section className="market-modal market-guide" role="dialog" aria-modal="true" aria-label={t("market.how")} onClick={(e) => e.stopPropagation()}><h2>{t("market.how_title")}</h2><p>{t("market.how_1")}</p><p>{t("market.how_2")}</p><button className="market-confirm" onClick={() => setGuide(false)}>{t("market.got_it")}</button></section></div>}
      </main>
    </div>
  );
}
