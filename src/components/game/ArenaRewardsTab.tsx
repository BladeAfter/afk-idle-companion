import { useState } from "react";
import { arenaReward, type ArenaView } from "@/game/core/arena";
import { useI18n } from "@/i18n";
import { ARENA_LEAGUE_EMBLEM } from "./arenaLeagueArt";
import { formatLeagueLabel } from "./ArenaLeagueComponents";
import { ArenaAvatar } from "./ArenaPanels";
import { GameArt } from "./GameArt";
import { POINT_CURRENCY_ART } from "./PointShop";

export function ArenaRewardsTab({
  view,
  online,
  busy,
  countdown,
  onClaimSeason,
}: {
  view: ArenaView;
  online: boolean;
  busy: boolean;
  countdown: string;
  onClaimSeason: (seasonId: string) => void;
}) {
  const { t, n, locale } = useI18n();
  const [sub, setSub] = useState<"season" | "battles">("season");
  const pending = view.pendingSeasonReward;
  const currentTier = view.leagues.find((l) => l.id === view.me.leagueId) ?? view.leagues[0]!;
  const minBattles = view.season.minBattles;
  const played = view.me.seasonBattles ?? 0;
  const eligibleNow = played >= minBattles;
  const winSample = arenaReward(true, view.me.rating, view.me.rating, 0, view.season.eloK);
  const lossSample = arenaReward(false, view.me.rating, view.me.rating, 0, view.season.eloK);

  return (
    <div className="arn-rewards-tab">
      <div className="arn-subtabs" role="tablist">
        <button type="button" role="tab" aria-selected={sub === "season"} className={sub === "season" ? "is-active" : ""} onClick={() => setSub("season")}>
          {t("arena.season_rewards_tab")}
        </button>
        <button type="button" role="tab" aria-selected={sub === "battles"} className={sub === "battles" ? "is-active" : ""} onClick={() => setSub("battles")}>
          {t("arena.history")} ({view.history.length})
        </button>
      </div>

      {sub === "season" ? (
        <div className="arn-rewards-scroll">
          {pending && (
            <article className="arn-season-claim-card">
              <img src={ARENA_LEAGUE_EMBLEM[pending.finalLeague]} alt="" className="arn-sc-emblem" />
              <div className="arn-sc-body">
                <b>{t("arena.season_claim_ready", { n: pending.seasonNumber })}</b>
                <small>{formatLeagueLabel(t, pending.finalLeague, pending.finalDivision)} · #{pending.finalRank}</small>
                <div className="arn-ld-vals">
                  <span><GameArt name="gold" />{n(pending.rewardGold)}</span>
                  <span><img src={POINT_CURRENCY_ART.honor} alt="" />{n(pending.rewardHonor)}</span>
                </div>
              </div>
              <button type="button" disabled={busy || !online} onClick={() => onClaimSeason(pending.seasonId)}>
                {t("missions.claim")}
              </button>
            </article>
          )}

          <article className="arn-season-summary">
            <header>
              <b>{t("arena.season", { n: view.season.seasonNumber })}</b>
              <span>{t("arena.remaining")} {countdown || "—"}</span>
            </header>
            <div className="arn-ss-grid">
              <p><span>{t("arena.season_start")}</span><b>{new Date(view.season.startedAt).toLocaleDateString(locale)}</b></p>
              <p><span>{t("arena.highest_league")}</span><b>{t(`arena.league_name.${view.me.highestLeague ?? "iron"}`)}</b></p>
              <p>
                <span>{t("arena.season_battles")}</span>
                <b className={eligibleNow ? "is-ok" : ""} dir="ltr">{played}/{minBattles}</b>
              </p>
              <p><span>{t("arena.reset_rule_label")}</span><b>{Math.round(view.season.resetRatio * 100)}%</b></p>
            </div>
            <div className="arn-ss-projected">
              <span>{t("arena.current_season_payout")}</span>
              <div className="arn-ld-vals">
                <b><GameArt name="gold" />{n(currentTier.seasonGold)}</b>
                <b><img src={POINT_CURRENCY_ART.honor} alt="" />{n(currentTier.seasonHonor)}</b>
              </div>
            </div>
            <small className="arn-ss-note">{t("arena.season_eligibility_note", { n: minBattles })}</small>
          </article>

          <div className="arn-battle-payouts">
            <article>
              <GameArt name="swords" />
              <b>{t("arena.victory")}</b>
              <span>+{winSample.points} Elo · {n(winSample.gold)} Gold</span>
            </article>
            <article>
              <GameArt name="formation" />
              <b>{t("battle.defeat")}</b>
              <span>{lossSample.points} Elo · {n(lossSample.gold)} Gold</span>
            </article>
          </div>

          <section className="arn-season-archive">
            <h3>{t("arena.season_history_title")}</h3>
            {view.seasonHistory.length === 0 ? (
              <p className="arn-empty-inline">{t("arena.season_history_empty")}</p>
            ) : (
              view.seasonHistory.map((row) => (
                <article key={row.id} className="arn-sh-row">
                  <img src={ARENA_LEAGUE_EMBLEM[row.finalLeague]} alt="" />
                  <div>
                    <b>{t("arena.season", { n: row.seasonNumber })} · {formatLeagueLabel(t, row.finalLeague, row.finalDivision)}</b>
                    <small>
                      #{row.finalRank} · {n(row.finalRating)} pts · {t("arena.wl", { w: row.wins, l: row.losses })}
                      {row.titleKey ? ` · ${t(`arena.title.${row.titleKey}`)}` : ""}
                    </small>
                  </div>
                  <em className={row.claimedAt ? "is-claimed" : row.eligible ? "is-ready" : ""}>
                    {row.claimedAt ? t("arena.claimed") : row.eligible ? t("missions.claim") : t("arena.not_eligible")}
                  </em>
                </article>
              ))
            )}
          </section>
        </div>
      ) : (
        <div className="arn-rewards-scroll">
          {view.history.length === 0 ? (
            <p className="arn-empty-inline">{t("arena.history_empty")}</p>
          ) : (
            <div className="arn-history">
              {view.history.map((row) => (
                <article key={row.id}>
                  <span className={row.win ? "is-win" : "is-loss"}>{row.win ? t("arena.victory_up") : t("arena.defeat_up")}</span>
                  {row.opponentAvatarHero && <ArenaAvatar heroId={row.opponentAvatarHero} name={row.opponentName} />}
                  <div>
                    <b>{row.opponentName}</b>
                    <small>{row.attacking ? t("arena.attack") : t("arena.defense")} · {new Date(row.at).toLocaleString(locale)}</small>
                  </div>
                  <strong>{row.ratingDelta > 0 ? "+" : ""}{t("arena.pts", { n: row.ratingDelta })}</strong>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}