import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import scene from "@/assets/home-scene.webp";
import ui from "@/assets/home-ui.webp";
import { AmbientEffects } from "./AmbientEffects";
import { HOTSPOTS, STAGE_H, STAGE_W } from "./homeLayout";
import { HomePanel } from "./HomePanels";
import { BattleView, type BattleSetup } from "./BattleView";
import { Modal } from "./Modal";
import { actions, teamPower, useGame } from "@/game/core/store";

const pct = (v: number, t: number) => `${(v / t) * 100}%`;
const fmt = (n: number) => Math.floor(n).toLocaleString("en-US");
const ROUTES: Record<string, "/heroes" | "/campaign"> = { "nav-heroes": "/heroes", campaign: "/campaign", "nav-battle": "/campaign" };

/** Live number boxes that cover the baked-in numbers (source px). */
function LiveBox({ x, y, w, h, children, size = 2.0 }: { x: number; y: number; w: number; h: number; children: React.ReactNode; size?: number }) {
  return (
    <div className="pointer-events-none absolute flex items-center justify-center rounded-md bg-panel-strong font-ui font-extrabold text-ink"
      style={{ left: pct(x, STAGE_W), top: pct(y, STAGE_H), width: pct(w, STAGE_W), height: pct(h, STAGE_H), fontSize: `${size}cqw` }}>
      {children}
    </div>
  );
}

export function GameHome() {
  const navigate = useNavigate();
  const g = useGame();
  const [panel, setPanel] = useState<string | null>(null);
  const [battle, setBattle] = useState<null | { setup: BattleSetup; onResult: (w: boolean) => void }>(null);
  const [result, setResult] = useState<boolean | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); actions.tick(); const t = setInterval(actions.tick, 5000); return () => clearInterval(t); }, []);

  const open = (id: string) => {
    if (id === "nav-home") return;
    const r = ROUTES[id];
    if (r) navigate({ to: r }); else setPanel(id);
  };

  return (
    <div className="relative flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-panel-strong">
      <img src={scene} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-xl" />
      <main className="relative max-h-full max-w-full overflow-hidden shadow-[0_0_40px_oklch(0_0_0/0.6)] [container-type:inline-size]"
        style={{ aspectRatio: `${STAGE_W} / ${STAGE_H}`, width: `min(100vw, calc(100dvh * ${STAGE_W / STAGE_H}))` }}>
        <img src={scene} alt="" width={STAGE_W} height={STAGE_H} className="absolute inset-0 h-full w-full" />
        <AmbientEffects />
        <img src={ui} alt="" width={STAGE_W} height={STAGE_H} className="pointer-events-none absolute inset-0 h-full w-full" />
        {mounted && (<>
          <LiveBox x={478} y={14} w={112} h={36}>{fmt(g.gold)}</LiveBox>
          <LiveBox x={696} y={14} w={112} h={36}>{fmt(g.diamonds)}</LiveBox>
          <LiveBox x={918} y={14} w={112} h={36}>{g.energy}/240</LiveBox>
          <LiveBox x={178} y={92} w={150} h={40} size={2.9}><span className="text-gold-gradient">{fmt(teamPower())}</span></LiveBox>
        </>)}
        {HOTSPOTS.map((h) => (
          <button key={h.id} aria-label={h.label} onClick={() => open(h.id)}
            className="absolute rounded-2xl transition-all duration-150 active:scale-95 active:bg-gold-soft/20"
            style={{ left: pct(h.x, STAGE_W), top: pct(h.y, STAGE_H), width: pct(h.w, STAGE_W), height: pct(h.h, STAGE_H) }} />
        ))}
      </main>
      {panel && <HomePanel id={panel} onClose={() => setPanel(null)} startBattle={(setup, onResult) => { setPanel(null); setBattle({ setup, onResult }); }} />}
      {battle && <BattleView setup={battle.setup} onEnd={(w) => { battle.onResult(w); setBattle(null); setResult(w); }} />}
      {result !== null && <Modal title={result ? "Vitória!" : "Derrota"} onClose={() => setResult(null)}><p className="text-sm text-ink-dim">{result ? "Recompensas adicionadas." : "Fortaleça seu time e tente de novo."}</p></Modal>}
    </div>
  );
}
