import { BowArrow, Cross, Diamond, Shield, Swords, Sword, type LucideIcon } from "lucide-react";
import { useState } from "react";
import type { HeroDef } from "@/game/heroes";
import { CLASS_STATS, officialClass, recommendedRow, unitEffects, unitSpecialty, type OfficialClass } from "@/game/core/classCatalog";
import { useClassTuning } from "@/game/core/classTuningClient";
import { useI18n } from "@/i18n";
import { Modal } from "./Modal";
import { Button } from "@/components/ui/button";
import "./class-badge.css";
import { CLASS_EMBLEMS } from "./heroSealArt";

const ICONS: Record<OfficialClass, LucideIcon> = {
  Warrior: Swords, Tank: Shield, Mage: Diamond, Assassin: Sword, Ranger: BowArrow, Support: Cross,
};

export function ClassMark({ role, className = "" }: { role: OfficialClass; className?: string }) {
  const Icon = ICONS[role];
  return <span className={"class-mark " + className} data-class={role} aria-hidden><Icon strokeWidth={1.65} />{role === "Assassin" && <Sword strokeWidth={1.65} />}</span>;
}

export function ClassBadge({ hero, illustrated = false }: { hero: HeroDef; illustrated?: boolean }) {
  const { t, locale } = useI18n();
  const tuning = useClassTuning();
  const [open, setOpen] = useState(false);
  const role = officialClass(hero, tuning);
  const spec = unitSpecialty(hero, tuning);
  const name = t("class." + role);
  const stats = CLASS_STATS[role];
  const effects = unitEffects(hero, tuning);
  const pct = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });
  return (
    <>
      <Button variant="ghost" type="button" className={`class-badge ${illustrated ? "is-illustrated" : ""}`} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {illustrated ? <img className="class-emblem" src={CLASS_EMBLEMS[role]} alt="" /> : <ClassMark role={role} />}<span>{name}</span>
      </Button>
      {open && <Modal title={hero.name + " · " + name} onClose={() => setOpen(false)} variant="guild">
        <p>{t("class.desc." + role)}</p>
        <p><b>{t("formation." + recommendedRow(hero, tuning))}</b>{spec ? " · " + t("class.specialty." + spec) : ""}</p>
        <dl className="class-stat-grid">
          {([
            ["crit", stats.crit], ["crit_damage", stats.critDamage], ["accuracy", stats.accuracy],
            ["evasion", stats.evasion], ["resistance", stats.resistance], ["magic_defense", stats.magicDefense],
          ] as const).map(([label, value]) => <div key={label}><dt>{t("class.stat." + label)}</dt><dd>{pct.format(value)}</dd></div>)}
        </dl>
        {effects.length > 0 && <ul className="class-effects-list">
          {effects.map((effect) => <li key={effect.kind}>{t("class.fx." + effect.kind)} · {t("class.duration", { n: effect.duration })} · {pct.format(effect.chance)}</li>)}
        </ul>}
      </Modal>}
    </>
  );
}
