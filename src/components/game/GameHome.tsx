import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AmbientEffects } from "./AmbientEffects";
import { HomePanel } from "./HomePanels";
import { BattleView, type BattleSetup } from "./BattleView";
import { Modal } from "./Modal";
import { actions, battleTeam, teamPower, useGame } from "@/game/core/store";
import { LandscapeStage } from "./LandscapeStage";
import { GameArt, type GameArtName } from "./GameArt";

const ROUTES: Record<string, "/heroes" | "/campaign" | "/progress" | "/summon"> = { "nav-heroes": "/heroes", campaign: "/campaign", "nav-battle": "/campaign", profile: "/progress", summon: "/summon", "nav-summon": "/summon" };

export function GameHome() {
  const navigate = useNavigate();
  const g = useGame();
  const [panel, setPanel] = useState<string | null>(null);
  const [battle, setBattle] = useState<null | { setup: BattleSetup; onResult: (w: boolean) => void }>(null);
  const [result, setResult] = useState<boolean | null>(null);
  const [activeTab, setActiveTab] = useState("nav-home");
  const profileHero = battleTeam()[0] ?? null;
  useEffect(() => { actions.tick(); const t = setInterval(actions.tick, 5000); return () => clearInterval(t); }, []);

  const open = (id: string) => {
    if (id.startsWith("nav-")) setActiveTab(id);
    if (id === "nav-home") { setPanel(null); return; }
    const route = ROUTES[id];
    if (route) navigate({ to: route }); else setPanel(id);
  };

  return (
    <LandscapeStage scene="kingdom" resources>
      <AmbientEffects />
      <button onClick={() => open("profile")} className="reference-profile absolute left-[1.5%] top-[2%] z-40 flex h-[9%] w-[23%] items-center gap-[0.8cqw] rounded-full px-[1cqw] text-left">
        {profileHero && <img src={profileHero.portraitAsset} alt="" className="h-[4.2cqw] w-[4.2cqw] rounded-full border-2 border-gold-soft object-cover" />}
        <span className="min-w-0 flex-1"><b className="block truncate font-display text-[1.25cqw] text-gold-soft">{g.playerName}</b><span className="block font-ui text-[0.9cqw] font-bold">Lv.{g.playerLevel} · VIP {g.vip} · {teamPower().toLocaleString()}</span></span>
      </button>

      <div className="absolute left-[1.5%] top-[19%] z-30 flex flex-col gap-[1.1cqw]">
        <HomeAction id="events" art="chest" label="Eventos" open={open} />
        <HomeAction id="daily" art="diamond" label="Diário" open={open} />
        <HomeAction id="quests" art="exp" label="Missões" open={open} />
      </div>
      <div className="absolute right-[1.5%] top-[19%] z-30 flex flex-col gap-[1.1cqw]">
        <HomeAction id="mail" art="amulet" label="Correio" open={open} />
        <HomeAction id="friends" art="heroes" label="Amigos" open={open} />
        <HomeAction id="ranking" art="swords" label="Ranking" open={open} />
      </div>

      <Location id="arena" label="Arena" art="swords" x={23} y={47} open={open} />
      <Location id="tower" label="Torre" art="armor" x={91} y={32} open={open} />
      <Location id="heroes" label="Heróis" art="heroes" x={63} y={65} open={open} />
      <Location id="campaign" label="Campanha" art="campaign" x={50} y={48} open={open} large />
      <Location id="summon" label="Invocar" art="oracle" x={11} y={57} open={open} />
      <Location id="guild" label="Guilda" art="formation" x={77} y={22} open={open} />

      <nav aria-label="Menu principal" className="reference-dock absolute bottom-[2%] left-[15%] z-30 flex h-[14%] w-[70%] items-center justify-around rounded-[3cqw] px-[2%]">
        <DockButton id="nav-home" art="home" label="Home" active={activeTab === "nav-home"} open={open} />
        <DockButton id="nav-heroes" art="heroes" label="Heróis" active={activeTab === "nav-heroes"} open={open} />
        <DockButton id="nav-bag" art="chest" label="Bolsa" active={activeTab === "nav-bag"} open={open} />
        <DockButton id="nav-battle" art="swords" label="Batalha" active={activeTab === "nav-battle"} open={open} main />
        <DockButton id="nav-summon" art="oracle" label="Invocar" active={activeTab === "nav-summon"} open={open} />
        <DockButton id="nav-guild" art="formation" label="Guilda" active={activeTab === "nav-guild"} open={open} />
        <DockButton id="nav-market" art="gold" label="Mercado" active={activeTab === "nav-market"} open={open} />
      </nav>

      {panel && <HomePanel id={panel} onClose={() => { setPanel(null); setActiveTab("nav-home"); }} startBattle={(setup, onResult) => { setPanel(null); setBattle({ setup, onResult }); }} />}
      {battle && <BattleView setup={battle.setup} onEnd={(w) => { battle.onResult(w); setBattle(null); setResult(w); }} />}
      {result !== null && <Modal title={result ? "Vitória!" : "Derrota"} onClose={() => setResult(null)}><p className="text-sm text-ink-dim">{result ? "Recompensas adicionadas." : "Fortaleça seu time e tente de novo."}</p></Modal>}
    </LandscapeStage>
  );
}

function HomeAction({ id, art, label, open }: { id: string; art: GameArtName; label: string; open: (id: string) => void }) {
  return <button onClick={() => open(id)} className="reference-menu-button flex w-[6cqw] flex-col items-center font-display text-[0.85cqw] font-black"><GameArt name={art} className="h-[3.4cqw] w-[3.4cqw]" />{label}</button>;
}

function Location({ id, label, art, x, y, open, large = false }: { id: string; label: string; art: GameArtName; x: number; y: number; open: (id: string) => void; large?: boolean }) {
  return <button data-art={art} onClick={() => open(id === "heroes" ? "nav-heroes" : id)} className={`reference-location absolute z-20 flex h-[18%] w-[15%] -translate-x-1/2 -translate-y-1/2 items-end justify-center font-display font-black ${large ? "text-[1.45cqw]" : "text-[1.05cqw]"}`} style={{ left: `${x}%`, top: `${y}%` }}><span className="reference-location-label rounded-[0.35cqw] px-[1.2cqw] py-[0.35cqw]">{label}</span></button>;
}

function DockButton({ id, art, label, active, open, main = false }: { id: string; art: GameArtName; label: string; active: boolean; open: (id: string) => void; main?: boolean }) {
  return <button onClick={() => open(id)} aria-current={active ? "page" : undefined} className={`reference-dock-button relative flex h-full flex-1 flex-col items-center justify-center font-display text-[0.8cqw] font-black ${active ? "is-active" : ""} ${main ? "-translate-y-[22%]" : ""}`}><GameArt name={art} className={main ? "h-[5.5cqw] w-[5.5cqw]" : "h-[3.5cqw] w-[3.5cqw]"} /><span>{label}</span></button>;
}
