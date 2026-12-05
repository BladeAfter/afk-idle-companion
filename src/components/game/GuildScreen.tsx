import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import guildHall from "@/assets/guild/guild-hall.webp";
import { battleTeam, enqueueCloudEconomy, replaceGame } from "@/game/core/store";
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
import type { GuildInfo } from "@/lib/guild.functions";
import { canEditGuildNotice } from "@/game/core/guildEconomy";
import { GuildEconomyPanel, GuildNoticeEditor } from "./GuildActions";

type GuildTab = "overview" | "members" | "boss" | "missions" | "donations" | "shop" | "war";
type Fight = { setup: BattleSetup; kind: "war"; id: string } | { setup: BattleSetup; kind: "boss" };

const MENU: { id: GuildTab; name: string; art: GameArtName }[] = [
  { id: "overview", name: "guild.overview", art: "home" },
  { id: "members", name: "guild.members", art: "heroes" },
  { id: "boss", name: "guild.boss", art: "swords" },
  { id: "missions", name: "guild.missions", art: "campaign" },
  { id: "donations", name: "guild.donations", art: "diamond" },
  { id: "shop", name: "guild.shop", art: "chest" },
  { id: "war", name: "guild.war", art: "formation" },
];

export function GuildScreen() {
  const { t } = useI18n();
  const ctl = useGuild();
  const [active, setActive] = useState<GuildTab>("overview");
  const [modal, setModal] = useState<"create" | "search" | "notice" | null>(null);
  const [battle, setBattle] = useState<Fight | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [entering, setEntering] = useState(false);

  const v = ctl.view;
  const member = !!v?.guild;
  const loading = ctl.online && ctl.loading && !v;

  const enterFortress = async () => {
    setModal(null);
    setEntering(true);
    await new Promise((resolve) => setTimeout(resolve, 900));
    setEntering(false);
  };

  const navigate = (id: GuildTab) => {
    setActive(id);
    setNote(null);
  };
  const seedOf = (id: string) => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 100_000;
  const challenge = (id: string, name: string, points: number) => {
    setBattle({
      kind: "war",
      id,
      setup: {
        allies: battleTeam(),
        enemies: enemyTeam(seedOf(id)),
        enemyScale: Math.min(2, Math.max(0.7, points / 1200)),
        seed: seedOf(id) + Date.now() % 1000,
        title: t("guild.war_title", { name }),
      },
    });
  };
  const fightBoss = () => {
    const day = Number(new Date().toISOString().slice(0, 10).replace(/-/g, ""));
    setBattle({
      kind: "boss",
      setup: {
        allies: battleTeam(),
        enemies: enemyTeam(day % 997),
        enemyScale: 1.8,
        seed: day + Date.now() % 1000,
        title: t("guild.boss"),
      },
    });
  };
  const ended = (win: boolean, damageTotal: number) => {
    const result = battle;
    if (!result) return;
    setBattle(null);
    const initData = tgInitData();
    void ctl.run(() => enqueueCloudEconomy(async () => {
      const damage = Math.round(Math.min(50_000_000, damageTotal));
      const next = result.kind === "war"
        ? await reportGuildWar({ data: { initData, opponentId: result.id, win } })
        : await reportBossHit({ data: { initData, damage } });
      if (next.save) replaceGame(JSON.parse(next.save));
      setNote(result.kind === "war"
        ? t(win ? "guild.win_note" : "guild.loss_note")
        : t("guild.boss_damage_note", { damage }));
      return next;
    }));
  };

  const shell = (children: ReactNode, label: string) => (
    <div className="reference-viewport">
      <main className={"reference-stage tw gd gd-premium" + (entering ? " is-entering" : "")} aria-label={label}>
        <img src={guildHall} alt="" aria-hidden className="gd-background" />
        <div className="gd-atmosphere" aria-hidden />
        <div className="gd-sparks" aria-hidden>
          {Array.from({ length: 12 }).map((_, i) => (
            <i key={i} style={{ left: (8 + ((i * 29) % 84)) + "%", animationDelay: ((i * 0.57) % 6) + "s" }} />
          ))}
        </div>
        <header className="gd-topbar">
          <Link to="/" className="gd-back" aria-label={t("common.back")}><GameArt name="back" /></Link>
          <div className="gd-brand">
            <span>{t("guild.your_guild")}</span>
            <h1>{t("guild.title")}</h1>
          </div>
          <button className="gd-help" aria-label={t("common.help")} onClick={() => setNote(t("guild.help_note"))}><GameArt name="help" /></button>
        </header>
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

  if (loading) return shell(
    <div className="gd-loading" role="status"><span className="gd-loading-ring" aria-hidden /><p>{t("guild.verifying")}</p></div>,
    t("guild.verifying_label"),
  );

  if (!member || !v?.guild) return shell(
    <>
      <section className="gd-gate" aria-label={t("guild.gate")}>
        <div className="gd-gate-crest"><img src={EMBLEM_ART["lion"]} alt="" /></div>
        <p className="gd-eyebrow">{t("guild.title")}</p>
        <h2>{t("guild.gate_title")}</h2>
        <p className="gd-gate-copy">{t("guild.gate_text")}</p>
        <div className="gd-gate-actions">
          <button className="gd-primary" onClick={() => { setNote(null); setModal("create"); }}><GameArt name="heroes" />{t("guild.create")}</button>
          <button className="gd-secondary" onClick={() => { setNote(null); setModal("search"); }}><GameArt name="home" />{t("guild.search")}</button>
        </div>
        {note && <p className="gd-gate-note" role="status">{note}</p>}
        {ctl.error && <p className="gd-gate-note is-error" role="alert">{ctl.error}</p>}
        {!ctl.online && <p className="gd-gate-note">{t("guild.offline_short")}</p>}
      </section>
      {modal === "create" && <GuildCreateModal ctl={ctl} onClose={() => setModal(null)} onCreated={enterFortress} />}
      {modal === "search" && <GuildSearchModal ctl={ctl} onClose={() => setModal(null)} onJoined={enterFortress} />}
    </>,
    t("guild.gate"),
  );

  const guild = v.guild;
  return shell(
    <div className="gd-layout">
      <nav className="gd-tabs" aria-label={t("guild.menu")}>
        {MENU.map((item) => (
          <button
            key={item.id}
            type="button"
            className={active === item.id ? "is-active" : ""}
            aria-current={active === item.id ? "page" : undefined}
            onClick={() => navigate(item.id)}
          >
            <GameArt name={item.art} />
            <span>{t(item.name)}</span>
          </button>
        ))}
      </nav>

      {note && <p className="gd-flash" role="status">{note}</p>}
      <div className="gd-view" key={active}>
        {active === "overview" && (
          <GuildOverview guild={guild} today={t("guild.today_status", { hits: v.me.hitsLeft, wars: v.me.warsLeft })}
            onEdit={canEditGuildNotice(v.me.role) ? () => setModal("notice") : undefined} onNavigate={navigate} t={t} />
        )}
        {active === "members" && <GuildMembersPanel ctl={ctl} onClose={() => navigate("overview")} />}
        {active === "boss" && <GuildBossPanel ctl={ctl} onClose={() => navigate("overview")} onFight={fightBoss} />}
        {active === "missions" && <GuildMissionsPanel onClose={() => navigate("overview")} />}
        {active === "war" && <GuildRankingPanel ctl={ctl} onClose={() => navigate("overview")} onChallenge={challenge} />}
        {active === "donations" && <GuildEconomyPanel kind="donation" guildId={guild.id} ctl={ctl} onBack={() => navigate("overview")} />}
        {active === "shop" && <GuildEconomyPanel kind="purchase" guildId={guild.id} ctl={ctl} onBack={() => navigate("overview")} />}
      </div>

      {modal === "notice" && canEditGuildNotice(v.me.role) && <GuildNoticeEditor guildId={guild.id} value={guild.description} ctl={ctl} onClose={() => setModal(null)} />}
      {battle && <BattleView setup={battle.setup} onEnd={(win, summary) => ended(win, summary.allyDamage)} />}
    </div>,
    t("guild.fortress"),
  );
}

function GuildOverview({ guild, today, onEdit, onNavigate, t }: {
  guild: GuildInfo;
  today: string;
  onEdit: (() => void) | undefined;
  onNavigate: (tab: GuildTab) => void;
  t: ReturnType<typeof useI18n>["t"];
}) {
  const xpInLevel = guild.xp % 1000;
  const stats: { name: string; value: string; art: GameArtName; wide?: boolean }[] = [
    { name: "guild.xp", value: compact(guild.xp) + " XP", art: "diamond" },
    { name: "guild.total_power", value: compact(guild.power), art: "swords" },
    { name: "guild.points", value: compact(guild.points), art: "formation" },
    { name: "guild.language", value: LANGUAGE_NAMES[guild.language] ?? guild.language, art: "home" },
    { name: "guild.wins_losses", value: t("arena.wl", { w: guild.wins, l: guild.losses }), art: "heroes", wide: true },
  ];
  const quick: { id: GuildTab; name: string; art: GameArtName }[] = [
    { id: "members", name: "guild.members", art: "heroes" },
    { id: "war", name: "guild.wars", art: "formation" },
    { id: "missions", name: "guild.missions", art: "campaign" },
  ];
  return (
    <section className="gd-sheet gd-overview" aria-label={t("guild.your_guild")}>
      <header className="gd-overview-hero">
        <div className="gd-emblem-frame"><img src={EMBLEM_ART[guild.emblem] ?? EMBLEM_ART["lion"]} alt={t("guild.emblem." + guild.emblem)} /></div>
        <div className="gd-overview-copy">
          <p className="gd-eyebrow">{t("guild.your_guild")}</p>
          <h2>{guild.name}</h2>
          <div className="gd-guild-meta">
            <span>{t("guild.level_members", { level: guild.level, members: guild.members })}</span>
            <b>{guild.members}/30</b>
          </div>
        </div>
      </header>
      <div className="gd-xp-track" aria-label={compact(xpInLevel) + "/1K XP"}>
        <i style={{ width: (xpInLevel / 10) + "%" }} />
      </div>
      <div className="gd-stats-grid">
        {stats.map((stat) => (
          <div className={"gd-stat" + (stat.wide ? " is-wide" : "")} key={stat.name}>
            <GameArt name={stat.art} />
            <span>{t(stat.name)}</span>
            <b>{stat.value}</b>
          </div>
        ))}
      </div>
      <section className="gd-notice">
        <div className="gd-notice-title">
          <span className="gd-notice-dot" /><h3>{t("guild.notice")}</h3>
          {onEdit && <button type="button" className="gd-action gd-action-secondary gd-notice-edit" onClick={onEdit}>{t("guild.edit_notice")}</button>}
        </div>
        <p className="gd-notice-copy">{guild.description || t("guild.notice_empty")}</p>
        <p className="gd-notice-today">{today}</p>
      </section>
      <div className="gd-shortcuts" aria-label={t("guild.wars")}>
        {quick.map((item) => (
          <button key={item.id} type="button" onClick={() => onNavigate(item.id)}>
            <span><GameArt name={item.art} /></span><b>{t(item.name)}</b>
          </button>
        ))}
      </div>
    </section>
  );
}
