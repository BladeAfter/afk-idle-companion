import { Button } from "@/components/ui/button";
import { gearName } from "@/i18n/gameText";
import { serverMessage } from "@/i18n/serverMessages";
import { useI18n as useInterfaceLanguage } from "@/i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import type { HeroDef } from "@/game/heroes";
import { actions, useGame } from "@/game/core/store";
import { EQUIP_SLOTS, MAX_EQUIP_LEVEL, emptyEquip, equipCost, type EquipSlot } from "@/game/core/progression";
import { GameArt, type GameArtName } from "./GameArt";
import { GEAR, SLOT_OF, canEquip, gearArt, gearById, type Gear } from "@/game/equipment/catalog";
import { RARITY } from "@/game/core/rarity";
import { currentStars } from "@/game/core/stars";
import { recommendBestEquipment, summarizeHeroEquipment } from "@/game/core/equipmentSummary";
import { BestEquipModal } from "./BestEquipModal";
import { GroundedArt } from "./battle/GroundedArt";
import pickerFrame from "@/assets/ui/equipment-picker-frame.png";

const ART: Record<EquipSlot, GameArtName> = { weapon: "weapon", armor: "armor", accessory: "amulet", boots: "boots" };
/** Orbit order around the hero (left column top→bottom, right column top→bottom). */
const ORBIT: (EquipSlot | "helmet" | "gloves")[] = ["helmet", "weapon", "boots", "armor", "gloves", "accessory"];
const LOCKED_KEYS = { helmet: "equip.helmet", gloves: "equip.gloves" } as const;

function starsFor(rarity: Gear["rarity"]) {
  return Math.min(5, RARITY[rarity].stars);
}

export function EquipmentView({ hero, base, onClose }: { hero: HeroDef; base: HeroDef; onClose: () => void }) {
  const { t: uiT, n } = useInterfaceLanguage();
  const g = useGame();
  const navigate = useNavigate();
  const [sel, setSel] = useState<EquipSlot>("weapon");
  const [menu, setMenu] = useState<"equip" | "up">("equip");
  const [modalOpen, setModalOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [selectedGearId, setSelectedGearId] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [bestOpen, setBestOpen] = useState(false);
  const [summaryNote, setSummaryNote] = useState<string | null>(null);
  const closeTimer = useRef<number | null>(null);
  const dismissModal = useCallback(() => {
    if (closeTimer.current !== null) return;
    setClosing(true);
    closeTimer.current = window.setTimeout(() => {
      setModalOpen(false);
      setClosing(false);
      closeTimer.current = null;
    }, 160);
  }, []);

  const eq = g.equip[base.id] ?? emptyEquip();
  const lv = eq[sel];
  const cost = equipCost(lv);
  const maxed = lv >= MAX_EQUIP_LEVEL;
  const info = EQUIP_SLOTS.find((s) => s.id === sel)!;
  const stars = Math.min(5, 1 + Math.floor(lv / 6));
  const on = g.gearOn[base.id] ?? {};
  const worn = on[sel] ? gearById(on[sel]!) : undefined;
  const heroStars = currentStars(base.stars, g.starAscend[base.id]);
  const summary = summarizeHeroEquipment(base, hero.level, heroStars, eq, on);
  const bestPlan = recommendBestEquipment(base, hero.level, heroStars, eq, g.gearInv, g.gearOn);
  const usedElsewhere = (id: string) => Object.entries(g.gearOn).filter(([heroId, items]) => heroId !== base.id && Object.values(items).includes(id)).length;
  const availableFor = (slot: EquipSlot) => GEAR.filter((item) => SLOT_OF[item.type] === slot && canEquip(item, base) && (g.gearInv[item.id] ?? 0) - usedElsewhere(item.id) > 0);
  const owned = availableFor(sel);
  const selectedGear = owned.find((item) => item.id === selectedGearId) ?? (worn?.id === selectedGearId ? worn : undefined);
  const STAT_LABEL = { attack: uiT("hd.attack"), defense: uiT("hd.defense"), speed: uiT("hd.speed"), maxHp: "HP" } as const;
  const delta = selectedGear ? selectedGear.value - (worn?.value ?? 0) : 0;

  useEffect(() => {
    return () => { if (closeTimer.current !== null) window.clearTimeout(closeTimer.current); };
  }, []);

  useEffect(() => {
    if (!summaryNote) return;
    const id = window.setTimeout(() => setSummaryNote(null), 2600);
    return () => window.clearTimeout(id);
  }, [summaryNote]);

  useEffect(() => {
    if (!modalOpen) return;
    const oldOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismissModal();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = oldOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [modalOpen, dismissModal]);

  const openSlot = (slot: EquipSlot, action: "equip" | "up" = "equip") => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
    setClosing(false);
    setSel(slot);
    setMenu(action);
    setNote(null);
    const current = (g.gearOn[base.id] ?? {})[slot];
    const first = availableFor(slot)[0];
    setSelectedGearId(current ?? first?.id ?? null);
    setModalOpen(true);
  };

  const strengthen = () => {
    const success = actions.upgradeEquip(base.id, sel);
    setNote(success ? `${info.name} +${lv + 1}!` : maxed ? uiT("hd.max_level") : uiT("hd.no_gold"));
  };

  const equipSelected = () => {
    if (!selectedGear) return;
    const error = actions.equipGear(base.id, selectedGear.id);
    if (error) {
      setNote(serverMessage(uiT, error) || error);
      return;
    }
    setNote(`${uiT("ui.gear_equipped")}: ${gearName(selectedGear, uiT)}`);
  };

  const removeEquipped = () => {
    if (!worn) return;
    actions.unequipGear(base.id, sel);
    setNote(uiT("ui.remove"));
  };

  const confirmBestEquip = () => {
    let applied = 0;
    for (const item of bestPlan.changes) {
      const error = actions.equipGear(base.id, item.recommended.id);
      if (!error) applied += 1;
    }
    setBestOpen(false);
    if (applied > 0) setSummaryNote(uiT("equip.best_done", { n: applied }));
  };

  const modal = modalOpen && typeof document !== "undefined" ? createPortal(
    <div className={`eqv-shade ${closing ? "is-closing" : ""}`} onMouseDown={(event) => { if (event.target === event.currentTarget) dismissModal(); }}>
      <section className="eqv-dialog" role="dialog" aria-modal="true" aria-label={uiT("ui.gear_details")}>
        <img src={pickerFrame} className="eqv-dialog-frame" alt="" aria-hidden="true" />
        <header className="eqv-dialog-head">
          <div><small>{uiT("ui.gear_compare")}</small><h2>{uiT(`gear.conqueror.${sel}`)}</h2><span>{hero.name}</span></div>
          <Button variant="ghost" type="button" className="eqv-dialog-close" onClick={dismissModal} aria-label={uiT("pf.close")}>×</Button>
        </header>

        <div className="eqv-dialog-body">
          <section className="eqv-compare-panel" aria-label={uiT("ui.gear_compare")}>
            <div className="eqv-compare-card is-current">
              <small>{uiT("ui.gear_current")}</small>
              <div className="eqv-compare-art" style={{ ["--rc" as string]: worn ? RARITY[worn.rarity].color : "#bd8b3d" }}>
                {worn ? <img src={gearArt(worn)} alt="" /> : <GameArt name={ART[sel]} />}
              </div>
              <strong>{worn ? gearName(worn, uiT) : "—"}</strong>
              {worn && <span style={{ color: RARITY[worn.rarity].color }}>{RARITY[worn.rarity].label} · {STAT_LABEL[worn.stat]} +{n(worn.value)} · {"★".repeat(starsFor(worn.rarity))}</span>}
            </div>

            <div className="eqv-compare-card is-selected">
              <small>{uiT("ui.gear_selected")}</small>
              <div className="eqv-compare-art" style={{ ["--rc" as string]: selectedGear ? RARITY[selectedGear.rarity].color : "#bd8b3d" }}>
                {selectedGear ? <img src={gearArt(selectedGear)} alt="" /> : <GameArt name={ART[sel]} />}
              </div>
              <strong>{selectedGear ? gearName(selectedGear, uiT) : uiT("ui.gear_select")}</strong>
              {selectedGear && <span style={{ color: RARITY[selectedGear.rarity].color }}>{RARITY[selectedGear.rarity].label} · {STAT_LABEL[selectedGear.stat]} +{n(selectedGear.value)} · {"★".repeat(starsFor(selectedGear.rarity))}</span>}
            </div>

            <div className="eqv-compare-stat">
              <small>{uiT("ui.base_stats")}</small>
              <span>{selectedGear ? STAT_LABEL[selectedGear.stat] : STAT_LABEL[info.id === "weapon" ? "attack" : info.id === "armor" ? "defense" : info.id === "boots" ? "speed" : "maxHp"]}</span>
              <b>{worn ? `+${n(worn.value)}` : "—"}<i aria-hidden>→</i>{selectedGear ? `+${n(selectedGear.value)}` : "—"}</b>
              {selectedGear && <em className={delta > 0 ? "is-up" : delta < 0 ? "is-down" : "is-even"}>{delta > 0 ? "▲" : delta < 0 ? "▼" : "●"} {delta > 0 ? "+" : ""}{n(delta)}</em>}
            </div>

            <div className="eqv-forge-level"><span>{uiT("ui.gear_level")}</span><b>{uiT("temple.lv")} {lv}/{MAX_EQUIP_LEVEL} · {stars}★</b></div>
          </section>

          <section className="eqv-inventory-panel" aria-label={uiT("ui.gear_available")}>
            <h3>{uiT("ui.gear_available")} <b>{owned.length}</b></h3>
            <div className="eqv-inventory-list" role="listbox" aria-label={uiT("ui.gear_available")}>
              {owned.length === 0 && <p className="eqv-empty">{uiT("ui.no_gear")}</p>}
              {owned.map((item) => {
                const picked = selectedGear?.id === item.id;
                const equipped = worn?.id === item.id;
                const itemStars = starsFor(item.rarity);
                return <Button variant="ghost" key={item.id} type="button" role="option" aria-selected={picked} className={`eqv-item ${picked ? "is-picked" : ""} ${equipped ? "is-equipped" : ""}`} style={{ ["--rc" as string]: RARITY[item.rarity].color }} onClick={() => { setSelectedGearId(item.id); setNote(null); }}>
                  <span className="eqv-item-art"><img src={gearArt(item)} alt="" loading="lazy" /></span>
                  <span className="eqv-item-copy"><b>{gearName(item, uiT)}</b><small>{RARITY[item.rarity].label} · {STAT_LABEL[item.stat]}</small><i>{"★".repeat(itemStars)}<span>{"★".repeat(5 - itemStars)}</span></i></span>
                  {equipped && <span className="eqv-item-level">Lv {lv}</span>}
                  {equipped && <span className="eqv-item-check" aria-label={uiT("ui.gear_equipped")}>✓</span>}
                </Button>;
              })}
            </div>
          </section>
        </div>

        {note && <p className="eqv-dialog-note" role="status">{note}</p>}
        <footer className="eqv-dialog-actions">
          <Button variant="ghost" type="button" className="is-primary" disabled={!selectedGear || selectedGear.id === worn?.id} onClick={equipSelected}>{worn ? uiT("ui.replace") : uiT("ui.equip")}</Button>
          <Button variant="ghost" type="button" className="is-gold" disabled={maxed || g.gold < cost} onClick={strengthen}>{uiT("ui.strengthen")}</Button>
          <Button variant="ghost" type="button" className="is-remove" disabled={!worn} onClick={removeEquipped}>{uiT("ui.remove")}</Button>
        </footer>
      </section>
    </div>,
    document.body,
  ) : null;

  return (
    <div className="eqv" aria-label={`Equipamentos de ${hero.name}`}>
      <header className="eqv-title"><Button variant="ghost" onClick={onClose} className="eqv-back" aria-label={uiT("pf.back")}>‹</Button><GameArt name="armor" className="eqv-title-art" /><h2>{uiT("hd.equipment")}</h2></header>
      <nav className="eqv-menu" aria-label={uiT("ui.equip_actions")}>
        <Button variant="ghost" className={menu === "equip" ? "is-active" : ""} onClick={() => openSlot(sel, "equip")}><GameArt name="armor" />{uiT("ui.equip")}</Button>
        <Button variant="ghost" className={menu === "up" ? "is-active" : ""} onClick={() => openSlot(sel, "up")}><GameArt name="weapon" />{uiT("ui.strengthen")}{!maxed && g.gold >= cost && <i className="eqv-dot" aria-hidden />}</Button>
        <Button variant="ghost" disabled><GameArt name="oracle" />{uiT("ui.refine")}</Button>
        <Button variant="ghost" onClick={() => navigate({ to: "/arsenal" })}><GameArt name="chest" />{uiT("ui.arsenal")}</Button>
      </nav>

      <div className="eqv-orbit">
        <div className="eqv-contact" aria-hidden />
        <div className="eqv-grounded-hero">
          <GroundedArt asset={base.battleAsset ?? base.showcaseAsset ?? hero.portraitAsset}>
            <img src={base.battleAsset ?? base.showcaseAsset ?? hero.portraitAsset} alt={hero.name} className="eqv-grounded-image" />
          </GroundedArt>
        </div>
        {ORBIT.map((id, index) => {
          const pos = `is-p${index}`;
          if (id === "helmet" || id === "gloves") {
            const label = uiT(LOCKED_KEYS[id]);
            return <div key={id} className={`eqv-slot is-locked ${pos}`} aria-label={uiT("equip.locked_slot", { name: label })}><GameArt name="lock" /><small>{label}</small></div>;
          }
          const equipped = on[id] ? gearById(on[id]!) : undefined;
          return <Button
            variant="ghost"
            key={id}
            type="button"
            onClick={() => openSlot(id)}
            className={`eqv-slot ${pos} ${equipped ? "is-equipped" : "is-empty"} ${id === "weapon" ? "is-weapon" : ""} ${sel === id ? "is-sel" : ""}`}
            data-rarity={equipped?.rarity ?? "empty"}
            style={{ ["--slot-rarity" as string]: equipped ? RARITY[equipped.rarity].color : "var(--gold-deep)" }}
            aria-label={`${uiT(`gear.conqueror.${id}`)} +${eq[id]}`}
            aria-haspopup="dialog"
            aria-expanded={modalOpen && sel === id}
          >
            {equipped ? <img src={gearArt(equipped)} alt="" className="eqv-gear" /> : <GameArt name={ART[id]} />}
            <small>+{eq[id]}</small>
          </Button>;
        })}
      </div>

      <section className="eqv-summary" aria-label={uiT("equip.summary_title")}>
        <div className="eqv-summary-head">
          <div className="eqv-summary-power">
            <small>{uiT("equip.gear_power")}</small>
            <strong>+{n(summary.power)}</strong>
          </div>
          <span className="eqv-summary-count">{uiT("equip.equipped_count", { n: summary.equippedCount, total: summary.totalSlots })}</span>
        </div>

        <div className="eqv-summary-grid">
          <div className="eqv-stat-chip"><span>ATK</span><b>+{n(summary.attack)}</b></div>
          <div className="eqv-stat-chip"><span>HP</span><b>+{n(summary.maxHp)}</b></div>
          <div className="eqv-stat-chip"><span>DEF</span><b>+{n(summary.defense)}</b></div>
          <div className="eqv-stat-chip"><span>SPD</span><b>+{n(summary.speed)}</b></div>
        </div>

        {summary.activeSetBonus && (
          <div className="eqv-summary-set"><span>{uiT("equip.set_bonus")}</span><b>{summary.activeSetBonus}</b></div>
        )}

        {summaryNote && <p className="eqv-summary-note" role="status">{summaryNote}</p>}

        <Button variant="ghost" type="button" className="eqv-best-btn" onClick={() => setBestOpen(true)}>
          <span>{uiT("equip.best_btn")}</span>
          {bestPlan.changes.length > 0 && <em>+{bestPlan.changes.length}</em>}
        </Button>
      </section>

      {modal}
      {bestOpen && (
        <BestEquipModal
          heroClass={uiT(`class.${base.class}`) || base.class}
          plan={bestPlan}
          onClose={() => setBestOpen(false)}
          onConfirm={confirmBestEquip}
        />
      )}
    </div>
  );
}
