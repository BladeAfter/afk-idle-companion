import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { PotionUseDialog } from "./PotionUseDialog";
import { useI18n } from "@/i18n";
import { MAX_HERO_LEVEL, heroUpgradeQuote, type HeroUpgradeCount } from "@/game/core/heroLeveling";
import { HERO_POTION_ART } from "./HeroPotionArt";
import { GameArt } from "./GameArt";
import "./hero-level-upgrade.css";

export function HeroLevelUpgrade({ level, gold, exp, count, busy, onCount, onUpgrade }: {
  level: number; gold: number; exp: number; count: HeroUpgradeCount; busy: boolean;
  onCount: (count: HeroUpgradeCount) => void; onUpgrade: () => void;
}) {
  const { t, n } = useI18n();
  const [potionsOpen, setPotionsOpen] = useState(false);
  const quote = heroUpgradeQuote(level, count, gold, exp);
  const maxed = level >= MAX_HERO_LEVEL;
  const shown = !maxed && quote.levels === 0 ? heroUpgradeQuote(level, 1, gold, exp) : quote;
  return <section className="hero-level-upgrade" aria-label={t("level.title")}>
    <nav className="hero-upgrade-modes" aria-label={t("level.quantity")}>
      {([1, 5, 10, "max"] as const).map(value => <Button key={value} variant="ghost" type="button" aria-pressed={count === value} disabled={busy || maxed} onClick={() => onCount(value)}>{value === "max" ? t("hd.max") : `×${value}`}</Button>)}
    </nav>
    <div className="hero-upgrade-levels"><span>{t("temple.lv")} {n(level)}</span><span aria-hidden>→</span><span>{t("temple.lv")} {n(quote.to)}</span></div>
    <div className="hero-upgrade-costs">
      {([{ resource: "gold", label: t("temple.gold"), cost: shown.gold, balance: gold, short: shown.missingGold > 0 }, { resource: "exp", label: t("ui.hero_exp"), cost: shown.exp, balance: exp, short: shown.missingExp > 0 }] as const).map(item => <div key={item.resource} data-resource={item.resource} className={`hero-upgrade-resource${item.short ? " is-short" : ""}`}>
        {item.resource === "exp" ? <img src={HERO_POTION_ART.basic} alt="" /> : <GameArt name="gold" />}<div><small>{item.label}</small><b dir="ltr">{maxed ? "—" : n(item.cost)}</b><span>{t("level.balance", { n: n(item.balance) })}</span></div>
      </div>)}
    </div>
    <Button type="button" variant="ghost" className="hero-upgrade-submit" disabled={busy || !quote.canUpgrade} onClick={onUpgrade}>{busy ? t("level.confirming") : maxed ? t("hd.max_level") : t("hd.elevate")}</Button>
    {!maxed && <div className="hero-upgrade-shortcuts"><Button variant="ghost" disabled={busy} onClick={() => setPotionsOpen(true)}>{t("potion.consume")}</Button>{shown.missingGold > 0 && <Button variant="ghost" asChild><Link to="/campaign">{t("potion.earn_gold")}</Link></Button>}</div>}
    {potionsOpen && <PotionUseDialog onClose={() => setPotionsOpen(false)} />}
  </section>;
}