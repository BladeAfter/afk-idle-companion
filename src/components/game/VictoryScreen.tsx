import { compact } from "@/lib/format";
import { GameArt } from "./GameArt";
import { useI18n } from "@/i18n";

type Rewards = { gold: number; exp: number; diamonds: number };

/** Tela de vitória: título dourado, faixa vermelha com recompensas e botão Ok. */
export function VictoryScreen({ stage, rewards, damage, onClose }: { stage: string; rewards?: Rewards | undefined; damage: number; onClose: () => void }) {
  const { t } = useI18n();
  const items = rewards ? [
    { art: "gold" as const, value: rewards.gold, label: t("victory.gold") },
    { art: "exp" as const, value: rewards.exp, label: "EXP" },
    { art: "diamond" as const, value: rewards.diamonds, label: t("victory.diamonds") },
  ] : [];
  return (
    <div className="victory-screen" role="dialog" aria-label={t("victory.title")}>
      <p className="victory-stage">{t("victory.stage", { stage })}</p>
      <div className="victory-confetti" aria-hidden>{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 8) * 0.35}s` }} />)}</div>
      <div className="victory-band">
        <h2 className="victory-title victory-title-text">{t("victory.title")}</h2>
        <div className="victory-rewards">
          {items.map((it) => <div key={it.art} className="victory-tile" aria-label={`${it.value} ${it.label}`}><GameArt name={it.art} /><b>{compact(it.value)}</b></div>)}
        </div>
        <p className="victory-damage">{t("battle.team_damage_short")} · {compact(damage)}</p>
      </div>
      <button type="button" onClick={onClose} className="victory-ok">{t("victory.ok")}</button>
    </div>
  );
}
