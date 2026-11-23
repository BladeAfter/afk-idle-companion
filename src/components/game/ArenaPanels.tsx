import { useState } from "react";
import { ALL_HEROES, heroById, power } from "@/game/heroes";
import { loadFormation } from "@/game/heroes/formation";
import { scaledHero, useGame } from "@/game/core/store";
import { arenaLeague, arenaReward, arenaWinRate, type ArenaView } from "@/game/core/arena";
import { compact } from "@/lib/format";
import { GameArt } from "./GameArt";
import { HeroStars } from "./HeroStars";

export type ArenaPanel = "ranking" | "rewards" | "history" | "defense" | "shop" | "help";

const TITLE: Record<ArenaPanel, string> = {
  ranking: "Ranking da Temporada",
  rewards: "Recompensas de Batalha",
  history: "Histórico de Batalhas",
  defense: "Formação de Defesa",
  shop: "Loja da Arena",
  help: "Como funciona a Arena",
};

export function ArenaModal({ panel, view, online, busy, error, onClose, onSaveDefense }: {
  panel: ArenaPanel;
  view: ArenaView | null;
  online: boolean;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSaveDefense: (ids: string[]) => void;
}) {
  return (
    <div className="arn-modal" role="dialog" aria-modal="true" aria-label={TITLE[panel]} onClick={onClose}>
      <section className={`arn-modal-card is-${panel}`} onClick={(event) => event.stopPropagation()}>
        <header><h2>{TITLE[panel]}</h2><button onClick={onClose} aria-label="Fechar">×</button></header>
        {!online && panel !== "help" && panel !== "rewards" && panel !== "shop" ? (
          <p className="arn-empty">Abra o jogo pelo Telegram para usar os recursos online da Arena.</p>
        ) : panel === "defense" ? (
          <DefenseEditor view={view} busy={busy} error={error} onSave={onSaveDefense} />
        ) : (
          <div className="arn-modal-scroll">
            {panel === "ranking" && <Ranking view={view} />}
            {panel === "history" && <History view={view} />}
            {panel === "rewards" && <Rewards />}
            {panel === "shop" && <p className="arn-empty">Ainda não há ofertas aprovadas para a Loja da Arena. Nenhuma compra ou moeda nova foi criada.</p>}
            {panel === "help" && (
              <div className="arn-help">
                <p>Desafie a defesa salva de outro jogador. Seus heróis lutam automaticamente e o servidor calcula o resultado antes da animação.</p>
                <p>Use <b>Defesa</b> para escolher os cinco heróis que representam você quando outro jogador desafia sua equipe.</p>
                <p>Vitória: <b>+25 pontos e 20.000 de ouro</b>. Derrota: <b>−15 pontos e 2.000 de ouro</b>.</p>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function Ranking({ view }: { view: ArenaView | null }) {
  if (!view?.ranking.length) return <p className="arn-empty">O ranking será formado pelos jogadores reais.</p>;
  return <div className="arn-ranking">{view.ranking.map((row) => (
    <article key={row.id} className={row.id === view.me.id ? "is-me" : ""}>
      <strong>{row.rank}º</strong>
      <ArenaAvatar heroId={row.avatarHero} name={row.name} />
      <div><b>{row.name}</b><small>{arenaLeague(row.rating)} · {row.wins}V / {row.losses}D</small></div>
      <span>{row.rating.toLocaleString("pt-BR")} pts</span>
    </article>
  ))}</div>;
}

function History({ view }: { view: ArenaView | null }) {
  if (!view?.history.length) return <p className="arn-empty">Nenhuma batalha registrada ainda. Desafie um jogador para começar.</p>;
  return <div className="arn-history">{view.history.map((row) => (
    <article key={row.id}>
      <span className={row.win ? "is-win" : "is-loss"}>{row.win ? "VITÓRIA" : "DERROTA"}</span>
      <div><b>{row.opponentName}</b><small>{row.attacking ? "Ataque" : "Defesa"} · {new Date(row.at).toLocaleString("pt-BR")}</small></div>
      <strong>{row.ratingDelta > 0 ? "+" : ""}{row.ratingDelta} pts</strong>
    </article>
  ))}</div>;
}

function Rewards() {
  const win = arenaReward(true);
  const loss = arenaReward(false);
  return <div className="arn-reward-grid">
    <article><GameArt name="swords" /><h3>Vitória</h3><p>+{win.points} pontos</p><span><GameArt name="gold" />{win.gold.toLocaleString("pt-BR")}</span></article>
    <article><GameArt name="formation" /><h3>Derrota</h3><p>{loss.points} pontos</p><span><GameArt name="gold" />{loss.gold.toLocaleString("pt-BR")}</span></article>
    <p>A pontuação da defesa também muda quando outro jogador enfrenta sua equipe. As recompensas são creditadas junto com o registro da batalha.</p>
  </div>;
}

function DefenseEditor({ view, busy, error, onSave }: { view: ArenaView | null; busy: boolean; error: string | null; onSave: (ids: string[]) => void }) {
  const g = useGame();
  const [selected, setSelected] = useState<string[]>(() => {
    const saved = view?.me.defense.map((hero) => hero.id).filter(Boolean) ?? [];
    if (saved.length) return saved;
    return loadFormation().filter((id): id is string => !!id).slice(0, 5);
  });
  const toggle = (id: string) => setSelected((current) => current.includes(id)
    ? current.filter((heroId) => heroId !== id)
    : current.length < 5 ? [...current, id] : current);
  const roster = [...ALL_HEROES].sort((a, b) => power(scaledHero(b)) - power(scaledHero(a)));
  return <>
    <p className="arn-defense-note">Esta é a equipe que outros jogadores enfrentarão. Toque nos heróis para montar até cinco posições.</p>
    <div className="arn-defense-slots">{Array.from({ length: 5 }, (_, index) => {
      const id = selected[index];
      const hero = id ? heroById(id) : undefined;
      return <button key={index} onClick={() => id && toggle(id)} aria-label={hero ? `Remover ${hero.name}` : `Espaço de defesa ${index + 1}`}>
        {hero ? <><img src={hero.portraitAsset} alt={hero.name} /><span>{index < 2 ? "Frente" : "Fundo"}</span></> : <b>{index + 1}</b>}
      </button>;
    })}</div>
    <div className="arn-defense-roster">{roster.map((hero) => {
      const active = selected.includes(hero.id);
      return <button key={hero.id} className={active ? "is-active" : ""} onClick={() => toggle(hero.id)} aria-pressed={active} aria-label={hero.name}>
        <img src={hero.portraitAsset} alt="" />
        <HeroStars baseStars={hero.stars} ascension={g.starAscend[hero.id] ?? 0} />
        <span>Lv.{g.heroLevels[hero.id] ?? 1}</span>
      </button>;
    })}</div>
    {error && <p className="arn-error">{error}</p>}
    <button className="arn-save" disabled={busy || !selected.length} onClick={() => onSave(selected)}>{busy ? "Salvando…" : `Salvar defesa · ${selected.length}/5`}</button>
  </>;
}

export function ArenaAvatar({ heroId, name }: { heroId: string; name: string }) {
  const hero = heroById(heroId) ?? ALL_HEROES[0]!;
  return <span className="arn-avatar"><img src={hero.portraitAsset} alt={name} /></span>;
}

export function PlayerStats({ view }: { view: ArenaView }) {
  return <div className="arn-player-stats">
    <p><span>Liga</span><b>{arenaLeague(view.me.rating)}</b></p>
    <p><span>Pontuação</span><b>{view.me.rating.toLocaleString("pt-BR")}</b></p>
    <p><span>Ranking</span><b>{view.me.rank ? `#${view.me.rank}` : "—"}</b></p>
    <p><span>Poder defensivo</span><b>{compact(view.me.defensePower)}</b></p>
    <div><span>Vitórias <b>{view.me.wins}</b></span><span>Derrotas <b>{view.me.losses}</b></span></div>
    <small>Taxa de vitórias: {arenaWinRate(view.me.wins, view.me.losses)}%</small>
  </div>;
}
