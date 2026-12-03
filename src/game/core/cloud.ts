import { applyLanguagePreference } from "@/i18n/languagePreferences";
import { loadCloudSave, writeCloudSave } from "@/lib/cloudsave.functions";
import { claimReferral } from "@/lib/referral.functions";
import { loadFormation, saveFormation, type Formation } from "@/game/heroes/formation";
import { getGame, onGameChange, replaceGame, setPlayerName, type GameState } from "./store";

type TgWebApp = { initData: string; ready: () => void; expand: () => void };
declare global { interface Window { Telegram?: { WebApp?: TgWebApp } } }

export type CloudStatus = "offline" | "loading" | "synced" | "error";
let status: CloudStatus = "offline";
const listeners = new Set<() => void>();
const setStatus = (s: CloudStatus) => { status = s; listeners.forEach((f) => f()); };
export const cloudStatus = () => status;
export const onCloudStatus = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

let started = false;
/** Inside Telegram: verify the player, pull name + progress from the cloud, then autosave changes. */
export async function startCloudSync() {
  if (started || typeof window === "undefined") return;
  const tg = window.Telegram?.WebApp;
  if (!tg?.initData) { await applyLanguagePreference(getGame().languagePreference); return; } // outside Telegram → device-only save
  started = true;
  tg.ready(); tg.expand();
  const initData = tg.initData;
  setStatus("loading");
  try {
    const res = await loadCloudSave({ data: { initData } });
    if (res.data) {
      const { formation, ...game } = JSON.parse(res.data) as Partial<GameState> & { formation?: Formation };
      replaceGame(game);
      if (formation) saveFormation(formation);
    }
    await applyLanguagePreference(res.data ? getGame().languagePreference : null);
    setPlayerName(res.name);
    setStatus("synced");
    if (new URLSearchParams(initData).get("start_param") && !sessionStorage.getItem("ref-claimed")) {
      sessionStorage.setItem("ref-claimed", "1");
      void claimReferral({ data: { initData } }).catch(() => sessionStorage.removeItem("ref-claimed"));
    }
  } catch { setStatus("error"); started = false; return; }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const push = () => writeCloudSave({ data: { initData, data: JSON.stringify({ ...getGame(), formation: loadFormation() }) } })
    .then(() => setStatus("synced")).catch(() => setStatus("error"));
  onGameChange(() => { clearTimeout(timer); timer = setTimeout(push, 2000); });
  window.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") push(); });
  push();
}
