import { SkillIcon } from "./SkillIcon";
import { skillName } from "@/i18n/gameText";
import { useI18n as useInterfaceLanguage } from "@/i18n";
import { ElementIcon } from "./ElementIcon";
import { ELEMENTS, toElement, weakTo } from "@/game/core/elements";
import { useState } from "react";
import { useI18n } from "@/i18n";
import { ALL_HEROES, power, type HeroDef } from "@/game/heroes";
import { actions, scaledHero, useGame } from "@/game/core/store";
import { MAX_HERO_LEVEL } from "@/game/core/economy";
import { heroUpgradeQuote, type HeroUpgradeCount } from "@/game/core/heroLeveling";
import { HeroLevelUpgrade } from "./HeroLevelUpgrade";
import { EQUIP_SLOTS, MAX_EQUIP_LEVEL, MAX_SKILL_LEVEL, baseSkills, emptyEquip, equipCost, skillCost, skillMult, ultMult } from "@/game/core/progression";
import { useNavigate } from "@tanstack/react-router";
import { RARITY, ascendCost, currentRarity } from "@/game/core/rarity";
import { HeroStars } from "./HeroStars";
import { fxColor } from "./battle/arenaLayout";
import { GameArt, type GameArtName } from "./GameArt";
import { heroScene } from "@/game/heroes/heroScenes";
import { EquipmentView } from "./EquipmentView";
import { makeUnit } from "@/game/core/battle";
import { useClassTuning } from "@/game/core/classTuningClient";
import { ClassBadge } from "./ClassBadge";

const EQUIP_ART: Record<string, GameArtName> = { weapon: "weapon", armor: "armor", accessory: "amulet", boots: "boots" };

export function HeroDetails({ hero: base, heroes = ALL_HEROES, onChange, onClose }: { hero: HeroDef; heroes?: HeroDef[]; onChange?: (hero: HeroDef) => void; onClose: () => void }) {
  const {t:uiT}=useInterfaceLanguage();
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
  const [upgradeCount, setUpgradeCount] = useState<HeroUpgradeCount>(1);
  const [upgradeBusy, setUpgradeBusy] = useState(false);
  const storedLevel = g.heroLevels[base.id] ?? 1;
  const quote = heroUpgradeQuote(storedLevel, upgradeCount, g.gold, g.exp);
  const rarity = currentRarity(base.rarity, g.ascend?.[base.id] ?? 0);
  const starAscension = g.starAscend?.[base.id] ?? 0;
  const aCost = ascendCost(rarity);
  const shards = g.shards[base.id] ?? 0;
  const maxed = storedLevel >= MAX_HERO_LEVEL;
  const next = scaledHero(base, quote.to);
  const levelCap = Math.min(MAX_HERO_LEVEL, Math.max(30, Math.ceil(hero.level / 30) * 30));
  const scene = heroScene(base.id, hero.element);
  const [pulse, setPulse] = useState(0);
  const elevate = async () => {
    if (upgradeBusy) return;
    setUpgradeBusy(true);
    try {
      if (!await actions.upgrade(base.id, upgradeCount)) { setNote(t("level.failed")); return; }
      setNote(t("hd.leveled", { lv: quote.to, p: n(power(next)) }));
      setPulse((n) => n + 1);
    } finally { setUpgradeBusy(false); }
  };
  const tuning = useClassTuning();
  const present = makeUnit(hero, "ally", 0, 1, tuning);
  const future = makeUnit(next, "ally", 0, 1, tuning);
  const stats = [["HP", "HP", present.maxHp, future.maxHp], ["ATQ", t("hd.attack"), present.atk, future.atk], ["DEF", t("hd.defense"), present.def, future.def], ["SPD", t("hd.speed"), present.spd, future.spd]] as const;
  const SKILL_KIND = { basic: t("hd.kind_basic"), skill: t("hd.kind_skill"), ultimate: t("hd.kind_ult") };
  const tabTitle = tab === "info" ? t("hd.info") : tab === "Equipment" ? t("hd.equipment") : t("hd.skills");

  return (
    <div className="reference-viewport fixed inset-0 z-50 flex items-center justify-center bg-panel-strong/90 font-ui" onClick={onClose}>
      <div className={`reference-stage hero-details-stage ${tab === "Equipment" ? "is-equip" : ""}`} onClick={(e) => e.stopPropagation()}>
        <img src={scene.image} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" data-scene={scene.sceneId} />
        <div className={`hd-ambient is-${scene.particles}`} style={{ ["--scene-light" as string]: scene.light }} aria-hidden>{Array.from({ length: 12 }).map((_, i) => <i key={i} style={{ left: `${4 + ((i * 37) % 44)}%`, animationDelay: `${(i * 0.7) % 5}s` }} />)}</div>
        {tab !== "Equipment" && <button onClick={onClose} aria-label={t("hd.close")} className="reference-circle-button absolute left-[2%] top-[3%] z-40 grid h-[4.5cqw] w-[4.5cqw] place-items-center text-[3cqw] font-black">‹</button>
        }
        {tab !== "Equipment" && <div className="hero-details-resources">
          <span className="hero-balance is-gold" title={t("temple.gold")} aria-label={`${t("temple.gold")}: ${n(g.gold)}`}><GameArt name="gold" /><b dir="ltr">{n(g.gold)}</b></span>
          <span className="hero-balance is-diamond" title={t("temple.diamonds")} aria-label={`${t("temple.diamonds")}: ${n(g.diamonds)}`}><GameArt name="diamond" /><b dir="ltr">{n(g.diamonds)}</b></span>
        </div>}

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
          <div className="hero-details-meta"><span>{["light","dark"].includes(toElement(hero.element)) ? t("hd.element_mutual",{el:el(toElement(hero.element))}) : t("hd.element_line", { el: el(toElement(hero.element)), strong: el(ELEMENTS[toElement(hero.element)].strongVs), weak: el(weakTo(toElement(hero.element))) })}</span><span>{t("hd.power", { n: n(power(hero)) })}</span></div>
        </section>

        {tab === "Equipment" && <EquipmentView hero={hero} base={base} onClose={() => setTab("info")} />}
        <section className="reference-panel hero-details-panel hd-scroll absolute bottom-[5%] right-[7%] top-[7%] flex w-[41%] flex-col p-[1.4%]">
          <h3 className="shrink-0 text-center font-display text-[1.7cqw] font-black">{tabTitle}</h3>
          <div className="reference-panel-inner hero-details-inner mt-[2%] min-h-0 flex-1 overflow-y-auto rounded-[1.2cqw] p-[3%]">
            {tab === "info" && <div className="hd-info">
              <header className="hd-head">
                <div><strong>{hero.name}</strong><span className="hd-rarity-chip" style={{ ["--rc" as string]: RARITY[rarity].color }}>{RARITY[rarity].label}</span><ClassBadge hero={hero} /></div>
                <div><span className="hd-lv">{t("temple.lv")} <b>{hero.level}</b>/{levelCap}</span><span className="hd-power"><GameArt name="swords" />{n(power(hero))}</span></div>
              </header>
              <div className="hd-section-title"><span>{t("hd.layer")}</span><button onClick={() => navigate({ to: "/ascension/$heroId", params: { heroId: base.id } })}>{t("hd.ascend")} ›</button></div>
              <div className="hd-runes">{[0, 1, 2, 3].map((i) => { const st = i < Math.min(4, starAscension) ? "done" : i === starAscension ? "ready" : "locked"; return <span key={i} className={`hd-rune is-${st}`} aria-label={t("hd.layer_n", { n: i + 1, st: st === "done" ? t("hd.st_done") : st === "ready" ? t("hd.st_ready") : t("hd.st_locked") })}><i /></span>; })}<small>{t("temple.fragments")} {shards}</small></div>
              <div className="hd-section-title"><span>{maxed ? t("hd.max_level") : t("hd.next_level", { lv: quote.to })}</span></div>
              <div className="hd-preview">
                {stats.map(([k, label, now, nxt]) => <div key={k} className="hd-prow"><span><i className={`hd-ico is-${k}`} aria-hidden />{label}</span><b>{n(now)}</b>{!maxed && <><em aria-hidden>→</em><b className={nxt > now ? "is-up" : ""}>{n(nxt)}</b></>}</div>)}
                <div className="hd-prow"><span>{t("level.power")}</span><b>{n(power(hero))}</b>{!maxed && <><em aria-hidden>→</em><b className="is-up">{n(power(next))}</b></>}</div>
              </div>
              <HeroLevelUpgrade level={storedLevel} gold={g.gold} exp={g.exp} count={upgradeCount} busy={upgradeBusy} onCount={setUpgradeCount} onUpgrade={() => void elevate()} />
              <div className="hd-skills">{hero.skills.slice(0, 3).map((sk) => <button key={sk.kind} onClick={() => setTab("Skills")} className={`hd-skill-chip is-${sk.kind}`} style={{ ["--c" as string]: fxColor(hero.element) }} title={skillName(hero,sk,t)}><SkillIcon hero={hero} kind={sk.kind}/><small>{SKILL_KIND[sk.kind]}</small><b>{skillName(hero,sk,t)}</b></button>)}</div>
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
                      <span>{lv >= MAX_EQUIP_LEVEL ? uiT("hd.max") : t("hd.gold_n", { n: n(c) })}</span>
                    </button>
                  );
                })}
                <div className="hero-equipment-slot is-future-top" aria-label={t("hd.future_slot")}><GameArt name="lock" /><strong>{t("common.soon")}</strong></div>
                <div className="hero-equipment-slot is-future-bottom" aria-label={t("hd.future_slot")}><GameArt name="lock" /><strong>{t("common.soon")}</strong></div>
              </div>
              <p className="hero-equipment-hint">{t("hd.equip_hint")}</p>
            </>}
            {tab === "Skills" && <div className="premium-skill-list">
              <ClassBadge hero={hero} />
              <p>{t("hd.exp_available",{n:n(Math.floor(g.exp))})}</p>
              {hero.skills.map(sk=>{
                const k=sk.kind, basic=k==="basic", lv=basic?1:(g.skills[base.id]??baseSkills())[k], m=basic?1:k==="skill"?skillMult(lv):ultMult(lv), nextM=basic?1:k==="skill"?skillMult(lv+1):ultMult(lv+1),c=basic?0:skillCost(lv);
                return <article key={k} className="premium-skill-card" data-skill-element={hero.element}>
                  <SkillIcon hero={hero} kind={k}/><div><small>{SKILL_KIND[k]} - {t("temple.lv")} {lv}</small><h4>{skillName(hero,sk,t)}</h4>
                  <p>{sk.description||t("ui.skill_effect",{element:el(toElement(hero.element)),kind:SKILL_KIND[k],m:m.toFixed(1)})}</p>
                  <p>{t("hd.damage_x",{m:m.toFixed(1)})}{!basic&&lv<MAX_SKILL_LEVEL?` ? ${nextM.toFixed(1)}?`:""}</p>
                  {!basic&&<button disabled={lv>=MAX_SKILL_LEVEL||g.exp<c} onClick={()=>setNote(actions.upgradeSkill(base.id,k)?skillName(hero,sk,t):t("hd.no_exp"))}>{lv>=MAX_SKILL_LEVEL?t("hd.max"):t("hd.improve_exp",{n:n(c)})}</button>}
                  </div></article>;
              })}
            </div>}
            {note && <p className="mt-[3%] text-center text-[1cqw] font-bold text-wood-dark">{note}</p>}
          </div>
        </section>
        <nav className="hero-details-tabs" aria-label={t("ui.hero_sections")}>
          {(["info","Skills","Equipment"] as const).map(value=><button key={value} onClick={()=>setTab(value)} aria-pressed={tab===value} className={`reference-side-tab ${tab===value?"is-active":""}`}>
            <GameArt name={value==="info"?"heroes":value==="Skills"?"oracle":"armor"}/><span>{t(value==="info"?"hd.info":value==="Skills"?"hd.skills":"hd.equipment")}</span>
          </button>)}
        </nav>
      </div>
    </div>
  );
}
