import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { actions, useGame } from "@/game/core/store";
import { compact } from "@/lib/format";
import { HomePanel } from "./HomePanels";
import { BattleView, type BattleSetup } from "./BattleView";
import { GameArt, type GameArtName } from "./GameArt";
import homeArt from "@/assets/landscape/home-vertical.webp.asset.json";
import { PORTRAIT_SPOTS } from "./homeLayout";

export function GameHome() {
  const g = useGame();
  const navigate = useNavigate();
  const [panel, setPanel] = useState<string | null>(null);
  const [battle, setBattle] = useState<BattleSetup | null>(null);
  const [onBattleResult, setOnBattleResult] = useState<((win: boolean) => void) | null>(null);

  useEffect(() => {
    actions.tick();
    const timer = setInterval(actions.tick, 5000);
    return () => clearInterval(timer);
  }, []);

  const open = (id: string) => {
    if (id === "nav-home") return;
    if (id === "profile") { navigate({ to: "/progress" }); return; }
    if (id === "tower") { navigate({ to: "/tower" }); return; }
    if (id === "arena") { navigate({ to: "/arena" }); return; }
    if (id === "guild" || id === "nav-guild") { navigate({ to: "/guild" }); return; }
    if (id === "welfare") { navigate({ to: "/temple" }); return; }
    if (id === "nav-market") { navigate({ to: "/market" }); return; }
    if (id === "nav-heroes") { navigate({ to: "/heroes" }); return; }
    if (id === "nav-summon") { navigate({ to: "/summon" }); return; }
    if (id === "nav-battle" || id === "campaign") { navigate({ to: "/campaign" }); return; }
    setPanel(id);
  };

  return (
    <div className="reference-viewport">
      <img src={homeArt.url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl" />
      <main className="portrait-stage" aria-label="Aetherfall — Reino de Aether">
        <img src={homeArt.url} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        {PORTRAIT_SPOTS.map((s) => (
          <button key={s.label} type="button" data-hotspot={s.id} onClick={() => open(s.id)} aria-label={s.label} className="portrait-spot"
            style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.w}%`, height: `${s.h}%` }}>
          </button>
        ))}
        <header className="portrait-top">
          <button type="button" onClick={() => open("profile")} className="portrait-profile" aria-label="Abrir perfil">
            <span className="portrait-avatar"><GameArt name="heroes" className="h-full w-full" /></span>
            <span className="min-w-0"><b className="block truncate">{g.playerName ?? "Viajante"}</b><small>Lv.{g.playerLevel} <em>VIP {g.vip ?? 0}</em></small></span>
          </button>
          <button type="button" onClick={() => open("gold")} className="portrait-res"><GameArt name="gold" className="portrait-res-art" />{compact(g.gold)}<i aria-hidden>+</i></button>
          <button type="button" onClick={() => open("diamonds")} className="portrait-res"><GameArt name="diamond" className="portrait-res-art" />{compact(g.diamonds)}<i aria-hidden>+</i></button>
        </header>
      {panel && <HomePanel id={panel} onClose={() => setPanel(null)} startBattle={(setup, onResult) => { setBattle(setup); setOnBattleResult(() => onResult); setPanel(null); }} />}
      {battle && (
        <BattleView
          setup={battle}
          onEnd={(win) => { onBattleResult?.(win); setBattle(null); }}
        />
      )}
      </main>
    </div>
  );
}
