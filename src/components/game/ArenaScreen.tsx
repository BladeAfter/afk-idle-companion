import { useI18n as useInterfaceLanguage } from "@/i18n";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useI18n } from "@/i18n";
import { serverMessage } from "@/i18n/serverMessages";
import { Link } from "@tanstack/react-router";
import { useGraphics } from "@/lib/graphics";
import { sceneUrl } from "@/lib/responsiveAssets";
import { GameArt } from "./GameArt";
import { buyArenaAttempt, challengeArena, claimArenaSeasonReward, getArena, saveArenaDefense } from "@/lib/arena.functions";
import { flushCloudEconomy, profileHero, replaceGame, teamPower, useGame } from "@/game/core/store";
import { heroById, type HeroDef } from "@/game/heroes";
import { loadFormation } from "@/game/heroes/formation";
import {
  ARENA_LEAGUES,
  arenaAttemptStatusPreview,
  arenaSeason,
  arenaWinRate,
  type ArenaBattlePayload,
  type ArenaPlayer,
  type ArenaView,
} from "@/game/core/arena";
import { resolveArenaLeague, type ArenaDivision, type ArenaLeagueId, type ArenaPromotionReward } from "@/game/core/arenaLeagues";
import { compact } from "@/lib/format";
import { tgInitData } from "./GuildOnline";
import { BattleFormationModal } from "./BattleFormationModal";
import { BattleView, type BattleSetup } from "./BattleView";
import { ArenaAttemptsBar, ArenaBuyAttemptModal, useArenaResetCountdown } from "./ArenaAttemptsBar";
import { ArenaAvatar, ArenaModal, ArenaRankingTab, type ArenaPanel } from "./ArenaPanels";
import { ArenaLeagueBadge, ArenaLeaguesTab, ArenaPromotionModal, formatLeagueLabel } from "./ArenaLeagueComponents";
import { ArenaRewardsTab } from "./ArenaRewardsTab";
import { ARENA_LEAGUE_EMBLEM } from "./arenaLeagueArt";
import { PointShop } from "./PointShop";
import { HeroStars } from "./HeroStars";
import { VipBadge } from "./VipBadge";
import { effectiveVipLevel } from "@/game/core/vip";
import { initializeArenaOnce } from "./arenaInitialization";
import "./arena-leagues.css";

type ArenaTab = "battle" | "ranking" | "leagues" | "rewards" | "shop";

const TABS: { id: ArenaTab; key: string }[] = [
  { id: "battle", key: "arena.tab.battle" },
  { id: "ranking", key: "arena.ranking" },
  { id: "leagues", key: "arena.tab.leagues" },
  { id: "rewards", key: "arena.rewards" },
  { id: "shop", key: "arena.shop" },
];

type ActiveFight = { setup: BattleSetup; payload: ArenaBattlePayload; view: ArenaView; opponentName: string };
type PromoPopup = { leagueId: ArenaLeagueId; division: ArenaDivision | null; reward: ArenaPromotionReward | null };

export function ArenaScreen() {
  const {t:uiT}=useInterfaceLanguage();
  const g = useGame();
  const { t, n } = useI18n();
  const { caps } = useGraphics();
  const arenaSceneUrl = sceneUrl("arena-coliseum", caps);
  const errText = (cause: unknown, key: string) => cause instanceof Error ? serverMessage(t, cause.message) : t(key);
  const [view, setView] = useState<ArenaView | null>(null);
  const [online, setOnline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [tab, setTab] = useState<ArenaTab>("battle");
  const [panel, setPanel] = useState<ArenaPanel | null>(null);
  const [pending, setPending] = useState<ArenaPlayer | null>(null);
  const [fight, setFight] = useState<ActiveFight | null>(null);
  const [promo, setPromo] = useState<PromoPopup | null>(null);
  const [localPower, setLocalPower] = useState(0);
  const [countdown, setCountdown] = useState("");
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [buyOpen, setBuyOpen] = useState(false);

  const [localDefense, setLocalDefense] = useState<HeroDef[]>([]);
  const currentVip = effectiveVipLevel(g.vip, g.vipExp);
  const selectedAvatarId = profileHero(g)?.id ?? localDefense[0]?.id ?? "";
  const fallback = useMemo<ArenaView>(() => {
    const res = resolveArenaLeague(g.arenaPoints);
    return {
      me: {
        id: 0,
        name: g.playerName,
        rating: g.arenaPoints,
        rank: 0,
        wins: 0,
        losses: 0,
        defensePower: localPower,
        avatarHero: selectedAvatarId,
        defense: localDefense,
        vip: currentVip,
        leagueId: res.league.id,
        division: res.division,
        highestLeague: res.league.id,
        seasonHighestLeague: res.league.id,
        seasonBattles: 0,
      },
      opponents: [],
      ranking: [],
      supremeRanking: [],
      history: [],
      season: arenaSeason(new Date()),
      leagues: [...ARENA_LEAGUES],
      claimedPromotions: [],
      seasonHistory: [],
      pendingSeasonReward: null,
      attempts: arenaAttemptStatusPreview(currentVip),
    };
  }, [g.playerName, g.arenaPoints, currentVip, localPower, localDefense, selectedAvatarId]);
  const current = view
    ? { ...view, me: { ...view.me, avatarHero: selectedAvatarId || view.me.avatarHero } }
    : fallback;
  const leagueProgress = useMemo(
    () => resolveArenaLeague(current.me.rating, { supremeRank: current.me.supremeRank ?? null, leagues: current.leagues }),
    [current.me.rating, current.me.supremeRank, current.leagues],
  );

  const applyView = useCallback((next: ArenaView) => {
    setView(next);
    const srv = Date.parse(next.attempts.serverNow);
    if (Number.isFinite(srv)) setServerOffsetMs(srv - Date.now());
  }, []);

  const load = useCallback(async () => {
    const initData = tgInitData();
    if (!initData) { setOnline(false); setLoading(false); return; }
    setOnline(true); setLoading(true); setError(null);
    try {
      const defenseIds = loadFormation().filter((id): id is string => !!id);
      applyView(await getArena({ data: { initData, defenseIds } }));
    } catch (cause) {
      setError(errText(cause, "arena.load_failed"));
    } finally { setLoading(false); }
  }, [applyView]);
  const resetLabel = useArenaResetCountdown(current.attempts.resetsAt, serverOffsetMs, online, () => void load());

  useEffect(() => {
    return initializeArenaOnce(() => Boolean(tgInitData()), () => void load());
  }, [load]);

  useEffect(() => {
    setLocalDefense(loadFormation()
      .filter((id): id is string => !!id)
      .slice(0, 5)
      .map((id) => heroById(id))
      .filter((hero): hero is HeroDef => !!hero));
    setLocalPower(teamPower());
  }, [g]);
  useEffect(() => {
    const update = () => {
      const ms = new Date(current.season.endsAt).getTime() - Date.now();
      const days = Math.max(0, Math.floor(ms / 86_400_000));
      const hours = Math.max(0, Math.floor((ms % 86_400_000) / 3_600_000));
      setCountdown(t("arena.countdown", { d: days, h: hours }));
    };
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, [current.season.endsAt]);

  const syncProgress = async () => {
    const initData = tgInitData();
    if (!initData) throw new Error(t("arena.need_telegram"));
    await flushCloudEconomy();
    return initData;
  };

  const saveDefense = async (teamIds: string[]) => {
    setBusy(true); setError(null);
    try {
      const initData = await syncProgress();
      const next = await saveArenaDefense({ data: { initData, teamIds } });
      applyView(next); setPanel(null); setNote(t("arena.defense_saved"));
    } catch (cause) { setError(errText(cause, "server.m20")); }
    finally { setBusy(false); }
  };

  const handleBuyAttempt = async (requestId: string) => {
    setBusy(true); setError(null);
    try {
      const initData = await syncProgress();
      const res = await buyArenaAttempt({ data: { initData, requestId } });
      replaceGame(JSON.parse(res.save));
      applyView(res.view);
      setNote(t("arena.buy_success", { cost: n(res.cost) }));
    } catch (cause) {
      setError(errText(cause, "arena.err_buy_failed"));
      throw cause;
    } finally { setBusy(false); }
  };

  const challenge = async () => {
    if (!pending) return;
    if (current.attempts.available <= 0) {
      setPending(null);
      setError(t("arena.err_no_attempts"));
      return;
    }
    setBusy(true); setError(null);
    try {
      const initData = await syncProgress();
      const ids = loadFormation().filter((id): id is string => !!id);
      if (!ids.length) throw new Error(t("arena.pick_hero"));
      const response = await challengeArena({ data: {
        initData,
        opponentId: pending.id,
        teamIds: ids,
        requestId: globalThis.crypto.randomUUID(),
      } });
      replaceGame(JSON.parse(response.save));
      const payload = response.battle;
      setFight({
        payload,
        view: response.view,
        opponentName: pending.name,
        setup: {
          allies: payload.allies,
          enemies: payload.enemies,
          enemyScale: 1,
          seed: payload.seed,
          result: payload.result,
          title: t("arena.battle_title", { name: pending.name }),
          sceneUrl: arenaSceneUrl,
        },
      });
      setPending(null);
      window.__lovableEvents?.track?.("project.arena_battle", { opponent_id: pending.id, result: payload.win ? "win" : "loss", rating_delta: payload.ratingDelta });
    } catch (cause) { setError(errText(cause, "arena.start_failed")); }
    finally { setBusy(false); }
  };

  const handleClaimSeason = async (seasonId: string) => {
    setBusy(true); setError(null);
    try {
      const initData = await syncProgress();
      const res = await claimArenaSeasonReward({
        data: { initData, seasonId, requestId: globalThis.crypto.randomUUID() },
      });
      replaceGame(JSON.parse(res.save));
      applyView(res.view);
      setNote(t("arena.season_claimed_msg", { gold: n(res.receipt.gold), honor: n(res.receipt.honor) }));
    } catch (cause) {
      setError(errText(cause, "arena.err_season_claim"));
    } finally { setBusy(false); }
  };

  const finishBattle = () => {
    if (!fight) return;
    applyView(fight.view);
    const pts = fight.payload.ratingDelta;
    if (fight.payload.promoted && fight.payload.leagueAfter) {
      setPromo({
        leagueId: fight.payload.leagueAfter,
        division: fight.payload.divisionAfter ?? null,
        reward: fight.payload.promotionReward ?? null,
      });
    }
    setNote(fight.payload.win
      ? fight.payload.repeatCapped
        ? t("arena.win_repeat_msg", { name: fight.opponentName, gold: fight.payload.gold })
        : t("arena.win_msg", { name: fight.opponentName, pts, gold: fight.payload.gold })
      : t("arena.loss_msg", { name: fight.opponentName, pts, gold: fight.payload.gold }));
    setFight(null);
  };

  return (
    <div className="reference-viewport">
      {caps.animatedBackgrounds && <img src={arenaSceneUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl" />}
      <main className="reference-stage arn" aria-label={t("arena.pvp")}>
        <img src={arenaSceneUrl} alt="" aria-hidden className="arn-reference-plate" />

        <header className="arn-header">
          <Link to="/" className="arn-back" aria-label={t("common.back")}><GameArt name="back" /></Link>
          <h1>{uiT("nav.arena")}</h1>
          <button className="arn-help-button" aria-label={t("common.help")} onClick={() => setPanel("help")}>?</button>
          <div className="arn-resource is-gold"><GameArt name="gold" className="arn-res-ico" /><span>{n(g.gold)}</span><Link to="/market" aria-label={t("arena.buy_gold")}>+</Link></div>
          <div className="arn-resource is-diamond"><GameArt name="diamond" className="arn-res-ico" /><span>{n(g.diamonds)}</span><Link to="/market" aria-label={t("arena.buy_diamonds")}>+</Link></div>
          <Link to="/" className="arn-home" aria-label={t("nav.home")}><GameArt name="home" /></Link>
          <ArenaAttemptsBar
            attempts={current.attempts}
            resetLabel={resetLabel}
            busy={busy}
            onOpenBuy={() => { setError(null); setBuyOpen(true); }}
          />
        </header>

        <section className="arn-league-banner" aria-label={t("arena.your_league")}>
          <img
            src={ARENA_LEAGUE_EMBLEM[leagueProgress.league.id]}
            alt={t(`arena.league_name.${leagueProgress.league.id}`)}
            className="arn-lb-emblem"
            onClick={() => setTab("leagues")}
          />
          <div className="arn-lb-info">
            <div className="arn-lb-top">
              <strong>{formatLeagueLabel(t, leagueProgress.league.id, leagueProgress.division)}</strong>
              <span dir="ltr">{n(current.me.rating)} pts</span>
            </div>
            <div className="arn-lb-bar" aria-hidden>
              <i style={{ width: `${leagueProgress.progressPct}%` }} />
            </div>
            <div className="arn-lb-sub">
              <span>{t("arena.rank_label")} {current.me.rank ? `#${current.me.rank}` : "—"}</span>
              <span>
                {leagueProgress.nextThreshold !== null
                  ? t("arena.next_tier_pts", { n: n(leagueProgress.pointsToNext) })
                  : leagueProgress.supremeRank
                    ? t("arena.supreme_rank_tag", { n: leagueProgress.supremeRank })
                    : t("arena.max_tier_label")}
              </span>
            </div>
          </div>
          <div className="arn-lb-season">
            <b>{t("arena.season", { n: current.season.seasonNumber })}</b>
            <span>{countdown || "—"}</span>
            {current.pendingSeasonReward && (
              <button type="button" className="arn-pending-dot" onClick={() => setTab("rewards")}>
                {t("missions.claim")}
              </button>
            )}
          </div>
        </section>

        <nav className="arn-tabs" role="tablist" aria-label={t("arena.features")}>
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={tab === item.id ? "is-active" : ""}
              onClick={() => { setError(null); setTab(item.id); }}
            >
              {t(item.key)}
              {item.id === "rewards" && current.pendingSeasonReward && <i className="arn-tab-pip" aria-hidden />}
            </button>
          ))}
        </nav>

        <div className="arn-body">
          {tab === "battle" && (
            <>
              <section className="arn-me-strip" aria-label={t("arena.performance")}>
                <ArenaAvatar heroId={current.me.avatarHero} name={current.me.name} titleKey={current.me.activeTitle} />
                <div className="arn-me-meta">
                  <h2 className="inline-flex items-center gap-1">
                    {current.me.name}
                    <VipBadge level={current.me.vip ?? currentVip} clickable />
                  </h2>
                  <div className="arn-me-kpis">
                    <span>{t("arena.power")} <b>{compact(current.me.defensePower)}</b></span>
                    <span>{t("arena.wl", { w: current.me.wins, l: current.me.losses })} ({arenaWinRate(current.me.wins, current.me.losses)}%)</span>
                    <span dir="ltr">{t("arena.season_battles")}: <b>{current.me.seasonBattles ?? 0}/{current.season.minBattles}</b></span>
                  </div>
                  {current.me.activeTitle && (
                    <span className="arn-title-chip">{t(`arena.title.${current.me.activeTitle}`)}</span>
                  )}
                </div>
                <button type="button" className="arn-me-def-btn" onClick={() => setPanel("defense")}>
                  {t("arena.defense")}
                </button>
              </section>

              <section className={`arn-opponents${current.opponents.length === 0 ? " is-vacant" : ""}`} aria-label={t("arena.opponents_available")}>
                <h2>{t("arena.opponents")}</h2>
                <button className="arn-refresh" disabled={busy || loading || !online} onClick={() => void load()} aria-label={t("arena.refresh")}>↻</button>
                <div className="arn-opponent-list">
                  {Array.from({ length: Math.max(1, current.opponents.length) }, (_, index) => {
                    const opponent = current.opponents[index];
                    return opponent ? (
                      <article className="arn-opponent" key={opponent.id}>
                        <ArenaAvatar heroId={opponent.avatarHero} name={opponent.name} titleKey={opponent.activeTitle} />
                        <div className="arn-opponent-info">
                          <h3 className="inline-flex items-center gap-1">{opponent.name}<VipBadge level={opponent.vip} /></h3>
                          <div className="arn-opp-league">
                            <ArenaLeagueBadge leagueId={opponent.leagueId} division={opponent.division} size="xs" />
                            <span>{formatLeagueLabel(t, opponent.leagueId, opponent.division)} · {n(opponent.rating)}</span>
                          </div>
                          <p>{t("arena.power")} <b>{n(opponent.defensePower)}</b></p>
                        </div>
                        <ArenaTeam team={opponent.defense} />
                        <button
                          className="arn-challenge"
                          disabled={busy || !online || current.attempts.available <= 0}
                          onClick={() => { setError(null); setPending(opponent); }}
                        >{t("tower.challenge")}</button>
                      </article>
                    ) : (
                      <article className="arn-opponent is-empty" key={`empty-${index}`}>
                        <div className="arn-opponent-info"><h3>{t("arena.waiting")}</h3><p>{t("arena.waiting_d")}</p></div>
                      </article>
                    );
                  })}
                </div>
                {!online && !loading && <p className="arn-online-note">{t("arena.open_telegram")}</p>}
                {loading && <p className="arn-online-note">{t("arena.searching")}</p>}
              </section>
            </>
          )}

          {tab === "ranking" && <ArenaRankingTab view={current} online={online} />}
          {tab === "leagues" && (
            <ArenaLeaguesTab
              leagues={current.leagues}
              currentLeague={leagueProgress.league.id}
              currentDivision={leagueProgress.division}
              highestLeague={current.me.highestLeague ?? "iron"}
              claimedPromotions={current.claimedPromotions}
              minBattles={current.season.minBattles}
            />
          )}
          {tab === "rewards" && (
            <ArenaRewardsTab
              view={current}
              online={online}
              busy={busy}
              countdown={countdown}
              onClaimSeason={(sid) => void handleClaimSeason(sid)}
            />
          )}
          {tab === "shop" && (
            <div className="arn-shop-tab">
              <div className="arn-shop-scroll">
                <PointShop shop="arena" />
              </div>
            </div>
          )}
        </div>

        {(note || error) && <button className={`arn-note${error ? " is-error" : ""}`} onClick={() => { setNote(null); setError(null); }}>{error ?? note}<span>{t("common.close")}</span></button>}
        {busy && <div className="arn-busy" role="status">{t("arena.validating")}</div>}
        {pending && <BattleFormationModal onClose={() => setPending(null)} onFight={() => void challenge()} />}
        {panel && <ArenaModal panel={panel} view={view} online={online} busy={busy} error={error} onClose={() => setPanel(null)} onSaveDefense={(ids) => void saveDefense(ids)} />}
        {promo && <ArenaPromotionModal leagueId={promo.leagueId} division={promo.division} reward={promo.reward} onClose={() => setPromo(null)} />}
        {buyOpen && (
          <ArenaBuyAttemptModal
            attempts={current.attempts}
            diamonds={g.diamonds}
            online={online}
            busy={busy}
            resetLabel={resetLabel}
            onClose={() => setBuyOpen(false)}
            onBuyAttempt={handleBuyAttempt}
          />
        )}
        {fight && <BattleView setup={fight.setup} onEnd={finishBattle} />}
      </main>
    </div>
  );
}

function ArenaTeam({ team, showLevel = false }: { team: HeroDef[]; showLevel?: boolean }) {
  const {t:uiT}=useInterfaceLanguage();
  return <div className={`arn-team${showLevel ? " is-player" : ""}`}>
    {Array.from({ length: 5 }, (_, index) => {
      const hero = team[index];
      return <div className="arn-team-slot" key={hero?.id ?? `empty-${index}`}>
        {hero && <>
          <img src={hero.portraitAsset} alt={hero.name} />
          {showLevel && <b>{uiT("temple.lv")}{hero.level}</b>}
          <HeroStars baseStars={hero.stars} />
        </>}
      </div>;
    })}
  </div>;
}
