import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type HeroDef } from "@/game/heroes";
import { makeUnit, simulate, summarizeBattle, unitPower, type BattleEvent, type BattleSummary, type Unit } from "@/game/core/battle";
import arena from "@/assets/battle/arena.webp";
import { BattleUnit, type UnitAnim } from "./battle/BattleUnit";
import { elementFx, fxColor, isMelee, slashFx, slotPos } from "./battle/arenaLayout";
import { GameArt } from "./GameArt";

export interface BattleSetup { allies: HeroDef[]; enemies: HeroDef[]; enemyScale: number; seed: number; title: string }

type Fx = { id: number; kind: "burst" | "slash" | "bolt"; x: number; y: number; color: string; big?: boolean; img?: string; tx?: number; ty?: number };
type Dmg = { id: number; x: number; y: number; value: number; crit: boolean; side: Unit["side"]; detail: string };
const fmt = (n: number) => n.toLocaleString("en-US");

/** Real-time 5v5 arena: replays the deterministic simulation as a visible, animated fight. */
export function BattleView({ setup, onEnd }: { setup: BattleSetup; onEnd: (win: boolean, summary: BattleSummary) => void }) {
  const result = useMemo(() => simulate(
    setup.allies.map((h, i) => makeUnit(h, "ally", i, 1)),
    setup.enemies.map((h, i) => makeUnit(h, "enemy", i, setup.enemyScale)), setup.seed), [setup]);
  const byId = useMemo(() => new Map(result.units.map((u) => [u.uid, u])), [result]);
  const summary = useMemo(() => summarizeBattle(result), [result]);

  const [idx, setIdx] = useState(-1); // -1 = intro
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [auto, setAuto] = useState(true);
  const [hp, setHp] = useState(() => new Map(result.units.map((u) => [u.uid, u.hp])));
  const [anim, setAnim] = useState<Record<string, UnitAnim>>({});
  const [pos, setPos] = useState<Record<string, { x: number; y: number }>>({});
  const [fx, setFx] = useState<Fx[]>([]);
  const [dmg, setDmg] = useState<Dmg[]>([]);
  const [energy, setEnergy] = useState<Record<string, number>>({});
  const [banner, setBanner] = useState<{ id: number; text: string; color?: string } | null>({ id: 0, text: "BATTLE START" });
  const [flash, setFlash] = useState<{ id: number; color: string } | null>(null);
  const [ended, setEnded] = useState<null | boolean>(null);
  const [clock, setClock] = useState(90);
  const uid = useRef(1);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = useCallback((ms: number, f: () => void) => { timers.current.push(setTimeout(f, ms)); }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const home = (u: Unit) => slotPos(u.side, u.slot);
  const where = (u: Unit) => pos[u.uid] ?? home(u);

  // intro
  useEffect(() => { later(1200, () => { setBanner(null); setIdx(0); }); }, [later]);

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
    later(2600, () => onEnd(win, summary));
  }, [result, summary, later, onEnd]);

  // play one event at a time
  useEffect(() => {
    if (idx < 0 || paused || ended !== null) return;
    if (idx >= result.events.length) { finish(); return; }
    const e: BattleEvent = result.events[idx]!;
    const a = byId.get(e.attacker)!, t = byId.get(e.target)!;
    const D = (e.kind === "ultimate" ? 1300 : 820) / speed;
    const color = fxColor(a.hero.element);
    const tp = where(t), ap = where(a);
    const melee = isMelee(a.hero);
    const dir = a.side === "ally" ? -1 : 1;

    if (e.kind === "ultimate") {
      setFlash({ id: uid.current++, color });
      setBanner({ id: uid.current++, text: a.hero.skills.find((s) => s.kind === "ultimate")?.name ?? "ULTIMATE", color });
    }
    if (melee) {
      setAnim((s) => ({ ...s, [a.uid]: "run" }));
      setPos((p) => ({ ...p, [a.uid]: { x: tp.x + dir * 9, y: tp.y } }));
      later(D * 0.32, () => setAnim((s) => ({ ...s, [a.uid]: e.kind === "attack" ? "attack" : "skill" })));
    } else {
      setAnim((s) => ({ ...s, [a.uid]: e.kind === "attack" ? "attack" : "skill" }));
      const id = uid.current++;
      setFx((f) => [...f, { id, kind: "bolt", x: ap.x - dir * 4, y: ap.y - 14, tx: tp.x, ty: tp.y - 12, color, big: e.kind !== "attack", img: elementFx(a.hero.element) }]);
      later(D * 0.5, () => setFx((f) => f.filter((x) => x.id !== id)));
    }

    later(D * 0.45, () => {
      setHp((m) => new Map(m).set(t.uid, e.targetHp));
      setAnim((s) => ({ ...s, [t.uid]: e.targetHp <= 0 ? "death" : "hit" }));
      const fid = uid.current++, did = uid.current++;
      const extra = melee && e.kind !== "attack" ? [{ id: uid.current++, kind: "burst" as const, x: tp.x, y: tp.y - 12, color, big: e.kind === "ultimate", img: elementFx(a.hero.element) }] : [];
      setFx((f) => [...f, { id: fid, kind: melee ? "slash" : "burst", x: tp.x, y: tp.y - 12, color, big: e.kind === "ultimate", img: melee ? slashFx(a.hero.element) : elementFx(a.hero.element) }, ...extra]);
      later(650, () => setFx((f) => f.filter((x) => !extra.some((y) => y.id === x.id))));
      setDmg((d) => [...d, { id: did, x: tp.x + (Math.random() * 6 - 3), y: tp.y - 22, value: e.damage, crit: e.kind !== "attack", side: t.side, detail: `ATK ${fmt(e.attack)} × ${e.multiplier.toFixed(1)} vs DEF ${fmt(e.defense)}` }]);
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
    setHp(m); setPos({}); setFx([]); setDmg([]); setBanner(null);
    setAnim(Object.fromEntries(result.units.map((u) => [u.uid, (m.get(u.uid) ?? 0) <= 0 ? "death" : "idle"])) as Record<string, UnitAnim>);
    setIdx(result.events.length);
    setTimeout(finish, 50);
  };

  const allies = result.units.filter((u) => u.side === "ally");
  const pAlly = allies.reduce((s, u) => s + unitPower(u), 0);
  const pEnemy = result.units.filter((u) => u.side === "enemy").reduce((s, u) => s + unitPower(u), 0);
  const liveDamage = result.units.filter((u) => u.side === "enemy").reduce((total, u) => total + u.maxHp - (hp.get(u.uid) ?? u.maxHp), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-panel-strong">
      <img src={arena} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-xl" />
      <main className="relative h-full max-h-[100dvh] overflow-hidden [container-type:inline-size]" style={{ aspectRatio: "1199 / 1312", maxWidth: "100vw" }}>
        {/* Arena */}
        <img src={arena} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="pointer-events-none absolute inset-0">
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i} className="absolute h-1 w-1 rounded-full bg-gold-soft/80 blur-[1px]"
              style={{ left: `${(i * 37) % 100}%`, top: `${40 + ((i * 23) % 50)}%`, animation: `ambient-mote ${5 + (i % 4)}s linear ${i * 0.6}s infinite` }} />
          ))}
        </div>

        {/* Units */}
        {result.units.map((u) => {
          const p = where(u);
          return <BattleUnit key={u.uid} hero={u.hero} side={u.side} x={p.x} y={p.y} anim={anim[u.uid] ?? "idle"} moving={!!pos[u.uid]} hpPct={((hp.get(u.uid) ?? 0) / u.maxHp) * 100} />;
        })}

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
          <span key={d.id} className="pointer-events-none absolute z-[2100] font-display font-black italic text-shadow-game"
            style={{ left: `${d.x}%`, top: `${d.y}%`, fontSize: d.crit ? "6cqw" : "4.4cqw", color: d.side === "enemy" ? "var(--color-gold-soft)" : "var(--hp-enemy)", animation: "dmg-float 1s ease-out forwards", WebkitTextStroke: "1px var(--color-panel-strong)" }}>
            -{fmt(d.value)}
            <small className="block whitespace-nowrap text-center font-ui text-[1.8cqw] font-black not-italic text-ink">{d.detail}</small>
          </span>
        ))}
        {flash && <div key={flash.id} className="pointer-events-none absolute inset-0 z-[1900]" style={{ background: `radial-gradient(circle at 50% 55%, ${flash.color}, transparent 70%)`, animation: "ult-flash 700ms ease-out forwards" }} />}
        {banner && (
          <div key={banner.id} className="pointer-events-none absolute left-1/2 top-[40%] z-[2200] whitespace-nowrap font-display font-black uppercase text-gold-gradient text-shadow-game"
            style={{ fontSize: "8cqw", animation: "banner-in 1.2s ease-out forwards", filter: banner.color ? `drop-shadow(0 0 12px ${banner.color})` : undefined }}>
            {banner.text}
          </div>
        )}

        {/* Top HUD */}
        <div className="absolute inset-x-0 top-0 z-[2300] flex items-start justify-between gap-1 p-[2cqw]" style={{ fontSize: "3.2cqw" }}>
          <span className="game-frame rounded-full px-[3cqw] py-[1cqw] font-display font-bold text-ink">{setup.title}</span>
          <div className="flex flex-col items-center gap-[1cqw]">
            <div className="flex items-center gap-[1.5cqw] rounded-full bg-panel-strong/80 px-[3cqw] py-[0.8cqw] font-ui font-black tabular-nums ring-1 ring-gold-deep">
              <span className="flex items-center gap-[1cqw] text-gold-soft"><GameArt name="swords" className="h-[5cqw] w-[5cqw]" />{fmt(pAlly)}</span>
              <span className="text-gold-gradient font-display">VS</span>
              <span className="flex items-center gap-[1cqw] text-gold-soft">{fmt(pEnemy)}<GameArt name="swords" className="h-[5cqw] w-[5cqw]" /></span>
            </div>
            <span className="rounded-full bg-panel-strong/80 px-[2.5cqw] py-[0.4cqw] font-ui font-black tabular-nums text-ink ring-1 ring-gold-deep">{String(Math.floor(clock / 60)).padStart(2, "0")}:{String(clock % 60).padStart(2, "0")}</span>
            <span className="rounded-full bg-panel-strong/80 px-[2.5cqw] py-[0.4cqw] font-ui text-[2.2cqw] font-black tabular-nums text-gold-soft ring-1 ring-gold-deep">Dano real · {fmt(liveDamage)}</span>
          </div>
          <button onClick={() => setPaused((p) => !p)} aria-label={paused ? "Continuar" : "Pausar"} className="game-frame rounded-xl px-[2.5cqw] py-[1cqw] font-display text-[2.6cqw] font-bold text-gold-soft">{paused ? "Seguir" : "Pausa"}</button>
        </div>

        {/* Bottom HUD */}
        <div className="absolute inset-x-0 bottom-0 z-[2300] bg-gradient-to-t from-panel-strong/90 to-transparent px-[2cqw] pb-[2cqw] pt-[6cqw]">
          <div className="mx-auto flex max-w-[86%] justify-center gap-[1.5cqw]">
            {allies.map((u) => {
              const h = hp.get(u.uid) ?? 0; const dead = h <= 0; const en = energy[u.uid] ?? 0; const ready = en >= 3;
              return (
                <div key={u.uid} className={`flex-1 ${dead ? "opacity-40 grayscale" : ""}`}>
                  <div className={`overflow-hidden rounded-md ring-2 ${ready ? "ring-gold glow-gold" : "ring-gold-deep"}`}>
                    <img src={u.hero.portraitAsset} alt={u.hero.name} className="aspect-[6/5] w-full object-cover" />
                  </div>
                  <div className="mt-[0.6cqw] h-[1.1cqw] overflow-hidden rounded-full bg-panel-strong"><div className="h-full transition-[width] duration-300" style={{ width: `${(h / u.maxHp) * 100}%`, background: "var(--hp-ally)" }} /></div>
                  <div className="mt-[0.4cqw] h-[0.8cqw] overflow-hidden rounded-full bg-panel-strong"><div className="h-full bg-energy transition-[width] duration-300" style={{ width: `${(en / 3) * 100}%` }} /></div>
                </div>
              );
            })}
          </div>
          <div className="mt-[2cqw] flex items-center gap-[2cqw] font-display font-bold" style={{ fontSize: "3.4cqw" }}>
            <button onClick={() => setAuto((v) => !v)} className={`rounded-full px-[3.5cqw] py-[1cqw] ring-2 ${auto ? "ring-gold text-gold-soft glow-gold" : "ring-gold-deep text-ink-dim"} bg-panel-strong/80`}>AUTO</button>
            {[1, 2].map((s) => (
              <button key={s} onClick={() => setSpeed(s)} className={`rounded-full px-[3cqw] py-[1cqw] ring-2 ${speed === s ? "ring-gold text-gold-soft glow-gold" : "ring-gold-deep text-ink-dim"} bg-panel-strong/80`}>x{s}</button>
            ))}
            <button onClick={skip} disabled={ended !== null} className="ml-auto rounded-full bg-panel-strong/80 px-[3cqw] py-[1cqw] text-ink-dim ring-2 ring-gold-deep">Pular</button>
          </div>
        </div>

        {paused && ended === null && <div className="absolute inset-0 z-[2250] flex items-center justify-center bg-panel-strong/50 font-display text-[8cqw] font-black text-gold-gradient">PAUSA</div>}
        {ended !== null && (
          <div className="animate-fade-up absolute inset-x-[8%] top-[34%] z-[2400] rounded-2xl border border-gold bg-panel-strong/90 p-[3cqw] text-center shadow-2xl">
            <p className="font-display font-black text-gold-soft text-shadow-game" style={{ fontSize: "10cqw" }}>{ended ? "VITÓRIA" : "DERROTA"}</p>
            <p className="mt-[1cqw] font-ui text-[3cqw] font-bold text-ink">Dano da equipe · <span className="text-gold-soft">{fmt(summary.allyDamage)}</span></p>
            <p className="font-ui text-[2.4cqw] text-ink-dim">Maior dano: {summary.heroes[0]?.name ?? "—"} · {fmt(summary.heroes[0]?.damage ?? 0)}</p>
          </div>
        )}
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
