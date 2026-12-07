import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useServerFn } from "@tanstack/react-start";
import { ambassadorMission } from "@/lib/ambassador.functions";
import { ambassadorClaimId } from "@/lib/ambassador-policy";
import { claimSocialMission, listSocialMissions, verifySocialMission } from "@/lib/social-missions.functions";
import {
  OFFICIAL_SOCIAL_MISSIONS,
  openTelegramChannel,
  socialClaimKey,
  type SocialMissionCardState,
  type SocialMissionDto,
} from "@/lib/social-missions-policy";
import { CalendarDays, CalendarRange, Check, Clock3, Gift, LoaderCircle, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import { MISSIONS, missionClaimId, missionFragmentHero, missionPeriodKey, missionProgress, type MissionPeriod } from "@/game/core/missions";
import { actions, flushCloudEconomy, getGame, replaceGame, useGame, type GameState } from "@/game/core/store";
import { compact } from "@/lib/format";
import { GameArt } from "./GameArt";
import { availableMissionIds, collectMissionIds, missionCountdown } from "./missionPresentation";
import { SpecialMissionsSection } from "./SpecialMissionsSection";
import { useGraphics } from "@/lib/graphics";
import { sceneUrl } from "@/lib/responsiveAssets";
import campaign from "@/assets/missions/campaign.webp.asset.json";
import upgrade from "@/assets/missions/upgrade.webp.asset.json";
import idle from "@/assets/missions/idle.webp.asset.json";
import summon from "@/assets/missions/summon.webp.asset.json";
import fragment from "@/assets/market/items/fragment.webp.asset.json";
import "@/styles/missions.css";

export type MissionTab = MissionPeriod | "special";
const VISITED_KEY = "idle_multiverse_social_visited_v1";
const objectiveArt = { stagesWon: campaign, upgrades: upgrade, idleClaims: idle, summons: summon };

function readVisitedSocial(): Record<string, SocialMissionCardState> {
  try {
    const raw = window.localStorage.getItem(VISITED_KEY);
    const ids = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(ids)) return {};
    const out: Record<string, SocialMissionCardState> = {};
    for (const id of ids) if (typeof id === "string") out[id] = "awaiting";
    return out;
  } catch { return {}; }
}

function saveVisitedSocial(missionId: string) {
  try {
    const current = new Set<string>(Object.keys(readVisitedSocial()));
    current.add(missionId);
    window.localStorage.setItem(VISITED_KEY, JSON.stringify([...current]));
  } catch { /* ignore storage errors */ }
}

export function MissionsPanel({ onClose, initialPeriod = "daily" }: { onClose: () => void; initialPeriod?: MissionTab }) {
  const g = useGame();
  const { t } = useI18n();
  const { caps } = useGraphics();
  const [tab, setTab] = useState<MissionTab>(initialPeriod);
  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [message, setMessage] = useState("");
  const ambassador = useServerFn(ambassadorMission);
  const listSocial = useServerFn(listSocialMissions);
  const verifySocial = useServerFn(verifySocialMission);
  const claimSocial = useServerFn(claimSocialMission);
  const [ambassadorStatus, setAmbassadorStatus] = useState<"verify" | "eligible" | "claimed">("verify");
  const [ambassadorBusy, setAmbassadorBusy] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [socialMissions, setSocialMissions] = useState<SocialMissionDto[]>([...OFFICIAL_SOCIAL_MISSIONS]);
  const [socialStates, setSocialStates] = useState<Record<string, SocialMissionCardState>>({});
  const [socialBusyId, setSocialBusyId] = useState<string | null>(null);
  const [socialCelebrateId, setSocialCelebrateId] = useState<string | null>(null);
  const day = missionPeriodKey("daily", now);
  useEffect(() => { setAmbassadorStatus("verify"); setCelebrate(false); }, [day]);
  useEffect(() => {
    setSocialStates((prev) => ({ ...readVisitedSocial(), ...prev }));
    let active = true;
    const initData = window.Telegram?.WebApp?.initData;
    void listSocial({ data: initData ? { initData } : {} })
      .then((res) => {
        if (!active) return;
        setSocialMissions(res.missions);
        if (res.ambassadorClaimedToday) setAmbassadorStatus("claimed");
      })
      .catch(() => { /* keep official fallback catalog when offline */ });
    return () => { active = false; };
  }, [listSocial]);
  const ambassadorClaimed = g.questsClaimed.includes(ambassadorClaimId(now)) || ambassadorStatus === "claimed";
  const resolvedSocial = socialMissions.map((m) => ({
    ...m,
    claimed: m.claimed || g.questsClaimed.includes(socialClaimKey(m.id)) || socialStates[m.id] === "claimed",
  }));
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
  const handleSocialJoin = (mission: SocialMissionDto) => {
    setMessage("");
    saveVisitedSocial(mission.id);
    setSocialStates((prev) => (prev[mission.id] === "claimed" || prev[mission.id] === "eligible" ? prev : { ...prev, [mission.id]: "awaiting" }));
    openTelegramChannel(mission.channelUrl);
  };
  const handleSocialVerify = async (missionId: string) => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData) { setMessage(t("missions.telegram_required")); return false; }
    setSocialBusyId(missionId);
    setMessage("");
    try {
      const res = await verifySocial({ data: { initData, missionId } });
      if (res.status === "claimed") {
        setSocialStates((prev) => ({ ...prev, [missionId]: "claimed" }));
        setSocialMissions((prev) => prev.map((m) => (m.id === missionId ? { ...m, claimed: true } : m)));
        return true;
      }
      if (res.status === "eligible") {
        setSocialStates((prev) => ({ ...prev, [missionId]: "eligible" }));
        setMessage(t("missions.social_verified"));
        return true;
      }
      setSocialStates((prev) => ({ ...prev, [missionId]: "awaiting" }));
      setMessage(t(res.status === "not_member" ? "missions.social_not_member" : res.status === "unauthenticated" ? "missions.telegram_required" : res.status === "inactive" ? "missions.social_inactive" : "missions.social_unavailable"));
      return false;
    } catch { setMessage(t("missions.social_unavailable")); return false; }
    finally { setSocialBusyId(null); }
  };
  const handleSocialClaim = async (missionId: string) => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData) { setMessage(t("missions.telegram_required")); return false; }
    setSocialBusyId(missionId);
    setMessage("");
    try {
      await flushCloudEconomy();
      const res = await claimSocial({ data: { initData, missionId } });
      if (res.stateJson) replaceGame(JSON.parse(res.stateJson) as Partial<GameState>);
      if (res.status === "claimed") {
        setSocialStates((prev) => ({ ...prev, [missionId]: "claimed" }));
        setSocialMissions((prev) => prev.map((m) => (m.id === missionId ? { ...m, claimed: true } : m)));
        if (res.credited) { setSocialCelebrateId(missionId); setMessage(t("missions.claimed_msg")); }
        return true;
      }
      setSocialStates((prev) => ({ ...prev, [missionId]: "awaiting" }));
      setMessage(t(res.status === "not_member" ? "missions.social_not_member" : res.status === "unauthenticated" ? "missions.telegram_required" : res.status === "inactive" ? "missions.social_inactive" : "missions.social_unavailable"));
      return false;
    } catch { setMessage(t("missions.social_unavailable")); return false; }
    finally { setSocialBusyId(null); }
  };
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const isSpecial = tab === "special";
  const period: MissionPeriod = isSpecial ? "daily" : tab;
  const missions = isSpecial ? [] : MISSIONS.filter((m) => m.period === period && !m.guild);
  const available = isSpecial ? [] : availableMissionIds(period, g.missionStats, g.questsClaimed, now);
  const eligibleSocialIds = resolvedSocial.filter((m) => !m.claimed && socialStates[m.id] === "eligible").map((m) => m.id);
  const ambassadorAvailable = isSpecial && ambassadorStatus === "eligible" && !ambassadorClaimed;
  const totalCount = isSpecial ? resolvedSocial.length + 1 : missions.length;
  const claimedCount = isSpecial
    ? resolvedSocial.filter((m) => m.claimed).length + (ambassadorClaimed ? 1 : 0)
    : missions.filter((m) => g.questsClaimed.includes(missionClaimId(m, now))).length;
  const claimableCount = isSpecial ? eligibleSocialIds.length + Number(ambassadorAvailable) : available.length;
  const collect = async (ids: string[], includeSpecial = false) => {
    if (locked.current || ambassadorBusy || socialBusyId) return;
    if (!ids.length && !(includeSpecial && (eligibleSocialIds.length > 0 || ambassadorAvailable))) return;
    locked.current = true;
    setBusy(true);
    setMessage("");
    try {
      if (ids.length) {
        await collectMissionIds(ids, actions.claimMission, flushCloudEconomy);
        const state = getGame();
        const confirmed = ids.every((id) => {
          const mission = MISSIONS.find((m) => m.id === id);
          return mission && state.questsClaimed.includes(missionClaimId(mission));
        });
        setMessage(t(confirmed ? "missions.claimed_msg" : "missions.retry"));
      }
      if (includeSpecial) {
        let allOk = true;
        for (const id of eligibleSocialIds) {
          if (!(await handleSocialClaim(id))) allOk = false;
        }
        if (ambassadorAvailable && !(await runAmbassador("claim"))) allOk = false;
        if (allOk) setMessage(t("missions.claimed_msg"));
      }
    } catch { setMessage(t("missions.retry")); }
    finally { locked.current = false; setBusy(false); }
  };

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="mission-overlay" />
        <Dialog.Content className="mission-journal" aria-describedby={undefined}>
          <img className="mission-scenery" src={sceneUrl("mission-journal", caps)} alt="" aria-hidden />
          <header className="mission-heading">
            <span className="mission-brand">Idle Multiverse</span>
            <Dialog.Title className="mission-title">{t("missions.title")}</Dialog.Title>
            <Dialog.Close asChild><Button variant="ghost" size="icon" className="mission-close" aria-label={t("pf.close")} title={t("pf.close")}><X /></Button></Dialog.Close>
          </header>
          <div className="mission-body">
            <div className="mission-tabs" role="tablist" aria-label={t("missions.title")}>
              {(["daily", "weekly", "special"] as const).map((value) => {
                const Icon = value === "daily" ? CalendarDays : value === "weekly" ? CalendarRange : Sparkles;
                return <Button key={value} variant="ghost" role="tab" id={`mission-tab-${value}`} aria-selected={tab === value} aria-controls="mission-list" className={`mission-tab ${tab === value ? "is-active" : ""}`} onClick={() => { setTab(value); setMessage(""); }}><Icon />{t(`missions.${value}`)}</Button>;
              })}
            </div>
            {isSpecial ? (
              <div className="mission-renewal mission-special-summary">
                <span><Sparkles /><span>{t("missions.special_progress")}</span><b>{claimedCount}/{totalCount}</b></span>
                <progress className="mission-progress" max={Math.max(1, totalCount)} value={claimedCount} aria-label={t("missions.special_progress")} />
              </div>
            ) : (
              <div className="mission-renewal">
                <span><CalendarDays />{t("missions.period")} <b>{missionPeriodKey(period, now).split(":")[1]}</b></span>
                <span><Clock3 /><span>{t("missions.resets_in")}</span><time>{missionCountdown(period, now)}</time></span>
              </div>
            )}
            <div className="mission-list" id="mission-list" role="tabpanel" aria-labelledby={`mission-tab-${tab}`}>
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
              {isSpecial && (
                <SpecialMissionsSection
                  missions={resolvedSocial}
                  states={socialStates}
                  busyId={socialBusyId}
                  celebrateId={socialCelebrateId}
                  globalBusy={busy}
                  onJoin={handleSocialJoin}
                  onVerify={(id) => void handleSocialVerify(id)}
                  onClaim={(id) => void handleSocialClaim(id)}
                  ambassadorClaimed={ambassadorClaimed}
                  ambassadorAvailable={ambassadorAvailable}
                  ambassadorBusy={ambassadorBusy}
                  ambassadorCelebrate={celebrate}
                  onAmbassadorAction={(action) => void runAmbassador(action)}
                />
              )}
            </div>
            <footer className="mission-footer">
              <span className="mission-completion"><Check />{claimedCount}/{totalCount}</span>
              <Button className="mission-claim mission-claim-all" disabled={busy || ambassadorBusy || Boolean(socialBusyId) || claimableCount === 0} onClick={() => void collect(available, isSpecial)}>{busy ? <LoaderCircle className="mission-spinner" /> : <Gift />}{t(busy ? "missions.claiming" : "missions.claim_all")}{claimableCount > 0 && <b>{claimableCount}</b>}</Button>
              <p className="mission-feedback" role="status">{message}</p>
            </footer>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}