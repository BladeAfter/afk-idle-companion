import "./wallet.css";
import { useI18n as useInterfaceLanguage } from "@/i18n";
import { useEffect, useRef, useState } from "react";
import { homeProjection } from "./homeProjection";
import { useNavigate } from "@tanstack/react-router";
import { actions, useGame, profileHero } from "@/game/core/store";
import { ResourceCard } from "./ResourceCard";
import { HomePanel } from "./HomePanels";
import { effectiveVipLevel, vipUnclaimedGiftLevels } from "@/game/core/vip";
import { BattleView, type BattleSetup } from "./BattleView";
import { useGraphics } from "@/lib/graphics";
import { scenePreviewUrl, sceneUrl } from "@/lib/responsiveAssets";
import { useHydrated } from "@tanstack/react-router";
import { PORTRAIT_SPOTS } from "./homeLayout";
import profileFrame from "@/assets/hud/profile.webp.asset.json";
import { useServerFn } from "@tanstack/react-start";
import { claimReferral } from "@/lib/referral.functions";
import { tgInitData } from "./GuildOnline";
import { PlayerAvatar } from "./PlayerAvatar";
import { PromoPackPopup } from "./PromoPack";

const HOME_PLAQUE_LABELS = [
  { id: "arena", key: "nav.arena", x: 11.73, y: 22.59, w: 12.77, h: 2.06, variant: "" },
  { id: "tower", key: "nav.tower", x: 81.68, y: 22.59, w: 12.57, h: 2.06, variant: "" },
  { id: "events", key: "fortune.title", x: 11.1, y: 39.71, w: 13.61, h: 1.94, variant: "" },
  { id: "campaign", key: "nav.campaign", x: 43.56, y: 37.52, w: 18.64, h: 2.19, variant: "is-featured" },
  { id: "nav-guild", key: "guild.title", x: 82.09, y: 40.32, w: 13.4, h: 1.94, variant: "" },
  { id: "welfare", key: "temple.title", x: 12.15, y: 54.64, w: 13.19, h: 2.06, variant: "" },
  { id: "nav-summon", key: "summon.title", x: 39.16, y: 57.19, w: 28.9, h: 2.19, variant: "is-wide" },
  { id: "nav-heroes", key: "nav.heroes", x: 81.88, y: 57.19, w: 13.19, h: 2.06, variant: "" },
  { id: "nav-market", key: "market.title", x: 14.66, y: 72.98, w: 15.92, h: 2.19, variant: "" },
  { id: "invites", key: "ui.invite_short", x: 74.55, y: 77.23, w: 18.43, h: 2.31, variant: "" },
] as const;

const HOME_BAR_LABELS = [
  { id: "nav-battle", key: "nav.campaign", left: 4.3, width: 18.2, isHome: false },
  { id: "nav-wallet", key: "nav.wallet", left: 23.1, width: 16.8, isHome: false },
  { id: "nav-home", key: "nav.home", left: 42.8, width: 14.5, isHome: true },
  { id: "quests", key: "missions.title", left: 60.4, width: 16.8, isHome: false },
  { id: "nav-bag", key: "inventory.title", left: 77.9, width: 18.2, isHome: false },
] as const;

export function GameHome() {
  const {t:uiT}=useInterfaceLanguage();
  const homeLabel = (id:string) => uiT(({arena:"nav.arena",campaign:"nav.campaign",tower:"nav.tower",events:"fortune.title","nav-guild":"guild.title",welfare:"temple.title","nav-summon":"summon.title","nav-heroes":"nav.heroes","nav-wallet":"nav.wallet","nav-market":"market.title",invites:"ui.invite_short","nav-battle":"nav.campaign","nav-home":"nav.home",quests:"missions.title","nav-bag":"inventory.title"} as Record<string,string>)[id] ?? "nav.home");

  const g = useGame();
  const { caps } = useGraphics();
  const hydrated = useHydrated();
  const homeBgUrl = hydrated ? sceneUrl("home-vertical", caps) : scenePreviewUrl("home-vertical");
  const avatar = profileHero(g);
  const stage = useRef<HTMLElement>(null);
  const [size,setSize] = useState({width:0,height:0});
  useEffect(()=>{const node=stage.current;if(!node)return;const measure=()=>{const r=node.getBoundingClientRect();setSize({width:r.width,height:r.height});};const observer=new ResizeObserver(measure);observer.observe(node);measure();return()=>observer.disconnect();},[]);
  const navigate = useNavigate();
  const [panel, setPanel] = useState<string | null>(null);
  const [battle, setBattle] = useState<BattleSetup | null>(null);
  const [onBattleResult, setOnBattleResult] = useState<((win: boolean) => void) | null>(null);

  useEffect(() => {
    actions.tick();
    const timer = setInterval(() => { if (!document.hidden) actions.tick(); }, 5000);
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
    if (id === "vip") { navigate({ to: "/vip" }); return; }
    if (id === "invites") { navigate({ to: "/invites" }); return; }
    if (id === "profile") { navigate({ to: "/progress" }); return; }
    if (id === "tower") { navigate({ to: "/tower" }); return; }
    if (id === "arena") { navigate({ to: "/arena" }); return; }
    if (id === "guild" || id === "nav-guild") { navigate({ to: "/guild" }); return; }
    if (id === "welfare") { navigate({ to: "/temple" }); return; }
    if (id === "events") { navigate({ to: "/fortune" }); return; }
    if (id === "nav-market") { navigate({ to: "/market" }); return; }
    if (id === "nav-bag") { navigate({ to: "/inventory" }); return; }
    if (id === "nav-wallet") { navigate({ to: "/wallet" }); return; }
    if (id === "nav-heroes") { navigate({ to: "/heroes" }); return; }
    if (id === "nav-summon") { navigate({ to: "/summon" }); return; }
    if (id === "nav-battle" || id === "campaign") { navigate({ to: "/campaign" }); return; }
    setPanel(id);
  };

  return (
    <div className="reference-viewport">
      {caps.animatedBackgrounds && <img src={homeBgUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl" />}
      <main ref={stage} className="portrait-stage home-stage" aria-label="Idle Multiverse">
        <img src={homeBgUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        {HOME_PLAQUE_LABELS.map((item) => {
          const pos = homeProjection({ id: item.id, label: item.id, x: item.x, y: item.y, w: item.w, h: item.h }, size.width, size.height);
          return (
            <span key={item.id} aria-hidden className={`home-plaque-label ${item.variant}`} style={{ left: `${pos.left}%`, top: `${pos.top}%`, width: `${pos.width}%`, height: `${pos.height}%` }}>
              {uiT(item.key)}
            </span>
          );
        })}
        <div className="home-footer-art" aria-hidden style={{backgroundImage:`url(${homeBgUrl})`}} />
        <div className="home-footer-labels" aria-hidden>
          {HOME_BAR_LABELS.map((item) => (
            <span key={item.id} className={`home-bar-label${item.isHome ? " is-home" : ""}`} style={{ left: `${item.left}%`, width: `${item.width}%` }}>
              {uiT(item.key)}
            </span>
          ))}
        </div>
        {PORTRAIT_SPOTS.map((s) => (
          <button key={s.label} type="button" data-hotspot={s.id} onClick={() => open(s.id)} aria-label={homeLabel(s.id)} className="portrait-spot"
            style={{ left: `${homeProjection(s,size.width,size.height).left}%`, top: `${homeProjection(s,size.width,size.height).top}%`, width: `${homeProjection(s,size.width,size.height).width}%`, height: `${homeProjection(s,size.width,size.height).height}%` }} />
        ))}
        <header className="portrait-top hud2">
          <div className="hud2-profile hud2-profile-wrap">
            <button type="button" onClick={() => open("profile")} className="hud2-profile-hit" aria-label={uiT("ui.open_profile")} />
            <img src={profileFrame.url} alt="" aria-hidden className="hud2-frame" />
            <PlayerAvatar hero={avatar} name={avatar?.name ?? g.playerName} className="hud2-avatar" eager />
            <b className="hud2-name">{g.playerName ?? "Viajante"}</b>
            <span className="hud2-lv">
              {uiT("temple.lv")}{g.playerLevel}
              <button
                type="button"
                className="hud2-vip-btn"
                onClick={() => open("vip")}
                aria-label={`${uiT("vip.title")} — VIP ${effectiveVipLevel(g.vip, g.vipExp)}`}
              >
                VIP {effectiveVipLevel(g.vip, g.vipExp)}
                {vipUnclaimedGiftLevels(effectiveVipLevel(g.vip, g.vipExp), g.vipClaimedGifts).length > 0 && <i className="hud2-vip-dot" aria-hidden />}
              </button>
            </span>
          </div>
          <ResourceCard resource="gold" value={g.gold} />
          <ResourceCard resource="diamonds" value={g.diamonds} />
        </header>
      {panel && <HomePanel id={panel} onClose={() => setPanel(null)} startBattle={(setup, onResult) => { setBattle(setup); setOnBattleResult(() => onResult); setPanel(null); }} />}
      <PromoPackPopup blocked={!!battle || !!panel} />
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
