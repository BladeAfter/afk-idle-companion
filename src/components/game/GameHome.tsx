import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { actions, useGame } from "@/game/core/store";
import { compact } from "@/lib/format";
import { HomePanel } from "./HomePanels";
import { BattleView, type BattleSetup } from "./BattleView";
import { GameArt, type GameArtName } from "./GameArt";
import homeArt from "@/assets/landscape/home-vertical.webp.asset.json";
import { PORTRAIT_SPOTS } from "./homeLayout";
import profileFrame from "@/assets/hud/profile.webp.asset.json";
import pillL from "@/assets/hud/pill-l.webp.asset.json";
import pillR from "@/assets/hud/pill-r.webp.asset.json";
import avatarArt from "@/assets/hud/avatar.webp.asset.json";
import invitesIcon from "@/assets/invites/invites-icon.webp";
import { useServerFn } from "@tanstack/react-start";
import { claimReferral } from "@/lib/referral.functions";
import { tgInitData } from "./GuildOnline";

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

  const claim = useServerFn(claimReferral);
  useEffect(() => {
    const t = setTimeout(() => {
      const init = tgInitData();
      if (!init || !new URLSearchParams(init).get("start_param") || sessionStorage.getItem("ref-claimed")) return;
      sessionStorage.setItem("ref-claimed", "1");
      claim({ data: { initData: init } }).catch(() => sessionStorage.removeItem("ref-claimed"));
    }, 1500);
    return () => clearTimeout(t);
  }, [claim]);

  const open = (id: string) => {
    if (id === "nav-home") return;
    if (id === "invites") { navigate({ to: "/invites" }); return; }
    if (id === "profile") { navigate({ to: "/progress" }); return; }
    if (id === "tower") { navigate({ to: "/tower" }); return; }
    if (id === "arena") { navigate({ to: "/arena" }); return; }
    if (id === "guild" || id === "nav-guild") { navigate({ to: "/guild" }); return; }
    if (id === "welfare") { navigate({ to: "/temple" }); return; }
    if (id === "events") { navigate({ to: "/fortune" }); return; }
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
        <div className="home-invites" aria-hidden><img src={invitesIcon} alt="" /><span>CONVITES</span></div>
        {PORTRAIT_SPOTS.map((s) => (
          <button key={s.label} type="button" data-hotspot={s.id} onClick={() => open(s.id)} aria-label={s.label} className="portrait-spot"
            style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.w}%`, height: `${s.h}%` }}>
          </button>
        ))}
        <header className="portrait-top hud2">
          <button type="button" onClick={() => open("profile")} className="hud2-profile" aria-label="Abrir perfil">
            <img src={profileFrame.url} alt="" aria-hidden className="hud2-frame" />
            <span className="hud2-avatar"><img src={avatarArt.url} alt="" /></span>
            <b className="hud2-name">{g.playerName ?? "Viajante"}</b>
            <span className="hud2-lv">Lv.{g.playerLevel}<em>VIP {g.vip ?? 0}</em></span>
          </button>
          <button type="button" onClick={() => open("gold")} className="hud2-pill"><img src={pillL.url} alt="" aria-hidden className="hud2-frame" /><GameArt name="gold" className="hud2-ico" /><b>{compact(g.gold)}</b><i aria-hidden>+</i></button>
          <button type="button" onClick={() => open("diamonds")} className="hud2-pill is-r"><img src={pillR.url} alt="" aria-hidden className="hud2-frame" /><GameArt name="diamond" className="hud2-ico" /><b>{compact(g.diamonds)}</b><i aria-hidden>+</i></button>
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
