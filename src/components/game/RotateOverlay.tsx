import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";
import { enterFullscreen, releaseOrientation, requestLandscape } from "@/lib/orientation";
import { useViewport } from "@/lib/viewport";
import { battleLayout } from "@/lib/battleLayout";

/** Landscape guidance plus a real user-gesture fallback for Telegram's fullscreen request. */
export function RotateOverlay() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => s.location.searchStr });
  const viewport = useViewport();
  const isHome = path === "/" || battleLayout(search) === "portrait";
  useEffect(() => {
    if (isHome) releaseOrientation();
    else void requestLandscape();
  }, [isHome]);

  const request = () => {
    if (isHome) enterFullscreen(true);
    else void requestLandscape(true);
  };
  const showFloating =
    !viewport.fullscreen &&
    viewport.fullscreenSupported &&
    viewport.fullscreenError !== "UNSUPPORTED" &&
    (isHome || viewport.landscape);

  return (
    <>
      {showFloating && (
        <div className="fullscreen-request">
          <button type="button" onClick={request}>
            {viewport.fullscreenError ? "Tentar tela cheia" : "Tela cheia"}
          </button>
          {viewport.fullscreenError && viewport.fullscreenError !== "ALREADY_FULLSCREEN" && (
            <span role="status">Toque para liberar a tela cheia</span>
          )}
        </div>
      )}
      {!isHome && (
        <div className="rotate-overlay" role="dialog" aria-label="Gire o celular para jogar">
          <div className="rotate-phone" aria-hidden>
            <span />
          </div>
          <p className="rotate-title">Gire o celular para jogar</p>
          <p className="rotate-sub">Esta tela é jogada na horizontal</p>
          <button type="button" className="rotate-button" onClick={request}>
            Tela cheia
          </button>
        </div>
      )}
    </>
  );
}
