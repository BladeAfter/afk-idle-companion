import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useServerFn } from "@tanstack/react-start";
import { ambassadorMission } from "@/lib/ambassador.functions";
import { AMBASSADOR_GOLD, ambassadorClaimId } from "@/lib/ambassador-policy";
import { CalendarDays, CalendarRange, Check, Clock3, Gift, LoaderCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import { MISSIONS, missionClaimId, missionFragmentHero, missionPeriodKey, missionProgress, type MissionPeriod } from "@/game/core/missions";
import { actions, flushCloudEconomy, getGame, replaceGame, useGame, type GameState } from "@/game/core/store";
import { compact } from "@/lib/format";
import { GameArt } from "./GameArt";
import { availableMissionIds, collectMissionIds, missionCountdown } from "./missionPresentation";
import journal from "@/assets/missions/journal.webp.asset.json";
import campaign from "@/assets/missions/campaign.webp.asset.json";
import upgrade from "@/assets/missions/upgrade.webp.asset.json";
import idle from "@/assets/missions/idle.webp.asset.json";
import summon from "@/assets/missions/summon.webp.asset.json";
import fragment from "@/assets/market/items/fragment.webp.asset.json";
import ambassadorArt from "@/assets/missions/ambassador.webp.asset.json";
import "@/styles/missions.css";

const objectiveArt = { stagesWon: campaign, upgrades: upgrade, idleClaims: idle, summons: summon };

export function MissionsPanel({ onClose, initialPeriod = "daily" }: { onClose: () => void; initialPeriod?: MissionPeriod }) {
  const g = useGame();
  const { t } = useI18n();
  const [period, setPeriod] = useState<MissionPeriod>(initialPeriod);
  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [message, setMessage] = useState("");
  const ambassador = useServerFn(ambassadorMission);
  const [ambassadorStatus, setAmbassadorStatus] = useState<"verify" | "eligible" | "claimed">("verify");
  const [ambassadorBusy, setAmbassadorBusy] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const day = missionPeriodKey("daily", now);
  useEffect(() => { setAmbassadorStatus("verify"); setCelebrate(false); }, [day]);
  const ambassadorClaimed = g.questsClaimed.includes(ambassadorClaimId(now)) || ambassadorStatus === "claimed";
  const runAmbassador = async (action: "verify" | "claim") => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData) { setMessage(t("missions.telegram_required")); return false; }
    setAmbassadorBusy(true);
    try {
      await flushCloudEconomy();
      const result = await ambassador({ data: { initData, action } });
      if (result.stateJson) replaceGame(JSON.parse(result.stateJson) as Partial<GameState>);
      if (result.status === "eligible" || result.status === "claimed") {
        setAmbassadorStatus(result.status);
        if (result.credited) { setCelebrate(true); setMessage(t("missions.claimed_msg")); }
        return action === "verify" || result.status === "claimed";
      } else {
        setAmbassadorStatus("verify");
        setMessage(t(result.status === "missing" ? "missions.hashtag_missing" : result.status === "unauthenticated" ? "missions.telegram_required" : "missions.telegram_unavailable"));
        return false;
      }
    } catch { setAmbassadorStatus("verify"); setMessage(t("missions.telegram_unavailable")); return false; }
    finally { setAmbassadorBusy(false); }
  };
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const missions = MISSIONS.filter(m => m.period === period && !m.guild);
  const available = availableMissionIds(period, g.missionStats, g.questsClaimed, now);
  const claimedCount = missions.filter(m => g.questsClaimed.includes(missionClaimId(m, now))).length + (period === "daily" && ambassadorClaimed ? 1 : 0);
  const ambassadorAvailable = period === "daily" && ambassadorStatus === "eligible" && !ambassadorClaimed;
  const collect = async (ids: string[], includeAmbassador = false) => {
    if (locked.current || ambassadorBusy || (!ids.length && !(includeAmbassador && ambassadorAvailable))) return;
    locked.current = true;
    setBusy(true);
    setMessage("");
    try {
      await collectMissionIds(ids, actions.claimMission, flushCloudEconomy);
      if (includeAmbassador && ambassadorAvailable && !(await runAmbassador("claim"))) return;
      const state = getGame();
      const confirmed = ids.every(id => {
        const mission = MISSIONS.find(m => m.id === id);
        return mission && state.questsClaimed.includes(missionClaimId(mission));
      });
      setMessage(t(confirmed ? "missions.claimed_msg" : "missions.retry"));
    } catch { setMessage(t("missions.retry")); }
    finally { locked.current = false; setBusy(false); }
  };

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="mission-overlay" />
        <Dialog.Content className="mission-journal" aria-describedby={undefined}>
          <img className="mission-scenery" src={journal.url} alt="" aria-hidden />
          <header className="mission-heading">
            <span className="mission-brand">Idle Multiverse</span>
            <Dialog.Title className="mission-title">{t("missions.title")}</Dialog.Title>
            <Dialog.Close asChild><Button variant="ghost" size="icon" className="mission-close" aria-label={t("pf.close")} title={t("pf.close")}><X /></Button></Dialog.Close>
          </header>
          <div className="mission-body">
            <div className="mission-tabs" role="tablist" aria-label={t("missions.title")}>
              {(["daily", "weekly"] as const).map(value => {
                const Icon = value === "daily" ? CalendarDays : CalendarRange;
                return <Button key={value} variant="ghost" role="tab" id={`mission-tab-${value}`} aria-selected={period === value} aria-controls="mission-list" className={`mission-tab ${period === value ? "is-active" : ""}`} onClick={() => { setPeriod(value); setMessage(""); }}><Icon />{t(`missions.${value}`)}</Button>;
              })}
            </div>
            <div className="mission-renewal">
              <span><CalendarDays />{t("missions.period")} <b>{missionPeriodKey(period, now).split(":")[1]}</b></span>
              <span><Clock3 /><span>{t("missions.resets_in")}</span><time>{missionCountdown(period, now)}</time></span>
            </div>
            <div className="mission-list" id="mission-list" role="tabpanel" aria-labelledby={`mission-tab-${period}`}>
              {missions.map(mission => {
                const progress = Math.min(mission.target, missionProgress(mission, g.missionStats, now));
                const complete = progress >= mission.target;
                const claimed = g.questsClaimed.includes(missionClaimId(mission, now));
                const art = objectiveArt[mission.metric as keyof typeof objectiveArt] ?? campaign;
                const hero = missionFragmentHero(mission);
                return <article key={mission.id} className={`mission-card ${claimed ? "is-claimed" : complete ? "is-ready" : ""}`}>
                  <img className="mission-objective" src={art.url} alt="" aria-hidden />
                  <div className="mission-card-content">
                    <h3>{t(`mission.${mission.id}`)}</h3>
                    <div className="mission-progress-row">
                      <progress className="mission-progress" max={mission.target} value={progress} aria-label={t(`mission.${mission.id}`)} />
                      <b>{progress}/{mission.target}</b>
                    </div>
                    <div className="mission-rewards">
                      <span><GameArt name="gold" />{compact(mission.rewards.gold)}</span>
                      <span><GameArt name="diamond" />{mission.rewards.diamonds}</span>
                      <span><GameArt name="exp" />{compact(mission.rewards.exp)}</span>
                      <span title={t("missions.fragments", { n: mission.rewards.fragments, hero: hero.name })}><img src={fragment.url} alt="" aria-hidden />{mission.rewards.fragments}</span>
                    </div>
                    <div className="mission-card-bottom">
                      <span className="mission-fragment-owner">{t("missions.fragments", { n: mission.rewards.fragments, hero: hero.name })}</span>
                      {claimed ? <span className="mission-status is-done"><Check />{t("missions.received")}</span> : complete ? <Button className="mission-claim" disabled={busy || ambassadorBusy} onClick={() => void collect([mission.id])}>{busy ? <LoaderCircle className="mission-spinner" /> : <Gift />}{t("missions.redeem")}</Button> : <span className="mission-status">{t("missions.in_progress")}</span>}
                    </div>
                  </div>
                </article>;
              })}
              {period === "daily" && <article className={`mission-card ${ambassadorClaimed ? "is-claimed" : ambassadorAvailable ? "is-ready" : ""} ${celebrate ? "mission-celebrate" : ""}`}>
                <img className="mission-objective" src={ambassadorArt.url} alt="" aria-hidden />
                <div className="mission-card-content">
                  <h3>{t("missions.ambassador")}</h3>
                  <p className="mission-ambassador-objective">{t("missions.ambassador_objective")}</p>
                  <div className="mission-rewards"><span><GameArt name="gold" />{AMBASSADOR_GOLD.toLocaleString()}</span></div>
                  <div className="mission-card-bottom">
                    <span />
                    {ambassadorClaimed ? <span className="mission-status is-done"><Check />{t("missions.completed")}</span> : <Button className="mission-claim" disabled={busy || ambassadorBusy} onClick={() => void runAmbassador(ambassadorAvailable ? "claim" : "verify")}>{ambassadorBusy && <LoaderCircle className="mission-spinner" />}{t(ambassadorBusy ? "missions.verifying" : ambassadorAvailable ? "missions.redeem" : "missions.verify")}</Button>}
                  </div>
                </div>
              </article>}
            </div>
            <footer className="mission-footer">
              <span className="mission-completion"><Check />{claimedCount}/{missions.length + (period === "daily" ? 1 : 0)}</span>
              <Button className="mission-claim mission-claim-all" disabled={busy || ambassadorBusy || (available.length === 0 && !ambassadorAvailable)} onClick={() => void collect(available, true)}>{busy ? <LoaderCircle className="mission-spinner" /> : <Gift />}{t(busy ? "missions.claiming" : "missions.claim_all")}{available.length + Number(ambassadorAvailable) > 0 && <b>{available.length + Number(ambassadorAvailable)}</b>}</Button>
              <p className="mission-feedback" role="status">{message}</p>
            </footer>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}