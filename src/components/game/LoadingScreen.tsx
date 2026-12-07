import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n";
import { battleTeam, profileHero } from "@/game/core/store";
import { cloudStatus, startCloudSync } from "@/game/core/cloud";
import { getGraphicsCapabilities, initGraphics, useGraphics } from "@/lib/graphics";
import { recordBootLoadMs, recordLoadFailure } from "@/lib/performanceMonitor";
import { scenePreviewUrl, sceneUrl } from "@/lib/responsiveAssets";
import { useHydrated } from "@tanstack/react-router";
import { battleAssetList } from "./battle/preloadBattleAssets";
import profileFrame from "@/assets/hud/profile.webp.asset.json";

const DESKTOP_MEDIA = "(min-aspect-ratio: 6/5)";
const TIP_COUNT = 6;

function EndCrystal({ side }: { side: "left" | "right" }) {
  return (
    <svg className={`ld-crystal is-${side}`} viewBox="0 0 36 40" aria-hidden="true">
      <defs>
        <linearGradient id={`ld-gold-${side}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff4c4" />
          <stop offset="45%" stopColor="#e5b34c" />
          <stop offset="100%" stopColor="#7c4a0c" />
        </linearGradient>
        <linearGradient id={`ld-gem-${side}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5c6ff" />
          <stop offset="42%" stopColor="#a944ff" />
          <stop offset="100%" stopColor="#461096" />
        </linearGradient>
      </defs>
      <path d="M18 2 L32 20 L18 38 L4 20 Z" fill={`url(#ld-gold-${side})`} stroke="#452404" strokeWidth="1.2" />
      <path d="M18 6 L28 20 L18 34 L8 20 Z" fill={`url(#ld-gem-${side})`} />
      <path d="M18 6 L23 18 L18 20 L13 18 Z" fill="#ffffff" fillOpacity="0.45" />
      <path d="M18 34 L25 20 L18 20 Z" fill="#23044d" fillOpacity="0.45" />
    </svg>
  );
}

/** Loads one image (decoded); one retry, never rejects — a missing image must not block the game. */
function loadImage(src: string, retry = 1): Promise<void> {
  return new Promise((resolve) => {
    const im = new Image();
    im.decoding = "async";
    im.onload = () => { void (im.decode?.() ?? Promise.resolve()).catch(() => undefined).then(() => resolve()); };
    im.onerror = () => {
      if (retry > 0) setTimeout(() => void loadImage(src, retry - 1).then(resolve), 400);
      else { recordLoadFailure(); resolve(); }
    };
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
export function LoadingScreen({ onComplete }: { onComplete?: () => void }) {
  const { t } = useI18n();
  const { caps } = useGraphics();
  const hydrated = useHydrated();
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
    const bootStarted = performance.now();
    initGraphics();
    const bootCaps = getGraphicsCapabilities();
    setPhase("loading"); setDone(0); setStage(0);
    let count = 0;
    const tick = () => { if (alive()) setDone(++count); };
    const track = (ps: Promise<unknown>[]) => Promise.all(ps.map((p) => p.then(tick)));

    // Task list is fixed up front so the percentage only moves on real completions.
    const splashUrl = window.matchMedia(DESKTOP_MEDIA).matches
      ? sceneUrl("splash-desktop", bootCaps)
      : sceneUrl("splash-vertical", bootCaps);
    const team = bootCaps.preloadBattleOnBoot ? battleTeam() : [];
    const { images, rigs } = bootCaps.preloadBattleOnBoot ? battleAssetList(team) : { images: [], rigs: [] };
    const gameArt = [sceneUrl("home-vertical", bootCaps), profileFrame.url];
    setTotal(1 + 1 + 2 + images.length + rigs.length + gameArt.length + 1);

    // 0 · Initializing: unified splash art + web fonts.
    await track([capped(loadImage(splashUrl), 8000), capped(document.fonts?.ready ?? Promise.resolve(), 4000)]);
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
    // 6 · Preparing the adventure: only preload extra formation sprites when allowed by graphics/data settings.
    setStage(6);
    const fresh = bootCaps.preloadBattleOnBoot
      ? battleAssetList(battleTeam()).images.filter((s) => !images.includes(s))
      : [];
    const avatarPortrait = profileHero()?.portrait_image;
    if (avatarPortrait && !fresh.includes(avatarPortrait)) fresh.push(avatarPortrait);
    await capped(Promise.all(fresh.map((s) => loadImage(s, 0))), 5000);
    tick();
    if (!alive()) return;
    recordBootLoadMs(performance.now() - bootStarted);
    setStage(7);
    setPhase("done");
  }, []);

  useEffect(() => { void start(); }, [start]);

  // 100% → "Adventure Awaits!" glow, then a short fade into the game.
  useEffect(() => {
    const holdMs = caps.uiAnimations === "none" ? 120 : 750;
    const leaveMs = caps.uiAnimations === "none" ? 60 : 600;
    if (phase === "done") { const id = setTimeout(() => setPhase("leaving"), holdMs); return () => clearTimeout(id); }
    if (phase === "leaving") { const id = setTimeout(() => { onComplete?.(); setPhase("gone"); }, leaveMs); return () => clearTimeout(id); }
    return undefined;
  }, [phase, onComplete, caps.uiAnimations]);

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
      <picture className="ld-art-wrap">
        <source media={DESKTOP_MEDIA} srcSet={hydrated ? sceneUrl("splash-desktop", caps) : scenePreviewUrl("splash-desktop")} />
        <img className="ld-art" src={hydrated ? sceneUrl("splash-vertical", caps) : scenePreviewUrl("splash-vertical")} alt="Idle Multiverse" fetchPriority="high" />
      </picture>
      {caps.lighting && <div className="ld-aura" aria-hidden="true" />}
      <div className="ld-vignette" aria-hidden="true" />
      {caps.particles !== "none" && (
        <div className="ld-sparks" aria-hidden="true">
          {Array.from({ length: caps.particles === "reduced" ? 6 : 18 }, (_, i) => <i key={i} style={{ ["--i" as string]: i }} />)}
        </div>
      )}
      <div className="ld-dock">
        {phase === "error" ? (
          <div className="ld-lost" role="alert">
            <strong>{t("load.lost")}</strong>
            <p>{t("load.lost_detail")}</p>
            <button type="button" onClick={() => void start()}>{t("load.retry")}</button>
          </div>
        ) : (
          <div className="ld-progress">
            <span className="ld-msg">{label}</span>
            <div className="ld-bar-shell">
              <EndCrystal side="left" />
              <div className="ld-bar-bezel">
                <div className="ld-bar-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label}>
                  <div className="ld-fill" style={{ width: `${pct}%` }}>
                    <span className="ld-bar-motes" aria-hidden="true" />
                  </div>
                  <span className="ld-pct">{pct}%</span>
                </div>
              </div>
              <EndCrystal side="right" />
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
