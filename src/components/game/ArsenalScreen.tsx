import { gearName } from "@/i18n/gameText";
import { useI18n } from "@/i18n";
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useGame } from "@/game/core/store";
import { acquiredEquipment, equipmentCount, EQUIPMENT_CAPACITY } from "@/game/equipment/ownership";
import { GEAR, GEAR_TYPES, gearArt, type GearType } from "@/game/equipment/catalog";
import { RARITIES, RARITY } from "@/game/core/rarity";
import { ELEMENT_ORDER, type ElementId } from "@/game/core/elements";
import type { Rarity, HeroClass } from "@/game/heroes/types";
import { ElementIcon } from "./ElementIcon";

export function ArsenalScreen() {
  const { t, n } = useI18n();
  const game = useGame();
  const [mode, setMode] = useState<"owned" | "collection">("owned");
  const [type, setType] = useState<GearType | "all">("all");
  const [rar, setRar] = useState<Rarity | "all">("all");
  const [el, setEl] = useState<ElementId | "all">("all");
  const [cls, setCls] = useState<HeroClass | "all">("all");
  const [status, setStatus] = useState<"all" | "available" | "equipped">("all");
  const [sort, setSort] = useState<"rarity" | "power">("rarity");
  const [selectedId, setSelectedId] = useState("");
  const used = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const on of Object.values(game.gearOn)) for (const id of Object.values(on)) {
      if (id) counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  }, [game.gearOn]);
  const classes = useMemo(() => [...new Set(GEAR.flatMap((gear) => gear.classes))], []);
  const list = useMemo(() => (mode === "owned" ? acquiredEquipment(game.gearInv) : GEAR)
    .filter((gear) => (type === "all" || gear.type === type) && (rar === "all" || gear.rarity === rar) &&
      (el === "all" || gear.element === el) && (cls === "all" || gear.classes.includes(cls)) &&
      (status === "all" || (status === "equipped" ? (used[gear.id] ?? 0) > 0 : (game.gearInv[gear.id] ?? 0) > (used[gear.id] ?? 0))))
    .sort((a, b) => sort === "power" ? b.value - a.value : RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity)),
    [mode, game.gearInv, type, rar, el, cls, status, sort, used]);
  const sel = list.find((gear) => gear.id === selectedId) ?? list[0];
  return <div className="reference-viewport"><main className="reference-stage ars" aria-label={t("ui.arsenal")}>
    <header className="ars-top"><Link to="/heroes" className="ars-back" aria-label={t("pf.back")}>‹</Link>
      <h1>{t("ui.arsenal")}</h1><span>{n(equipmentCount(game.gearInv))}/{n(EQUIPMENT_CAPACITY)}</span>
    </header>
    <nav className="ars-filters">
      <div>{(["owned", "collection"] as const).map((value) => <Button variant="ghost" key={value} className={mode === value ? "on" : ""} aria-pressed={mode === value} onClick={() => setMode(value)}>{t(value === "owned" ? "ui.arsenal" : "arsenal.collection")}</Button>)}</div>
      <div>{(["all", ...GEAR_TYPES.map((gear) => gear.id)] as const).map((value) => <Button variant="ghost" key={value} className={type === value ? "on" : ""} onClick={() => setType(value)}>{t(value === "all" ? "market.cat.todos" : `gear.type.${value}`)}</Button>)}</div>
      <div>{(["all", ...RARITIES] as const).map((value) => <Button variant="ghost" key={value} className={rar === value ? "on" : ""} onClick={() => setRar(value)}>{value === "all" ? t("heroes.sort_rarity") : RARITY[value].label}</Button>)}</div>
      <div>{(["all", ...ELEMENT_ORDER] as const).map((value) => <Button variant="ghost" key={value} className={el === value ? "on" : ""} onClick={() => setEl(value)} aria-label={t(value === "all" ? "market.cat.todos" : `element.${value}`)}>{value === "all" ? t("market.cat.todos") : <ElementIcon element={value} />}</Button>)}</div>
      <div>{(["all", ...classes] as const).map((value) => <Button variant="ghost" key={value} className={cls === value ? "on" : ""} onClick={() => setCls(value)}>{t(value === "all" ? "ui.classes" : `class.${value}`)}</Button>)}</div>
      <div>{(["all", "available", "equipped"] as const).map((value) => <Button variant="ghost" key={value} className={status === value ? "on" : ""} onClick={() => setStatus(value)}>{t(value === "all" ? "market.cat.todos" : `arsenal.${value}`)}</Button>)}<Button variant="ghost" onClick={() => setSort(sort === "rarity" ? "power" : "rarity")}>{t(sort === "power" ? "arsenal.power" : "heroes.sort_rarity")}</Button></div>
    </nav>
    <section className="ars-grid">
      {list.length === 0 && <p className="ars-empty">{t("inventory.empty")}</p>}
      {list.map((gear) => <Button variant="ghost" key={gear.id} className={`ars-item ${sel?.id === gear.id ? "is-sel" : ""} ${(game.gearInv[gear.id] ?? 0) === 0 ? "is-unowned" : ""}`} style={{ ["--rc" as string]: RARITY[gear.rarity].color }} onClick={() => setSelectedId(gear.id)} aria-label={`${gearName(gear, t)} · ${(game.gearInv[gear.id] ?? 0) === 0 ? t("arsenal.unowned") : n(game.gearInv[gear.id] ?? 0)}`}>
        <img src={gearArt(gear)} alt="" loading="lazy" /><b>{RARITY[gear.rarity].label}</b><span className="ars-quantity">{(game.gearInv[gear.id] ?? 0) > 0 ? `×${n(game.gearInv[gear.id] ?? 0)}` : t("vip.status_locked")}</span>
      </Button>)}
    </section>
    {sel && <aside className="ars-panel" style={{ ["--rc" as string]: RARITY[sel.rarity].color }}>
      <div className="ars-art"><img src={gearArt(sel)} alt={gearName(sel, t)} /></div><b className="ars-rar">{RARITY[sel.rarity].label}</b><h2>{gearName(sel, t)}</h2>
      <p className="ars-el"><ElementIcon element={sel.element} />{t(`element.${sel.element}`)}</p>
      <p className="ars-stat">{t(sel.stat === "maxHp" ? "tower.hp" : `hd.${sel.stat}`)} <strong>+{n(sel.value)}</strong></p>
      <p className="ars-cls">{t("ui.classes")} {sel.classes.map((value) => t(`class.${value}`)).join(", ")}</p>
      <p className="ars-cls">{(game.gearInv[sel.id] ?? 0) > 0 ? `${t("arsenal.equipped")}: ${n(used[sel.id] ?? 0)} · ${t("arsenal.available")}: ${n(Math.max(0, (game.gearInv[sel.id] ?? 0) - (used[sel.id] ?? 0)))}` : t("arsenal.unowned")}</p>
    </aside>}
  </main></div>;
}
