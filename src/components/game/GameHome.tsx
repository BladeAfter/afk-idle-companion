import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import scene from "@/assets/home-scene.webp";
import ui from "@/assets/home-ui.webp";
import { AmbientEffects } from "./AmbientEffects";
import { HOTSPOTS, STAGE_H, STAGE_W } from "./homeLayout";

const pct = (v: number, t: number) => `${(v / t) * 100}%`;

export function GameHome() {
  const navigate = useNavigate();
  const [toast, setToast] = useState<string | null>(null);
  const ping = (label: string) => {
    setToast(label);
    window.setTimeout(() => setToast((t) => (t === label ? null : t)), 1200);
  };

  return (
    <div className="relative flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-panel-strong">
      <img src={scene} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-xl" />
      <main
        className="relative max-h-full max-w-full overflow-hidden shadow-[0_0_40px_oklch(0_0_0/0.6)]"
        style={{ aspectRatio: `${STAGE_W} / ${STAGE_H}`, width: `min(100vw, calc(100dvh * ${STAGE_W / STAGE_H}))` }}
      >
        <img src={scene} alt="" width={STAGE_W} height={STAGE_H} className="absolute inset-0 h-full w-full" />
        <AmbientEffects />
        <img src={ui} alt="" width={STAGE_W} height={STAGE_H} className="pointer-events-none absolute inset-0 h-full w-full" />
        {HOTSPOTS.map((h) => (
          <button
            key={h.id}
            aria-label={h.label}
            onClick={() => (h.id === "nav-heroes" ? navigate({ to: "/heroes" }) : ping(h.label))}
            className="absolute rounded-2xl transition-all duration-150 active:scale-95 active:bg-gold-soft/20"
            style={{ left: pct(h.x, STAGE_W), top: pct(h.y, STAGE_H), width: pct(h.w, STAGE_W), height: pct(h.h, STAGE_H) }}
          />
        ))}
        {toast && (
          <div className="animate-fade-up pointer-events-none absolute inset-x-0 top-[78%] flex justify-center">
            <span className="game-frame rounded-full px-4 py-1.5 font-display text-xs font-bold uppercase tracking-widest text-gold-soft">
              {toast} · em breve
            </span>
          </div>
        )}
      </main>
    </div>
  );
}
