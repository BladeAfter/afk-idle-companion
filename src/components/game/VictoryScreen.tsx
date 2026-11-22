import title from "@/assets/ui/victory-title.webp";
import { compact } from "@/lib/format";
import { GameArt } from "./GameArt";

type Rewards = { gold: number; exp: number; diamonds: number };

/** Tela de vitória: título dourado, faixa vermelha com recompensas e botão Ok. */
export function VictoryScreen({ stage, rewards, damage, onClose }: { stage: string; rewards?: Rewards | undefined; damage: number; onClose: () => void }) {
  const items = rewards ? [
    { art: "gold" as const, value: rewards.gold, label: "ouro" },
    { art: "exp" as const, value: rewards.exp, label: "EXP" },
    { art: "diamond" as const, value: rewards.diamonds, label: "diamantes" },
  ] : [];
  return (
    <div className="victory-screen" role="dialog" aria-label="Vitória">
      <p className="victory-stage">Fase {stage}</p>
      <div className="victory-confetti" aria-hidden>{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 8) * 0.35}s` }} />)}</div>
      <div className="victory-band">
        <img src={title} alt="Vitória" className="victory-title" width={900} height={450} />
        <div className="victory-rewards">
          {items.map((it) => <div key={it.art} className="victory-tile" aria-label={`${it.value} ${it.label}`}><GameArt name={it.art} /><b>{compact(it.value)}</b></div>)}
        </div>
        <p className="victory-damage">Dano da equipe · {compact(damage)}</p>
      </div>
      <button type="button" onClick={onClose} className="victory-ok">Ok</button>
    </div>
  );
}
