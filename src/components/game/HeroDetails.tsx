import { ElementIcon } from "./ElementIcon";
import { ELEMENTS, toElement, weakTo } from "@/game/core/elements";
import { useState } from "react";
import { useI18n } from "@/i18n";
import { ALL_HEROES, power, type HeroDef } from "@/game/heroes";
import { actions, scaledHero, useGame } from "@/game/core/store";
import { MAX_HERO_LEVEL, UPGRADE_COST } from "@/game/core/economy";
import { EQUIP_SLOTS, MAX_EQUIP_LEVEL, MAX_SKILL_LEVEL, baseSkills, emptyEquip, equipCost, skillCost, skillMult, ultMult } from "@/game/core/progression";
import { useNavigate } from "@tanstack/react-router";
import { RARITY, ascendCost, currentRarity } from "@/game/core/rarity";
import { HeroStars } from "./HeroStars";
import { fxColor } from "./battle/arenaLayout";
import { GameArt, type GameArtName } from "./GameArt";
import { heroScene } from "@/game/heroes/heroScenes";
import { EquipmentView } from "./EquipmentView";

const EQUIP_ART: Record<string, GameArtName> = { weapon: "weapon", armor: "armor", accessory: "amulet", boots: "boots" };

export function HeroDetails({ hero: base, heroes = ALL_HEROES, onChange, onClose }: { hero: HeroDef; heroes?: HeroDef[]; onChange?: (hero: HeroDef) => void; onClose: () => void }) {
  const [note, setNote] = useState<string | null>(null);
  const [tab, setTab] = useState<"info" | "Equipment" | "Skills">("info");
  const g = useGame();
  const { t, n } = useI18n();
  const el = (id: keyof typeof ELEMENTS) => t(`element.${id}`) || ELEMENTS[id].name;
  const navigate = useNavigate();
  const hero = scaledHero(base, g.heroLevels[base.id] ?? 1);
  const currentIndex = Math.max(0, heroes.findIndex((item) => item.id === base.id));
  const cycleHero = (direction: -1 | 1) => {
    const next = heroes[(currentIndex + direction + heroes.length) % heroes.length];
    if (!next || !onChange) return;
    setNote(null);
    setTab("info");
    onChange(next);
  };
  const cost = UPGRADE_COST(hero.level);
  const rarity = currentRarity(base.rarity, g.ascend?.[base.id] ?? 0);
  const starAscension = g.starAscend?.[base.id] ?? 0;
  const aCost = ascendCost(rarity);
  const shards = g.shards[base.id] ?? 0;
  const maxed = hero.level >= MAX_HERO_LEVEL;
  const next = scaledHero(base, Math.min(MAX_HERO_LEVEL, hero.level + 1));
  const canUp = !maxed && g.gold >= cost;
  const levelCap = Math.min(MAX_HERO_LEVEL, Math.max(30, Math.ceil(hero.level / 30) * 30));
  const scene = heroScene(base.id, hero.element);
  const [pulse, setPulse] = useState(0);
  const elevate = () => {
    if (!actions.upgrade(hero.id)) { setNote(maxed ? t("hd.max_level") : t("hd.no_gold")); return; }
    setNote(t("hd.leveled", { lv: hero.level + 1, p: n(power(next)) }));
    setPulse((n) => n + 1);
  };
  const stats = [["HP", "HP", hero.maxHp, next.maxHp], ["ATQ", t("hd.attack"), hero.attack, next.attack], ["DEF", t("hd.defense"), hero.defense, next.defense], ["SPD", t("hd.speed"), hero.speed, next.speed]] as const;
  const SKILL_KIND = { basic: t("hd.kind_basic"), skill: t("hd.kind_skill"), ultimate: t("hd.kind_ult") };
  const tabTitle = tab === "info" ? t("hd.info") : tab === "Equipment" ? t("hd.equipment") : t("hd.skills");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-panel-strong/90 font-ui" onClick={onClose}>
      <div className={`reference-stage hero-details-stage ${tab === "Equipment" ? "is-equip" : ""}`} onClick={(e) => e.stopPropagation()}>
        <img src={scene.image} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" data-scene={scene.sceneId} />
        <div className={`hd-ambient is-${scene.particles}`} style={{ ["--scene-light" as string]: scene.light }} aria-hidden>{Array.from({ length: 12 }).map((_, i) => <i key={i} style={{ left: `${4 + ((i * 37) % 44)}%`, animationDelay: `${(i * 0.7) % 5}s` }} />)}</div>
        <button onClick={onClose} aria-label={t("hd.close")} className="reference-circle-button absolute left-[2%] top-[3%] z-40 grid h-[4.5cqw] w-[4.5cqw] place-items-center text-[3cqw] font-black">‹</button>
        <div className="hero-details-resources">
          <span className="reference-resource"><GameArt name="gold" />{n(g.gold)}</span>
          <span className="reference-resource"><GameArt name="diamond" />{n(g.diamonds)}</span>
        </div>

        <section className="hero-details-showcase" aria-label={t("hd.showcase", { name: hero.name })}>
          <div className="hero-details-name">
            <div className="hero-details-titlebar"><ElementIcon element={hero.element} className="h-[2.6cqw] w-[2.6cqw]" /><h2>{hero.name}</h2></div>
            <HeroStars baseStars={base.stars} ascension={starAscension} />
          </div>
          <div className="hd-ground-glow" style={{ left: `${scene.footX}%`, top: `${scene.footY}%`, width: `${scene.shadow * 1.6}%`, ["--scene-light" as string]: scene.light }} aria-hidden />
          <div className="hd-contact-shadow" style={{ left: `${scene.footX}%`, top: `${scene.footY}%`, width: `${scene.shadow}%` }} aria-hidden />
          <img key={pulse} src={base.battleAsset ?? base.showcaseAsset ?? hero.portraitAsset} alt={hero.name} className={`hd-scene-hero ${pulse ? "is-elevated" : ""}`} style={{ left: `${scene.footX}%`, top: `${scene.footY}%`, height: `${scene.height}%`, ["--scene-light" as string]: scene.light }} />
          {onChange && heroes.length > 1 && <>
            <button onClick={() => cycleHero(-1)} className="hero-details-arrow is-previous" aria-label={t("temple.prev")}><span aria-hidden /></button>
            <button onClick={() => cycleHero(1)} className="hero-details-arrow is-next" aria-label={t("temple.next")}><span aria-hidden /></button>
          </>}
          <div className="hero-details-meta"><span>{t("hd.element_line", { el: el(toElement(hero.element)), strong: el(ELEMENTS[toElement(hero.element)].strongVs), weak: el(weakTo(toElement(hero.element))) })}</span><span>{t("hd.power", { n: n(power(hero)) })}</span></div>
        </section>

        {tab === "Equipment" && <EquipmentView hero={hero} base={base} onClose={() => setTab("info")} />}
        <section className="reference-panel hero-details-panel hd-scroll absolute bottom-[5%] right-[7%] top-[7%] flex w-[41%] flex-col p-[1.4%]">
          <h3 className="shrink-0 text-center font-display text-[1.7cqw] font-black">{tabTitle}</h3>
          <div className="reference-panel-inner hero-details-inner mt-[2%] min-h-0 flex-1 overflow-y-auto rounded-[1.2cqw] p-[3%]">
            {tab === "info" && <div className="hd-info">
              <header className="hd-head">
                <div><strong>{hero.name}</strong><span className="hd-rarity-chip" style={{ ["--rc" as string]: RARITY[rarity].color }}>{RARITY[rarity].label}</span><span className="hd-class-chip">{hero.class}</span></div>
                <div><span className="hd-lv">{t("temple.lv")} <b>{hero.level}</b>/{levelCap}</span><span className="hd-power"><GameArt name="swords" />{n(power(hero))}</span></div>
              </header>
              <div className="hd-section-title"><span>{t("hd.layer")}</span><button onClick={() => navigate({ to: "/ascension/$heroId", params: { heroId: base.id } })}>{t("hd.ascend")} ›</button></div>
              <div className="hd-runes">{[0, 1, 2, 3].map((i) => { const st = i < Math.min(4, starAscension) ? "done" : i === starAscension ? "ready" : "locked"; return <span key={i} className={`hd-rune is-${st}`} aria-label={t("hd.layer_n", { n: i + 1, st: st === "done" ? t("hd.st_done") : st === "ready" ? t("hd.st_ready") : t("hd.st_locked") })}><i /></span>; })}<small>{t("temple.fragments")} {shards}</small></div>
              <div className="hd-section-title"><span>{maxed ? t("hd.max_level") : t("hd.next_level", { lv: hero.level + 1 })}</span></div>
              <div className="hd-preview">
                {stats.map(([k, label, now, nxt]) => <div key={k} className="hd-prow"><span><i className={`hd-ico is-${k}`} aria-hidden />{label}</span><b>{n(now)}</b>{!maxed && <><em aria-hidden>→</em><b className={nxt > now ? "is-up" : ""}>{n(nxt)}</b></>}</div>)}
              </div>
              <div className="hd-elevate">
                <span className={`hd-cost ${canUp || maxed ? "" : "is-short"}`}><GameArt name="gold" />{maxed ? "—" : n(cost)}</span>
                <button disabled={!canUp} onClick={elevate} className="hd-elevar" aria-label={maxed ? t("hd.max_level") : t("hd.elevate_for", { n: n(cost) })}><span aria-hidden className="hd-elevar-arrow" />{maxed ? t("hd.max") : t("hd.elevate")}</button>
              </div>
              <div className="hd-skills">{hero.skills.slice(0, 3).map((sk) => <button key={sk.name} onClick={() => setTab("Skills")} className={`hd-skill-chip is-${sk.kind}`} style={{ ["--c" as string]: fxColor(hero.element) }} title={sk.description}><span>{sk.name.charAt(0)}</span><small>{SKILL_KIND[sk.kind]}</small><b>{sk.name}</b></button>)}</div>
              {aCost !== null && <button disabled={shards < aCost} onClick={() => setNote(actions.ascend(base.id) ? t("hd.rarity_up") : t("hd.no_frags"))} className="hd-rarity">{t("hd.evolve_rarity", { r: RARITY[rarity].label, a: shards, b: aCost })}</button>}
            </div>}
            {tab === "Equipment" && <>
              <div className="hero-equipment-board">
                {EQUIP_SLOTS.map((sl) => {
                  const lv = (g.equip[base.id] ?? emptyEquip())[sl.id];
                  const c = equipCost(lv);
                  return (
                    <button key={sl.id} disabled={lv >= MAX_EQUIP_LEVEL} onClick={() => setNote(actions.upgradeEquip(base.id, sl.id) ? `${t(`equip.${sl.id}`)} +${lv + 1}!` : t("hd.no_gold"))} aria-label={t("hd.improve_for", { name: t(`equip.${sl.id}`), n: n(c) })} className={`hero-equipment-slot is-${sl.id}`}>
                      <GameArt name={EQUIP_ART[sl.id] ?? "weapon"} />
                      <strong>{t(`equip.${sl.id}`)} +{lv}</strong>
                      <small>{t(`equip.${sl.id}.stat`)}</small>
                      <span>{lv >= MAX_EQUIP_LEVEL ? "MAX" : t("hd.gold_n", { n: n(c) })}</span>
                    </button>
                  );
                })}
                <div className="hero-equipment-slot is-future-top" aria-label={t("hd.future_slot")}><GameArt name="lock" /><strong>{t("common.soon")}</strong></div>
                <div className="hero-equipment-slot is-future-bottom" aria-label={t("hd.future_slot")}><GameArt name="lock" /><strong>{t("common.soon")}</strong></div>
              </div>
              <p className="hero-equipment-hint">{t("hd.equip_hint")}</p>
            </>}
            {tab === "Skills" && <div className="space-y-[3%]">
              <p className="text-[1cqw]">{t("hd.exp_available", { n: n(Math.floor(g.exp)) })}</p>
              {(["skill", "ultimate"] as const).map((k) => { const lv = (g.skills[base.id] ?? baseSkills())[k]; const sk = hero.skills.find((x) => x.kind === k)!; const c = skillCost(lv); const m = k === "skill" ? skillMult(lv) : ultMult(lv); return (
                <div key={k} className="rounded-[0.8cqw] bg-wood-dark/35 p-[4%] text-parchment"><p className="font-display text-[1.1cqw] font-bold">{sk.name} · Lv.{lv}</p><p className="text-[0.9cqw]">{t("hd.damage_x", { m: m.toFixed(1) })}</p><button disabled={lv >= MAX_SKILL_LEVEL} onClick={() => setNote(actions.upgradeSkill(base.id, k) ? `${sk.name} Lv.${lv + 1}!` : t("hd.no_exp"))} className="reference-button mt-[3%] w-full rounded-[0.5cqw] py-[2%] text-[0.95cqw] font-black disabled:opacity-40">{lv >= MAX_SKILL_LEVEL ? "MAX" : t("hd.improve_exp", { n: n(c) })}</button></div>); })}
            </div>}
            {note && <p className="mt-[3%] text-center text-[1cqw] font-bold text-wood-dark">{note}</p>}
          </div>
        </section>
        <div className="hero-details-tabs absolute right-[1%] top-[16%] flex w-[5%] flex-col gap-[1cqw]">
          <button onClick={() => setTab("info")} className={`reference-side-tab ${tab === "info" ? "is-active" : ""}`} aria-label={t("hd.info")}><GameArt name="heroes" className="h-[3cqw] w-[3cqw]" /></button>
          <button onClick={() => setTab("Equipment")} className={`reference-side-tab ${tab === "Equipment" ? "is-active" : ""}`} aria-label={t("hd.equipment")}><GameArt name="armor" className="h-[3cqw] w-[3cqw]" /></button>
        </div>
      </div>
    </div>
  );
}
