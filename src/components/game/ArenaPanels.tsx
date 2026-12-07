import { useI18n as useInterfaceLanguage } from "@/i18n";
import { useState } from "react";
import { ALL_HEROES, heroById, power } from "@/game/heroes";
import { loadFormation } from "@/game/heroes/formation";
import { scaledHero, useGame } from "@/game/core/store";
import { arenaLeague, arenaReward, arenaWinRate, type ArenaView } from "@/game/core/arena";
import { ownedHeroes } from "@/game/core/heroOwnership";
import { compact } from "@/lib/format";
import { GameArt } from "./GameArt";
import { HeroStars } from "./HeroStars";
import { PlayerAvatar } from "./PlayerAvatar";
import { VipBadge } from "./VipBadge";
import { useI18n } from "@/i18n";

export type ArenaPanel = "ranking" | "rewards" | "history" | "defense" | "shop" | "help";

const TITLE = (panel: ArenaPanel) => `arena.panel.${panel}`;

export function ArenaModal({ panel, view, online, busy, error, onClose, onSaveDefense }: {
  panel: ArenaPanel;
  view: ArenaView | null;
  online: boolean;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSaveDefense: (ids: string[]) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="arn-modal" role="dialog" aria-modal="true" aria-label={t(TITLE(panel))} onClick={onClose}>
      <section className={`arn-modal-card is-${panel}`} onClick={(event) => event.stopPropagation()}>
        <header><h2>{t(TITLE(panel))}</h2><button onClick={onClose} aria-label={t("common.close")}>×</button></header>
        {!online && panel !== "help" && panel !== "rewards" && panel !== "shop" ? (
          <p className="arn-empty">{t("arena.online_only")}</p>
        ) : panel === "defense" ? (
          <DefenseEditor view={view} busy={busy} error={error} onSave={onSaveDefense} />
        ) : (
          <div className="arn-modal-scroll">
            {panel === "ranking" && <Ranking view={view} />}
            {panel === "history" && <History view={view} />}
            {panel === "rewards" && <Rewards />}
            {panel === "shop" && <p className="arn-empty">{t("arena.shop_empty")}</p>}
            {panel === "help" && (
              <div className="arn-help">
                <p>{t("arena.help_1")}</p>
                <p>{t("arena.help_2")}</p>
                <p>{t("arena.help_3")}</p>
                <p>{t("arena.help_4")}</p>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function Ranking({ view }: { view: ArenaView | null }) {
  const { t, n } = useI18n();
  if (!view?.ranking.length) return <p className="arn-empty">{t("arena.ranking_empty")}</p>;
  return <div className="arn-ranking">{view.ranking.map((row) => (
    <article key={row.id} className={row.id === view.me.id ? "is-me" : ""}>
      <strong>{t("arena.rank", { n: row.rank })}</strong>
      <ArenaAvatar heroId={row.avatarHero} name={row.name} />
      <div><b className="inline-flex items-center gap-1">{row.name}<VipBadge level={row.vip} clickable={row.id === view.me.id} /></b><small>{t(`arena.league.${arenaLeague(row.rating)}`)} · {t("arena.wl", { w: row.wins, l: row.losses })}</small></div>
      <span>{t("arena.pts", { n: row.rating })}</span>
    </article>
  ))}</div>;
}

function History({ view }: { view: ArenaView | null }) {
  const { t, locale } = useI18n();
  if (!view?.history.length) return <p className="arn-empty">{t("arena.history_empty")}</p>;
  return <div className="arn-history">{view.history.map((row) => (
    <article key={row.id}>
      <span className={row.win ? "is-win" : "is-loss"}>{row.win ? t("arena.victory_up") : t("arena.defeat_up")}</span>
      {row.opponentAvatarHero && <ArenaAvatar heroId={row.opponentAvatarHero} name={row.opponentName} />}
      <div><b>{row.opponentName}</b><small>{row.attacking ? t("arena.attack") : t("arena.defense")} · {new Date(row.at).toLocaleString(locale)}</small></div>
      <strong>{row.ratingDelta > 0 ? "+" : ""}{t("arena.pts", { n: row.ratingDelta })}</strong>
    </article>
  ))}</div>;
}

function Rewards() {
  const { t, n } = useI18n();
  const win = arenaReward(true);
  const loss = arenaReward(false);
  return <div className="arn-reward-grid">
    <article><GameArt name="swords" /><h3>{t("arena.victory")}</h3><p>{t("arena.points_n", { n: `+${win.points}` })}</p><span><GameArt name="gold" />{n(win.gold)}</span></article>
    <article><GameArt name="formation" /><h3>{t("battle.defeat")}</h3><p>{t("arena.points_n", { n: loss.points })}</p><span><GameArt name="gold" />{n(loss.gold)}</span></article>
    <p>{t("arena.rewards_note")}</p>
  </div>;
}

function DefenseEditor({ view, busy, error, onSave }: { view: ArenaView | null; busy: boolean; error: string | null; onSave: (ids: string[]) => void }) {
  const {t:uiT}=useInterfaceLanguage();
  const g = useGame();
  const { t } = useI18n();
  const roster = [...ownedHeroes(g)].sort((a, b) => power(scaledHero(b)) - power(scaledHero(a)));
  const owned = new Set(roster.map((hero) => hero.id));
  const [selected, setSelected] = useState<string[]>(() => {
    const saved = view?.me.defense.map((hero) => hero.id).filter((id) => owned.has(id)) ?? [];
    if (saved.length) return saved;
    return loadFormation().filter((id): id is string => !!id && owned.has(id)).slice(0, 5);
  });
  const toggle = (id: string) => setSelected((current) => current.includes(id)
    ? current.filter((heroId) => heroId !== id)
    : current.length < 5 ? [...current, id] : current);
  return <>
    <p className="arn-defense-note">{t("arena.defense_note")}</p>
    <div className="arn-defense-slots">{Array.from({ length: 5 }, (_, index) => {
      const id = selected[index];
      const hero = id ? heroById(id) : undefined;
      return <button key={index} onClick={() => id && toggle(id)} aria-label={hero ? t("formation.remove", { name: hero.name }) : t("arena.defense_slot", { n: index + 1 })}>
        {hero ? <><img src={hero.portraitAsset} alt={hero.name} /><span>{index < 2 ? t("formation.front") : t("formation.back")}</span></> : <b>{index + 1}</b>}
      </button>;
    })}</div>
    <div className="arn-defense-roster">{roster.map((hero) => {
      const active = selected.includes(hero.id);
      return <button key={hero.id} className={active ? "is-active" : ""} onClick={() => toggle(hero.id)} aria-pressed={active} aria-label={hero.name}>
        <img src={hero.portraitAsset} alt="" />
        <HeroStars baseStars={hero.stars} ascension={g.starAscend[hero.id] ?? 0} />
        <span>{uiT("temple.lv")}{g.heroLevels[hero.id] ?? 1}</span>
      </button>;
    })}</div>
    {error && <p className="arn-error">{error}</p>}
    <button className="arn-save" disabled={busy || !selected.length} onClick={() => onSave(selected)}>{busy ? t("common.saving") : t("arena.save_defense", { n: selected.length })}</button>
  </>;
}

export function ArenaAvatar({ heroId, name }: { heroId: string; name: string }) {
  const hero = heroById(heroId) ?? ALL_HEROES[0]!;
  return <PlayerAvatar hero={hero} name={name} className="arn-avatar" />;
}

export function PlayerStats({ view }: { view: ArenaView }) {
  const { t, n } = useI18n();
  return <div className="arn-player-stats">
    <p><span>{t("arena.power")}</span><b>{compact(view.me.defensePower)}</b></p>
    <p><span>{t("arena.rank_label")}</span><b>{view.me.rank ? t("arena.rank", { n: view.me.rank }) : "—"}</b></p>
    <p><span>{t("arena.wins")}</span><b>{view.me.wins}</b></p>
    <p><span>{t("arena.losses")}</span><b>{view.me.losses}</b></p>
    <p><span>{t("arena.rate")}</span><b>{n(arenaWinRate(view.me.wins, view.me.losses))}%</b></p>
  </div>;
}
