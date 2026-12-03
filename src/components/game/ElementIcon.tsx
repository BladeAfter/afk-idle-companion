import { useState } from "react";
import fire from "@/assets/ui/element-fire.webp.asset.json";
import ice from "@/assets/ui/element-ice.webp.asset.json";
import nature from "@/assets/ui/element-nature.webp.asset.json";
import lightning from "@/assets/ui/element-lightning.webp.asset.json";
import dark from "@/assets/ui/element-dark.webp.asset.json";
import light from "@/assets/ui/element-light.webp.asset.json";
import { useI18n } from "@/i18n";
import { ADVANTAGE_MULT, ELEMENTS, RESIST_MULT, type ElementId, toElement, weakTo } from "@/game/core/elements";

const ICON: Record<ElementId, string> = { fire: fire.url, ice: ice.url, nature: nature.url, lightning: lightning.url, dark: dark.url, light: light.url };

export function ElementIcon({ element, className = "h-6 w-6" }: { element: string; className?: string }) {
  const { t } = useI18n();
  const id = (element in ICON ? element : toElement(element)) as ElementId;
  return <img src={ICON[id]} alt={t(`element.${id}`)} draggable={false} className={`shrink-0 select-none object-contain ${className}`} />;
}

const CYCLE: ElementId[] = ["fire", "ice", "nature", "lightning"];

/** "ELEMENTAL ADVANTAGE" window: cycle diagram + Light↔Dark, tap an element for its strengths. */
export function ElementChart({ onClose, initial = "fire" }: { onClose: () => void; initial?: ElementId }) {
  const [sel, setSel] = useState<ElementId>(initial);
  const { t } = useI18n();
  const name = (id: ElementId) => t(`element.${id}`);
  const pos: Record<ElementId, [number, number]> = { fire: [50, 8], ice: [86, 44], nature: [50, 80], lightning: [14, 44], light: [32, 44], dark: [68, 44] };
  const e = ELEMENTS[sel];
  return (
    <div className="element-chart-backdrop" onClick={onClose}>
      <section className="element-chart" onClick={(ev) => ev.stopPropagation()} role="dialog" aria-label={t("element_chart.title")}>
        <button className="element-chart-close" onClick={onClose} aria-label={t("common.close")}>×</button>
        <h2>{t("element_chart.title")}</h2>
        <div className="element-chart-ring">
          <svg viewBox="0 0 100 100" aria-hidden>
            {CYCLE.map((a, i) => { const b = CYCLE[(i + 1) % 4]!; const [x1, y1] = pos[a]; const [x2, y2] = pos[b]; return <line key={a} x1={x1 + (x2 - x1) * 0.25} y1={y1 + 6 + (y2 - y1) * 0.25} x2={x1 + (x2 - x1) * 0.72} y2={y1 + 6 + (y2 - y1) * 0.72} className="element-arrow" markerEnd="url(#ah)" />; })}
            <line x1="38" y1="50" x2="62" y2="50" className="element-arrow" markerEnd="url(#ah)" markerStart="url(#ah)" />
            <defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" className="element-arrow-head" /></marker></defs>
          </svg>
          {(Object.keys(pos) as ElementId[]).map((id) => (
            <button key={id} onClick={() => setSel(id)} className={`element-chart-node ${sel === id ? "is-active" : ""}`} style={{ left: `${pos[id][0]}%`, top: `${pos[id][1]}%` }}>
              <ElementIcon element={id} className="h-full w-full" /><span>{name(id)}</span>
            </button>
          ))}
        </div>
        <p>{t("element_chart.text", { element: name(sel), amount: Math.round((ADVANTAGE_MULT - 1) * 100), strong: name(e.strongVs) })}{" "}
          {sel !== "light" && sel !== "dark" ? t("element_chart.weak", { amount: Math.round((1 - RESIST_MULT) * 100), weak: name(weakTo(sel)) }) : t("element_chart.light_dark")}
        </p>
      </section>
    </div>
  );
}
