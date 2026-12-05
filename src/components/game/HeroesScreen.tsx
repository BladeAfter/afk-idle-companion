import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ALL_HEROES, power, type HeroDef, type Rarity } from "@/game/heroes";
import { scaledHero, useGame } from "@/game/core/store";
import { RARITIES, RARITY, currentRarity, rarityRank } from "@/game/core/rarity";
import { HeroCard } from "./HeroCard";
import { HeroDetails } from "./HeroDetails";
import { LandscapeStage } from "./LandscapeStage";
import { rarityVars } from "./RarityBadge";
import { GameArt } from "./GameArt";
import { useI18n } from "@/i18n";
import { ownedHeroes } from "@/game/core/heroOwnership";
import { OFFICIAL_CLASSES, officialClass, type OfficialClass } from "@/game/core/classCatalog";
import { useClassTuning } from "@/game/core/classTuningClient";
import { CombatAdminEntry } from "./CombatAdmin";

type Sort = "power" | "level" | "rarity" | "element" | "stars";

export function HeroesScreen() {
  const g = useGame();
  const { t } = useI18n();
  const tuning = useClassTuning();
  const [role, setRole] = useState<OfficialClass | "all">("all");
  const [sel, setSel] = useState<HeroDef | null>(null);
  const [filter, setFilter] = useState<Rarity | "all">("all");
  const [sort, setSort] = useState<Sort>("rarity");
  const list = useMemo(() => {
    const rows = ownedHeroes(g).map((h) => { const s = scaledHero(h, g.heroLevels[h.id] ?? 1); return { h, r: currentRarity(h.rarity, g.ascend?.[h.id] ?? 0), p: power(s), lv: s.level }; });
    return rows.filter((x) => (filter === "all" || x.r === filter) && (role === "all" || officialClass(x.h, tuning) === role)).sort((a, b) =>
      sort === "power" ? b.p - a.p : sort === "level" ? b.lv - a.lv || b.p - a.p : sort === "element" ? a.h.element.localeCompare(b.h.element) : sort === "stars" ? (g.starAscend[b.h.id] ?? 0) + b.h.stars - ((g.starAscend[a.h.id] ?? 0) + a.h.stars) || b.p - a.p : rarityRank(b.r) - rarityRank(a.r) || b.p - a.p);
  }, [g, filter, role, sort, tuning]);

  return (
    <LandscapeStage scene="forest" title={t("heroes.title")} back resources={false} portrait stageClassName="heroes-portrait-stage">
      <Link to="/formation" className="reference-location absolute right-[3%] top-[3%] z-30 flex w-[12%] flex-col items-center font-display text-[1.25cqw] font-black">
        <GameArt name="formation" className="h-[5cqw] w-[5cqw]" />{t("heroes.formation")}
      </Link>
      <section className="heroes-panel reference-panel absolute bottom-[5%] left-[13%] top-[10%] flex w-[70%] flex-col p-[1.4%]">
        <div className="heroes-filters mb-[1.2%] flex shrink-0 items-center gap-[0.7%] px-[2%] text-wood-dark">
          <strong className="font-ui text-[1.35cqw]">{list.length}/{ALL_HEROES.length}</strong>
          <button onClick={() => setFilter("all")} className={`reference-filter ${filter === "all" ? "is-active" : ""}`}>{t("heroes.all")}</button>
          {RARITIES.map((r) => (
            <button key={r} onClick={() => setFilter(r)} style={rarityVars(r)} className={`reference-filter border-[var(--r)] text-[var(--r)] ${filter === r ? "is-active" : ""}`}>{RARITY[r].label}</button>
          ))}
          <label className="ml-auto flex items-center gap-[0.5cqw] font-ui text-[1.1cqw] font-black">
            {t("heroes.sort")}
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="reference-select rounded-full px-[0.8cqw] py-[0.25cqw] font-ui text-[1.05cqw] font-bold">
              <option value="rarity">{t("heroes.sort_rarity")}</option><option value="stars">{t("heroes.sort_stars")}</option><option value="power">{t("heroes.sort_power")}</option><option value="level">{t("heroes.sort_level")}</option><option value="element">{t("heroes.sort_element")}</option>
            </select>
          </label>
        </div>
        <div className="class-filter">
          <label>{t("ui.classes")} <select className="reference-select" value={role} onChange={(event) => setRole(event.target.value as OfficialClass | "all")}>
            <option value="all">{t("heroes.all")}</option>
            {OFFICIAL_CLASSES.map((item) => <option key={item} value={item}>{t("class." + item)}</option>)}
          </select></label>
          <CombatAdminEntry />
        </div>
        <div className="reference-panel-inner min-h-0 flex-1 overflow-y-auto rounded-[2cqw] p-[2%]">
          <div className="heroes-grid grid grid-cols-8 gap-[1.4%]">
            {list.map(({ h }) => <HeroCard key={h.id} hero={h} selected={sel?.id === h.id} onClick={() => setSel(h)} />)}
          </div>
          {list.length === 0 && <p className="mt-6 text-center font-ui text-[1.2cqw] text-parchment">{t("heroes.empty")}</p>}
        </div>
      </section>
      <div className="heroes-side absolute bottom-[7%] right-[3%] flex w-[8%] flex-col gap-[1cqw]">
        <span className="reference-side-tab"><GameArt name="heroes" className="h-[3.5cqw] w-[3.5cqw]" /></span>
        <span className="reference-side-tab is-secondary"><GameArt name="chest" className="h-[3.5cqw] w-[3.5cqw]" /></span>
      </div>
      {sel && <HeroDetails hero={sel} heroes={list.map(({ h }) => h)} onChange={setSel} onClose={() => setSel(null)} />}
    </LandscapeStage>
  );
}
