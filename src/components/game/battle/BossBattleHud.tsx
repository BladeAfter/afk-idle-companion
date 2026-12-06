import type { CSSProperties } from "react";
import type { BattleEvent, Unit } from "@/game/core/battle";
import { useI18n } from "@/i18n";
import { heroName } from "@/i18n/gameText";
import "./boss-battle.css";

export function BossBattleHud({ boss, hp, phase, events, intro, shield }: { boss: Unit; hp: number; phase: number; events: BattleEvent[]; intro: boolean; shield: number }) {
  const { t, n } = useI18n();
  const profile = boss.hero.bossProfile;
  if (!profile) return null;
  const lastBossAction = events.filter(event => event.attacker === boss.uid && (event.primary !== false || event.kind === "effect")).at(-1);
  const warning = lastBossAction?.effect?.type === "boss-warning";
  const category = t(`boss.category.${profile.category}`);
  return <>
    <section className="boss-battle-hud" aria-label={heroName(boss.hero, t)}>
      <img src={boss.hero.portraitAsset} alt="" />
      <strong>{heroName(boss.hero, t)}</strong>
      <small>{category} · {t("temple.lv")} {n(boss.hero.level)} · {t("boss.phase", { n: phase })}</small>
      <div className="boss-battle-health" role="progressbar" aria-label={t("tower.hp")} aria-valuemin={0} aria-valuemax={boss.maxHp} aria-valuenow={hp} style={{ "--boss-health": Math.max(0, hp / boss.maxHp * 100) } as CSSProperties}><span /></div>
      <div className="boss-battle-status"><span>{n(hp)} / {n(boss.maxHp)}</span><span>{t(`boss.mechanic.${profile.primary}`)}</span><span>{t(`boss.mechanic.${profile.secondary}`)}</span></div>
      {warning && <p className="boss-battle-warning" role="status">{t("boss.warning")}</p>}
      {shield > 0 && <div className="boss-battle-status"><span>{t("boss.mechanic.shield")} · {n(shield)}</span></div>}
    </section>
    {intro && <div className="boss-battle-entry"><p>{category}</p><img src={boss.hero.battleAsset ?? boss.hero.portraitAsset} alt="" /><h2>{heroName(boss.hero, t)}</h2></div>}
  </>;
}
