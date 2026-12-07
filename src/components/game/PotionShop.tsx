import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { HERO_POTIONS, type HeroPotionId } from "@/game/core/heroPotions";
import { enqueueCloudEconomy, replaceGame, useGame } from "@/game/core/store";
import { buyShopProduct } from "@/lib/shop-stock.functions";
import { stockRemaining } from "@/game/core/shopStock";
import { serverMessage } from "@/i18n/serverMessages";
import { RARITY } from "@/game/core/rarity";
import { useI18n } from "@/i18n";
import { HERO_POTION_ART } from "./HeroPotionArt";
import { GameArt } from "./GameArt";
import "./potion-shop.css";
import { ShopStockIndicator, useShopStock } from "./ShopStock";
import { tgInitData } from "./GuildOnline";
export function PotionShop() {
  const g = useGame();
  const { t, n } = useI18n();
  const [busy, setBusy] = useState<HeroPotionId | null>(null);
  const [note, setNote] = useState("");
  const stock = useShopStock();
  const purchase = useServerFn(buyShopProduct);
  const sending = useRef(false);
  const request = useRef({ productId: "", requestId: "" });
  const buy = async (id: HeroPotionId) => {
    if (sending.current) return;
    const initData = tgInitData();
    if (!initData) { setNote(t("point.telegram_only")); return; }
    sending.current = true;
    setBusy(id);
    const productId = `potion-${id}`;
    if (request.current.productId !== productId || !request.current.requestId) request.current = { productId, requestId: crypto.randomUUID() };
    try {
      await enqueueCloudEconomy(async () => {
        const result = await purchase({ data: { initData, ...request.current, packages: 1 } });
        replaceGame(JSON.parse(result.save) as Record<string, unknown>); stock.setView(result.view);
      });
      request.current = { productId: "", requestId: "" }; setNote(t("potion.done"));
    } catch (error) { setNote(error instanceof Error ? serverMessage(t, error.message) : t("shop.failed")); await stock.refresh(); }
    finally { sending.current = false; setBusy(null); }
  };
  return <section className="potion-shop" aria-label={t("potion.shop")}>
    <p className="shop-reset">{t("market.refresh")} <b>{stock.clock.label}</b> UTC</p>
    {stock.error && <p role="alert">{t(stock.error)}</p>}
    <div className="potion-shop-grid">{HERO_POTIONS.map(potion => {
      const product = stock.product(`potion-${potion.id}`);
      const remaining = product ? stockRemaining(product) : 0;
      const unlocked = product && !product.locked && product.active;
      const price = product?.price ?? potion.gems;
      return <article className={`potion-shop-card${remaining === 0 ? " is-soldout" : ""}`} key={potion.id}>
        <img src={HERO_POTION_ART[potion.id]} alt={t(`potion.${potion.id}`)} />
        <strong>{t(`potion.${potion.id}`)}</strong><small>{RARITY[potion.rarity].label} · ×{n(product?.quantity ?? potion.quantity)}</small><small>{t("potion.xp", { n: n((product?.quantity ?? potion.quantity) * potion.xp) })}</small>
        {product && <ShopStockIndicator product={product} />}
        <Button variant="ghost" disabled={!!busy || !unlocked || remaining === 0 || g.diamonds < price || stock.view?.guest || !!stock.error} onClick={() => void buy(potion.id)}>{busy === potion.id ? t("level.confirming") : !product ? t("point.loading") : !product.active ? t("shop.unavailable") : !unlocked ? t("shop.locked") : remaining === 0 ? t("shop.sold_out") : <><GameArt name="diamond" />{n(price)}</>}</Button>
      </article>;
    })}</div>
    {note && <p className="potion-shop-note" role="status">{note}</p>}
  </section>;
}