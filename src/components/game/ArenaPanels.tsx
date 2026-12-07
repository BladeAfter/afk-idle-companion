import { useI18n as useInterfaceLanguage } from "@/i18n";
import { useState } from "react";
import { ALL_HEROES, heroById, power } from "@/game/heroes";
import { loadFormation } from "@/game/heroes/formation";
import { scaledHero, useGame } from "@/game/core/store";
import { arenaWinRate, type ArenaPlayer, type ArenaView } from "@/game/core/arena";
import type { ArenaSupremeTitleKey } from "@/game/core/arenaLeagues";
import { ownedHeroes } from "@/game/core/heroOwnership";
import { compact } from "@/lib/format";
import { HeroStars } from "./HeroStars";
import { PlayerAvatar } from "./PlayerAvatar";
import { VipBadge } from "./VipBadge";
import { ArenaLeagueBadge, formatLeagueLabel } from "./ArenaLeagueComponents";
import { useI18n } from "@/i18n";

export type ArenaPanel = "defense" | "help";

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
        {!online && panel !== "help" ? (
          <p className="arn-empty">{t("arena.online_only")}</p>
        ) : panel === "defense" ? (
          <DefenseEditor view={view} busy={busy} error={error} onSave={onSaveDefense} />
        ) : (
          <div className="arn-modal-scroll">
            {panel === "help" && (
              <div className="arn-help">
                <p>{t("arena.help_1")}</p>
                <p>{t("arena.help_2")}</p>
                <p>{t("arena.help_3")}</p>
                <p>{t("arena.help_4")}</p>
                <p>{t("arena.help_5")}</p>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

export function ArenaRankingTab({ view, online }: { view: ArenaView; online: boolean }) {
  const { t, n } = useI18n();
  const [board, setBoard] = useState<"global" | "supreme">("global");
  const rows: ArenaPlayer[] = board === "supreme" ? view.supremeRanking : view.ranking;

  return (
    <div className="arn-ranking-tab">
      <div className="arn-subtabs" role="tablist">
        <button type="button" role="tab" aria-selected={board === "global"} className={board === "global" ? "is-active" : ""} onClick={() => setBoard("global")}>
          {t("arena.ranking_global")}
        </button>
        <button type="button" role="tab" aria-selected={board === "supreme"} className={board === "supreme" ? "is-active" : ""} onClick={() => setBoard("supreme")}>
          {t("arena.ranking_supreme")} ({view.supremeRanking.length}/50)
        </button>
      </div>
      <div className="arn-ranking-scroll">
        {!online ? (
          <p className="arn-empty-inline">{t("arena.open_telegram")}</p>
        ) : rows.length === 0 ? (
          <p className="arn-empty-inline">
            {board === "supreme" ? t("arena.supreme_empty") : t("arena.ranking_empty")}
          </p>
        ) : (
          <div className="arn-ranking">
            {rows.map((row) => (
              <article key={row.id} className={row.id === view.me.id ? "is-me" : ""}>
                <strong>{t("arena.rank", { n: row.rank })}</strong>
                <ArenaAvatar heroId={row.avatarHero} name={row.name} titleKey={row.activeTitle} />
                <div>
                  <b className="inline-flex items-center gap-1">
                    {row.name}
                    <VipBadge level={row.vip} clickable={row.id === view.me.id} />
                  </b>
                  <small className="inline-flex items-center gap-1">
                    <ArenaLeagueBadge leagueId={row.leagueId} division={row.division} size="xs" />
                    {formatLeagueLabel(t, row.leagueId, row.division)} · {t("arena.wl", { w: row.wins, l: row.losses })}
                  </small>
                  {row.activeTitle && (
                    <span className="arn-title-chip">{t(`arena.title.${row.activeTitle}`)}</span>
                  )}
                </div>
                <span>{n(row.rating)}</span>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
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

export function ArenaAvatar({ heroId, name, titleKey }: { heroId: string; name: string; titleKey?: ArenaSupremeTitleKey | null | undefined }) {
  const hero = heroById(heroId) ?? ALL_HEROES[0]!;
  const frameClass = titleKey ? ` is-supreme-${titleKey}` : "";
  return <PlayerAvatar hero={hero} name={name} className={`arn-avatar${frameClass}`} />;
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
