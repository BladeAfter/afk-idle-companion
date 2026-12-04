import { useState } from "react";
import { Link } from "@tanstack/react-router";
import scene from "@/assets/landscape/guild-scene.webp.asset.json";
import { actions, battleTeam, replaceGame, useGame } from "@/game/core/store";
import { enemyTeam } from "@/game/core/enemies";
import { compact } from "@/lib/format";
import { GameArt, type GameArtName } from "./GameArt";
import { BattleView, type BattleSetup } from "./BattleView";
import {
  EMBLEM_ART, GuildBossPanel, GuildCreateModal, GuildMembersPanel, GuildMissionsPanel,
  GuildRankingPanel, GuildSearchModal, LANGUAGE_NAMES, tgInitData, useGuild,
} from "./GuildOnline";
import { useI18n } from "@/i18n";
import { reportBossHit, reportGuildWar } from "@/lib/guild.functions";

type Spot = "boss" | "missions" | "treasure" | "shop" | "hall" | "donate" | "war" | "overview";
const MENU: { id: Spot; name: string; art: GameArtName }[] = [
  { id: "overview", name: "guild.overview", art: "home" },
  { id: "hall", name: "guild.members", art: "heroes" },
  { id: "boss", name: "guild.boss", art: "swords" },
  { id: "missions", name: "guild.missions", art: "campaign" },
  { id: "donate", name: "guild.donations", art: "diamond" },
  { id: "shop", name: "guild.shop", art: "chest" },
  { id: "war", name: "guild.war", art: "formation" },
];
const BUILDINGS: { id: Spot; name: string; x: number; y: number; art: GameArtName }[] = [
  { id: "boss", name: "guild.boss", x: 26, y: 32, art: "swords" },
  { id: "missions", name: "guild.missions", x: 63, y: 32, art: "campaign" },
  { id: "treasure", name: "guild.treasure", x: 26, y: 54, art: "chest" },
  { id: "shop", name: "guild.shop", x: 65, y: 54, art: "gold" },
  { id: "hall", name: "guild.hall", x: 28, y: 79, art: "heroes" },
  { id: "donate", name: "guild.donations", x: 64, y: 78, art: "diamond" },
];
const SOON: Partial<Record<Spot, string>> = { treasure: "guild.treasure", shop: "guild.shop", donate: "guild.donations" };
type Fight = { setup: BattleSetup; kind: "war"; id: string } | { setup: BattleSetup; kind: "boss" };

export function GuildScreen() {
  const g = useGame();
  const { t, n } = useI18n();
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
    else if (SOON[id]) setNote(t("guild.soon_note", { name: t(SOON[id]!) }));
  };
  const seedOf = (id: string) => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 100_000;
  const challenge = (id: string, name: string, points: number) => {
    setPanel(null);
    setBattle({ kind: "war", id, setup: { allies: battleTeam(), enemies: enemyTeam(seedOf(id)), enemyScale: Math.min(2, Math.max(0.7, points / 1200)), seed: seedOf(id) + Date.now() % 1000, title: t("guild.war_title", { name }) } });
  };
  const fightBoss = () => {
    setPanel(null);
    const day = Number(new Date().toISOString().slice(0, 10).replace(/-/g, ""));
    setBattle({ kind: "boss", setup: { allies: battleTeam(), enemies: enemyTeam(day % 997), enemyScale: 1.8, seed: day + Date.now() % 1000, title: t("guild.boss") } });
  };
  const ended = (win: boolean, dmg: number) => {
    const b = battle!; setBattle(null);
    const initData = tgInitData();
    if (b.kind === "war") {
      if (!initData) {
        actions.guildBattle(win, b.id);
        actions.guildProgress("war", win);
      } else {
        void ctl.run(async () => {
          const nv = await reportGuildWar({ data: { initData, opponentId: b.id, win } });
          if (nv.save) replaceGame(JSON.parse(nv.save) as Record<string, unknown>);
          else actions.guildProgress("war", win);
          return nv;
        });
      }
      setNote(win ? t("guild.win_note") : t("guild.loss_note"));
    } else {
      const damage = Math.round(Math.min(50_000_000, dmg));
      if (!initData) {
        actions.guildProgress("boss", true, damage);
      } else {
        void ctl.run(async () => {
          const nv = await reportBossHit({ data: { initData, damage } });
          if (nv.save) replaceGame(JSON.parse(nv.save) as Record<string, unknown>);
          else actions.guildProgress("boss", true, damage);
          return nv;
        });
      }
      setNote(t("guild.boss_damage_note", { damage }));
    }
  };

  const shell = (children: React.ReactNode, label: string) => (
    <div className="reference-viewport">
      <main className={`reference-stage tw gd${entering ? " is-entering" : ""}`} aria-label={label}>
        <img src={scene.url} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        <div className="gd-portal" aria-hidden />
        <div className="tw-sparks gd-sparks" aria-hidden>{Array.from({ length: 14 }).map((_, i) => <i key={i} style={{ left: `${24 + ((i * 29) % 40)}%`, animationDelay: `${(i * 0.6) % 6}s` }} />)}</div>
        <header className="tw-top">
          <Link to="/" className="tw-round tw-art-button" aria-label={t("common.back")}><GameArt name="back" /></Link>
          <img src={EMBLEM_ART["lion"]} alt="" className="gd-crest" />
          <h1>{t("guild.title")}</h1>
          <button className="tw-round is-small tw-art-button" aria-label={t("common.help")} onClick={() => setNote(t("guild.help_note"))}><GameArt name="help" /></button>
        </header>
        <div className="tw-res">
          <span><GameArt name="gold" />{n(g.gold)}<b>+</b></span>
          <span><GameArt name="diamond" />{n(g.diamonds)}<b>+</b></span>
          <Link to="/" className="tw-round" aria-label={t("nav.home")}><GameArt name="home" /></Link>
        </div>
        {children}
        {entering && (
          <div className="gd-enter" aria-hidden>
            <span className="gd-enter-ring" /><span className="gd-enter-ring is-2" /><span className="gd-enter-flash" />
            <p>{t("guild.entering")}</p>
          </div>
        )}
      </main>
    </div>
  );

  // 1. Verifying membership on the server — no internal content yet.
  if (loading) return shell(
    <div className="gd-loading" role="status"><span className="gd-loading-ring" aria-hidden /><p>{t("guild.verifying")}</p></div>,
    t("guild.verifying_label"),
  );

  // 2. No guild: castle gate with the two ways in, nothing else.
  if (!member) return shell(
    <>
      <section className="gd-gate" aria-label={t("guild.gate")}>
        <img src={EMBLEM_ART["lion"]} alt="" className="gd-gate-crest" />
        <h2>{t("guild.gate_title")}</h2>
        <p>{t("guild.gate_text")}</p>
        <div className="gd-gate-actions">
          <button className="gd-big is-gold" onClick={() => { setNote(null); setPanel("create"); }}>{t("guild.create")}</button>
          <button className="gd-big is-blue" onClick={() => { setNote(null); setPanel("search"); }}>{t("guild.search")}</button>
        </div>
        {note && <p className="gd-gate-note">{note}</p>}
        {ctl.error && <p className="gd-gate-note is-error">{ctl.error}</p>}
        {!ctl.online && <p className="gd-gate-note">{t("guild.offline_short")}</p>}
      </section>
      {panel === "create" && <GuildCreateModal ctl={ctl} onClose={() => setPanel(null)} onCreated={enterFortress} />}
      {panel === "search" && <GuildSearchModal ctl={ctl} onClose={() => setPanel(null)} onJoined={enterFortress} />}
    </>,
    t("guild.gate"),
  );

  // 3. Member: the interactive fortress.
  const guild = v!.guild!;
  return shell(
    <>
      <nav className="tw-menu gd-menu" aria-label={t("guild.menu")}>
        {MENU.map((m) => (
          <button key={m.id} className={active === m.id ? "is-active" : ""} onClick={() => open(m.id)}>
            <GameArt name={m.art} className="gd-menu-art" /><span>{t(m.name)}</span>
          </button>
        ))}
      </nav>

      {BUILDINGS.map((b) => (
        <button key={b.id} className="gd-plate" style={{ left: `${b.x}%`, top: `${b.y}%` }} onClick={() => open(b.id)}>
          <GameArt name={b.art} />{t(b.name)}
        </button>
      ))}

      <section className="tw-panel gd-panel" aria-label={t("guild.your_guild")}>
        <div className="gd-head">
          <img src={EMBLEM_ART[guild.emblem] ?? EMBLEM_ART["lion"]} alt="" className="gd-crest-img" />
          <div>
            <h2>{guild.name}</h2>
            <p>{t("guild.level_members", { level: guild.level, members: guild.members })}</p>
            {guild.description && <span className="gd-desc">{guild.description}</span>}
          </div>
        </div>
        <div className="gd-stats">
          <p><GameArt name="diamond" />{t("guild.xp")}<b>{compact(guild.xp)} XP</b></p>
          <p><GameArt name="swords" />{t("guild.total_power")}<b>{compact(guild.power)}</b></p>
          <p><GameArt name="formation" />{t("guild.points")}:<b>{n(guild.points)}</b></p>
          <p><GameArt name="heroes" />{t("guild.language")}:<b>{LANGUAGE_NAMES[guild.language] ?? guild.language}</b></p>
          <p><GameArt name="lock" />{t("guild.wins_losses")}<b>{t("arena.wl", { w: guild.wins, l: guild.losses })}</b></p>
        </div>
        <div className="gd-notice">
          <strong>{t("guild.notice")}</strong>
          <p>{note ?? (ctl.online ? t("guild.today_status", { hits: v!.me.hitsLeft, wars: v!.me.warsLeft }) : t("guild.offline_short"))}</p>
        </div>
        <div className="gd-actions">
          <button onClick={() => setPanel("members")}><span className="gd-ring">+</span>{t("guild.members")}</button>
          <button onClick={() => setPanel("war")}><span className="gd-ring">⚔</span>{t("guild.wars")}</button>
          <button onClick={() => setPanel("missions")}><span className="gd-ring">✉</span>{t("guild.missions")}</button>
        </div>
      </section>

      {panel === "war" && <GuildRankingPanel ctl={ctl} onClose={() => setPanel(null)} onChallenge={challenge} />}
      {panel === "boss" && <GuildBossPanel ctl={ctl} onClose={() => setPanel(null)} onFight={fightBoss} />}
      {panel === "members" && <GuildMembersPanel ctl={ctl} onClose={() => setPanel(null)} />}
      {panel === "missions" && <GuildMissionsPanel onClose={() => setPanel(null)} />}
      {battle && <BattleView setup={battle.setup} onEnd={(win, sum) => ended(win, sum.allyDamage)} />}
    </>,
    t("guild.fortress"),
  );
}
