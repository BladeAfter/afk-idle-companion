import { useI18n as useInterfaceLanguage } from "@/i18n";
import { useState } from "react";
import { ALL_HEROES, type HeroDef } from "@/game/heroes";
import { SUMMON_COST, idleRatePerMin, stageLabel } from "@/game/core/economy";
import { actions, battleTeam, teamPower, useGame } from "@/game/core/store";
import { enemyTeam } from "@/game/core/enemies";
import type { BattleSetup } from "./BattleView";
import { GoldBtn, Modal, Row } from "./Modal";
import { GameArt, type GameArtName } from "./GameArt";
import { MissionsPanel } from "./MissionsPanel";
import { useI18n } from "@/i18n";
import { LanguageButton } from "./LanguageSelector";

function ProfilePanel({ onClose }: { onClose: () => void }) {
  const g = useGame();
  const { t, n } = useI18n();
  return (
    <Modal title={t("profile.title")} onClose={onClose}>
      <Row><span className="flex-1">{t("profile.level")}</span><b className="text-gold-soft">{g.playerLevel}</b></Row>
      <Row><span className="flex-1">VIP</span><b className="text-gold-soft">{g.vip}</b></Row>
      <Row><span className="flex-1">{t("profile.team_power")}</span><b className="text-gold-soft">{n(Math.floor(teamPower()))}</b></Row>
      <Row><span className="flex-1">{t("profile.campaign")}</span><b>{stageLabel(g.stage)}</b></Row>
      <Row><span className="flex-1">{t("profile.tower_floor")}</span><b>{g.towerFloor}</b></Row>
      <Row><span className="flex-1">{t("profile.arena_points")}</span><b>{n(g.arenaPoints)}</b></Row>
      <Row><span className="flex-1">{t("profile.battles")}</span><b>{n(g.stats.battles)}</b></Row>
      <Row>
        <span className="flex-1">{t("lang.title")}</span><LanguageButton />
      </Row>
    </Modal>
  );
}

const fmt = (n: number) => Math.floor(n).toLocaleString("en-US");
const Res = ({ name }: { name: GameArtName }) => <GameArt name={name} className="inline-block h-5 w-5 align-[-5px]" />;
type StartBattle = (s: BattleSetup, onResult: (win: boolean) => void) => void;

export function HomePanel({ id, onClose, startBattle }: { id: string; onClose: () => void; startBattle: StartBattle }) {
  const {t:uiT}=useInterfaceLanguage();
  const g = useGame();
  const [msg, setMsg] = useState<string | null>(null);
  const [pulled, setPulled] = useState<HeroDef | null>(null);
  const flash = (m: string) => setMsg(m);
  const Note = () => (msg ? <p className="mt-2 text-center text-xs text-gold-soft">{msg}</p> : null);

  if (id === "quests") return <MissionsPanel onClose={onClose} />;
  switch (id) {
    case "profile": return <ProfilePanel onClose={onClose} />;
    case "gold": case "diamonds": case "energy": case "nav-market": return (
      <Modal title={uiT("market.title")} onClose={onClose}>
        <Row><span className="flex-1"><Res name="gold" />{uiT("fortune.prize_gold",{n:100000})}</span><GoldBtn onClick={() => flash(actions.buy(100, { gold: 100_000 }) ? "+100,000 gold" : uiT("server.m22"))}><Res name="diamond" /> 100</GoldBtn></Row>
        <Row><span className="flex-1"><Res name="gold" />{uiT("fortune.prize_gold",{n:1200000})}</span><GoldBtn onClick={() => flash(actions.buy(1000, { gold: 1_200_000 }) ? "+1,200,000 gold" : uiT("server.m22"))}><Res name="diamond" /> 1000</GoldBtn></Row>
        <Row><span className="flex-1"><Res name="energy" />{uiT("fortune.prize_energy",{n:60})}</span><GoldBtn onClick={() => flash(actions.buy(50, { energy: 60 }) ? "+60 energia" : uiT("server.m22"))}><Res name="diamond" /> 50</GoldBtn></Row>
        <Row><span className="flex-1"><Res name="energy" />{uiT("fortune.prize_energy",{n:240})}</span><GoldBtn onClick={() => flash(actions.buy(180, { energy: 240 }) ? "+240 energia" : uiT("server.m22"))}><Res name="diamond" /> 180</GoldBtn></Row>
        <p className="text-xs text-ink-dim">{uiT("ui.energy_hint")}</p><Note />
      </Modal>);
    case "daily": return (
      <Modal title={uiT("ui.daily")} onClose={onClose}>
        <Row><span className="flex-1">{uiT("fortune.prize_gold",{n:50000})+" · 100"}<Res name="diamond" /> · 60 <Res name="energy" />{" · 10 "+uiT("ui.shards")}</span><GoldBtn disabled={actions.isToday(g.lastDaily)} onClick={() => flash(actions.claimDaily() ? uiT("missions.claimed_msg") : "Já recebido hoje")}>{actions.isToday(g.lastDaily) ? uiT("missions.received") : uiT("missions.claim")}</GoldBtn></Row><Note />
      </Modal>);
    case "welfare": case "events": return (
      <Modal title={id === "events" ? "Events · 7-Day Login" : "Welfare · Sign-in"} onClose={onClose}>
        <div className="mb-3 grid grid-cols-7 gap-1">{[1, 2, 3, 4, 5, 6, 7].map((d) => <div key={d} className={`rounded-lg p-1 text-center text-[10px] ${d <= g.signinDay ? "bg-gold-gradient text-panel-strong" : "bg-panel"}`}>D{d}<br /><Res name="diamond" />{d === 7 ? 500 : 50 * d}</div>)}</div>
        <GoldBtn disabled={actions.isToday(g.signinLast)} onClick={() => { const d = actions.signIn(); flash(d ? `+${d} diamantes` : "Volte amanhã"); }}>{actions.isToday(g.signinLast) ? "Volte amanhã" : "Assinar hoje"}</GoldBtn><Note />
      </Modal>);
    case "quests": {
      const qs = [
        { id: "q-stage5", t: "Vencer 5 fases da campanha", done: g.stats.stagesWon >= 5, r: 200 },
        { id: "q-upg10", t: "Evoluir heróis 10 vezes", done: g.stats.upgrades >= 10, r: 150 },
        { id: "q-sum3", t: "Invocar 3 vezes", done: g.stats.summons >= 3, r: 300 },
        { id: "q-idle3", t: "Coletar recompensa AFK 3 vezes", done: g.stats.idleClaims >= 3, r: 100 },
        { id: "q-tower5", t: "Chegar ao andar 5 da torre", done: g.towerFloor > 5, r: 250 },
      ];
      return <Modal title={uiT("missions.title")} onClose={onClose}>{qs.map((q) => { const c = g.questsClaimed.includes(q.id); return <Row key={q.id}><span className="flex-1 text-sm">{q.t}<br /><span className="text-[10px] text-ink-dim"><Res name="diamond" /> {q.r}</span></span><GoldBtn disabled={!q.done || c} onClick={() => actions.claimQuest(q.id, q.r)}>{c ? "Feito" : q.done ? uiT("missions.claim") : uiT("missions.in_progress")}</GoldBtn></Row>; })}</Modal>;
    }
    case "mail": {
      const mails = [{ id: "m-welcome", t: "Bem-vindo, herói!", d: 500, gd: 100_000 }, { id: "m-bc", t: "Chegada dos heróis Black Clover", d: 1000, gd: 0 }];
      return <Modal title={uiT("ui.mail")} onClose={onClose}>{mails.map((m) => { const c = g.mailClaimed.includes(m.id); return <Row key={m.id}><span className="flex-1 text-sm">{m.t}<br /><span className="text-[10px] text-ink-dim"><Res name="diamond" /> {m.d}{m.gd ? <> · <Res name="gold" /> {fmt(m.gd)}</> : ""}</span></span><GoldBtn disabled={c} onClick={() => actions.claimMail(m.id, m.d, m.gd)}>{c ? "Lido" : uiT("missions.claim")}</GoldBtn></Row>; })}</Modal>;
    }
    case "ranking": case "friends": case "nav-guild": case "guild": {
      const me = teamPower();
      const others = ["Kaito", "Mirelle", "Draven", "Sakura", "Orion", "Lyra"].map((n, i) => ({ n, p: Math.round(me * (1.6 - i * 0.2)) }));
      const list = [...others, { n: "Dragonia (você)", p: me }].sort((a, b) => b.p - a.p);
      const title = id === "ranking" ? uiT("arena.ranking") : id === "friends" ? "Friends" : "Guild · Black Bulls";
      return (
        <Modal title={title} onClose={onClose}>
          {list.map((r, i) => <Row key={r.n}><b className="w-6 text-gold">{i + 1}</b><span className="flex-1 text-sm">{r.n}</span><span className="flex items-center gap-1 text-xs text-gold-soft"><Res name="swords" />{fmt(r.p)}</span></Row>)}
          {id === "friends" && <GoldBtn onClick={() => { actions.addGold(5000); flash("Enviou e recebeu presentes: +5,000 gold"); }}>{uiT("ui.exchange_gifts")}</GoldBtn>}
          {id !== "ranking" && id !== "friends" && <GoldBtn onClick={() => { actions.addGold(20_000); flash("Contribuição feita: +20,000 gold"); }}>{uiT("ui.guild_checkin")}</GoldBtn>}<Note />
        </Modal>);
    }
    case "guide": return (
      <Modal title={uiT("ui.guide")} onClose={onClose}><ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-dim"><li>{uiT("ui.guide_team")}</li><li>{uiT("ui.guide_campaign")}</li><li>{uiT("ui.guide_idle")}</li><li>{uiT("ui.guide_upgrade")}</li><li>{uiT("ui.guide_tower")}</li></ol></Modal>);
    case "adventure": case "nav-bag": {
      const p = actions.pendingIdle(); const r = idleRatePerMin(g.stage);
      return (
        <Modal title={id === "nav-bag" ? "Bag" : "Adventure · AFK Rewards"} onClose={onClose}>
          {id === "nav-bag" ? (<>
            <Row><span className="flex-1"><Res name="gold" />{uiT("temple.gold")}</span><b>{fmt(g.gold)}</b></Row><Row><span className="flex-1"><Res name="diamond" />{uiT("temple.diamonds")}</span><b>{fmt(g.diamonds)}</b></Row><Row><span className="flex-1"><Res name="energy" />{uiT("ui.energy")}</span><b>{g.energy}</b></Row><Row><span className="flex-1"><Res name="exp" />{uiT("ui.hero_exp")}</span><b>{fmt(g.exp)}</b></Row>
            {Object.entries(g.shards).map(([hid, n]) => <Row key={hid}><span className="flex-1 text-sm">{ALL_HEROES.find((h) => h.id === hid)?.name}{uiT("ui.shards")}</span><b>{n}</b></Row>)}
          </>) : (<>
            <p className="mb-2 text-xs text-ink-dim">{uiT("ui.per_minute")}<Res name="gold" /> {fmt(r.gold)} · <Res name="exp" /> {fmt(r.exp)} (máx. 12h)</p>
            <Row><span className="flex-1"><Res name="gold" /> {fmt(p.gold)} · <Res name="exp" /> {fmt(p.exp)} · <Res name="diamond" /> {p.diamonds}</span><GoldBtn onClick={() => { const l = actions.claimIdle(); flash(`+${fmt(l.gold)} gold`); }}>{uiT("missions.collect")}</GoldBtn></Row>
          </>)}<Note />
        </Modal>);
    }
    case "summon": case "nav-summon": return (
      <Modal title={uiT("summon.summon")} onClose={onClose}>
        {pulled && <img src={pulled.portraitAsset} alt={pulled.name} className="animate-fade-up mx-auto mb-2 w-48 rounded-xl" />}
        {pulled && <p className="mb-2 text-center text-sm text-gold-soft">{pulled.name}{" · +10 "+uiT("ui.shards")}</p>}
        <GoldBtn onClick={async () => { const h = await actions.summon(); if (h) setPulled(h); else flash(uiT("server.m22")); }}>{uiT("nav.summon")+" · "}<Res name="diamond" /> {SUMMON_COST}</GoldBtn><Note />
      </Modal>);
    case "tower": {
      const go = () => {
        const seed = 1000 + g.towerFloor;
        const scale = 0.7 * Math.pow(1.12, g.towerFloor - 1);
        startBattle({ allies: battleTeam(), enemies: enemyTeam(seed), enemyScale: scale, seed, title: `Tower · Floor ${g.towerFloor}` }, (win) => { if (win) actions.winTower(); });
      };
      return (
        <Modal title={uiT("tower.title")} onClose={onClose}>
          <Row><span className="flex-1">{uiT("ui.current_floor")}{g.towerFloor}</span><span className="flex items-center gap-1 text-xs text-gold-soft"><Res name="swords" />{fmt(teamPower())}</span></Row>
          <p className="mb-3 text-xs text-ink-dim">{uiT("ui.floor_hint")}<Res name="diamond" />{uiT("ui.reward_gold")}</p>
          <GoldBtn onClick={go}>{uiT("formation.fight")}</GoldBtn>
        </Modal>);
    }
    default: return null;
  }
}
