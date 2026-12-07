import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { buyShopProduct } from "@/lib/shop-stock.functions";
import { stockRemaining } from "@/game/core/shopStock";
import { enqueueCloudEconomy, replaceGame, useGame } from "@/game/core/store";
import { useI18n } from "@/i18n";
import { serverMessage } from "@/i18n/serverMessages";
import { Modal, Row } from "./Modal";
import { GameArt } from "./GameArt";
import { ShopStockIndicator, useShopStock } from "./ShopStock";
import { tgInitData } from "./GuildOnline";

export function HomeResourceShop({ onClose }: { onClose: () => void }) {
  const { t, n } = useI18n(); const g = useGame(); const stock = useShopStock(); const buy = useServerFn(buyShopProduct);
  const [busy, setBusy] = useState(false); const [note, setNote] = useState(""); const request = useRef({ productId: "", requestId: "" }); const sending = useRef(false);
  const purchase = async (productId: string) => {
    const initData = tgInitData(); if (!initData || sending.current) return;
    sending.current = true; setBusy(true);
    if (request.current.productId !== productId || !request.current.requestId) request.current = { productId, requestId: crypto.randomUUID() };
    try {
      await enqueueCloudEconomy(async () => {
        const result = await buy({ data: { initData, ...request.current, packages: 1 } });
        replaceGame(JSON.parse(result.save) as Record<string, unknown>); stock.setView(result.view);
      });
      setNote(t("market.done", { n: 1, name: t(`market.offer.${productId}`) })); request.current = { productId: "", requestId: "" };
    } catch (error) { setNote(error instanceof Error ? serverMessage(t, error.message) : t("shop.failed")); await stock.refresh(); }
    finally { sending.current = false; setBusy(false); }
  };
  return <Modal title={t("market.title")} onClose={onClose}>
    <p className="shop-reset">{t("market.refresh")} <b>{stock.clock.label}</b> UTC</p>
    {(stock.view?.products ?? []).filter(product => product.shop === "general" && ["gold", "energy"].includes(product.item_kind)).map(product => <Row key={product.id}>
      <span className="min-w-0 flex-1 text-xs"><GameArt name={product.item_kind === "gold" ? "gold" : "energy"} className="inline-block h-5 w-5" />{n(product.quantity)}<ShopStockIndicator product={product} /></span>
      <Button variant="outline" disabled={busy || stock.view?.guest || !product.active || product.locked || stockRemaining(product) === 0 || g.diamonds < product.price || !!stock.error} onClick={() => void purchase(product.id)}>
        {stockRemaining(product) === 0 ? t("shop.sold_out") : <><GameArt name="diamond" className="h-5 w-5" />{n(product.price)}</>}
      </Button>
    </Row>)}
    {(note || stock.error) && <p className="mt-2 text-center text-xs" role="status">{note || t(stock.error)}</p>}
  </Modal>;
}