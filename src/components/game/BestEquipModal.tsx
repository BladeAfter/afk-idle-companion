import { Button } from "@/components/ui/button";
import { createPortal } from "react-dom";
import { useI18n } from "@/i18n";
import { gearName } from "@/i18n/gameText";
import { gearArt } from "@/game/equipment/catalog";
import { RARITY } from "@/game/core/rarity";
import type { BestEquipmentPlan } from "@/game/core/equipmentSummary";
import pickerFrame from "@/assets/ui/equipment-picker-frame.png";

export function BestEquipModal({
  heroClass,
  plan,
  onClose,
  onConfirm,
}: {
  heroClass: string;
  plan: BestEquipmentPlan;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t, n } = useI18n();
  if (typeof document === "undefined") return null;

  const statRows = [
    { key: "power", label: t("equip.gear_power"), before: plan.before.power, after: plan.after.power },
    { key: "attack", label: "ATK", before: plan.before.attack, after: plan.after.attack },
    { key: "maxHp", label: "HP", before: plan.before.maxHp, after: plan.after.maxHp },
    { key: "defense", label: "DEF", before: plan.before.defense, after: plan.after.defense },
    { key: "speed", label: "SPD", before: plan.before.speed, after: plan.after.speed },
  ];
  const hasChanges = plan.changes.length > 0;

  return createPortal(
    <div className="eqv-shade" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="eqv-dialog eqv-best-dialog" role="dialog" aria-modal="true" aria-label={t("equip.best_title")}>
        <img src={pickerFrame} className="eqv-dialog-frame" alt="" aria-hidden="true" />
        <header className="eqv-dialog-head">
          <div>
            <small>{t("ui.gear_compare")}</small>
            <h2>{t("equip.best_title")}</h2>
            <span>{t("equip.best_subtitle", { cls: heroClass })}</span>
          </div>
          <Button variant="ghost" type="button" className="eqv-dialog-close" onClick={onClose} aria-label={t("pf.close")}>×</Button>
        </header>

        <div className="eqv-best-body">
          {!hasChanges ? (
            <p className="eqv-best-empty">{t("equip.best_already")}</p>
          ) : (
            <>
              <div className="eqv-best-stats">
                {statRows.map((row) => {
                  const delta = row.after - row.before;
                  return (
                    <div key={row.key} className={`eqv-best-stat ${row.key === "power" ? "is-power" : ""}`}>
                      <span>{row.label}</span>
                      <b>+{n(row.before)}<i aria-hidden>→</i>+{n(row.after)}</b>
                      <em className={delta > 0 ? "is-up" : delta < 0 ? "is-down" : "is-even"}>
                        {delta > 0 ? `+${n(delta)}` : delta < 0 ? n(delta) : "0"}
                      </em>
                    </div>
                  );
                })}
              </div>

              <div className="eqv-best-list">
                {plan.changes.map((item) => (
                  <article key={item.slot} className="eqv-best-row">
                    <small>{t(`equip.${item.slot}`)}</small>
                    <div className="eqv-best-pair">
                      <span className="eqv-best-old">
                        {item.current ? gearName(item.current, t) : t("equip.best_empty")}
                      </span>
                      <i aria-hidden>→</i>
                      <span className="eqv-best-new" style={{ ["--rc" as string]: RARITY[item.recommended.rarity].color }}>
                        <img src={gearArt(item.recommended)} alt="" />
                        <b>{gearName(item.recommended, t)}</b>
                        <em>+{n(item.recommended.value)}</em>
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </div>

        <footer className="eqv-best-actions">
          <Button variant="ghost" type="button" className="is-cancel" onClick={onClose}>{t("equip.best_cancel")}</Button>
          {hasChanges && (
            <Button variant="ghost" type="button" className="is-gold" onClick={onConfirm}>{t("equip.best_confirm")}</Button>
          )}
        </footer>
      </section>
    </div>,
    document.body,
  );
}