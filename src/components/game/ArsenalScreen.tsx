import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { GEAR, GEAR_TYPES, gearArt, type Gear, type GearType } from "@/game/equipment/catalog";
import { RARITIES, RARITY } from "@/game/core/rarity";
import { ELEMENTS, ELEMENT_ORDER, type ElementId } from "@/game/core/elements";
import type { Rarity } from "@/game/heroes/types";
import { ElementIcon } from "./ElementIcon";

const STAT: Record<Gear["stat"], string> = { attack: "ATQ", defense: "DEF", speed: "VEL", maxHp: "HP" };
const CLASS_PT: Record<string, string> = { Warrior: "Guerreiro", Mage: "Mago", Support: "Suporte", Fighter: "Lutador", Assassin: "Assassino", Tank: "Tanque" };

export function ArsenalScreen() {
  const [type, setType] = useState<GearType | "all">("all");
  const [rar, setRar] = useState<Rarity | "all">("all");
  const [el, setEl] = useState<ElementId | "all">("all");
  const list = useMemo(() => GEAR.filter((g) => (type === "all" || g.type === type) && (rar === "all" || g.rarity === rar) && (el === "all" || g.element === el)), [type, rar, el]);
  const [sel, setSel] = useState<Gear>(GEAR[GEAR.length - 1]!);
  return (
    <div className="reference-viewport">
      <main className="reference-stage ars" aria-label="Arsenal">
        <header className="ars-top">
          <Link to="/heroes" className="ars-back" aria-label="Voltar">‹</Link>
          <h1>Arsenal</h1><span>{list.length}/{GEAR.length}</span>
        </header>
        <nav className="ars-filters">
          <div>{(["all", ...GEAR_TYPES.map((t) => t.id)] as const).map((t) => <button key={t} className={type === t ? "on" : ""} onClick={() => setType(t)}>{t === "all" ? "Todos" : GEAR_TYPES.find((x) => x.id === t)!.name}</button>)}</div>
          <div>{(["all", ...RARITIES] as const).map((r) => <button key={r} className={rar === r ? "on" : ""} style={r !== "all" ? { color: RARITY[r].color } : undefined} onClick={() => setRar(r)}>{r === "all" ? "Raridade" : RARITY[r].label}</button>)}</div>
          <div>{(["all", ...ELEMENT_ORDER] as const).map((e) => <button key={e} className={el === e ? "on" : ""} onClick={() => setEl(e)} aria-label={e === "all" ? "Todos elementos" : ELEMENTS[e].name}>{e === "all" ? "Elem." : <ElementIcon element={e} className="h-[1.6cqw] w-[1.6cqw]" />}</button>)}</div>
        </nav>
        <section className="ars-grid">
          {list.map((g) => (
            <button key={g.id} className={`ars-item ${sel.id === g.id ? "is-sel" : ""}`} style={{ ["--rc" as string]: RARITY[g.rarity].color }} onClick={() => setSel(g)} aria-label={g.name}>
              <img src={gearArt(g)} alt="" loading="lazy" /><b>{RARITY[g.rarity].label}</b>
            </button>
          ))}
        </section>
        <aside className="ars-panel" style={{ ["--rc" as string]: RARITY[sel.rarity].color }}>
          <div className="ars-art"><img src={gearArt(sel)} alt={sel.name} /></div>
          <b className="ars-rar">{RARITY[sel.rarity].label}</b>
          <h2>{sel.name}</h2>
          <p className="ars-el"><ElementIcon element={sel.element} className="h-[1.6cqw] w-[1.6cqw]" />{ELEMENTS[sel.element].name}</p>
          <p className="ars-stat">{STAT[sel.stat]} <strong>+{sel.value.toLocaleString("pt-BR")}</strong></p>
          <p className="ars-cls">Classes: {sel.classes.map((c) => CLASS_PT[c]).join(", ")}</p>
        </aside>
      </main>
    </div>
  );
}
