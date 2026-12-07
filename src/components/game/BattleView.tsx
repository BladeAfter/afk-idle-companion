import { actorGeometry, meleeApproach, percent, torso } from "./battle/combatGeometry";
import { CombatHealthBars } from "./battle/CombatHealthBars";
import { battleLayout } from "@/lib/battleLayout";
import "./battle/portrait-battle.css";
import { CombatSpriteEffects, type CombatSpriteFx } from "./battle/CombatSpriteEffects";
import { dragonBallPresentation, dragonBallDisplayName } from "@/game/combat/dragonBallPresentation";
import { ElementChart, ElementIcon } from "./ElementIcon";
import auraFrame from "@/assets/ui/battle-aura-frame.webp.asset.json";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { type HeroDef } from "@/game/heroes";
import { makeUnit, simulate, summarizeBattle, type BattleEffect, type BattleEvent, type BattleResult, type BattleSummary, type Unit } from "@/game/core/battle";
import { sceneIndex } from "@/game/core/scenes";
import { useGraphics } from "@/lib/graphics";
import { sceneUrl } from "@/lib/responsiveAssets";
import { playCombatVictory } from "@/lib/audio";
import type { WorldAmbience } from "@/game/core/ambience";
const SCENES = Object.entries(import.meta.glob("/src/assets/battle/scenes/*.webp", { eager: true, import: "default" }) as Record<string, string>).sort(([a], [b]) => a.localeCompare(b)).map(([, u]) => u);
import { BattleUnit, type UnitAnim } from "./battle/BattleUnit";
import { PhaserSpecials, type PhaserCast, type PhaserUnit } from "./battle/PhaserSpecials";
import { depthScale } from "./battle/arenaLayout";
import { useI18n } from "@/i18n";
import { heroName, skillName } from "@/i18n/gameText";
import { fxColor, isMelee, slotPos } from "./battle/arenaLayout";
import { preloadBattleAssets } from "./battle/preloadBattleAssets";
import { BossBattleHud } from "./battle/BossBattleHud";
import { createBattleCompletionGate } from "@/game/core/battleCompletion";

export interface BattleSetup { allies: HeroDef[]; enemies: HeroDef[]; enemyScale: number; seed: number; title: string; scene?: number; sceneUrl?: string; ambience?: WorldAmbience; result?: BattleResult }

type Fx = CombatSpriteFx;
type Dmg = { id: number; x: number; y: number; value: number; kind: "damage" | "heal" | "shield" | "buff" | "control" | "energy" | "cleanse" | "taunt" | "guard"; label: string; crit: boolean; side: Unit["side"]; detail: string; tag?: "advantage" | "resist" | undefined };

/** Real-time 5v5 arena: replays the deterministic simulation as a visible, animated fight. */
/** Socket centres (% of the aura frame art), top then clockwise-ish. */
const AURA_SOCKETS: [number, number][] = [[50, 18.5], [75.9, 31.7], [74.7, 54.2], [50, 64.6], [25.4, 54.2], [24.3, 31.7]];

export function BattleView({ setup, onEnd, overlay }: { setup: BattleSetup; onEnd: (win: boolean, summary: BattleSummary) => void; overlay?: ReactNode }) {
  const { t: tr, n } = useI18n();
  const { caps, backgrounded } = useGraphics();
  const layout=battleLayout();
  const defaultArena = sceneUrl("battle-forest", caps);
  const arenaUrl = setup.sceneUrl ?? (setup.scene ? SCENES[sceneIndex(setup.scene)] ?? defaultArena : defaultArena);
  const result = useMemo(() => setup.result ?? simulate(
    setup.allies.map((h, i) => makeUnit(h, "ally", i, 1)),
    setup.enemies.map((h, i) => makeUnit(h, "enemy", i, setup.enemyScale)), setup.seed), [setup]);
  const byId = useMemo(() => new Map(result.units.map((u) => [u.uid, u])), [result]);
  const summary = useMemo(() => summarizeBattle(result), [result]);

  const hasDragonBall=useMemo(()=>result.units.some(u=>!!u.hero.specialId),[result]);
  const usePhaser = hasDragonBall && caps.phaserSpecials;
  const phaserUnits=useMemo<PhaserUnit[]>(()=>result.units.map(u=>({id:u.uid,form:u.hero.specialId === "goku" ? "goku" : u.hero.specialId === "vegeta" ? "vegeta" : undefined,asset:u.hero.battleAsset??u.hero.portraitAsset,width:10.5*depthScale(slotPos(u.side,u.slot,layout).y),flip:u.side==="enemy"&&u.hero.universe!=="monsters"})),[result,layout]);
  const [phaserReady,setPhaserReady]=useState(!usePhaser);
  // Every sprite is decoded before the fight starts: no blank boxes or broken-image icons on slow Android/Telegram WebViews.
  const [assetsReady,setAssetsReady]=useState(false);
  useEffect(()=>{let live=true;void preloadBattleAssets(result.units.map(u=>u.hero)).then(()=>{if(live)setAssetsReady(true);});return()=>{live=false;};},[result]);
  const onPhaserReady=useCallback(()=>setPhaserReady(true),[]);
  const arenaRef = useRef<HTMLElement>(null);
  const [moveDuration,setMoveDuration] = useState<Record<string, number>>({});
  const [phaserCast,setPhaserCast]=useState<PhaserCast|null>(null);
  const [idx, setIdx] = useState(-1); // -1 = intro
  const [claimCompletion] = useState(createBattleCompletionGate);
  const boss = result.units.find(unit => unit.side === "enemy" && unit.hero.bossProfile);
  const playedEvents = result.events.slice(0, Math.max(0, idx + 1));
  const bossPhase = boss ? playedEvents.filter(event => event.target === boss.uid && event.effect?.type === "boss-phase").at(-1)?.effect?.amount ?? 1 : 1;
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [hp, setHp] = useState(() => new Map(result.units.map((u) => [u.uid, u.hp])));
  const [anim, setAnim] = useState<Record<string, UnitAnim>>({});
  const [pos, setPos] = useState<Record<string, { x: number; y: number }>>({});
  const [fx, setFx] = useState<Fx[]>([]);
  const [dmg, setDmg] = useState<Dmg[]>([]);
  const [energy, setEnergy] = useState<Record<string, number>>({});
  const [shields, setShields] = useState(() => new Map(result.units.map((unit) => [unit.uid, 0])));
  const [banner, setBanner] = useState<{ id: number; text: string; color?: string; duration?:number } | null>({ id: 0, text: tr("battle.start") });
  const [ended, setEnded] = useState<null | boolean>(null);
  const [chart, setChart] = useState(false);
  const [clock, setClock] = useState(90);
  const uid = useRef(1);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = useCallback((ms: number, f: () => void) => { timers.current.push(setTimeout(f, ms)); }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const home = (u: Unit) => slotPos(u.side, u.slot,layout);
  const where = (u: Unit) => pos[u.uid] ?? home(u);

  // intro
  useEffect(() => { if(phaserReady&&assetsReady)later(1200, () => { setBanner(null); setIdx(0); }); }, [later,phaserReady,assetsReady]);

  // countdown clock
  useEffect(() => {
    if (paused || ended !== null || idx < 0) return;
    const t = setInterval(() => setClock((c) => Math.max(0, c - 1)), 1000 / speed);
    return () => clearInterval(t);
  }, [paused, ended, idx < 0, speed]);

  const finish = useCallback(() => {
    if (!claimCompletion(result)) return;
    const win = result.win;
    setEnded(win);
    if (win) playCombatVictory();
    setAnim((a) => { const n = { ...a }; for (const u of result.units) if (u.side === (win ? "ally" : "enemy") && n[u.uid] !== "death") n[u.uid] = "victory"; return n; });
    later(win ? 1500 : 2600, () => onEnd(win, summary));
  }, [result, summary, later, onEnd, claimCompletion]);

  // play one event at a time
  useEffect(() => {
    if (idx < 0 || paused || ended !== null) return;
    if (idx >= result.events.length) { finish(); return; }
    const e: BattleEvent = result.events[idx]!;
    const a = byId.get(e.attacker)!, t = byId.get(e.target)!;
    if (e.effect) {
      if (e.effect.type === "boss-warning" || e.effect.type === "boss-phase") {
        setBanner({ id: uid.current++, text: e.effect.type === "boss-warning" ? tr("boss.warning") : tr("boss.phase", { n: e.effect.amount ?? 1 }), duration: 900 });
        later(900 / speed, () => { setBanner(null); setIdx(current => current + 1); });
        return;
      }
      const point = where(t);
      if (e.effect.type === "heal" || e.effect.type === "summon" || e.damage > 0) setHp((current) => new Map(current).set(t.uid, e.targetHp));
      if (e.effect.type === "summon") setAnim(current => ({ ...current, [t.uid]: "idle" }));
      if (e.effect.type === "shield" || e.absorbed) setShields((current) => new Map(current).set(t.uid, e.shieldRemaining ?? 0));
      if (e.damage > 0 && e.targetHp <= 0) setAnim((current) => ({ ...current, [t.uid]: "death" }));
      if (e.effect.type === "energy" && e.effect.energyAfter !== undefined) setEnergy((current) => ({ ...current, [t.uid]: e.effect!.energyAfter! }));
      const effectLabel: Record<BattleEffect["type"], string> = {
        heal: tr("battle.fx.heal"), shield: tr("battle.fx.shield"), taunt: tr("battle.fx.taunt"),
        buff: tr("battle.fx.buff"), energy: tr("battle.fx.energy"), slow: tr("battle.fx.slow"),
        "attack-down": tr("battle.fx.attackDown"), stun: tr("battle.fx.stun"), silence: tr("battle.fx.silence"),
        cleanse: tr("battle.fx.cleanse"), guard: tr("battle.fx.guard"),
        burn: tr("class.fx.burn"), poison: tr("class.fx.poison"), bleed: tr("class.fx.bleed"),
        freeze: tr("class.fx.freeze"), "defense-down": tr("class.fx.defense-down"),
        "boss-warning": tr("boss.warning"), "boss-phase": tr("boss.phase", { n: e.effect.amount ?? 1 }),
        summon: tr("boss.mechanic.summon"), corruption: tr("boss.mechanic.corruption"), counter: tr("boss.mechanic.counter"),
      };
      const amount = e.effect.amount ?? 0;
      const isNumeric = e.effect.type === "heal" || e.effect.type === "shield" || e.effect.type === "energy";
      const label = isNumeric ? `+${n(amount)}` : e.effect.type === "guard" ? `${effectLabel.guard} −${n(amount)}` : effectLabel[e.effect.type];
      if (!(e.effect.type === "shield" && amount === 0)) {
        const kind: Dmg["kind"] = e.effect.type === "heal" ? "heal" : e.effect.type === "shield" ? "shield" : e.effect.type === "energy" ? "energy" : e.effect.type === "buff" ? "buff" : e.effect.type === "cleanse" ? "cleanse" : e.effect.type === "taunt" ? "taunt" : e.effect.type === "guard" ? "guard" : "control";
        const color = kind === "heal" ? "#80f08a" : kind === "shield" || kind === "guard" ? "#80d9ff" : kind === "energy" ? "#ffe276" : kind === "control" ? "#d8a1ff" : "#ffe276";
        const damageId = uid.current++;
        setDmg((current) => [...current, { id: damageId, x: point.x, y: point.y - 8, value: amount, kind, label, crit: false, side: t.side, detail: "" }]);
        later(1000, () => setDmg((current) => current.filter((item) => item.id !== damageId)));
        setBanner({ id: uid.current++, duration: 680, text: effectLabel[e.effect.type], color });
      }
      later((e.damage > 0 ? 220 : 320) / speed, () => setIdx((current) => current + 1));
      return;
    }
    const sequence=result.events.slice(0,idx).filter(event=>event.attacker===a.uid&&(event.kind==="skill"||event.kind==="ultimate")&&event.primary!==false).length;
    const presentation=e.kind!=="attack"&&a.hero.specialId?dragonBallPresentation(a.hero.specialId,sequence):null;
    const D = (presentation?.duration ?? (e.kind === "ultimate" ? 1300 : 820)) / speed;
    const color = fxColor(a.hero.element);
    const tp = where(t), ap = where(a);
    const dragonSpecial=e.primary!==false&&e.kind!=="attack"&&!!a.hero.specialId;
    if(dragonSpecial){
      const variant=presentation?.variant??"default";
      setPhaserCast({id:idx,special:a.hero.specialId!,variant,casterId:a.uid,targetId:t.uid,x:ap.x,y:ap.y,tx:tp.x,ty:tp.y,duration:D});
    }

    const melee = isMelee(a.hero) && !dragonSpecial;

    if ((e.kind === "ultimate" && e.primary!==false) || dragonSpecial) {

      setBanner({ id: uid.current++, duration:D, text: dragonSpecial ? dragonBallDisplayName(a.hero.specialId!,sequence,tr) : (() => { const sk = a.hero.skills.find((s) => s.kind === "ultimate"); return sk ? skillName(a.hero, sk, tr) : tr("hd.kind_ult"); })(), color });
    }
    if (melee) {
      setAnim((s) => ({ ...s, [a.uid]: "run" }));
      const field = arenaRef.current, bounds = field?.getBoundingClientRect();
      const attacker = field && actorGeometry(field, a.uid), target = field && actorGeometry(field, t.uid);
      const approach = attacker && target && bounds ? percent(meleeApproach(attacker, target, bounds), bounds) : { x: (ap.x + tp.x) / 2, y: tp.y };
      setMoveDuration(m => ({ ...m, [a.uid]: D * .32 }));
      setPos((p) => ({ ...p, [a.uid]: approach }));
      later(D * 0.32, () => setAnim((s) => ({ ...s, [a.uid]: e.kind === "attack" ? "attack" : "skill" })));
    } else {
      setAnim((s) => ({ ...s, [a.uid]: e.kind === "attack" ? "attack" : "skill" }));
      if(!dragonSpecial){
      const id = uid.current++;
      setFx((f) => [...f, { id, kind: "bolt", casterId:a.uid,targetId:t.uid,travelMs:D*.45*speed, element:a.hero.element, signature:e.kind!=="attack"?a.hero.id:undefined, x: ap.x, y: ap.y, tx: tp.x, ty: tp.y, color, big: e.kind !== "attack" }]);
      later(D * 0.5, () => setFx((f) => f.filter((x) => x.id !== id)));
      }
    }

    later(D * 0.45, () => {
      setHp((m) => new Map(m).set(t.uid, e.targetHp));
      setShields((current) => new Map(current).set(t.uid, e.shieldRemaining ?? 0));
      if (!e.missed) setAnim((s) => ({ ...s, [t.uid]: e.targetHp <= 0 ? "death" : "hit" }));
      const fid = uid.current++, did = uid.current++;
      const extra = melee && e.kind !== "attack" ? [{ id: uid.current++, kind: "burst" as const, targetId:t.uid, element:a.hero.element, signature:a.hero.id, x: tp.x, y: tp.y, color, big: e.kind === "ultimate" }] : [];
      if(!dragonSpecial) setFx((f) => [...f, { id: fid, kind: melee ? "slash" : "burst", targetId:t.uid, element:a.hero.element, signature:e.kind!=="attack"?a.hero.id:undefined, x: tp.x, y: tp.y, color, big: e.kind === "ultimate" }, ...extra]);
      later(650, () => setFx((f) => f.filter((x) => !extra.some((y) => y.id === x.id))));
      const field = arenaRef.current, bounds = field?.getBoundingClientRect(), target = field && actorGeometry(field,t.uid);
      const damagePoint = target && bounds ? percent({x:target.feet.x,y:torso(target).y-target.height*.65},bounds) : tp;
      if (e.damage > 0 || e.missed) setDmg((current) => [...current, { id: did, x: damagePoint.x, y: damagePoint.y, value: e.damage, kind: e.missed ? "guard" : "damage", label: e.missed ? tr("class.fx.miss") : `−${n(e.damage)}`, crit: e.critical ?? false, side: t.side, tag: e.element, detail: e.missed ? "" : `ATK ${n(e.attack)} × ${e.multiplier.toFixed(1)} vs DEF ${n(e.defense)}` }]);
      if (e.absorbed && e.absorbed > 0) {
        const shieldDamageId = uid.current++;
        setDmg((current) => [...current, { id: shieldDamageId, x: damagePoint.x + 3, y: damagePoint.y, value: e.absorbed!, kind: "shield", label: `−${n(e.absorbed!)}`, crit: false, side: t.side, detail: "" }]);
        later(1100, () => setDmg((current) => current.filter((item) => item.id !== shieldDamageId)));
      }
      if (e.primary !== false && e.energyAfter !== undefined) setEnergy((current) => ({ ...current, [a.uid]: e.energyAfter! }));
      later(600, () => setFx((f) => f.filter((x) => x.id !== fid)));
      later(1100, () => setDmg((d) => d.filter((x) => x.id !== did)));
      if (e.targetHp > 0) later(330, () => setAnim((s) => (s[t.uid] === "hit" ? { ...s, [t.uid]: "idle" } : s)));
    });
    later(D * 0.7, () => {
      setMoveDuration(m => ({ ...m, [a.uid]: D * .3 }));
      setPos((p) => { const n = { ...p }; delete n[a.uid]; return n; });
      setAnim((s) => (s[a.uid] === "death" ? s : { ...s, [a.uid]: "idle" }));
    });
    later(D, () => setIdx((i) => i + 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, paused, ended]);

  const skip = () => {
    timers.current.forEach(clearTimeout); timers.current = [];
    const m = new Map(result.units.map((u) => [u.uid, u.hp]));
    const finalShields = new Map(result.units.map((unit) => [unit.uid, 0]));
    for (const e of result.events) {
      m.set(e.target, e.targetHp);
      finalShields.set(e.target, e.shieldRemaining ?? 0);
    }
    setHp(m); setPos({}); setFx([]); setDmg([]); setBanner(null); setPhaserCast(null);
    setShields(finalShields);
    setAnim(Object.fromEntries(result.units.map((u) => [u.uid, (m.get(u.uid) ?? 0) <= 0 ? "death" : "idle"])) as Record<string, UnitAnim>);
    setIdx(result.events.length);
    setTimeout(finish, 50);
  };


  return (
    <div className="reference-viewport battle-viewport fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-panel-strong">
      {caps.animatedBackgrounds && <img src={arenaUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-xl" />}
      <main className="reference-stage battle-portrait-stage" data-battle-layout={layout}>
        <section ref={arenaRef} data-phaser-battle data-assets-ready={assetsReady} className="battle-arena-view" aria-label={tr("battle.aria", { title: setup.title })}>
        {/* Arena */}
        <img src={arenaUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        {setup.ambience && caps.atmosphericFx && <div className={`battle-ambience is-${setup.ambience.kind}`} aria-hidden><span className="battle-ambience-light" /></div>}
        {caps.particles !== "none" && (
          <div className="pointer-events-none absolute inset-0">
            {Array.from({ length: caps.particles === "reduced" ? 5 : 14 }, (_, i) => (
              <span key={i} className="absolute h-1 w-1 rounded-full bg-gold-soft/80 blur-[1px]"
                style={{ left: `${(i * 37) % 100}%`, top: `${40 + ((i * 23) % 50)}%`, animation: `ambient-mote ${5 + (i % 4)}s linear ${i * 0.6}s infinite` }} />
            ))}
          </div>
        )}

        {/* Units */}
        {usePhaser && <PhaserSpecials units={phaserUnits} cast={phaserCast} paused={paused || backgrounded} onReady={onPhaserReady}/>}
        {result.units.map((u) => {
          const p = where(u);
          return <BattleUnit key={u.uid} combatId={u.uid} externalHealthBars bossPhase={u.uid === boss?.uid ? bossPhase : 1} moveDuration={moveDuration[u.uid] ?? 260} hero={u.hero} name={heroName(u.hero, tr)} side={u.side} x={p.x} y={p.y} anim={anim[u.uid] ?? "idle"} moving={!!pos[u.uid]} hpPct={((hp.get(u.uid) ?? 0) / u.maxHp) * 100} />;
        })}

        {setup.ambience && caps.atmosphericFx && caps.particles !== "none" && (
          <div className={`battle-ambience is-${setup.ambience.kind} is-particles`} aria-hidden>
            {Array.from({ length: setup.ambience.count }, (_, i) => (
              <i key={i} style={{
                left: `${(i * 61) % 100}%`,
                top: `${(i * 29) % 100}%`,
                animationDelay: `${(i * 0.73) % 7}s`,
                animationDuration: `${5 + (i % 5) * 1.6}s`,
              }} />
            ))}
          </div>
        )}

        {/* VFX */}
        {caps.combatSpriteFx !== "none" && <CombatSpriteEffects effects={fx} speed={speed} paused={paused || backgrounded} />}
        <CombatHealthBars units={result.units.map(u=>({id:u.uid,hero:u.hero,hpPct:((hp.get(u.uid)??0)/u.maxHp)*100,shieldPct:Math.min(100,((shields.get(u.uid)??0)/u.maxHp)*100)}))} />
        {dmg.map((d) => (
          <span key={d.id} className={`battle-damage-number pointer-events-none absolute z-[2100] font-display font-black italic text-shadow-game is-${d.kind} ${d.crit ? "is-crit" : ""}`}
            style={{ left: `${d.x}%`, top: `${d.y}%`, fontSize: d.crit ? "3.4cqw" : "2.5cqw", color: d.kind === "damage" ? (d.side === "enemy" ? "var(--color-gold-soft)" : "var(--hp-enemy)") : d.kind === "heal" ? "#80f08a" : d.kind === "shield" || d.kind === "guard" ? "#80d9ff" : d.kind === "energy" ? "#ffe276" : d.kind === "control" ? "#d8a1ff" : "#ffe276", animation: "dmg-float 1s ease-out forwards", WebkitTextStroke: "1px var(--color-panel-strong)" }}>
            {d.label}
            {d.tag && <small className={`battle-elem-tag is-${d.tag}`}>{d.tag === "advantage" ? tr("battle.advantage") : tr("battle.resist")}</small>}
          </span>
        ))}
        {banner && (
          <div key={banner.id} className="battle-event-banner pointer-events-none absolute left-1/2 top-[40%] z-[2200] whitespace-nowrap font-display font-black uppercase text-gold-gradient text-shadow-game"
            style={{ fontSize: "5cqw", animation: `banner-in ${(banner.duration??1200)/1000}s ease-out forwards`, filter: banner.color ? `drop-shadow(0 0 12px ${banner.color})` : undefined }}>
            {banner.text}
          </div>
        )}
        </section>

        {/* Reference HUD: menu, stage + round, speed, team element emblems. */}
        <div className="battle-hud-top">
        <button onClick={() => setPaused((p) => !p)} aria-label={paused ? tr("battle.continue") : tr("battle.menu")} className="battle-hud-menu"><span /><span /><span /></button>
        <div className="battle-hud-title">
          <strong>{setup.title.toLocaleUpperCase()}</strong>
          <small>{tr("battle.round")}</small>
          <b>{Math.min(result.events.length, Math.max(1, idx + 1))}</b>
        </div>
        <button onClick={() => setSpeed((v) => (v === 1 ? 2 : 1))} className="battle-hud-speed" aria-label={tr("battle.speed", { n: speed })}><i aria-hidden><ElementIcon element="lightning" className="h-full w-full" /></i>x{speed}</button>
        </div>
        {boss && <BossBattleHud boss={boss} hp={hp.get(boss.uid) ?? boss.hp} shield={shields.get(boss.uid) ?? 0} phase={bossPhase} events={playedEvents} intro={idx < 0 && assetsReady} />}
        <div className="battle-hud-bottom">
        {(["ally", "enemy"] as const).map((side) => (
          <button key={side} type="button" onClick={() => { setPaused(true); setChart(true); }} aria-label={tr("battle.elemental")} className={`battle-hud-emblem is-${side}`}>
            <img src={auraFrame.url} alt="" aria-hidden draggable={false} />{AURA_SOCKETS.map(([x, y], i) => { const u = result.units.filter((q) => q.side === side)[i]; return <span key={i} style={{ left: `${x}%`, top: `${y}%` }}>{u && <ElementIcon element={u.hero.element} className="h-full w-full" />}</span>; })}
          </button>
        ))}
        </div>
        {chart && <ElementChart onClose={() => { setChart(false); setPaused(false); }} />}

        {paused && ended === null && <div className="battle-pause-menu"><p>{tr("battle.pause")}</p><button onClick={() => setPaused(false)}>{tr("battle.continue")}</button><button onClick={() => { setPaused(false); skip(); }}>{tr("battle.skip")}</button></div>}
        {ended === false && (
          <div className="animate-fade-up absolute inset-x-[8%] top-[34%] z-[2400] rounded-2xl border border-gold bg-panel-strong/90 p-[3cqw] text-center shadow-2xl">
            <p className="font-display font-black text-gold-soft text-shadow-game" style={{ fontSize: "6cqw" }}>{ended ? tr("battle.victory") : tr("arena.defeat_up")}</p>
            <p className="mt-[1cqw] font-ui text-[1.5cqw] font-bold text-ink">{tr("battle.team_damage_short")} · <span className="text-gold-soft">{n(summary.allyDamage)}</span></p>
            <p className="font-ui text-[1.1cqw] text-ink-dim">{tr("battle.top_damage", { name: summary.heroes[0]?.name ?? "—", damage: n(summary.heroes[0]?.damage ?? 0) })}</p>
          </div>
        )}
        {overlay && <div className="absolute inset-0 z-[3000]">{overlay}</div>}
      </main>
    </div>
  );
}
