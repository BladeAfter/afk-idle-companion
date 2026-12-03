import { gearName } from "@/i18n/gameText";
import { useI18n as useInterfaceLanguage } from "@/i18n";
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { GEAR, GEAR_TYPES, gearArt, type Gear, type GearType } from "@/game/equipment/catalog";
import { RARITIES, RARITY } from "@/game/core/rarity";
import { ELEMENTS, ELEMENT_ORDER, type ElementId } from "@/game/core/elements";
import type { Rarity } from "@/game/heroes/types";
import { ElementIcon } from "./ElementIcon";

const STAT: Record<Gear["stat"], string> = { attack: "ATQ", defense: "DEF", speed: "VEL", maxHp: "HP" };

export function ArsenalScreen() {
  const {t:uiT,n:uiNumber}=useInterfaceLanguage();
  const [type, setType] = useState<GearType | "all">("all");
  const [rar, setRar] = useState<Rarity | "all">("all");
  const [el, setEl] = useState<ElementId | "all">("all");
  const list = useMemo(() => GEAR.filter((g) => (type === "all" || g.type === type) && (rar === "all" || g.rarity === rar) && (el === "all" || g.element === el)), [type, rar, el]);
  const [sel, setSel] = useState<Gear>(GEAR[GEAR.length - 1]!);
  return (
    <div className="reference-viewport">
      <main className="reference-stage ars" aria-label={uiT("ui.arsenal")}>
        <header className="ars-top">
          <Link to="/heroes" className="ars-back" aria-label={uiT("pf.back")}>‹</Link>
          <h1>{uiT("ui.arsenal")}</h1><span>{list.length}/{GEAR.length}</span>
        </header>
        <nav className="ars-filters">
          <div>{(["all", ...GEAR_TYPES.map((t) => t.id)] as const).map((t) => <button key={t} className={type === t ? "on" : ""} onClick={() => setType(t)}>{t === "all" ? uiT("market.cat.todos") : uiT(`gear.type.${t}`)}</button>)}</div>
          <div>{(["all", ...RARITIES] as const).map((r) => <button key={r} className={rar === r ? "on" : ""} style={r !== "all" ? { color: RARITY[r].color } : undefined} onClick={() => setRar(r)}>{r === "all" ? uiT("heroes.sort_rarity") : RARITY[r].label}</button>)}</div>
          <div>{(["all", ...ELEMENT_ORDER] as const).map((e) => <button key={e} className={el === e ? "on" : ""} onClick={() => setEl(e)} aria-label={e === "all" ? "Todos elementos" : ELEMENTS[e].name}>{e === "all" ? "Elem." : <ElementIcon element={e} className="h-[1.6cqw] w-[1.6cqw]" />}</button>)}</div>
        </nav>
        <section className="ars-grid">
          {list.map((g) => (
            <button key={g.id} className={`ars-item ${sel.id === g.id ? "is-sel" : ""}`} style={{ ["--rc" as string]: RARITY[g.rarity].color }} onClick={() => setSel(g)} aria-label={gearName(g,uiT)}>
              <img src={gearArt(g)} alt="" loading="lazy" /><b>{RARITY[g.rarity].label}</b>
            </button>
          ))}
        </section>
        <aside className="ars-panel" style={{ ["--rc" as string]: RARITY[sel.rarity].color }}>
          <div className="ars-art"><img src={gearArt(sel)} alt={gearName(sel,uiT)} /></div>
          <b className="ars-rar">{RARITY[sel.rarity].label}</b>
          <h2>{gearName(sel,uiT)}</h2>
          <p className="ars-el"><ElementIcon element={sel.element} className="h-[1.6cqw] w-[1.6cqw]" />{uiT(`element.${sel.element}`)}</p>
          <p className="ars-stat">{STAT[sel.stat]} <strong>+{uiNumber(sel.value)}</strong></p>
          <p className="ars-cls">{uiT("ui.classes")}{sel.classes.map((c) => uiT(`class.${c}`)).join(", ")}</p>
        </aside>
      </main>
    </div>
  );
}
