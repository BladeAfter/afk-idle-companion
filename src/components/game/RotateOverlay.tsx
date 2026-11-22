import { requestLandscape } from "@/lib/orientation";

/** Shown only on phones held upright: the game is horizontal-only, so we never render a tiny strip. */
export function RotateOverlay() {
  return (
    <div className="rotate-overlay" role="dialog" aria-label="Gire o celular para jogar">
      <div className="rotate-phone" aria-hidden><span /></div>
      <p className="rotate-title">Gire o celular para jogar</p>
      <p className="rotate-sub">Aetherfall é jogado na horizontal</p>
      <button type="button" className="rotate-button" onClick={() => void requestLandscape()}>Tela cheia</button>
    </div>
  );
}
