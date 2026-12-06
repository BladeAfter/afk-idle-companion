import { useState } from "react";
import { Button } from "@/components/ui/button";
import { HERO_POTIONS, campaignChapter, type HeroPotionId } from "@/game/core/heroPotions";
import { actions, useGame } from "@/game/core/store";
import { RARITY } from "@/game/core/rarity";
import { useI18n } from "@/i18n";
import { HERO_POTION_ART } from "./HeroPotionArt";
import { GameArt } from "./GameArt";
import "./potion-shop.css";
export function PotionShop() {
  const g = useGame();
  const { t, n } = useI18n();
  const [busy, setBusy] = useState<HeroPotionId | null>(null);
  const [note, setNote] = useState("");
  const usage = g.potionShopUsage;
  const buy = async (id: HeroPotionId) => {
    if (busy) return;
    setBusy(id);
    try { setNote(await actions.purchasePotions(id) ? t("potion.done") : t("level.failed")); }
    finally { setBusy(null); }
  };
  return <section className="potion-shop" aria-label={t("potion.shop")}>
    <div className="potion-shop-grid">{HERO_POTIONS.map(potion => {
      const used = usage?.day === new Date().toISOString().slice(0, 10) ? usage.purchases[potion.id] ?? 0 : 0;
      const remaining = Math.max(0, potion.dailyLimit - used);
      const unlocked = campaignChapter(g.stage) >= potion.chapter;
      return <article className="potion-shop-card" key={potion.id}>
        <img src={HERO_POTION_ART[potion.id]} alt={t(`potion.${potion.id}`)} />
        <strong>{t(`potion.${potion.id}`)}</strong><small>{RARITY[potion.rarity].label} · ×{n(potion.quantity)}</small><small>{t("potion.xp", { n: n(potion.quantity * potion.xp) })}</small>
        <span>{t("potion.remaining", { n: n(remaining) })}</span>
        <Button variant="ghost" disabled={!!busy || !unlocked || remaining === 0 || g.diamonds < potion.gems} onClick={() => void buy(potion.id)}>{busy === potion.id ? t("level.confirming") : unlocked ? <><GameArt name="diamond" />{n(potion.gems)}</> : t("potion.unlock", { n: potion.chapter })}</Button>
      </article>;
    })}</div>
    {note && <p className="potion-shop-note" role="status">{note}</p>}
  </section>;
}