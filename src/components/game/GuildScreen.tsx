import { useState } from "react";
import { Link } from "@tanstack/react-router";
import scene from "@/assets/landscape/guild-scene.webp.asset.json";
import { actions, battleTeam, useGame } from "@/game/core/store";
import { enemyTeam } from "@/game/core/enemies";
import type { GuildOpponent } from "@/game/core/guild";
import { GameArt, type GameArtName } from "./GameArt";
import { BattleView, type BattleSetup } from "./BattleView";
import { GuildWarPanel } from "./GuildWarPanel";
import { MissionsPanel } from "./MissionsPanel";

type Spot = "boss" | "missions" | "treasure" | "shop" | "hall" | "donate" | "ranking" | "overview";
const MENU: { id: Spot; name: string; art: GameArtName }[] = [
  { id: "overview", name: "Visão Geral", art: "home" },
  { id: "hall", name: "Membros", art: "heroes" },
  { id: "boss", name: "Chefe da Guilda", art: "swords" },
  { id: "missions", name: "Missões", art: "campaign" },
  { id: "donate", name: "Doações", art: "diamond" },
  { id: "shop", name: "Loja da Guilda", art: "chest" },
  { id: "ranking", name: "Ranking", art: "formation" },
];
const BUILDINGS: { id: Spot; name: string; x: number; y: number; art: GameArtName }[] = [
  { id: "boss", name: "Chefe da Guilda", x: 26, y: 32, art: "swords" },
  { id: "missions", name: "Missões", x: 63, y: 32, art: "campaign" },
  { id: "treasure", name: "Tesouro", x: 26, y: 54, art: "chest" },
  { id: "shop", name: "Loja da Guilda", x: 65, y: 54, art: "gold" },
  { id: "hall", name: "Salão dos Membros", x: 28, y: 79, art: "heroes" },
  { id: "donate", name: "Doações", x: 64, y: 78, art: "diamond" },
];
const SOON: Partial<Record<Spot, string>> = { treasure: "Tesouro", shop: "Loja da Guilda", hall: "Salão dos Membros", donate: "Doações" };

export function GuildScreen() {
  const g = useGame();
  const [active, setActive] = useState<Spot>("overview");
  const [war, setWar] = useState(false);
  const [missions, setMissions] = useState(false);
  const [battle, setBattle] = useState<{ setup: BattleSetup; id: string } | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const open = (id: Spot) => {
    setActive(id); setNote(null);
    if (id === "boss" || id === "ranking") setWar(true);
    else if (id === "missions") setMissions(true);
    else if (SOON[id]) setNote(`${SOON[id]} chega junto com as guildas entre jogadores.`);
  };
  const challenge = (o: GuildOpponent) => {
    setWar(false);
    setBattle({ id: o.id, setup: { allies: battleTeam(), enemies: enemyTeam(o.seed), enemyScale: o.enemyScale, seed: o.seed + g.guild.wins + g.guild.losses, title: `Guilda · ${o.name}` } });
  };

  return (
    <div className="reference-viewport">
      <main className="reference-stage tw gd" aria-label="Guilda">
        <img src={scene.url} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        <div className="gd-portal" aria-hidden />
        <div className="tw-sparks gd-sparks" aria-hidden>{Array.from({ length: 14 }).map((_, i) => <i key={i} style={{ left: `${24 + ((i * 29) % 40)}%`, animationDelay: `${(i * 0.6) % 6}s` }} />)}</div>

        <header className="tw-top">
          <Link to="/" className="tw-round" aria-label="Voltar"><span className="tw-arrow" aria-hidden /></Link>
          <span className="gd-crest" aria-hidden />
          <h1>Guilda</h1>
          <button className="tw-round is-small" aria-label="Ajuda" onClick={() => setNote("Toque nas construções da fortaleza. O Chefe da Guilda abre a Guerra de Guildas.")}>?</button>
        </header>
        <div className="tw-res">
          <span><GameArt name="gold" />{g.gold.toLocaleString("pt-BR")}<b>+</b></span>
          <span><GameArt name="diamond" />{g.diamonds.toLocaleString("pt-BR")}<b>+</b></span>
          <Link to="/" className="tw-round" aria-label="Home"><GameArt name="home" /></Link>
        </div>

        <nav className="tw-menu gd-menu" aria-label="Menu da guilda">
          {MENU.map((m) => (
            <button key={m.id} className={active === m.id ? "is-active" : ""} onClick={() => open(m.id)}>
              <GameArt name={m.art} className="gd-menu-art" /><span>{m.name}</span>
              {m.id === "missions" && <i className="tw-new" aria-hidden>!</i>}
            </button>
          ))}
        </nav>

        {BUILDINGS.map((b) => (
          <button key={b.id} className="gd-plate" style={{ left: `${b.x}%`, top: `${b.y}%` }} onClick={() => open(b.id)}>
            <GameArt name={b.art} />{b.name}
          </button>
        ))}

        <section className="tw-panel gd-panel" aria-label="Sua guilda">
          <div className="gd-head"><span className="gd-crest is-big" aria-hidden /><div><h2>Sem guilda</h2><p>Guerra de Guildas</p></div></div>
          <div className="gd-stats">
            <p><GameArt name="formation" />Pontos:<b>{g.guild.points.toLocaleString("pt-BR")}</b></p>
            <p><GameArt name="swords" />Vitórias:<b>{g.guild.wins}</b></p>
            <p><GameArt name="lock" />Derrotas:<b>{g.guild.losses}</b></p>
          </div>
          <div className="gd-notice">
            <strong>Aviso da Guilda</strong>
            <p>{note ?? "Você ainda não participa de uma guilda. Enquanto isso, enfrente outras guildas no Chefe da Guilda para subir no ranking."}</p>
          </div>
          <div className="gd-actions">
            <button disabled><span className="gd-ring">+</span>Criar</button>
            <button disabled><span className="gd-ring">⌕</span>Procurar</button>
            <button disabled><span className="gd-ring">✉</span>Pedidos</button>
          </div>
        </section>

        {war && <GuildWarPanel onClose={() => setWar(false)} onChallenge={challenge} />}
        {missions && <MissionsPanel onClose={() => setMissions(false)} />}
        {battle && <BattleView setup={battle.setup} onEnd={(win) => { actions.guildBattle(win, battle.id); setNote(win ? "Vitória contra a guilda rival!" : "Derrota — fortaleça sua equipe."); setBattle(null); }} />}
      </main>
    </div>
  );
}
