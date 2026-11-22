import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";
import { releaseOrientation, requestLandscape } from "@/lib/orientation";

/** Shown only on phones held upright outside the Home: the rest of the game is horizontal-only. */
export function RotateOverlay() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const isHome = path === "/";
  useEffect(() => { if (isHome) releaseOrientation(); else void requestLandscape(); }, [isHome]);
  if (isHome) return null;
  return (
    <div className="rotate-overlay" role="dialog" aria-label="Gire o celular para jogar">
      <div className="rotate-phone" aria-hidden><span /></div>
      <p className="rotate-title">Gire o celular para jogar</p>
      <p className="rotate-sub">Esta tela é jogada na horizontal</p>
      <button type="button" className="rotate-button" onClick={() => void requestLandscape()}>Tela cheia</button>
    </div>
  );
}
