import { MISSIONS, missionClaimId, missionProgress, type MissionPeriod, type MissionStats } from "@/game/core/missions";

/** Mirrors the existing UTC daily / ISO-week buckets, without changing reset rules. */
export function missionResetAt(period: MissionPeriod, now: Date): Date {
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  if (period === "weekly") next.setUTCDate(next.getUTCDate() + (7 - (now.getUTCDay() || 7)));
  return next;
}

export function missionCountdown(period: MissionPeriod, now: Date): string {
  const seconds = Math.max(0, Math.ceil((missionResetAt(period, now).getTime() - now.getTime()) / 1000));
  const hours = Math.floor(seconds / 3600);
  return `${String(hours).padStart(2, "0")}:${String(Math.floor(seconds % 3600 / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function availableMissionIds(period: MissionPeriod, stats: MissionStats, claimed: readonly string[], now: Date): string[] {
  return MISSIONS.filter(m => m.period === period && !m.guild && !claimed.includes(missionClaimId(m, now)) && missionProgress(m, stats, now) >= m.target).map(m => m.id);
}

/** Each reward still uses the existing action and its serialized cloud confirmation. */
export async function collectMissionIds(ids: readonly string[], claim: (id: string) => boolean, flush: () => Promise<void>): Promise<void> {
  for (const id of ids) if (claim(id)) await flush();
}