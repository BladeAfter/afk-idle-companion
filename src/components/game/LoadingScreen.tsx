import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n";
import { battleTeam } from "@/game/core/store";
import { cloudStatus, startCloudSync } from "@/game/core/cloud";
import { battleAssetList } from "./battle/preloadBattleAssets";
import bg from "@/assets/loading/bg.webp.asset.json";
import heroes from "@/assets/loading/heroes.webp.asset.json";
import logo from "@/assets/loading/logo.webp.asset.json";
import frame from "@/assets/loading/frame.webp.asset.json";
import i0 from "@/assets/loading/icon0.webp.asset.json";
import i1 from "@/assets/loading/icon1.webp.asset.json";
import i2 from "@/assets/loading/icon2.webp.asset.json";
import i3 from "@/assets/loading/icon3.webp.asset.json";
import i4 from "@/assets/loading/icon4.webp.asset.json";
import homeArt from "@/assets/landscape/home-vertical-convites2.webp.asset.json";
import profileFrame from "@/assets/hud/profile.webp.asset.json";
import avatarArt from "@/assets/hud/avatar.webp.asset.json";

const ICONS = [i0.url, i1.url, i2.url, i3.url, i4.url];
const OWN_ART = [bg.url, heroes.url, logo.url, frame.url, ...ICONS];
const TIP_COUNT = 6;

/** Loads one image (decoded); one retry, never rejects — a missing image must not block the game. */
function loadImage(src: string, retry = 1): Promise<void> {
  return new Promise((resolve) => {
    const im = new Image();
    im.decoding = "async";
    im.onload = () => { void (im.decode?.() ?? Promise.resolve()).catch(() => undefined).then(() => resolve()); };
    im.onerror = () => { if (retry > 0) setTimeout(() => void loadImage(src, retry - 1).then(resolve), 400); else resolve(); };
    im.src = src;
  });
}
const capped = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<void>((r) => setTimeout(r, ms))]);

/** Waits for the Telegram SDK script (injected by the root) for up to ~3s. */
function waitTelegram(): Promise<void> {
  return new Promise((resolve) => {
    let n = 0;
    const id = setInterval(() => {
      if (window.Telegram?.WebApp || ++n > 20) { clearInterval(id); resolve(); }
    }, 150);
  });
}

type Phase = "loading" | "done" | "leaving" | "gone" | "error";

/**
 * Initial cinematic loading screen. Progress is the real share of finished preload tasks
 * (fonts, player data, battle team sprites/rigs, home art); it opens the game only after them.
 */
export function LoadingScreen() {
  const { t } = useI18n();
  const [phase, setPhase] = useState<Phase>("loading");
  const [stage, setStage] = useState(0);
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(1);
  const [tip, setTip] = useState(0);
  const [tipsPlaying, setTipsPlaying] = useState(false);
  const run = useRef(0);

  const start = useCallback(async () => {
    const token = ++run.current;
    const alive = () => token === run.current;
    setPhase("loading"); setDone(0); setStage(0);
    let count = 0;
    const tick = () => { if (alive()) setDone(++count); };
    const track = (ps: Promise<unknown>[]) => Promise.all(ps.map((p) => p.then(tick)));

    // Task list is fixed up front so the percentage only moves on real completions.
    const team = battleTeam();
    const { images, rigs } = battleAssetList(team);
    const gameArt = [homeArt.url, profileFrame.url, avatarArt.url];
    setTotal(OWN_ART.length + 1 + 2 + images.length + rigs.length + gameArt.length + 1);

    // 0 · Initializing: the loading screen's own art + web fonts.
    await track([...OWN_ART.map((s) => capped(loadImage(s), 8000)), capped(document.fonts?.ready ?? Promise.resolve(), 4000)]);
    if (!alive()) return;
    // 1 · Connecting to Server (Telegram session).
    setStage(1);
    await track([waitTelegram()]);
    if (!alive()) return;
    // 2 · Synchronizing Player Data (cloud save; device-only outside Telegram).
    setStage(2);
    await startCloudSync();
    if (!alive()) return;
    if (cloudStatus() === "error") { setPhase("error"); return; }
    tick();
    // 3 · Heroes (team battle art, re-read after the cloud save may have changed the formation).
    setStage(3);
    await track(images.map((s) => capped(loadImage(s), 9000)));
    if (!alive()) return;
    // 4 · Battle effects (combat rigs).
    setStage(4);
    await track(rigs.map((s) => capped(fetch(s).then(() => undefined, () => undefined), 6000)));
    if (!alive()) return;
    // 5 · Game assets (home scene + HUD).
    setStage(5);
    await track(gameArt.map((s) => capped(loadImage(s), 9000)));
    if (!alive()) return;
    // 6 · Preparing the adventure: the rest of the formation the cloud save brought in.
    setStage(6);
    const fresh = battleAssetList(battleTeam()).images.filter((s) => !images.includes(s));
    await capped(Promise.all(fresh.map((s) => loadImage(s, 0))), 5000);
    tick();
    if (!alive()) return;
    setStage(7);
    setPhase("done");
  }, []);

  useEffect(() => { void start(); }, [start]);

  // 100% → "Adventure Awaits!" glow, then a short fade into the game.
  useEffect(() => {
    if (phase === "done") { const id = setTimeout(() => setPhase("leaving"), 900); return () => clearTimeout(id); }
    if (phase === "leaving") { const id = setTimeout(() => setPhase("gone"), 750); return () => clearTimeout(id); }
    return undefined;
  }, [phase]);

  useEffect(() => { setTipsPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  useEffect(() => {
    if (!tipsPlaying || phase === "gone") return undefined;
    const id = setInterval(() => setTip((i) => (i + 1) % TIP_COUNT), 3500);
    return () => clearInterval(id);
  }, [tipsPlaying, phase]);

  if (phase === "gone") return null;
  const pct = phase === "done" || phase === "leaving" ? 100 : Math.min(99, Math.floor((done / total) * 100));
  const label = phase === "done" || phase === "leaving" ? t("load.done") : t(`load.s${stage}`);

  return (
    <div className={`ld-root is-${phase}`} role="status" aria-label={t("load.label")} aria-busy={phase === "loading"}>
      <div className="ld-bg" style={{ backgroundImage: `url(${bg.url})` }} />
      <div className="ld-portal" aria-hidden />
      <div className="ld-sparks" aria-hidden>{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ ["--i" as string]: i }} />)}</div>
      <div className="ld-col">
        <div className="ld-logo">
          <img src={logo.url} alt="Idle Multiverse — AFK RPG Collection" fetchPriority="high" />
          <span className="ld-glint" aria-hidden />
        </div>
        <div className="ld-heroes"><img src={heroes.url} alt="" /></div>
        <ul className="ld-feats">
          {ICONS.map((src, i) => (
            <li key={src}><img src={src} alt="" /><span>{t(`load.f${i}`)}</span></li>
          ))}
        </ul>
        {phase === "error" ? (
          <div className="ld-lost" role="alert">
            <strong>{t("load.lost")}</strong>
            <p>{t("load.lost_detail")}</p>
            <button type="button" onClick={() => void start()}>{t("load.retry")}</button>
          </div>
        ) : (
          <div className="ld-progress">
            <span className="ld-msg">{label}</span>
            <img className="ld-frame" src={frame.url} alt="" />
            <div className="ld-inner">
              <div className="ld-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                <div className="ld-fill" style={{ width: `${pct}%` }} />
              </div>
              <span className="ld-pct">{pct}%</span>
            </div>
          </div>
        )}
        <div className="ld-tip">
          <p key={tip}>{t(`load.tip${tip}`)}</p>
          <button type="button" className="ld-tip-btn" onClick={() => setTipsPlaying((p) => !p)} aria-label={tipsPlaying ? t("load.pause_tips") : t("load.play_tips")}>
            {tipsPlaying ? "❚❚" : "▶"}
          </button>
        </div>
      </div>
    </div>
  );
}
