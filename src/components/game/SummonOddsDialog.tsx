import * as Dialog from "@radix-ui/react-dialog";
import { Info, X } from "lucide-react";
import { useGame } from "@/game/core/store";
import { currentSummonHeroes } from "@/game/core/summonConfig";
import { activeBannerRule, availableSummonHeroes, GUARANTEE_RARITIES, individualHeroChance, SUMMON_RARITIES, type SummonModeId } from "@/game/core/summonSystem";
import { useSummonConfig } from "@/game/core/summonClient";
import { useI18n } from "@/i18n";
import { Button } from "@/components/ui/button";

export function SummonOddsDialog({ mode, open, onOpenChange }: { mode: SummonModeId; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t, locale } = useI18n(); const game = useGame(); const config = useSummonConfig();
  const rule = activeBannerRule(config.modes[mode]); const pool = availableSummonHeroes(rule, currentSummonHeroes());
  const featured = pool.find(hero => hero.id === rule.featuredHeroId);
  const heroes = pool.filter(hero => rule.odds[hero.rarity] > 0 || GUARANTEE_RARITIES.some(rarity => rule.pity[rarity] > 0));
  const chance = (value: number) => `${new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(value)}%`;
  const pity = game.summonPity?.[mode];
  return <Dialog.Root open={open} onOpenChange={onOpenChange}><Dialog.Portal>
    <Dialog.Overlay className="summon-odds-overlay" />
    <Dialog.Content className="summon-odds-dialog" aria-describedby={undefined}>
      <header><Dialog.Title>{t(`summon.${mode === "friendship" ? "friend" : mode}`)}</Dialog.Title><Dialog.Close asChild><Button variant="ghost" size="icon" aria-label={t("pf.close")}><X /></Button></Dialog.Close></header>
      <div className="summon-odds-scroll">
        <section><h3><Info />{t("summon.odds_title")}</h3><div className="summon-odds-rarities">{SUMMON_RARITIES.map(rarity => <p key={rarity} data-rarity={rarity}><b>{rarity.toUpperCase()}</b><strong>{chance(rule.odds[rarity])}</strong></p>)}</div></section>
        {featured && <section className="summon-odds-featured"><img src={featured.portrait_image ?? featured.portraitAsset} alt="" /><div><span>UP · {chance(rule.featuredChance)}</span><h3>{featured.name}</h3><p>{t("summon.odds_up", { chance: chance(individualHeroChance(rule, featured, pool)) })}</p></div></section>}
        <section><h3>{t("summon.odds_pity")}</h3>{GUARANTEE_RARITIES.some(rarity => rule.pity[rarity] > 0) ? GUARANTEE_RARITIES.filter(rarity => rule.pity[rarity] > 0).map(rarity => {
          const threshold = rule.pity[rarity]; const current = Math.min(threshold, pity?.[rarity] ?? 0);
          return <div className="summon-odds-pity" key={rarity}><p><b>{rarity.toUpperCase()}{rarity !== "lr" ? "+" : ""}</b><span>{current}/{threshold}</span></p><div role="progressbar" aria-valuemin={0} aria-valuemax={threshold} aria-valuenow={current}><i style={{ width: `${current / threshold * 100}%` }} /></div><small>{t("summon.odds_remaining", { n: Math.max(0, threshold - (pity?.[rarity] ?? 0)) })}</small></div>;
        }) : <p className="summon-odds-note">{t("summon.odds_no_pity")}</p>}</section>
        <section><h3>{t("summon.odds_heroes")}</h3><div className="summon-odds-heroes">{heroes.map(hero => <article key={hero.id} data-rarity={hero.rarity}><img src={hero.portrait_image ?? hero.portraitAsset} alt={hero.name} /><div><b>{hero.name}</b><span>{hero.rarity.toUpperCase()} · {chance(individualHeroChance(rule, hero, pool))}</span></div>{hero.id === rule.featuredHeroId && <strong>UP</strong>}</article>)}</div></section>
        <section className="summon-odds-rules"><h3>{t("summon.odds_rules")}</h3><p>{t("summon.odds_rule_individual")}</p><p>{t("summon.odds_rule_up")}</p><p>{t("summon.odds_rule_pity")}</p><p>{t("summon.odds_rule_server")}</p></section>
      </div>
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}
