import { useCallback, useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useServerFn } from "@tanstack/react-start";
import { X } from "lucide-react";
export const tonText = (nano: string) => (Number(BigInt(nano) / 1_000_000n) / 1000).toString();
import { useI18n } from "@/i18n";
import { heroById } from "@/game/heroes";
import { replaceGame, useGame } from "@/game/core/store";
import { formatCountdown, promoRemainingMs, promoSoldOut, shouldShowPromoPopup, type LivePromoPack } from "@/game/core/promoPack";
import { createPromoInvoice, getPromoOrder, getPromoPacks } from "@/lib/promo.functions";
import { useGraphics } from "@/lib/graphics";
import { PromoTonDirect } from "./PromoTonDirect";
import { HeroInsignia } from "./HeroInsignia";
import { HERO_POTION_ART } from "./HeroPotionArt";
import { tgInitData } from "./GuildOnline";
import diamond from "@/assets/ui/diamond.webp.asset.json";
import coin from "@/assets/market/items/coin.webp.asset.json";
import ascension from "@/assets/market/items/ascension.webp.asset.json";
import awaken from "@/assets/market/items/awaken.webp.asset.json";
import "./promo-pack.css";

export const PROMO_MATERIAL_ART: Record<string, string> = { ascension_stone: ascension.url, awakening_stone: awaken.url };
type TgInvoice = { openInvoice?: (url: string, cb: (status: string) => void) => void };

/** Live packs for the verified Telegram player; server clock anchors the countdown. */
export function usePromoPacks() {
  const load = useServerFn(getPromoPacks);
  const [packs, setPacks] = useState<LivePromoPack[]>([]);
  const offset = useRef(0);
  const refresh = useCallback(async () => {
    const initData = tgInitData(); if (!initData) return;
    try { const r = await load({ data: { initData } }); offset.current = r.serverNow - Date.now(); setPacks(r.packs); } catch { /* offer simply stays hidden */ }
  }, [load]);
  useEffect(() => { void refresh(); }, [refresh]);
  return { packs, refresh, now: () => Date.now() + offset.current };
}

function useTick() { const [, set] = useState(0); useEffect(() => { const id = setInterval(() => set(x => x + 1), 1000); return () => clearInterval(id); }, []); }

export function PromoPackDialog({ pack, now, onClose, onDontShow, onBought }: { pack: LivePromoPack; now: () => number; onClose: () => void; onDontShow?: () => void; onBought: () => void }) {
  const { t, n } = useI18n();
  const { caps } = useGraphics();
  const invoice = useServerFn(createPromoInvoice);
  const order = useServerFn(getPromoOrder);
  const [note, setNote] = useState(""); const [busy, setBusy] = useState(false); const [tonRun, setTonRun] = useState(0);
  useTick();
  const hero = pack.heroId ? heroById(pack.heroId) : undefined;
  const r = pack.rewards;
  const rewards: { key: string; art?: string | undefined; qty: number; label: string }[] = [
    ...(r.diamonds ? [{ key: "gems", art: diamond.url, qty: r.diamonds, label: t("promo.gems") }] : []),
    ...(r.gold ? [{ key: "gold", art: coin.url, qty: r.gold, label: t("promo.gold") }] : []),
    ...Object.entries(r.potions ?? {}).map(([id, q]) => ({ key: `p-${id}`, art: HERO_POTION_ART[id as keyof typeof HERO_POTION_ART], qty: q, label: t("promo.potions") })),
    ...Object.entries(r.materials ?? {}).map(([id, q]) => ({ key: `m-${id}`, art: PROMO_MATERIAL_ART[id], qty: q, label: t(`promo.${id}`) })),
    ...Object.entries(r.shards ?? {}).map(([id, q]) => { const h = heroById(id); return { key: `s-${id}`, art: h?.portrait_image ?? h?.portraitAsset, qty: q, label: t("promo.shards", { name: h?.name ?? id }) }; }),
    ...(hero ? [{ key: "hero", art: hero.portrait_image ?? hero.portraitAsset, qty: 1, label: hero.name }] : []),
  ];
  const soldOut = promoSoldOut(pack);
  const buy = async () => {
    const initData = tgInitData();
    const tg = (window.Telegram?.WebApp ?? {}) as TgInvoice;
    if (!initData || !tg.openInvoice) { setNote(t("promo.telegram_only")); return; }
    setBusy(true); setNote("");
    try {
      const { link, orderId } = await invoice({ data: { initData, packId: pack.id } });
      tg.openInvoice(link, (status) => {
        if (status !== "paid") { setBusy(false); setNote(t(status === "cancelled" ? "promo.cancelled" : "promo.failed")); return; }
        setNote(t("promo.waiting"));
        let tries = 0;
        const poll = async () => {
          try {
            const res = await order({ data: { initData, orderId } });
            if (res.stateJson) { replaceGame(JSON.parse(res.stateJson) as Record<string, unknown>); setNote(t("promo.done")); setBusy(false); window.__lovableEvents?.track?.("project.promo_pack_purchase", { pack_id: pack.id, stars: pack.priceStars }); onBought(); return; }
            if (res.status === "refund_needed") { setNote(t("promo.sold_out")); setBusy(false); return; }
          } catch { /* retry */ }
          if (++tries < 30) setTimeout(() => void poll(), 1500); else { setBusy(false); setNote(t("promo.waiting")); }
        };
        void poll();
      });
    } catch (e) { setBusy(false); setNote(e instanceof Error && e.message === "promo.sold_out" ? t("promo.sold_out") : t("promo.failed")); }
  };
  return <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="promo-backdrop" />
      <Dialog.Content className={`promo-pack${caps.animatedBackgrounds ? " is-animated" : ""}`} aria-describedby={undefined}>
        <Dialog.Close className="promo-close" aria-label={t("promo.close")}><X size={18} /></Dialog.Close>
        <p className="promo-kicker">{t("promo.special_offer")}</p>
        <Dialog.Title className="promo-title">{pack.title}</Dialog.Title>
        <p className="promo-tagline">{t("promo.tagline")}</p>
        <div className="promo-hero">
          {pack.imageUrl ? <img src={pack.imageUrl} alt="" /> : hero && <img src={hero.full_body_image ?? hero.portrait_image} alt={hero.name} />}
          {hero && <HeroInsignia hero={hero} />}
          {caps.animatedBackgrounds && <span className="promo-sparks" aria-hidden />}
        </div>
        <ul className="promo-rewards">
          {rewards.map(item => <li key={item.key}>{item.art && <img src={item.art} alt="" />}<strong>{n(item.qty)}</strong><small>{item.label}</small></li>)}
        </ul>
        <p className="promo-timer">{t("promo.ends", { t: formatCountdown(promoRemainingMs(pack, now())) })}</p>
        {pack.priceStars > 0 && <button type="button" className="promo-buy" disabled={busy || soldOut} onClick={() => void buy()}>{soldOut ? t("promo.sold_out") : t("promo.buy", { n: n(pack.priceStars) })}</button>}
        {pack.priceTonNano && !soldOut && <button type="button" className="promo-buy is-ton" disabled={busy} onClick={() => { if (!tgInitData()) { setNote(t("promo.telegram_only")); return; } setNote(""); setBusy(true); setTonRun(x => x + 1); }}>{t("promo.buy_ton", { n: tonText(pack.priceTonNano) })}</button>}
        {pack.referenceValue && <p className="promo-ref">{t("promo.reference", { v: pack.referenceValue })}</p>}
        <p className="promo-ref">{t("promo.limit", { n: n(pack.purchaseLimit) })}</p>
        {tonRun > 0 && <PromoTonDirect key={tonRun} packId={pack.id} onNote={setNote} onBusy={setBusy} onDone={onBought} />}
        {note && <p className="promo-note" role="status">{note}</p>}
        {onDontShow && <button type="button" className="promo-dont" onClick={onDontShow}>{t("promo.dont_show")}</button>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

const key = (packId: string) => { const id = (() => { try { return new URLSearchParams(tgInitData() ?? "").get("user")?.match(/"id":(\d+)/)?.[1] ?? "guest"; } catch { return "guest"; } })(); return `promo_popup_${id}_${packId}`; };

/** Auto popup on Home: waits for a finished tutorial and no active battle. */
export function PromoPackPopup({ blocked }: { blocked: boolean }) {
  const g = useGame();
  const { packs, refresh, now } = usePromoPacks();
  const [open, setOpen] = useState<string | null>(null);
  const tutorialBusy = !!g.tutorial && !g.tutorial.finished && !g.tutorial.paused && g.tutorial.starterHeroIds.length < 5 && g.tutorial.step !== "welcome";
  useEffect(() => {
    if (blocked || tutorialBusy || open) return;
    for (const pack of packs) {
      const raw = localStorage.getItem(key(pack.id)); const saved = raw ? JSON.parse(raw) as { last?: number; off?: boolean } : {};
      // Show on every game entry (once per session) unless the player chose "don't show again".
      if (sessionStorage.getItem(key(pack.id))) continue;
      if (shouldShowPromoPopup(pack, now(), null, !!saved.off)) {
        sessionStorage.setItem(key(pack.id), "1"); localStorage.setItem(key(pack.id), JSON.stringify({ ...saved, last: now() })); setOpen(pack.id); return;
      }
    }
  }, [packs, blocked, tutorialBusy, open, now]);
  const pack = packs.find(p => p.id === open);
  if (!pack) return null;
  return <PromoPackDialog pack={pack} now={now} onClose={() => setOpen(null)} onBought={() => void refresh()}
    onDontShow={() => { localStorage.setItem(key(pack.id), JSON.stringify({ last: now(), off: true })); setOpen(null); }} />;
}

/** Market entry for live packs. */
export function PromoPackMarketCards() {
  const { t, n } = useI18n();
  const { packs, refresh, now } = usePromoPacks();
  const [open, setOpen] = useState<string | null>(null);
  useTick();
  const live = packs.filter(p => promoRemainingMs(p, now()) > 0);
  if (!live.length) return null;
  const pack = live.find(p => p.id === open);
  return <section className="promo-market" aria-label={t("promo.market_badge")}>
    {live.map(p => { const hero = p.heroId ? heroById(p.heroId) : undefined; return <button key={p.id} type="button" className="promo-market-card" onClick={() => setOpen(p.id)}>
      {hero && <img src={hero.portrait_image ?? hero.portraitAsset} alt="" />}
      <span><small>{t("promo.market_badge")}</small><strong>{p.title}</strong><em>{promoSoldOut(p) ? t("promo.sold_out") : `${n(p.priceStars)} ⭐ · ${formatCountdown(promoRemainingMs(p, now()))}`}</em></span>
    </button>; })}
    {pack && <PromoPackDialog pack={pack} now={now} onClose={() => setOpen(null)} onBought={() => void refresh()} />}
  </section>;
}
