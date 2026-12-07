import { applyLanguagePreference } from "@/i18n/languagePreferences";
import { loadCloudSave } from "@/lib/cloudsave.functions";
import { claimReferral } from "@/lib/referral.functions";
import { hydrateFormation, setFormationCloudMode, type Formation } from "@/game/heroes/formation";
import { flushCloudEconomy, getGame, replaceGame, setCloudMode, setPlayerName, type GameState } from "./store";
import { runWithRecovery } from "@/lib/networkRecovery";

type TgWebApp = { initData: string; ready: () => void; expand: () => void };
declare global { interface Window { Telegram?: { WebApp?: TgWebApp } } }

export type CloudStatus = "offline" | "loading" | "synced" | "error";
let status: CloudStatus = "offline";
const listeners = new Set<() => void>();
const setStatus = (s: CloudStatus) => { status = s; listeners.forEach((f) => f()); };
export const cloudStatus = () => status;
export const onCloudStatus = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

let started = false;
/** Inside Telegram, verify the player and pull the authoritative cloud save. */
export async function startCloudSync() {
  if (started || typeof window === "undefined") return;
  const tg = window.Telegram?.WebApp;
  if (!tg?.initData) { await applyLanguagePreference(getGame().languagePreference); return; } // outside Telegram → device-only save
  started = true;
  tg.ready(); tg.expand();
  const initData = tg.initData;
  setCloudMode(true);
  setFormationCloudMode(true);
  setStatus("loading");
  try {
    const res = await runWithRecovery(() => loadCloudSave({ data: { initData } }), { maxAttempts: 3, baseDelayMs: 1200 });
    if (res.data) {
      const { formation, ...game } = JSON.parse(res.data) as Partial<GameState> & { formation?: Formation };
      replaceGame(game);
      if (formation) hydrateFormation(formation);
    }
    await applyLanguagePreference(res.data ? getGame().languagePreference : null);
    setPlayerName(res.name);
    setStatus("synced");
    if (new URLSearchParams(initData).get("start_param") && !sessionStorage.getItem("ref-claimed")) {
      sessionStorage.setItem("ref-claimed", "1");
      void claimReferral({ data: { initData } }).catch(() => sessionStorage.removeItem("ref-claimed"));
    }
  } catch { setStatus("error"); started = false; return; }

  window.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flushCloudEconomy();
  });
}
