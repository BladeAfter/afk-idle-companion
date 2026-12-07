import { useI18n as useInterfaceLanguage } from "@/i18n";
import { towerWorld, stageForScene } from "@/game/core/scenes";
import { towerAtmosphere } from "@/game/core/ambience";
import { towerEnemyTeam } from "@/game/core/towerBosses";
import { RARITY } from "@/game/core/rarity";
import type { HeroDef } from "@/game/heroes/types";
import towerEmblem from "@/assets/landscape/tw-tower-emblem.webp";
import nextFloorCrystals from "@/assets/tower/next-floor-crystals.webp";
import lockEmblem from "@/assets/landscape/tw-lock-emblem.webp";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { useGraphics } from "@/lib/graphics";
import { sceneUrl } from "@/lib/responsiveAssets";
import challengePanel from "@/assets/tower/challenge-panel-royal.webp.asset.json";
import challengeButton from "@/assets/tower/challenge-button-royal.webp.asset.json";
import sectionRibbon from "@/assets/tower/section-ribbon-royal.webp.asset.json";
import enemyCardFrame from "@/assets/tower/enemy-card-royal.webp.asset.json";
import { actions, battleTeam, teamPower, useGame } from "@/game/core/store";
import { power } from "@/game/heroes";
import { compact } from "@/lib/format";
import { ElementIcon } from "./ElementIcon";
import { useI18n } from "@/i18n";
import { GameArt } from "./GameArt";
import { BattleView, type BattleSetup } from "./BattleView";
import { combatClass } from "@/game/core/heroClasses";
import { launchPve, playLocalEncounter } from "@/game/core/launchPve";
import { progressionEnemyScale } from "@/game/core/bossEncounters";
import { usePveDifficulty } from "@/game/core/difficultyClient";
import { PveStageIntel } from "./PveStageIntel";
import { enemyMechanics } from "@/game/core/difficulty";
import { ClassBadge, ClassMark } from "./ClassBadge";
import { officialClass } from "@/game/core/classCatalog";
import { useClassTuning } from "@/game/core/classTuningClient";
import { heroName, skillName } from "@/i18n/gameText";
import { encounterCategory, hasBoss } from "@/game/core/bossRules";
import { makeUnit, teamUnitPower } from "@/game/core/battle";

const TOWERS = [
  { id: "main", name: "tower.main", open: true },
  { id: "light", name: "tower.light", open: false },
  { id: "shadow", name: "tower.shadow", open: false },
  { id: "elements", name: "tower.elements", open: false, isNew: true },
  { id: "infinite", name: "tower.infinite", open: false },
] as const;

const CLASS_COLOR: Record<string, string> = {
  Fighter: "#d0563a", Tank: "#4a7fd0", Assassin: "#8a3ad0",
  Mage: "#2fb8c8", Warrior: "#d0a24a", Support: "#3ac06a", Healer: "#34bb91", Controller: "#b059d1",
};

type Info = { title: string; sub: string; art: string; rows: [string, string][]; text: string; hero?: HeroDef };

export function TowerScreen() {
  const {t:uiT}=useInterfaceLanguage();
  const g = useGame();
  const { t, n } = useI18n();
  const { caps } = useGraphics();
  const towerSceneUrl = sceneUrl("tower-scene", caps);
  const tuning = useClassTuning();
  const difficulty = usePveDifficulty();
  const floor = g.towerFloor;
  const [battle, setBattle] = useState<BattleSetup | null>(null);
  const launching = useRef(false);
  const [playedFloor, setPlayedFloor] = useState(floor);
  const [verified, setVerified] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const enemies = useMemo(() => towerEnemyTeam(floor, difficulty), [floor, difficulty]);
  const currentEnemyScale = progressionEnemyScale(floor, "tower", difficulty);
  const atmo = useMemo(() => towerAtmosphere(floor), [floor]);
  const boss = enemies.find(enemy => enemy.bossProfile) ?? null;
  const recommended = teamUnitPower(enemies, currentEnemyScale);
  const [myPower, setMyPower] = useState<number | null>(null);
  useEffect(() => setMyPower(teamPower()), [g]);
  const inRegion = ((floor - 1) % 10) + 1;

  const rewards: Info[] = [
    { title: t("tower.diamonds"), sub: t("tower.reward_floor"), art: "", rows: [[t("tower.quantity"), "30"]], text: t("tower.diamond_reward_text") },
    { title: t("tower.gold"), sub: t("tower.reward_floor"), art: "", rows: [[t("tower.quantity"), compact(10_000 * floor)]], text: t("tower.gold_reward_text", { floor }) },
    { title: t("tower.next"), sub: t("tower.progress_short"), art: "", rows: [[t("tower.floor_range"), `${floor} ~ ${floor + 1}`]], text: t("tower.next_reward_text") },
  ];

  const enemyInfo = (e: HeroDef): Info => ({
    title: heroName(e, t),
    hero: e,
    sub: `${RARITY[e.rarity].label} · ${t(`element.${e.element}`)} · ${uiT(`class.${combatClass(e)}`)} · ${t("tower.level", { floor })}`,
    art: e.portraitAsset,
    rows: [
      [t("tower.hp"), n(makeUnit(e, "enemy", 0, currentEnemyScale, tuning).maxHp)],
      [t("tower.attack"), n(makeUnit(e, "enemy", 0, currentEnemyScale, tuning).atk)],
      [t("tower.defense"), n(makeUnit(e, "enemy", 0, currentEnemyScale, tuning).def)],
      [t("tower.speed"), n(makeUnit(e, "enemy", 0, currentEnemyScale, tuning).spd)],
      ...(e.enemyTraits?.equipmentTier ? [[t("pve.equipment"), `+${e.enemyTraits.equipmentTier}`] as [string, string]] : []),
    ],
    text: [e.skills.map((s) => skillName(e, s, t)).join(" · "), ...enemyMechanics([e]).map(mechanic => t(["physicalResistance", "magicResistance", "openingShield", "healingReduction", "equipment", "phases"].includes(mechanic) ? `pve.mechanic.${mechanic}` : `boss.mechanic.${mechanic}`))].filter(Boolean).join(" · "),
  });

  const challenge = async () => {
    if (battle || launching.current) return;
    launching.current = true;
    const seed = 1000 + floor;
    const encounter = { mode: "tower" as const, index: floor };
    try {
      const receipt = await launchPve(encounter);
      setPlayedFloor(floor);
      setVerified(!!receipt);
      setBattle({ allies: battleTeam(), enemies, enemyScale: currentEnemyScale, seed, scene: stageForScene(atmo.world.scene), ambience: atmo.ambience, title: t("battle.tower_title", { floor, boss: boss ? " · " + heroName(boss, t) : "" }), result: receipt?.result ?? playLocalEncounter(encounter, seed, difficulty) });
    } catch {
      setNote(t("class.battle_changed"));
    } finally {
      launching.current = false;
    }
  };

  return (
    <div className="reference-viewport">
      <main className="reference-stage tw" aria-label={t("tower.title")}>
        <img src={towerSceneUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        <div className={`battle-ambience is-${atmo.ambience.kind} is-tower`} aria-hidden>
          <span className="battle-ambience-light" />
          {Array.from({ length: atmo.ambience.count }, (_, i) => (
            <i key={i} style={{ left: `${(i * 61) % 100}%`, top: `${(i * 29) % 100}%`, animationDelay: `${(i * 0.73) % 7}s`, animationDuration: `${5 + (i % 5) * 1.6}s` }} />
          ))}
        </div>
        <div className="tw-portal" aria-hidden />
        <div className="tw-sparks" aria-hidden>{Array.from({ length: 14 }).map((_, i) => <i key={i} style={{ left: `${22 + ((i * 29) % 36)}%`, animationDelay: `${(i * 0.6) % 6}s` }} />)}</div>

        <header className="tw-top">
          <Link to="/" className="tw-round tw-art-button" aria-label={uiT("pf.back")}><GameArt name="back" /></Link>
          <h1>{t("tower.title")}</h1>
          <button className="tw-round is-small tw-art-button" aria-label={uiT("common.help")} onClick={() => setNote(t("tower.help"))}><GameArt name="help" /></button>
        </header>
        <div className="tw-res">
          <span><GameArt name="gold" />{n(g.gold)}<b>+</b></span>
          <span><GameArt name="diamond" />{n(g.diamonds)}<b>+</b></span>
          <Link to="/" className="tw-round" aria-label={uiT("nav.home")}><GameArt name="home" /></Link>
        </div>

        <nav className="tw-menu" aria-label={uiT("tower.menu")}>
          {TOWERS.map((tw) => (
            <button key={tw.id} className={tw.open ? "is-active" : "is-locked"} onClick={() => setNote(tw.open ? null : t("tower.locked", { name: t(tw.name) }))}>
              <span className="tw-emblem"><img src={tw.open ? towerEmblem : lockEmblem} alt="" /></span>
              <span>{t(tw.name)}</span>
            </button>
          ))}
        </nav>

        <section className="tw-panel" aria-label={t("tower.floor", { n: floor })}>
          <img src={challengePanel.url} alt="" aria-hidden className="tw-panel-frame" />
          <header className="tw-head">
            <div className="tw-title-ribbon">
              <img src={sectionRibbon.url} alt="" aria-hidden />
              <h2>{t("tower.floor", { n: floor })}</h2>
            </div>
            <div className="tw-world-banner">
              <img src={towerSceneUrl} alt="" aria-hidden />
              <p className="tw-world">{t(`tower_world.${Math.floor((floor - 1) / 10) % 9}.name`)}{boss ? ` · ${heroName(boss, t)}` : ""}</p>
            </div>
            <p className="tw-prog">
              <img className="tw-prog-tower" src={towerEmblem} alt="" aria-hidden />
              <span>{t("tower.progress")} <strong>{inRegion} / 10</strong></span>
              <i aria-hidden><b style={{ width: `${inRegion * 10}%` }} /></i>
              <GameArt name="chest" className="tw-prog-chest" />
            </p>
          </header>

          <p className="tw-rec">
            <span className="tw-rec-side"><GameArt name="swords" /><span>{t("tower.recommended")}<b>{n(recommended)}</b></span></span>
            <span className="tw-rec-side is-team"><GameArt name="heroes" /><span>{t("tower.team_power")}<strong>{myPower === null ? "—" : compact(myPower)}</strong></span></span>
          </p>
          <PveStageIntel enemies={enemies} enemyPower={recommended} playerPower={myPower ?? 0} />
          {myPower !== null && myPower < recommended && <p className="tw-warn">{t("tower.weaker")}</p>}

          <h3 className="tw-section-title"><img src={sectionRibbon.url} alt="" aria-hidden /><span>{t("tower.enemies")}</span></h3>
          <div className="tw-enemies">
            {enemies.slice(0, 5).map((e, i) => (
              <button
                key={`${e.id}-${i}`}
                className={`tw-enemy is-el-${e.element}${e.id === boss?.id ? " is-boss" : ""}`}
                style={{ "--er": RARITY[e.rarity].color, "--ec": CLASS_COLOR[combatClass(e)] ?? "#c9a04a" } as CSSProperties}
                onClick={() => setInfo(enemyInfo(e))}
                aria-label={`${heroName(e, t)}, ${RARITY[e.rarity].label}, ${t("tower.level", { floor })}`}
              >
                <img className="tw-enemy-frame" src={enemyCardFrame.url} alt="" aria-hidden />
                <img className="tw-enemy-portrait" src={e.portraitAsset} alt={heroName(e, t)} />
                <ClassMark role={officialClass(e, tuning)} className="class-card-mark" />
                <ElementIcon element={e.element} className="tw-el" />
                <b className="tw-rar">{RARITY[e.rarity].label}</b>
                <span className="tw-lv">{uiT("temple.lv")}{floor}</span>
                <i className="tw-cls" aria-hidden />
                {e.id === boss?.id && <b className="tw-boss-tag">{t(`boss.category.${encounterCategory(floor, "tower", difficulty)}`)}</b>}
              </button>
            ))}
          </div>

          <h3 className="tw-section-title"><img src={sectionRibbon.url} alt="" aria-hidden /><span>{t("tower.rewards")}</span></h3>
          <div className="tw-rewards">
            {rewards.map((r, i) => (
              <button
                key={r.title}
                className={`tw-reward is-${["diamond", "gold", "floor"][i]}`}
                style={{ "--rf": i === 0 ? "#6ad8ff" : i === 1 ? "#f3cf6b" : "#b48cff" } as CSSProperties}
                onClick={() => setInfo(r)}
                aria-label={`${r.title}: ${r.rows[0]?.[1] ?? ""}`}
              >
                {i === 2 ? <img src={nextFloorCrystals} alt="" /> : <GameArt name={i === 0 ? "diamond" : "gold"} className="h-full w-full" />}
                <span>{r.rows[0]?.[1]}</span>
                <em>{r.title}</em>
              </button>
            ))}
          </div>

          <button className="tw-go" onClick={challenge}><img className="tw-go-art" src={challengeButton.url} alt="" aria-hidden /><GameArt name="swords" /><span>{t("tower.challenge")}</span><GameArt name="swords" /></button>
          <p className="tw-best"><span aria-hidden>♛</span>{t("tower.best")} <b>{Math.max(0, floor - 1)}</b></p>
          {note && <p className="tw-note">{note}</p>}
        </section>

        {info && (
          <div className="tw-modal" role="dialog" aria-label={info.title} onClick={() => setInfo(null)}>
            <div className="tw-modal-card" onClick={(e) => e.stopPropagation()}>
              {info.art ? <img src={info.art} alt="" /> : <GameArt name="oracle" className="h-16 w-16" />}
              <h4>{info.title}</h4>
              <p className="tw-modal-sub">{info.sub}</p>
              {info.hero && <ClassBadge hero={info.hero} />}
              <dl className="tw-modal-rows">
                {info.rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              </dl>
              <p className="tw-modal-text">{info.text}</p>
              <button className="tw-modal-close" onClick={() => setInfo(null)}>{t("tower.close")}</button>
            </div>
          </div>
        )}

        {battle && <BattleView setup={battle} onEnd={(win) => { if (win) { if (!verified) actions.winTower(); setNote(t("tower.cleared", { n: playedFloor, amount: 30 })); } else setNote(t("tower.defeat")); setBattle(null); }} />}
      </main>
    </div>
  );
}
