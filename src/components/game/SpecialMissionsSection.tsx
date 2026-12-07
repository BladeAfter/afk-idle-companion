import { Check, ExternalLink, Gift, LoaderCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import { AMBASSADOR_GOLD } from "@/lib/ambassador-policy";
import {
  isOfficialSocialMissionId,
  type SocialMissionCardState,
  type SocialMissionDto,
  type SocialMissionIcon,
} from "@/lib/social-missions-policy";
import { GameArt } from "./GameArt";
import socialChatArt from "@/assets/missions/social-chat.webp.asset.json";
import socialPayoutsArt from "@/assets/missions/social-payouts.webp.asset.json";
import socialNewsArt from "@/assets/missions/social-news.webp.asset.json";
import ambassadorArt from "@/assets/missions/ambassador.webp.asset.json";

const SOCIAL_ART: Record<SocialMissionIcon, { url: string }> = {
  banner: socialChatArt,
  chest: socialPayoutsArt,
  scroll: socialNewsArt,
  ambassador: ambassadorArt,
};

interface Props {
  missions: readonly SocialMissionDto[];
  states: Record<string, SocialMissionCardState>;
  busyId: string | null;
  celebrateId: string | null;
  globalBusy: boolean;
  onJoin: (mission: SocialMissionDto) => void;
  onVerify: (missionId: string) => void;
  onClaim: (missionId: string) => void;
  ambassadorClaimed: boolean;
  ambassadorAvailable: boolean;
  ambassadorBusy: boolean;
  ambassadorCelebrate: boolean;
  onAmbassadorAction: (action: "verify" | "claim") => void;
}

export function SpecialMissionsSection({
  missions,
  states,
  busyId,
  celebrateId,
  globalBusy,
  onJoin,
  onVerify,
  onClaim,
  ambassadorClaimed,
  ambassadorAvailable,
  ambassadorBusy,
  ambassadorCelebrate,
  onAmbassadorAction,
}: Props) {
  const { t, n } = useI18n();

  return (
    <>
      {missions.map((mission) => {
        const state: SocialMissionCardState = mission.claimed ? "claimed" : (states[mission.id] ?? "available");
        const isBusy = busyId === mission.id;
        const disabled = globalBusy || ambassadorBusy || Boolean(busyId);
        const official = isOfficialSocialMissionId(mission.id);
        const title = official ? t(`missions.social.${mission.id}.title`) : mission.title;
        const desc = official ? t(`missions.social.${mission.id}.desc`) : mission.description;
        const art = SOCIAL_ART[mission.iconKey] ?? socialChatArt;

        return (
          <article
            key={mission.id}
            className={`mission-card mission-card-social ${state === "claimed" ? "is-claimed" : state === "eligible" ? "is-ready" : ""} ${celebrateId === mission.id ? "mission-celebrate" : ""}`}
          >
            <img className="mission-objective" src={art.url} alt="" aria-hidden />
            <div className="mission-card-content">
              <h3>{title}</h3>
              <p className="mission-ambassador-objective">{desc}</p>
              <div className="mission-rewards mission-rewards-single">
                <span><GameArt name="gold" />{n(mission.rewardGold)}</span>
              </div>
              <div className="mission-card-bottom">
                <span className="mission-special-tag">{t("missions.special_once")}</span>
                {state === "claimed" ? (
                  <span className="mission-status is-special-done"><Check />{t("missions.completed")}</span>
                ) : state === "eligible" ? (
                  <Button className="mission-claim" disabled={disabled} onClick={() => onClaim(mission.id)}>
                    {isBusy ? <LoaderCircle className="mission-spinner" /> : <Gift />}
                    {t(isBusy ? "missions.claiming" : "missions.redeem")}
                  </Button>
                ) : state === "awaiting" ? (
                  <div className="mission-social-actions">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="mission-reopen"
                      disabled={disabled}
                      onClick={() => onJoin(mission)}
                      aria-label={t("missions.social_open_again")}
                      title={t("missions.social_open_again")}
                    >
                      <ExternalLink />
                    </Button>
                    <Button className="mission-claim mission-verify-btn" disabled={disabled} onClick={() => onVerify(mission.id)}>
                      {isBusy ? <LoaderCircle className="mission-spinner" /> : <ShieldCheck />}
                      {t(isBusy ? "missions.verifying" : "missions.verify")}
                    </Button>
                  </div>
                ) : (
                  <Button className="mission-claim mission-join-btn" disabled={disabled} onClick={() => onJoin(mission)}>
                    <ExternalLink />
                    {t("missions.social_join")}
                  </Button>
                )}
              </div>
            </div>
          </article>
        );
      })}

      <article className={`mission-card mission-card-social ${ambassadorClaimed ? "is-claimed" : ambassadorAvailable ? "is-ready" : ""} ${ambassadorCelebrate ? "mission-celebrate" : ""}`}>
        <img className="mission-objective" src={ambassadorArt.url} alt="" aria-hidden />
        <div className="mission-card-content">
          <h3>{t("missions.ambassador")}</h3>
          <p className="mission-ambassador-objective">{t("missions.ambassador_objective")}</p>
          <div className="mission-rewards mission-rewards-single">
            <span><GameArt name="gold" />{n(AMBASSADOR_GOLD)}</span>
          </div>
          <div className="mission-card-bottom">
            <span className="mission-special-tag">{t("missions.daily")}</span>
            {ambassadorClaimed ? (
              <span className="mission-status is-special-done"><Check />{t("missions.completed")}</span>
            ) : (
              <Button
                className={`mission-claim ${ambassadorAvailable ? "" : "mission-verify-btn"}`}
                disabled={globalBusy || ambassadorBusy || Boolean(busyId)}
                onClick={() => onAmbassadorAction(ambassadorAvailable ? "claim" : "verify")}
              >
                {ambassadorBusy ? <LoaderCircle className="mission-spinner" /> : ambassadorAvailable ? <Gift /> : <ShieldCheck />}
                {t(ambassadorBusy ? "missions.verifying" : ambassadorAvailable ? "missions.redeem" : "missions.verify")}
              </Button>
            )}
          </div>
        </div>
      </article>
    </>
  );
}