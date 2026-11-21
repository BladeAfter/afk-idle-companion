import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { actions, teamPower, useGame } from "@/game/core/store";
import { compact } from "@/lib/format";
import { HomePanel } from "./HomePanels";
import { BattleView, type BattleSetup } from "./BattleView";
import { LandscapeStage } from "./LandscapeStage";
import { HOTSPOTS, STAGE_H, STAGE_W } from "./homeLayout";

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
    if (id === "nav-heroes") { navigate({ to: "/heroes" }); return; }
    if (id === "nav-summon") { navigate({ to: "/summon" }); return; }
    if (id === "nav-battle" || id === "campaign") { navigate({ to: "/campaign" }); return; }
    setPanel(id);
  };

  return (
    <LandscapeStage scene="kingdom" resources={false} label="Aetherfall — Reino de Aether">
      {HOTSPOTS.map((spot) => (
        <button
          key={`${spot.id}-${spot.x}-${spot.y}`}
          type="button"
          aria-label={spot.label}
          aria-current={spot.id === "nav-home" ? "page" : undefined}
          data-hotspot={spot.id}
          onClick={() => open(spot.id)}
          className={`reference-hotspot ${spot.id === "nav-home" ? "is-active" : ""}`}
          style={{
            left: `${(spot.x / STAGE_W) * 100}%`,
            top: `${(spot.y / STAGE_H) * 100}%`,
            width: `${(spot.w / STAGE_W) * 100}%`,
            height: `${(spot.h / STAGE_H) * 100}%`,
          }}
        />
      ))}

      <div className="home-reference-resource left-[38.2%]" aria-label={`${g.gold} ouro`}>{compact(g.gold)}</div>
      <div className="home-reference-resource left-[53.4%]" aria-label={`${g.diamonds} diamantes`}>{compact(g.diamonds)}</div>
      <div className="home-reference-level">Lv.{g.playerLevel}</div>
      <div className="home-reference-profile" aria-label={`${g.playerName}, nível ${g.playerLevel}, VIP ${g.vip}`}>
        <strong>{g.playerName}</strong>
        <span>Lv.{g.playerLevel} · VIP {g.vip} · {compact(teamPower())} de poder</span>
      </div>

      {panel && <HomePanel id={panel} onClose={() => setPanel(null)} startBattle={(setup, onResult) => { setBattle(setup); setOnBattleResult(() => onResult); setPanel(null); }} />}
      {battle && (
        <BattleView
          setup={battle}
          onEnd={(win) => { onBattleResult?.(win); setBattle(null); }}
        />
      )}
    </LandscapeStage>
  );
}
