import { useEffect } from "react";
import { requestPortrait } from "@/lib/orientation";
import { useViewport } from "@/lib/viewport";

/** Portrait fullscreen helper button for Telegram and mobile browsers (never asks to rotate). */
export function RotateOverlay() {
  const viewport = useViewport();
  useEffect(() => {
    void requestPortrait();
  }, []);

  const request = () => { void requestPortrait(true); };
  const showFloating =
    !viewport.fullscreen &&
    viewport.fullscreenSupported &&
    viewport.fullscreenError !== "UNSUPPORTED";

  if (!showFloating) return null;
  return (
    <div className="fullscreen-request">
      <button type="button" onClick={request}>
        {viewport.fullscreenError ? "Tentar tela cheia" : "Tela cheia"}
      </button>
      {viewport.fullscreenError && viewport.fullscreenError !== "ALREADY_FULLSCREEN" && (
        <span role="status">Toque para liberar a tela cheia</span>
      )}
    </div>
  );
}
