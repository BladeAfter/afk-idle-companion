import { dragonBallPresentation } from "@/game/combat/dragonBallPresentation";
import { ElementChart, ElementIcon } from "./ElementIcon";
import auraFrame from "@/assets/ui/battle-aura-frame.webp.asset.json";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { type HeroDef } from "@/game/heroes";
import { makeUnit, simulate, summarizeBattle, type BattleEvent, type BattleResult, type BattleSummary, type Unit } from "@/game/core/battle";
import arenaDefault from "@/assets/landscape/battle-forest.webp.asset.json";
import { sceneIndex } from "@/game/core/scenes";
import type { WorldAmbience } from "@/game/core/ambience";
const SCENES = Object.entries(import.meta.glob("/src/assets/battle/scenes/*.webp", { eager: true, import: "default" }) as Record<string, string>).sort(([a], [b]) => a.localeCompare(b)).map(([, u]) => u);
import { BattleUnit, type UnitAnim } from "./battle/BattleUnit";
import { ImportedSpecial, type ImportedCast } from "./battle/ImportedSpecial";
import { PhaserSpecials, type PhaserCast, type PhaserUnit } from "./battle/PhaserSpecials";
import { depthScale } from "./battle/arenaLayout";
import { useI18n } from "@/i18n";
import { heroName, skillName } from "@/i18n/gameText";
import { elementFx, fxColor, isMelee, slashFx, slotPos } from "./battle/arenaLayout";

export interface BattleSetup { allies: HeroDef[]; enemies: HeroDef[]; enemyScale: number; seed: number; title: string; scene?: number; sceneUrl?: string; ambience?: WorldAmbience; result?: BattleResult }

type Fx = { id: number; kind: "burst" | "slash" | "bolt"; x: number; y: number; color: string; big?: boolean; img?: string; tx?: number; ty?: number };
type Dmg = { id: number; x: number; y: number; value: number; crit: boolean; side: Unit["side"]; detail: string; tag?: "advantage" | "resist" | undefined };

/** Real-time 5v5 arena: replays the deterministic simulation as a visible, animated fight. */
/** Socket centres (% of the aura frame art), top then clockwise-ish. */
const AURA_SOCKETS: [number, number][] = [[50, 18.5], [75.9, 31.7], [74.7, 54.2], [50, 64.6], [25.4, 54.2], [24.3, 31.7]];

export function BattleView({ setup, onEnd, overlay }: { setup: BattleSetup; onEnd: (win: boolean, summary: BattleSummary) => void; overlay?: ReactNode }) {
  const { t: tr, n } = useI18n();
  const arenaUrl = setup.sceneUrl ?? (setup.scene ? SCENES[sceneIndex(setup.scene)] ?? arenaDefault.url : arenaDefault.url);
  const result = useMemo(() => setup.result ?? simulate(
    setup.allies.map((h, i) => makeUnit(h, "ally", i, 1)),
    setup.enemies.map((h, i) => makeUnit(h, "enemy", i, setup.enemyScale)), setup.seed), [setup]);
  const byId = useMemo(() => new Map(result.units.map((u) => [u.uid, u])), [result]);
  const summary = useMemo(() => summarizeBattle(result), [result]);

  const hasDragonBall=useMemo(()=>result.units.some(u=>!!u.hero.specialId),[result]);
  const phaserUnits=useMemo<PhaserUnit[]>(()=>result.units.map(u=>({id:u.hero.id+":"+u.side,asset:u.hero.battleAsset??u.hero.portraitAsset,width:10.5*depthScale(slotPos(u.side,u.slot).y),flip:u.side==="enemy"&&u.hero.universe!=="monsters"})),[result]);
  const [phaserReady,setPhaserReady]=useState(!hasDragonBall);
  const onPhaserReady=useCallback(()=>setPhaserReady(true),[]);
  const [phaserCast,setPhaserCast]=useState<PhaserCast|null>(null);
  const [idx, setIdx] = useState(-1); // -1 = intro
  const [importedCast,setImportedCast]=useState<ImportedCast|null>(null);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [hp, setHp] = useState(() => new Map(result.units.map((u) => [u.uid, u.hp])));
  const [anim, setAnim] = useState<Record<string, UnitAnim>>({});
  const [pos, setPos] = useState<Record<string, { x: number; y: number }>>({});
  const [fx, setFx] = useState<Fx[]>([]);
  const [dmg, setDmg] = useState<Dmg[]>([]);
  const [energy, setEnergy] = useState<Record<string, number>>({});
  const [banner, setBanner] = useState<{ id: number; text: string; color?: string } | null>({ id: 0, text: tr("battle.start") });
  const [flash, setFlash] = useState<{ id: number; color: string } | null>(null);
  const [ended, setEnded] = useState<null | boolean>(null);
  const [chart, setChart] = useState(false);
  const [clock, setClock] = useState(90);
  const uid = useRef(1);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = useCallback((ms: number, f: () => void) => { timers.current.push(setTimeout(f, ms)); }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const home = (u: Unit) => slotPos(u.side, u.slot);
  const where = (u: Unit) => pos[u.uid] ?? home(u);

  // intro
  useEffect(() => { if(phaserReady)later(1200, () => { setBanner(null); setIdx(0); }); }, [later,phaserReady]);

  // countdown clock
  useEffect(() => {
    if (paused || ended !== null || idx < 0) return;
    const t = setInterval(() => setClock((c) => Math.max(0, c - 1)), 1000 / speed);
    return () => clearInterval(t);
  }, [paused, ended, idx < 0, speed]);

  const finish = useCallback(() => {
    const win = result.win;
    setEnded(win);
    setAnim((a) => { const n = { ...a }; for (const u of result.units) if (u.side === (win ? "ally" : "enemy") && n[u.uid] !== "death") n[u.uid] = "victory"; return n; });
    later(win ? 1500 : 2600, () => onEnd(win, summary));
  }, [result, summary, later, onEnd]);

  // play one event at a time
  useEffect(() => {
    if (idx < 0 || paused || ended !== null) return;
    if (idx >= result.events.length) { finish(); return; }
    const e: BattleEvent = result.events[idx]!;
    const a = byId.get(e.attacker)!, t = byId.get(e.target)!;
    const sequence=result.events.slice(0,idx).filter(event=>event.attacker===a.uid&&event.kind!=="attack").length;
    const presentation=e.kind!=="attack"&&a.hero.specialId?dragonBallPresentation(a.hero.specialId,sequence):null;
    const D = (presentation?.duration ?? (e.kind === "ultimate" ? 1300 : 820)) / speed;
    const color = fxColor(a.hero.element);
    const tp = where(t), ap = where(a);
    const dragonSpecial=e.kind!=="attack"&&!!a.hero.specialId;
    if(dragonSpecial){
      const variant=presentation?.variant??"default";
      setPhaserCast({id:idx,special:a.hero.specialId!,variant,casterId:a.hero.id+":"+a.side,targetId:t.hero.id+":"+t.side,x:ap.x,y:ap.y,tx:tp.x,ty:tp.y,duration:D});
      setImportedCast(null);
    } else if(e.kind!=="attack" && a.hero.sourceId!==undefined){
      setImportedCast({id:idx,special:a.hero.specialId??a.hero.id.replace("bc-",""),x:ap.x,y:ap.y,tx:tp.x,ty:tp.y,duration:D});
    }
    const melee = isMelee(a.hero) && !dragonSpecial;
    const dir = a.side === "ally" ? -1 : 1;

    if (e.kind === "ultimate") {
      setFlash({ id: uid.current++, color });
      setBanner({ id: uid.current++, text: (() => { const sk = a.hero.skills.find((s) => s.kind === "ultimate"); return sk ? skillName(a.hero, sk, tr) : tr("hd.kind_ult"); })(), color });
    }
    if (melee) {
      setAnim((s) => ({ ...s, [a.uid]: "run" }));
      setPos((p) => ({ ...p, [a.uid]: { x: tp.x + dir * 9, y: tp.y } }));
      later(D * 0.32, () => setAnim((s) => ({ ...s, [a.uid]: e.kind === "attack" ? "attack" : "skill" })));
    } else {
      setAnim((s) => ({ ...s, [a.uid]: e.kind === "attack" ? "attack" : "skill" }));
      if(!dragonSpecial){
      const id = uid.current++;
      setFx((f) => [...f, { id, kind: "bolt", x: ap.x - dir * 4, y: ap.y - 14, tx: tp.x, ty: tp.y - 12, color, big: e.kind !== "attack", img: elementFx(a.hero.element) }]);
      later(D * 0.5, () => setFx((f) => f.filter((x) => x.id !== id)));
      }
    }

    later(D * 0.45, () => {
      setHp((m) => new Map(m).set(t.uid, e.targetHp));
      setAnim((s) => ({ ...s, [t.uid]: e.targetHp <= 0 ? "death" : "hit" }));
      const fid = uid.current++, did = uid.current++;
      const extra = melee && e.kind !== "attack" ? [{ id: uid.current++, kind: "burst" as const, x: tp.x, y: tp.y - 12, color, big: e.kind === "ultimate", img: elementFx(a.hero.element) }] : [];
      setFx((f) => [...f, { id: fid, kind: melee ? "slash" : "burst", x: tp.x, y: tp.y - 12, color, big: e.kind === "ultimate", img: melee ? slashFx(a.hero.element) : elementFx(a.hero.element) }, ...extra]);
      later(650, () => setFx((f) => f.filter((x) => !extra.some((y) => y.id === x.id))));
      setDmg((d) => [...d, { id: did, x: tp.x + (Math.random() * 6 - 3), y: tp.y - 22, value: e.damage, crit: e.kind !== "attack", side: t.side, tag: e.element, detail: `ATK ${n(e.attack)} × ${e.multiplier.toFixed(1)} vs DEF ${n(e.defense)}` }]);
      setEnergy((en) => ({ ...en, [a.uid]: e.kind === "ultimate" ? 0 : Math.min(3, (en[a.uid] ?? 0) + 1) }));
      later(600, () => setFx((f) => f.filter((x) => x.id !== fid)));
      later(1100, () => setDmg((d) => d.filter((x) => x.id !== did)));
      if (e.targetHp > 0) later(330, () => setAnim((s) => (s[t.uid] === "hit" ? { ...s, [t.uid]: "idle" } : s)));
    });
    later(D * 0.7, () => {
      setPos((p) => { const n = { ...p }; delete n[a.uid]; return n; });
      setAnim((s) => (s[a.uid] === "death" ? s : { ...s, [a.uid]: "idle" }));
    });
    later(D, () => setIdx((i) => i + 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, paused, ended]);

  const skip = () => {
    timers.current.forEach(clearTimeout); timers.current = [];
    const m = new Map(result.units.map((u) => [u.uid, u.hp]));
    for (const e of result.events) m.set(e.target, e.targetHp);
    setHp(m); setPos({}); setFx([]); setDmg([]); setBanner(null); setPhaserCast(null);
    setAnim(Object.fromEntries(result.units.map((u) => [u.uid, (m.get(u.uid) ?? 0) <= 0 ? "death" : "idle"])) as Record<string, UnitAnim>);
    setIdx(result.events.length);
    setTimeout(finish, 50);
  };


  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-panel-strong">
      <img src={arenaUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-xl" />
      <main className="reference-stage">
        <section data-phaser-battle className="battle-arena-view" aria-label={tr("battle.aria", { title: setup.title })}>
        {/* Arena */}
        <img src={arenaUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        {setup.ambience && <div className={`battle-ambience is-${setup.ambience.kind}`} aria-hidden><span className="battle-ambience-light" /></div>}
        <div className="pointer-events-none absolute inset-0">
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i} className="absolute h-1 w-1 rounded-full bg-gold-soft/80 blur-[1px]"
              style={{ left: `${(i * 37) % 100}%`, top: `${40 + ((i * 23) % 50)}%`, animation: `ambient-mote ${5 + (i % 4)}s linear ${i * 0.6}s infinite` }} />
          ))}
        </div>

        {/* Units */}
        <ImportedSpecial cast={importedCast}/>
        {hasDragonBall&&<PhaserSpecials units={phaserUnits} cast={phaserCast} paused={paused} onReady={onPhaserReady}/>}
        {result.units.map((u) => {
          const p = where(u);
          return <BattleUnit key={u.uid} hero={u.hero} name={heroName(u.hero, tr)} side={u.side} x={p.x} y={p.y} anim={anim[u.uid] ?? "idle"} moving={!!pos[u.uid]} hpPct={((hp.get(u.uid) ?? 0) / u.maxHp) * 100} />;
        })}

        {setup.ambience && (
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
        {fx.map((f) => f.kind === "bolt" ? <Bolt key={f.id} f={f} speed={speed} /> : f.img ? (
          <img key={f.id} src={f.img} alt="" className="pointer-events-none absolute z-[2000]"
            style={{ left: `${f.x}%`, top: `${f.y}%`, width: f.big ? "48%" : f.kind === "slash" ? "30%" : "26%", filter: `drop-shadow(0 0 8px ${f.color})`,
              transform: `translate(-50%, -50%)${f.kind === "slash" ? "" : ""}`, animation: `${f.kind === "slash" ? "fx-swing" : "fx-sprite"} 560ms ease-out forwards` }} />
        ) : (
          <div key={f.id} className="pointer-events-none absolute z-[2000]" style={{ left: `${f.x}%`, top: `${f.y}%`, width: f.big ? "34%" : "18%", aspectRatio: f.kind === "slash" ? "3 / 1" : "1",
            background: f.kind === "slash" ? `linear-gradient(90deg, transparent, ${f.color} 40%, var(--color-ink) 50%, ${f.color} 60%, transparent)` : `radial-gradient(circle, var(--color-ink) 0 8%, ${f.color} 18%, transparent 65%)`,
            borderRadius: f.kind === "slash" ? "50%" : "9999px", filter: `drop-shadow(0 0 10px ${f.color})`, mixBlendMode: "screen",
            animation: `${f.kind === "slash" ? "fx-slash" : "fx-burst"} 520ms ease-out forwards` }} />
        ))}
        {dmg.map((d) => (
          <span key={d.id} className={`battle-damage-number pointer-events-none absolute z-[2100] font-display font-black italic text-shadow-game ${d.crit ? "is-crit" : ""}`}
            style={{ left: `${d.x}%`, top: `${d.y}%`, fontSize: d.crit ? "3.4cqw" : "2.5cqw", color: d.side === "enemy" ? "var(--color-gold-soft)" : "var(--hp-enemy)", animation: "dmg-float 1s ease-out forwards", WebkitTextStroke: "1px var(--color-panel-strong)" }}>
            -{n(d.value)}
            {d.tag && <small className={`battle-elem-tag is-${d.tag}`}>{d.tag === "advantage" ? tr("battle.advantage") : tr("battle.resist")}</small>}
          </span>
        ))}
        {flash && <div key={flash.id} className="pointer-events-none absolute inset-0 z-[1900]" style={{ background: `radial-gradient(circle at 50% 55%, ${flash.color}, transparent 70%)`, animation: "ult-flash 700ms ease-out forwards" }} />}
        {banner && (
          <div key={banner.id} className="battle-event-banner pointer-events-none absolute left-1/2 top-[40%] z-[2200] whitespace-nowrap font-display font-black uppercase text-gold-gradient text-shadow-game"
            style={{ fontSize: "5cqw", animation: "banner-in 1.2s ease-out forwards", filter: banner.color ? `drop-shadow(0 0 12px ${banner.color})` : undefined }}>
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

/** Projectile that travels from caster to target. */
function Bolt({ f, speed }: { f: Fx; speed: number }) {
  const [go, setGo] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => requestAnimationFrame(() => setGo(true))); return () => cancelAnimationFrame(r); }, []);
  if (f.img) return (
    <img src={f.img} alt="" className="pointer-events-none absolute z-[2000]"
      style={{ left: `${go ? f.tx : f.x}%`, top: `${go ? f.ty : f.y}%`, width: f.big ? "16%" : "11%", transform: "translate(-50%, -50%)",
        filter: `drop-shadow(0 0 10px ${f.color})`, animation: "fx-spin 400ms linear infinite", transition: `left ${300 / speed}ms ease-in, top ${300 / speed}ms ease-in` }} />
  );
  return (
    <div className="pointer-events-none absolute z-[2000] rounded-full"
      style={{ left: `${go ? f.tx : f.x}%`, top: `${go ? f.ty : f.y}%`, width: f.big ? "7%" : "4.5%", aspectRatio: "1", transform: "translate(-50%, -50%)",
        background: `radial-gradient(circle, var(--color-ink) 0 15%, ${f.color} 35%, transparent 70%)`, boxShadow: `0 0 18px 6px ${f.color}`, mixBlendMode: "screen",
        transition: `left ${300 / speed}ms ease-in, top ${300 / speed}ms ease-in` }} />
  );
}
