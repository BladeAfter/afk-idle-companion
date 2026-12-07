import type { HeroDef } from "@/game/heroes/types";
import { assessDifficulty, enemyMechanics } from "@/game/core/difficulty";
import { useI18n } from "@/i18n";

const mechanicKey = (mechanic: string) => ["physicalResistance", "magicResistance", "openingShield", "healingReduction", "equipment", "phases"].includes(mechanic)
  ? `pve.mechanic.${mechanic}`
  : mechanic === "counter" ? "boss.mechanic.counter" : `boss.mechanic.${mechanic}`;

/** Compact, shared preview of the exact server-generated formation. */
export function PveStageIntel({ enemies, enemyPower, playerPower, reward, className = "" }: { enemies: HeroDef[]; enemyPower: number; playerPower: number; reward?: string | undefined; className?: string }) {
  const { t } = useI18n();
  const indicator = assessDifficulty(enemies, enemyPower, playerPower);
  const boss = enemies.find(enemy => enemy.bossProfile);
  const mechanics = enemyMechanics(enemies);
  const mechanicText = mechanics.slice(0, 3).map(mechanic => t(mechanicKey(mechanic))).join(" · ");
  const allMechanics = mechanics.map(mechanic => t(mechanicKey(mechanic))).join(" · ");
  return (
    <div className={`pve-intel is-${indicator} ${className}`} title={allMechanics || t("pve.no_special_mechanic")}>
      <span className="pve-intel-badge">{t(`pve.difficulty.${indicator}`)}</span>
      {boss?.bossProfile && <b>{t(`boss.category.${boss.bossProfile.category}`)}</b>}
      {mechanicText && <small>{mechanicText}{mechanics.length > 3 ? "…" : ""}</small>}
      {reward && <em>{t("pve.first_clear")}: {reward}</em>}
    </div>
  );
}
