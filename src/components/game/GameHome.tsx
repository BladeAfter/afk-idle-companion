import { useState } from "react";
import { FantasyBackground } from "./FantasyBackground";
import { AmbientEffects } from "./AmbientEffects";
import { TopHUD } from "./TopHUD";
import { WorldNavigation } from "./WorldNavigation";
import { SideMenu } from "./SideMenu";
import { BottomNavigation } from "./BottomNavigation";
import type { NavTab, PlayerState } from "./types";

const DEMO_PLAYER: PlayerState = { name: "Wanderer", level: 27, xp: 6420, xpMax: 9000, gold: 1284500, diamonds: 3260, energy: 84, energyMax: 120 };

export function GameHome() {
  const [tab, setTab] = useState<NavTab>("home");
  const [toast, setToast] = useState<string | null>(null);
  const ping = (id: string) => {
    setToast(id);
    window.setTimeout(() => setToast((t) => (t === id ? null : t)), 1400);
  };

  return (
    <div className="flex h-[100dvh] w-full justify-center overflow-hidden bg-panel-strong font-ui">
      <main className="relative flex h-full w-full max-w-[480px] flex-col overflow-hidden">
        <FantasyBackground />
        <AmbientEffects />
        <TopHUD player={DEMO_PLAYER} />
        <section key={tab} className="animate-fade-up relative flex-1">
          {tab === "home" ? (
            <>
              <WorldNavigation onSelect={ping} />
              <SideMenu onSelect={ping} />
            </>
          ) : (
            <div className="absolute inset-0 grid place-items-center">
              <div className="game-frame rounded-2xl px-8 py-5 text-center">
                <p className="font-display text-lg font-bold uppercase tracking-widest text-gold-gradient">{tab}</p>
                <p className="mt-1 text-xs text-ink-dim">Coming soon</p>
              </div>
            </div>
          )}
          {toast && (
            <div className="animate-fade-up pointer-events-none absolute inset-x-0 bottom-3 z-40 flex justify-center">
              <span className="game-frame rounded-full px-4 py-1.5 font-display text-xs font-bold uppercase tracking-widest text-gold-soft">
                {toast} · coming soon
              </span>
            </div>
          )}
        </section>
        <BottomNavigation active={tab} onChange={setTab} />
      </main>
    </div>
  );
}
