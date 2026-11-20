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
/** Compact premium numbers: 12.58M, 356K. */
const fmt = (n: number) => { n = Math.floor(n); if (n >= 1e9) return (n / 1e9).toFixed(2).replace(/\.?0+$/, "") + "B"; if (n >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M"; if (n >= 1e4) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K"; return n.toLocaleString("en-US"); };
const ROUTES: Record<string, "/heroes" | "/campaign"> = { "nav-heroes": "/heroes", campaign: "/campaign", "nav-battle": "/campaign" };

/** Live number boxes that cover the baked-in numbers (source px). */
function LiveBox({ x, y, w, h, children, size = 2.0 }: { x: number; y: number; w: number; h: number; children: React.ReactNode; size?: number }) {
  return (
    <div className="pointer-events-none absolute flex items-center justify-center rounded-md font-ui text-shadow-game font-black tracking-wide tabular-nums text-ink"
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

  // Single source of truth for the bottom-menu highlight: exactly one tab glows.
  const [activeTab, setActiveTab] = useState("nav-home");
  const open = (id: string) => {
    if (id.startsWith("nav-")) setActiveTab(id);
    if (id === "nav-home") { setPanel(null); return; }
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
          <LiveBox x={486} y={20} w={110} h={38}>{fmt(g.gold)}</LiveBox>
          <LiveBox x={706} y={20} w={110} h={38}>{fmt(g.diamonds)}</LiveBox>
          <LiveBox x={926} y={20} w={110} h={38}>{g.energy}/240</LiveBox>
          <LiveBox x={136} y={14} w={140} h={42} size={2.6}><span className="truncate font-ui normal-case tracking-wide text-gold-soft">{g.playerName}</span></LiveBox>
          <LiveBox x={136} y={51} w={96} h={34} size={2.2}><span className="rounded-md bg-panel-strong/95 px-2 py-0.5 text-ink">Lv.{g.playerLevel}</span></LiveBox>
          <LiveBox x={285} y={3} w={106} h={47} size={2.1}><span className="grid h-full w-full place-items-center rounded-full border border-gold text-gold-soft" style={{ background: "linear-gradient(180deg, var(--rarity-lr), var(--panel-strong))" }}>VIP {g.vip}</span></LiveBox>
          <LiveBox x={180} y={100} w={160} h={38} size={2.7}><span className="text-gold-soft">{fmt(teamPower())}</span></LiveBox>
        </>)}
        {HOTSPOTS.filter((h) => h.id === activeTab).map((h) => (
          <div key={`glow-${h.id}`} aria-hidden className={`nav-active-glow pointer-events-none absolute ${h.id === "nav-battle" ? "rounded-full" : "rounded-2xl"}`}
            style={{ left: pct(h.x, STAGE_W), top: pct(h.y, STAGE_H), width: pct(h.w, STAGE_W), height: pct(h.h, STAGE_H) }} />
        ))}
        {HOTSPOTS.map((h) => (
          <button key={h.id} aria-label={h.label} aria-current={h.id === activeTab ? "page" : undefined} onClick={() => open(h.id)}
            className="absolute rounded-2xl transition-all duration-150 active:scale-95 active:bg-gold-soft/20"
            style={{ left: pct(h.x, STAGE_W), top: pct(h.y, STAGE_H), width: pct(h.w, STAGE_W), height: pct(h.h, STAGE_H) }} />
        ))}
      </main>
      {panel && <HomePanel id={panel} onClose={() => { setPanel(null); setActiveTab("nav-home"); }} startBattle={(setup, onResult) => { setPanel(null); setBattle({ setup, onResult }); }} />}
      {battle && <BattleView setup={battle.setup} onEnd={(w) => { battle.onResult(w); setBattle(null); setResult(w); }} />}
      {result !== null && <Modal title={result ? "Vitória!" : "Derrota"} onClose={() => setResult(null)}><p className="text-sm text-ink-dim">{result ? "Recompensas adicionadas." : "Fortaleça seu time e tente de novo."}</p></Modal>}
    </div>
  );
}
