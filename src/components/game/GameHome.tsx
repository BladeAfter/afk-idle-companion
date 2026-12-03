import "./wallet.css";
import { useI18n as useInterfaceLanguage } from "@/i18n";
import { useEffect, useRef, useState } from "react";
import { homeProjection } from "./homeProjection";
import { useNavigate } from "@tanstack/react-router";
import { actions, useGame, profileHero } from "@/game/core/store";
import { ResourceCard } from "./ResourceCard";
import { HomePanel } from "./HomePanels";
import { BattleView, type BattleSetup } from "./BattleView";
import homeArt from "@/assets/landscape/home-vertical-convites2.webp.asset.json";
import { PORTRAIT_SPOTS } from "./homeLayout";
import profileFrame from "@/assets/hud/profile.webp.asset.json";
import { useServerFn } from "@tanstack/react-start";
import { claimReferral } from "@/lib/referral.functions";
import { tgInitData } from "./GuildOnline";

export function GameHome() {
  const {t:uiT}=useInterfaceLanguage();
  const homeLabel = (id:string) => uiT(({arena:"arena.title",campaign:"nav.battle",tower:"tower.title",events:"fortune.title","nav-guild":"guild.title",welfare:"temple.title","nav-summon":"nav.summon","nav-heroes":"nav.heroes","nav-wallet":"nav.wallet","nav-market":"market.title",invites:"ui.invites","nav-battle":"nav.battle","nav-home":"nav.home",quests:"missions.title","nav-bag":"market.bundle"} as Record<string,string>)[id] ?? "nav.home");

  const g = useGame();
  const avatar = profileHero();
  const stage = useRef<HTMLElement>(null);
  const [size,setSize] = useState({width:0,height:0});
  useEffect(()=>{const node=stage.current;if(!node)return;const measure=()=>{const r=node.getBoundingClientRect();setSize({width:r.width,height:r.height});};const observer=new ResizeObserver(measure);observer.observe(node);measure();return()=>observer.disconnect();},[]);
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
    if (id === "nav-wallet") { navigate({ to: "/wallet" }); return; }
    if (id === "nav-heroes") { navigate({ to: "/heroes" }); return; }
    if (id === "nav-summon") { navigate({ to: "/summon" }); return; }
    if (id === "nav-battle" || id === "campaign") { navigate({ to: "/campaign" }); return; }
    setPanel(id);
  };

  return (
    <div className="reference-viewport">
      <img src={homeArt.url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl" />
      <main ref={stage} className="portrait-stage home-stage" aria-label="Idle Multiverse">
        <img src={homeArt.url} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        <div className="home-footer-art" aria-hidden style={{backgroundImage:`url(${homeArt.url})`}} />
        {PORTRAIT_SPOTS.map((s) => (
          <button key={s.label} type="button" data-hotspot={s.id} onClick={() => open(s.id)} aria-label={homeLabel(s.id)} className={`portrait-spot ${s.id === "nav-wallet" ? "wallet-tab" : ""}`}
            style={{ left: `${homeProjection(s,size.width,size.height).left}%`, top: `${homeProjection(s,size.width,size.height).top}%`, width: `${homeProjection(s,size.width,size.height).width}%`, height: `${homeProjection(s,size.width,size.height).height}%` }}>
            {s.id === "nav-wallet" && <><img src="/menu/wallet.png" alt=""/><span>WALLET</span></>}
          </button>
        ))}
        <header className="portrait-top hud2">
          <button type="button" onClick={() => open("profile")} className="hud2-profile" aria-label={uiT("ui.open_profile")}>
            <img src={profileFrame.url} alt="" aria-hidden className="hud2-frame" />
            <span className="hud2-avatar"><img key={avatar.id} src={avatar.portraitAsset} alt={avatar.name} /></span>
            <b className="hud2-name">{g.playerName ?? "Viajante"}</b>
            <span className="hud2-lv">{uiT("temple.lv")}{g.playerLevel}<em>VIP {g.vip ?? 0}</em></span>
          </button>
          <ResourceCard resource="gold" value={g.gold} onClick={() => open("gold")} />
          <ResourceCard resource="diamonds" value={g.diamonds} onClick={() => open("diamonds")} />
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
