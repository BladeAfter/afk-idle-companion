import { useState } from "react";
import {
  ARENA_LEAGUES,
  type ArenaDivision,
  type ArenaLeagueDef,
  type ArenaLeagueId,
  type ArenaPromotionReward,
  type ArenaSupremeTitleKey,
} from "@/game/core/arenaLeagues";
import { useI18n } from "@/i18n";
import { ARENA_LEAGUE_EMBLEM } from "./arenaLeagueArt";
import { GameArt } from "./GameArt";
import { POINT_CURRENCY_ART } from "./PointShop";

const SUPREME_TIERS: { range: string; key: ArenaSupremeTitleKey }[] = [
  { range: "#1", key: "emperor" },
  { range: "#2", key: "sovereign" },
  { range: "#3", key: "guardian" },
  { range: "#4–10", key: "champion" },
  { range: "#11–50", key: "elite" },
];

export function formatLeagueLabel(
  t: (k: string, vars?: Record<string, string | number>) => string,
  leagueId: ArenaLeagueId,
  division?: ArenaDivision | null,
): string {
  const base = t(`arena.league_name.${leagueId}`);
  return division ? `${base} ${division}` : base;
}

export function ArenaLeagueBadge({
  leagueId,
  division,
  size = "sm",
}: {
  leagueId: ArenaLeagueId;
  division?: ArenaDivision | null;
  size?: "xs" | "sm" | "md" | "lg";
}) {
  const { t } = useI18n();
  return (
    <span className={`arn-emblem-wrap is-${size} is-tier-${leagueId}`} title={formatLeagueLabel(t, leagueId, division)}>
      <img src={ARENA_LEAGUE_EMBLEM[leagueId]} alt={t(`arena.league_name.${leagueId}`)} className="arn-emblem-img" />
      {division && size !== "xs" && <em className="arn-emblem-div">{division}</em>}
    </span>
  );
}

export function ArenaLeaguesTab({
  leagues,
  currentLeague,
  currentDivision,
  highestLeague,
  claimedPromotions,
  minBattles,
}: {
  leagues: readonly ArenaLeagueDef[];
  currentLeague: ArenaLeagueId;
  currentDivision: ArenaDivision | null;
  highestLeague: ArenaLeagueId;
  claimedPromotions: readonly ArenaLeagueId[];
  minBattles: number;
}) {
  const { t, n } = useI18n();
  const list = leagues.length ? leagues : ARENA_LEAGUES;
  const [selectedId, setSelectedId] = useState<ArenaLeagueId>(currentLeague);
  const selected = list.find((l) => l.id === selectedId) ?? list[0]!;
  const claimedSet = new Set(claimedPromotions);

  return (
    <div className="arn-leagues-panel">
      <div className="arn-leagues-grid" role="listbox" aria-label={t("arena.tab.leagues")}>
        {list.map((tier) => {
          const isCurrent = tier.id === currentLeague;
          const isSelected = tier.id === selected.id;
          const isClaimed = claimedSet.has(tier.id);
          return (
            <button
              key={tier.id}
              type="button"
              role="option"
              aria-selected={isSelected}
              className={`arn-league-tile is-tier-${tier.id}${isCurrent ? " is-current" : ""}${isSelected ? " is-selected" : ""}`}
              onClick={() => setSelectedId(tier.id)}
            >
              <img src={ARENA_LEAGUE_EMBLEM[tier.id]} alt={t(`arena.league_name.${tier.id}`)} />
              <b>{t(`arena.league_name.${tier.id}`)}</b>
              <small dir="ltr">
                {tier.id === "supreme" ? "Top 50" : tier.maxRating !== null ? `${n(tier.minRating)}+` : `${n(tier.minRating)}+`}
              </small>
              {isCurrent && <i className="arn-tile-tag">{t("arena.current_tag")}</i>}
              {!isCurrent && isClaimed && <i className="arn-tile-check" aria-label={t("arena.claimed")}>✓</i>}
            </button>
          );
        })}
      </div>

      <article className={`arn-league-detail is-tier-${selected.id}`}>
        <div className="arn-ld-head">
          <img src={ARENA_LEAGUE_EMBLEM[selected.id]} alt={t(`arena.league_name.${selected.id}`)} className="arn-ld-emblem" />
          <div className="arn-ld-meta">
            <h3>
              {t(`arena.league_name.${selected.id}`)}
              {selected.id === currentLeague && currentDivision ? ` ${currentDivision}` : ""}
            </h3>
            <p>
              {selected.id === "supreme"
                ? t("arena.league_req_supreme", { pts: n(selected.minRating) })
                : selected.maxRating !== null
                  ? t("arena.league_req_range", { min: n(selected.minRating), max: n(selected.maxRating) })
                  : t("arena.league_req_min", { pts: n(selected.minRating) })}
            </p>
            <span className="arn-ld-divs">
              {selected.hasDivisions ? t("arena.divisions_label") : t("arena.no_divisions_label")}
              {highestLeague === selected.id ? ` · ${t("arena.highest_badge")}` : ""}
            </span>
          </div>
        </div>

        <div className="arn-ld-rewards">
          <div className="arn-ld-box">
            <header>
              <span>{t("arena.first_promo_reward")}</span>
              {claimedSet.has(selected.id) && <em className="is-done">{t("arena.claimed")}</em>}
            </header>
            {selected.promoGold > 0 || selected.promoHonor > 0 ? (
              <div className="arn-ld-vals">
                {selected.promoGold > 0 && <b><GameArt name="gold" />{n(selected.promoGold)}</b>}
                {selected.promoHonor > 0 && <b><img src={POINT_CURRENCY_ART.honor} alt="" />{n(selected.promoHonor)}</b>}
                {selected.promoTitle && <small className="arn-title-chip">{t(`arena.title.${selected.promoTitle}`)}</small>}
              </div>
            ) : (
              <small className="arn-ld-none">{t("arena.starting_league_note")}</small>
            )}
          </div>

          <div className="arn-ld-box">
            <header>
              <span>{t("arena.season_end_reward")}</span>
              <em>{t("arena.min_battles_short", { n: minBattles })}</em>
            </header>
            <div className="arn-ld-vals">
              <b><GameArt name="gold" />{n(selected.seasonGold)}</b>
              <b><img src={POINT_CURRENCY_ART.honor} alt="" />{n(selected.seasonHonor)}</b>
            </div>
          </div>
        </div>

        {selected.id === "supreme" && (
          <div className="arn-supreme-titles">
            <h4>{t("arena.supreme_titles_heading")}</h4>
            <ul>
              {SUPREME_TIERS.map((st) => (
                <li key={st.key} className={`is-frame-${st.key}`}>
                  <strong dir="ltr">{st.range}</strong>
                  <span>{t(`arena.title.${st.key}`)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </article>
    </div>
  );
}

export function ArenaPromotionModal({
  leagueId,
  division,
  reward,
  onClose,
}: {
  leagueId: ArenaLeagueId;
  division: ArenaDivision | null;
  reward: ArenaPromotionReward | null;
  onClose: () => void;
}) {
  const { t, n } = useI18n();
  return (
    <div className="arn-modal arn-promo-backdrop" role="dialog" aria-modal="true" aria-label={t("arena.promotion_title")} onClick={onClose}>
      <section className={`arn-promo-card is-tier-${leagueId}`} onClick={(e) => e.stopPropagation()}>
        <span className="arn-promo-eyebrow">{t("arena.promotion_title")}</span>
        <div className="arn-promo-aura">
          <img src={ARENA_LEAGUE_EMBLEM[leagueId]} alt={t(`arena.league_name.${leagueId}`)} />
        </div>
        <h2>{formatLeagueLabel(t, leagueId, division)}</h2>
        <p>{t("arena.promotion_desc")}</p>
        {reward && (reward.gold > 0 || reward.honor > 0 || reward.titleKey) && (
          <div className="arn-promo-rewards">
            <small>{t("arena.first_promo_reward")}</small>
            <div className="arn-ld-vals">
              {reward.gold > 0 && <b><GameArt name="gold" />+{n(reward.gold)}</b>}
              {reward.honor > 0 && <b><img src={POINT_CURRENCY_ART.honor} alt="" />+{n(reward.honor)}</b>}
            </div>
            {reward.titleKey && <span className="arn-title-chip">{t(`arena.title.${reward.titleKey}`)}</span>}
          </div>
        )}
        <button type="button" className="arn-promo-btn" onClick={onClose}>{t("common.confirm")}</button>
      </section>
    </div>
  );
}