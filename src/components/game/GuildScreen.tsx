import { useState } from "react";
import { Link } from "@tanstack/react-router";
import scene from "@/assets/landscape/guild-scene.webp.asset.json";
import { actions, battleTeam, useGame } from "@/game/core/store";
import { enemyTeam } from "@/game/core/enemies";
import { compact } from "@/lib/format";
import { GameArt, type GameArtName } from "./GameArt";
import { BattleView, type BattleSetup } from "./BattleView";
import {
  EMBLEM_ART, GuildBossPanel, GuildCreateModal, GuildMembersPanel, GuildMissionsPanel,
  GuildRankingPanel, GuildSearchModal, LANGUAGE_NAMES, tgInitData, useGuild,
} from "./GuildOnline";
import { reportBossHit, reportGuildWar } from "@/lib/guild.functions";

type Spot = "boss" | "missions" | "treasure" | "shop" | "hall" | "donate" | "war" | "overview";
const MENU: { id: Spot; name: string; art: GameArtName }[] = [
  { id: "overview", name: "Visão Geral", art: "home" },
  { id: "hall", name: "Membros", art: "heroes" },
  { id: "boss", name: "Chefe da Guilda", art: "swords" },
  { id: "missions", name: "Missões", art: "campaign" },
  { id: "donate", name: "Doações", art: "diamond" },
  { id: "shop", name: "Loja da Guilda", art: "chest" },
  { id: "war", name: "Guerra de Guildas", art: "formation" },
];
const BUILDINGS: { id: Spot; name: string; x: number; y: number; art: GameArtName }[] = [
  { id: "boss", name: "Chefe da Guilda", x: 26, y: 32, art: "swords" },
  { id: "missions", name: "Missões", x: 63, y: 32, art: "campaign" },
  { id: "treasure", name: "Tesouro", x: 26, y: 54, art: "chest" },
  { id: "shop", name: "Loja da Guilda", x: 65, y: 54, art: "gold" },
  { id: "hall", name: "Salão dos Membros", x: 28, y: 79, art: "heroes" },
  { id: "donate", name: "Doações", x: 64, y: 78, art: "diamond" },
];
const SOON: Partial<Record<Spot, string>> = { treasure: "Tesouro", shop: "Loja da Guilda", donate: "Doações" };
type Fight = { setup: BattleSetup; kind: "war"; id: string } | { setup: BattleSetup; kind: "boss" };

export function GuildScreen() {
  const g = useGame();
  const [active, setActive] = useState<Spot>("overview");
  const ctl = useGuild();
  const [panel, setPanel] = useState<"war" | "boss" | "missions" | "members" | "create" | "search" | null>(null);
  const [battle, setBattle] = useState<Fight | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [entering, setEntering] = useState(false);

  const v = ctl.view;
  const member = !!v?.guild;
  const loading = ctl.online && ctl.loading && !v;

  /** Portal flash that carries the player from the gate into the fortress. */
  const enterFortress = async () => {
    setPanel(null);
    setEntering(true);
    await new Promise((r) => setTimeout(r, 1200));
    setEntering(false);
  };

  const open = (id: Spot) => {
    setActive(id); setNote(null);
    if (id === "war") setPanel("war");
    else if (id === "boss") setPanel("boss");
    else if (id === "missions") setPanel("missions");
    else if (id === "hall") setPanel("members");
    else if (SOON[id]) setNote(`${SOON[id]} chega junto com as guildas entre jogadores.`);
  };
  const seedOf = (id: string) => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 100_000;
  const challenge = (id: string, name: string, points: number) => {
    setPanel(null);
    setBattle({ kind: "war", id, setup: { allies: battleTeam(), enemies: enemyTeam(seedOf(id)), enemyScale: Math.min(2, Math.max(0.7, points / 1200)), seed: seedOf(id) + Date.now() % 1000, title: `Guerra · ${name}` } });
  };
  const fightBoss = () => {
    setPanel(null);
    const day = Number(new Date().toISOString().slice(0, 10).replace(/-/g, ""));
    setBattle({ kind: "boss", setup: { allies: battleTeam(), enemies: enemyTeam(day % 997), enemyScale: 1.8, seed: day + Date.now() % 1000, title: "Chefe da Guilda" } });
  };
  const ended = (win: boolean, dmg: number) => {
    const b = battle!; setBattle(null);
    const initData = tgInitData();
    if (b.kind === "war") {
      actions.guildBattle(win, b.id);
      void ctl.run(async () => { const nv = await reportGuildWar({ data: { initData, opponentId: b.id, win } }); actions.guildProgress("war", win); return nv; });
      setNote(win ? "Vitória! +30 pontos para sua guilda." : "Derrota — fortaleça sua equipe.");
    } else {
      const damage = Math.round(Math.min(50_000_000, dmg));
      void ctl.run(async () => { const nv = await reportBossHit({ data: { initData, damage } }); actions.guildProgress("boss", true, damage); return nv; });
      setNote(`Você causou ${damage.toLocaleString("pt-BR")} de dano no Chefe!`);
    }
  };

  const shell = (children: React.ReactNode, label: string) => (
    <div className="reference-viewport">
      <main className={`reference-stage tw gd${entering ? " is-entering" : ""}`} aria-label={label}>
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
        {children}
        {entering && (
          <div className="gd-enter" aria-hidden>
            <span className="gd-enter-ring" /><span className="gd-enter-ring is-2" /><span className="gd-enter-flash" />
            <p>Entrando na fortaleza…</p>
          </div>
        )}
      </main>
    </div>
  );

  // 1. Verifying membership on the server — no internal content yet.
  if (loading) return shell(
    <div className="gd-loading" role="status"><span className="gd-loading-ring" aria-hidden /><p>Verificando sua guilda…</p></div>,
    "Verificando guilda",
  );

  // 2. No guild: castle gate with the two ways in, nothing else.
  if (!member) return shell(
    <>
      <section className="gd-gate" aria-label="Entrada da guilda">
        <img src={EMBLEM_ART["lion"]} alt="" className="gd-gate-crest" />
        <h2>Guilda dos Heróis</h2>
        <p>Reúna outros heróis, enfrente o Chefe da Guilda e dispute a Guerra de Guildas pelo topo do ranking.</p>
        <div className="gd-gate-actions">
          <button className="gd-big is-gold" onClick={() => { setNote(null); setPanel("create"); }}>Criar Guilda</button>
          <button className="gd-big is-blue" onClick={() => { setNote(null); setPanel("search"); }}>Buscar Guilda</button>
        </div>
        {note && <p className="gd-gate-note">{note}</p>}
        {ctl.error && <p className="gd-gate-note is-error">{ctl.error}</p>}
        {!ctl.online && <p className="gd-gate-note">Abra o jogo pelo Telegram para jogar com guildas reais.</p>}
      </section>
      {panel === "create" && <GuildCreateModal ctl={ctl} onClose={() => setPanel(null)} onCreated={enterFortress} />}
      {panel === "search" && <GuildSearchModal ctl={ctl} onClose={() => setPanel(null)} onJoined={enterFortress} />}
    </>,
    "Entrada da guilda",
  );

  // 3. Member: the interactive fortress.
  const guild = v!.guild!;
  return shell(
    <>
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
        <div className="gd-head">
          <img src={EMBLEM_ART[guild.emblem] ?? EMBLEM_ART["lion"]} alt="" className="gd-crest-img" />
          <div>
            <h2>{guild.name}</h2>
            <p>Nível {guild.level} · {guild.members}/30 membros</p>
            {guild.description && <span className="gd-desc">{guild.description}</span>}
          </div>
        </div>
        <div className="gd-stats">
          <p><GameArt name="diamond" />Experiência:<b>{compact(guild.xp)} XP</b></p>
          <p><GameArt name="swords" />Poder total:<b>{compact(guild.power)}</b></p>
          <p><GameArt name="formation" />Pontos:<b>{guild.points.toLocaleString("pt-BR")}</b></p>
          <p><GameArt name="heroes" />Idioma:<b>{LANGUAGE_NAMES[guild.language] ?? guild.language}</b></p>
          <p><GameArt name="lock" />Vitórias / Derrotas:<b>{guild.wins}V / {guild.losses}D</b></p>
        </div>
        <div className="gd-notice">
          <strong>Aviso da Guilda</strong>
          <p>{note ?? (ctl.online ? `Hoje: ${v!.me.hitsLeft} ataques ao Chefe e ${v!.me.warsLeft} guerras disponíveis.` : "Abra pelo Telegram para jogar com guildas reais.")}</p>
        </div>
        <div className="gd-actions">
          <button onClick={() => setPanel("members")}><span className="gd-ring">+</span>Membros</button>
          <button onClick={() => setPanel("war")}><span className="gd-ring">⚔</span>Guerras</button>
          <button onClick={() => setPanel("missions")}><span className="gd-ring">✉</span>Missões</button>
        </div>
      </section>

      {panel === "war" && <GuildRankingPanel ctl={ctl} onClose={() => setPanel(null)} onChallenge={challenge} />}
      {panel === "boss" && <GuildBossPanel ctl={ctl} onClose={() => setPanel(null)} onFight={fightBoss} />}
      {panel === "members" && <GuildMembersPanel ctl={ctl} onClose={() => setPanel(null)} />}
      {panel === "missions" && <GuildMissionsPanel onClose={() => setPanel(null)} />}
      {battle && <BattleView setup={battle.setup} onEnd={(win, sum) => ended(win, sum.allyDamage)} />}
    </>,
    "Fortaleza da guilda",
  );
}
