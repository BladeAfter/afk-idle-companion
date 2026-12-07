import { useEffect, useRef, useState } from "react";
import { useTonConnectUI } from "@tonconnect/ui-react";
import { heroById } from "@/game/heroes";
import { replaceGame } from "@/game/core/store";
import { useI18n } from "@/i18n";
import { confirmPromoTonOrder, createPromoTonOrder } from "@/lib/wallet.functions";
import { tonText, usePromoPacks } from "./PromoPack";

const initData = () => (typeof window === "undefined" ? "" : window.Telegram?.WebApp?.initData ?? "");

/** Wallet card that pays a promo pack in TON from the linked wallet; the server delivers after on-chain confirmation. */
export function PromoTonPay({ packId, connected, rawAddress, onConnect }: { packId: string; connected: boolean; rawAddress: string; onConnect: () => void }) {
  const { t } = useI18n();
  const [ui] = useTonConnectUI();
  const { packs, refresh } = usePromoPacks();
  const pack = packs.find((p) => p.id === packId);
  const [busy, setBusy] = useState(false), [note, setNote] = useState("");
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  if (!pack?.priceTonNano) return null;
  const hero = pack.heroId ? heroById(pack.heroId) : undefined;
  const soldOut = pack.purchased >= pack.purchaseLimit;

  const poll = async (orderId: string, tries = 0): Promise<void> => {
    if (!alive.current) return;
    try {
      const res = await confirmPromoTonOrder({ data: { initData: initData(), orderId } });
      if (res.stateJson) { replaceGame(JSON.parse(res.stateJson) as Record<string, unknown>); setNote(t("promo.done")); setBusy(false); void refresh(); return; }
      if (res.status === "refund_needed") { setNote(t("promo.sold_out")); setBusy(false); return; }
    } catch { /* chain not visible yet */ }
    if (tries < 40) setTimeout(() => void poll(orderId, tries + 1), 6000); else { setBusy(false); setNote(t("promo.ton_pending")); }
  };

  const pay = async () => {
    if (!connected) { onConnect(); return; }
    setBusy(true); setNote("");
    try {
      const o = await createPromoTonOrder({ data: { initData: initData(), packId, walletAddress: rawAddress } });
      await ui.sendTransaction({ validUntil: o.validUntil, network: "-239" as never, messages: [{ address: o.address, amount: o.amount, payload: o.payload }] });
      setNote(t("promo.ton_waiting"));
      void poll(o.orderId);
    } catch (e) { setBusy(false); setNote(e instanceof Error && e.message === "promo.sold_out" ? t("promo.sold_out") : t("promo.failed")); }
  };

  return <section className="wallet-connect" aria-label={pack.title}>
    <div className="wallet-connection-copy">
      {hero && <img src={hero.portrait_image ?? hero.portraitAsset} alt="" style={{ width: 44, height: 44, borderRadius: 10, objectFit: "cover" }} />}
      <div><small>{t("promo.special_offer")}</small><strong>{pack.title} · {tonText(pack.priceTonNano)} TON</strong></div>
    </div>
    <button type="button" className="wallet-connect-button" disabled={busy || soldOut} onClick={() => void pay()}>
      {soldOut ? t("promo.sold_out") : busy ? t("wallet.processing") : connected ? t("promo.pay_ton") : t("wallet.connect_short")}
    </button>
    {note && <p role="status" style={{ gridColumn: "1 / -1", margin: 0, fontSize: ".8em" }}>{note}</p>}
  </section>;
}
