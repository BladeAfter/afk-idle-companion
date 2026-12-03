import { gearName } from "@/i18n/gameText";
import { serverMessage } from "@/i18n/serverMessages";
import { useI18n as useInterfaceLanguage } from "@/i18n";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import type { HeroDef } from "@/game/heroes";
import { actions, useGame } from "@/game/core/store";
import { EQUIP_SLOTS, MAX_EQUIP_LEVEL, emptyEquip, equipCost, type EquipSlot } from "@/game/core/progression";
import { GameArt, type GameArtName } from "./GameArt";
import { GEAR, SLOT_OF, canEquip, gearArt, gearById } from "@/game/equipment/catalog";
import { RARITY } from "@/game/core/rarity";

const ART: Record<EquipSlot, GameArtName> = { weapon: "weapon", armor: "armor", accessory: "amulet", boots: "boots" };
/** Orbit order around the hero (left column top→bottom, right column top→bottom). */
const ORBIT: (EquipSlot | "helmet" | "gloves")[] = ["helmet", "weapon", "boots", "armor", "gloves", "accessory"];
const LOCKED = { helmet: "Elmo", gloves: "Manoplas" } as const;

function bonus(hero: HeroDef, base: HeroDef, slot: EquipSlot, lv: number, flat = 0) {
  if (slot === "boots") return { main: ["SPD", `+${2 * lv + flat}`] as const };
  const k = slot === "weapon" ? "attack" : slot === "armor" ? "defense" : "maxHp";
  const label = slot === "weapon" ? "ATQ" : slot === "armor" ? "DEF" : "HP";
  const raw = hero[k] - flat;
  const without = Math.round(raw / (1 + 0.05 * lv));
  return { main: [label, `+${(raw - without + flat).toLocaleString("pt-BR")}`] as const, pct: `+${5 * lv}%`, base };
}

export function EquipmentView({ hero, base, onClose }: { hero: HeroDef; base: HeroDef; onClose: () => void }) {
  const {t:uiT}=useInterfaceLanguage();
  const g = useGame();
  const navigate = useNavigate();
  const [sel, setSel] = useState<EquipSlot>("weapon");
  const [menu, setMenu] = useState<"equip" | "up">("equip");
  const [note, setNote] = useState<string | null>(null);
  const eq = g.equip[base.id] ?? emptyEquip();
  const lv = eq[sel];
  const cost = equipCost(lv);
  const maxed = lv >= MAX_EQUIP_LEVEL;
  const info = EQUIP_SLOTS.find((s) => s.id === sel)!;
  const stars = Math.min(5, 1 + Math.floor(lv / 6));
  const on = g.gearOn[base.id] ?? {};
  const worn = on[sel] ? gearById(on[sel]!) : undefined;
  const stat = sel === "weapon" ? "attack" : sel === "armor" ? "defense" : sel === "boots" ? "speed" : "maxHp";
  const b = bonus(hero, base, sel, lv, worn?.stat === stat ? worn.value : 0);
  const total = Object.values(on).filter(id => id && gearById(id)).length;
  const usedElsewhere = (id: string) => Object.entries(g.gearOn).filter(([hid, o]) => hid !== base.id && Object.values(o).includes(id)).length;
  const owned = GEAR.filter((x) => SLOT_OF[x.type] === sel && canEquip(x, base) && (g.gearInv[x.id] ?? 0) - usedElsewhere(x.id) > 0);
  const STATPT = { attack: "ATQ", defense: "DEF", speed: "VEL", maxHp: "HP" } as const;
  const strengthen = () => setNote(actions.upgradeEquip(base.id, sel) ? `${info.name} +${lv + 1}!` : maxed ? uiT("hd.max_level") : uiT("hd.no_gold"));

  return (
    <div className="eqv" aria-label={`Equipamentos de ${hero.name}`}>
      <header className="eqv-title"><button onClick={onClose} className="eqv-back" aria-label={uiT("pf.back")}>‹</button><GameArt name="armor" className="eqv-title-art" /><h2>{uiT("hd.equipment")}</h2></header>
      <nav className="eqv-menu" aria-label={uiT("ui.equip_actions")}>
        <button className={menu === "equip" ? "is-active" : ""} onClick={() => setMenu("equip")}><GameArt name="armor" />{uiT("ui.equip")}</button>
        <button className={menu === "up" ? "is-active" : ""} onClick={() => setMenu("up")}><GameArt name="weapon" />{uiT("ui.strengthen")}{!maxed && g.gold >= cost && <i className="eqv-dot" aria-hidden />}</button>
        <button disabled><GameArt name="oracle" />{uiT("ui.refine")}</button>
        <button onClick={() => navigate({ to: "/ascension/$heroId", params: { heroId: base.id } })}><GameArt name="exp" />{uiT("hd.ascend")}</button>
        <button onClick={() => navigate({ to: "/arsenal" })}><GameArt name="chest" />{uiT("ui.arsenal")}</button>
      </nav>

      <div className="eqv-orbit">
        <div className="eqv-circle" aria-hidden />
        <img src={base.battleAsset ?? base.showcaseAsset ?? hero.portraitAsset} alt={hero.name} className="eqv-hero" />
        {ORBIT.map((id, i) => {
          const pos = `is-p${i}`;
          if (id === "helmet" || id === "gloves") return <div key={id} className={`eqv-slot is-locked ${pos}`} aria-label={`${LOCKED[id]} bloqueado`}><GameArt name="lock" /><small>{LOCKED[id]}</small></div>;
          return <button key={id} onClick={() => { setSel(id); setNote(null); }} className={`eqv-slot ${pos} ${sel === id ? "is-sel" : ""}`} aria-label={`${uiT(`gear.conqueror.${id}`)} +${eq[id]}`}>{on[id] ? <img src={gearArt(gearById(on[id]!)!)} alt="" className="eqv-gear" /> : <GameArt name={ART[id]} />}<small>+{eq[id]}</small></button>;
        })}
      </div>

      <div className="eqv-carousel">
        {owned.length === 0 && <p className="eqv-empty">{uiT("ui.no_gear")}</p>}{owned.map((x) => <button key={x.id} style={{ borderColor: RARITY[x.rarity].color }} onClick={() => setNote(serverMessage(uiT,actions.equipGear(base.id, x.id) ?? "") || gearName(x,uiT))} className={on[sel] === x.id ? "is-sel" : ""} aria-label={`Equipar ${x.name}`} title={gearName(x,uiT)}><img src={gearArt(x)} alt="" className="eqv-gear" /></button>)}
      </div>

      <section className="eqv-panel" aria-label={uiT("ui.gear_details")}>
        <button className="eqv-close" onClick={onClose} aria-label={uiT("pf.close")}>×</button>
        <div className="eqv-head">
          <div className="eqv-icon"><GameArt name={ART[sel]} /></div>
          <div><h3>{uiT(`gear.conqueror.${sel}`)}</h3><span className="eqv-rar">{uiT("stars.tier.4")}</span><div className="eqv-stars">{"★".repeat(stars)}<span>{"★".repeat(5 - stars)}</span></div><p>{uiT("temple.lv")}{lv}/{MAX_EQUIP_LEVEL}</p></div>
        </div>
        {worn && <p className="eqv-worn" style={{ color: RARITY[worn.rarity].color }}>{RARITY[worn.rarity].label} · {gearName(worn,uiT)} · {STATPT[worn.stat]} +{worn.value.toLocaleString("pt-BR")}</p>}
        <h4>{uiT("ui.base_stats")}</h4>
        <div className="eqv-rows"><div><span>{b.main[0]}</span><b>{b.main[1]}</b></div>{b.pct && <div><span>{uiT("ui.bonus")}</span><b>{b.pct}</b></div>}</div>
        <h4>{uiT("ui.next_level")}</h4>
        <div className="eqv-rows"><div><span>{info.stat}</span><b>{maxed ? uiT("hd.max") : `Nv. ${lv + 1}`}</b></div><div><span>{uiT("ui.cost")}</span><b className={!maxed && g.gold < cost ? "is-short" : ""}>{maxed ? "—" : `${cost.toLocaleString("pt-BR")} ouro`}</b></div></div>
        <div className="eqv-set"><strong>{uiT("hd.equipment")} ({total}/4)</strong><p>{uiT("ui.set_two")}</p><p>{uiT("ui.set_four")}</p></div>
        {note && <p className="eqv-note">{note}</p>}
        <div className="eqv-actions">
          <button disabled={!owned.length} onClick={() => { const nx = owned.find((x) => x.id !== on[sel]); if (nx) setNote(serverMessage(uiT,actions.equipGear(base.id, nx.id) ?? "") || gearName(nx,uiT)); }}>{uiT("ui.replace")}</button>
          <button className="is-gold" disabled={maxed || g.gold < cost} onClick={strengthen}>{uiT("ui.strengthen")}</button>
          <button disabled={!worn} onClick={() => { actions.unequipGear(base.id, sel); setNote("Item removido"); }}>{uiT("ui.remove")}</button>
        </div>
      </section>
    </div>
  );
}
