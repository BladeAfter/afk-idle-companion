import { useState } from "react";
import { useI18n } from "@/i18n";
import { MISSIONS, missionClaimId, missionFragmentHero, missionPeriodKey, missionProgress, type MissionPeriod } from "@/game/core/missions";
import { actions, useGame } from "@/game/core/store";
import { compact } from "@/lib/format";
import { GameArt } from "./GameArt";
import { GoldBtn, Modal } from "./Modal";

export function MissionsPanel({ onClose, initialPeriod = "daily" }: { onClose: () => void; initialPeriod?: MissionPeriod }) {
  const g = useGame();
  const { t } = useI18n();
  const [period, setPeriod] = useState<MissionPeriod>(initialPeriod);
  const [message, setMessage] = useState("");
  const missions = MISSIONS.filter((mission) => mission.period === period && !mission.guild);

  return (
    <Modal title={t("missions.title")} onClose={onClose}>
      <div className="mb-3 grid grid-cols-2 gap-2 rounded-xl bg-panel-strong/70 p-1">
        {(["daily", "weekly"] as const).map((value) => (
          <button key={value} onClick={() => { setPeriod(value); setMessage(""); }} className={`rounded-lg px-3 py-2 font-display text-xs font-bold uppercase tracking-wider ${period === value ? "bg-gold-gradient text-panel-strong" : "text-ink-dim"}`}>
            {value === "daily" ? t("missions.daily") : t("missions.weekly")}
          </button>
        ))}
      </div>
      <p className="mb-2 text-center text-[10px] uppercase tracking-widest text-ink-dim">{t("missions.period")} {missionPeriodKey(period).split(":")[1]}</p>
      <div className="space-y-2">
        {missions.map((mission) => {
          const progress = Math.min(mission.target, missionProgress(mission, g.missionStats));
          const complete = progress >= mission.target;
          const claimed = g.questsClaimed.includes(missionClaimId(mission));
          return (
            <article key={mission.id} className="rounded-xl border border-gold-deep/50 bg-panel p-3 shadow-lg">
              <div className="flex items-start gap-3">
                <GameArt name="chest" className={`h-11 w-11 ${complete && !claimed ? "animate-float" : "opacity-70"}`} />
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-xs font-bold text-ink">{t(`mission.${mission.id}`) || mission.title}</h3>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-panel-strong ring-1 ring-gold-deep/40">
                    <div className="h-full bg-gold-gradient transition-[width]" style={{ width: `${(progress / mission.target) * 100}%` }} />
                  </div>
                  <p className="mt-1 text-[10px] font-bold text-gold-soft">{progress}/{mission.target}</p>
                </div>
                <GoldBtn disabled={!complete || claimed} onClick={() => setMessage(actions.claimMission(mission.id) ? t("missions.claimed_msg") : t("missions.incomplete"))}>{claimed ? t("missions.received") : complete ? t("missions.claim") : t("missions.in_progress")}</GoldBtn>
              </div>
              <div className="mt-2 flex items-center gap-3 border-t border-gold-deep/30 pt-2 text-[10px] text-ink-dim">
                <span className="flex items-center gap-1"><GameArt name="gold" className="h-4 w-4" />{compact(mission.rewards.gold)}</span>
                <span className="flex items-center gap-1"><GameArt name="diamond" className="h-4 w-4" />{mission.rewards.diamonds}</span>
                <span className="flex items-center gap-1"><GameArt name="exp" className="h-4 w-4" />{compact(mission.rewards.exp)}</span>
                <span>{t("missions.fragments", { n: mission.rewards.fragments, hero: missionFragmentHero(mission).name })}</span>
              </div>
            </article>
          );
        })}
      </div>
      {message && <p className="mt-3 text-center text-xs font-bold text-gold-soft">{message}</p>}
    </Modal>
  );
}
