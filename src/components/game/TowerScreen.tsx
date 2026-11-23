import { towerWorld, stageForScene } from "@/game/core/scenes";
import { towerAtmosphere } from "@/game/core/ambience";
import { isBossFloor, towerEnemyTeam, worldBoss } from "@/game/core/towerBosses";
import { RARITY } from "@/game/core/rarity";
import { ELEMENTS, type ElementId } from "@/game/core/elements";
import type { HeroDef } from "@/game/heroes/types";
import towerEmblem from "@/assets/landscape/tw-tower-emblem.webp";
import lockEmblem from "@/assets/landscape/tw-lock-emblem.webp";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import scene from "@/assets/landscape/tower-scene.webp.asset.json";
import challengePanel from "@/assets/tower/challenge-panel-royal.webp.asset.json";
import challengeButton from "@/assets/tower/challenge-button-royal.webp.asset.json";
import sectionRibbon from "@/assets/tower/section-ribbon-royal.webp.asset.json";
import enemyCardFrame from "@/assets/tower/enemy-card-royal.webp.asset.json";
import enemyRowFrame from "@/assets/tower/enemy-row-royal-frame.webp.asset.json";
import { actions, battleTeam, teamPower, useGame } from "@/game/core/store";
import { power } from "@/game/heroes";
import { compact } from "@/lib/format";
import { ElementIcon } from "./ElementIcon";
import { GameArt } from "./GameArt";
import { BattleView, type BattleSetup } from "./BattleView";

const TOWERS = [
  { id: "main", name: "Torre Principal", open: true },
  { id: "light", name: "Torre da Luz", open: false },
  { id: "shadow", name: "Torre das Sombras", open: false },
  { id: "elements", name: "Torre dos Elementos", open: false, isNew: true },
  { id: "infinite", name: "Torre Infinita", open: false },
] as const;
const towerScale = (floor: number) => 0.7 * Math.pow(1.12, floor - 1);

const CLASS_COLOR: Record<string, string> = {
  Fighter: "#d0563a", Tank: "#4a7fd0", Assassin: "#8a3ad0",
  Mage: "#2fb8c8", Warrior: "#d0a24a", Support: "#3ac06a",
};

type Info = { title: string; sub: string; art: string; rows: [string, string][]; text: string };

export function TowerScreen() {
  const g = useGame();
  const floor = g.towerFloor;
  const [battle, setBattle] = useState<BattleSetup | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const enemies = useMemo(() => towerEnemyTeam(floor), [floor]);
  const atmo = useMemo(() => towerAtmosphere(floor), [floor]);
  const boss = useMemo(() => (isBossFloor(floor) ? worldBoss(floor) : null), [floor]);
  const recommended = Math.round(enemies.reduce((s, e) => s + power(e), 0) * towerScale(floor));
  const [myPower, setMyPower] = useState<number | null>(null);
  useEffect(() => setMyPower(teamPower()), [g]);
  const inRegion = ((floor - 1) % 10) + 1;

  const rewards: Info[] = [
    { title: "Diamantes", sub: "Recompensa do andar", art: "", rows: [["Quantidade", "30"]], text: "30 diamantes pagos por vitória neste andar." },
    { title: "Ouro", sub: "Recompensa do andar", art: "", rows: [["Quantidade", compact(10_000 * floor)]], text: `10.000 de ouro multiplicados pelo andar atual (${floor}).` },
    { title: "Próximo Andar", sub: "Progresso da torre", art: "", rows: [["Andar", `${floor} ~ ${floor + 1}`]], text: "Vencer libera o andar seguinte e o próximo mundo da torre." },
  ];

  const enemyInfo = (e: HeroDef): Info => ({
    title: e.name,
    sub: `${RARITY[e.rarity].label} · ${ELEMENTS[e.element as ElementId].name} · ${e.class} · Lv.${floor}`,
    art: e.portraitAsset,
    rows: [["Vida", e.maxHp.toLocaleString("pt-BR")], ["Ataque", e.attack.toLocaleString("pt-BR")], ["Defesa", e.defense.toLocaleString("pt-BR")], ["Velocidade", String(e.speed)]],
    text: e.skills.map((s) => s.name).join(" · "),
  });

  const challenge = () => {
    const seed = 1000 + floor;
    setBattle({ allies: battleTeam(), enemies, enemyScale: towerScale(floor), seed, scene: stageForScene(atmo.world.scene), ambience: atmo.ambience, title: `Torre · Andar ${floor}${boss ? ` · ${boss.name}` : ""}` });
  };

  return (
    <div className="reference-viewport">
      <main className="reference-stage tw" aria-label="Torre dos Desafios">
        <img src={scene.url} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        <div className={`battle-ambience is-${atmo.ambience.kind} is-tower`} aria-hidden>
          <span className="battle-ambience-light" />
          {Array.from({ length: atmo.ambience.count }, (_, i) => (
            <i key={i} style={{ left: `${(i * 61) % 100}%`, top: `${(i * 29) % 100}%`, animationDelay: `${(i * 0.73) % 7}s`, animationDuration: `${5 + (i % 5) * 1.6}s` }} />
          ))}
        </div>
        <div className="tw-portal" aria-hidden />
        <div className="tw-sparks" aria-hidden>{Array.from({ length: 14 }).map((_, i) => <i key={i} style={{ left: `${22 + ((i * 29) % 36)}%`, animationDelay: `${(i * 0.6) % 6}s` }} />)}</div>

        <header className="tw-top">
          <Link to="/" className="tw-round tw-art-button" aria-label="Voltar"><GameArt name="back" /></Link>
          <h1>Torre dos Desafios</h1>
          <button className="tw-round is-small tw-art-button" aria-label="Ajuda" onClick={() => setNote("Vença cada andar para subir. Os inimigos ficam mais fortes a cada andar.")}><GameArt name="help" /></button>
        </header>
        <div className="tw-res">
          <span><GameArt name="gold" />{g.gold.toLocaleString("pt-BR")}<b>+</b></span>
          <span><GameArt name="diamond" />{g.diamonds.toLocaleString("pt-BR")}<b>+</b></span>
          <Link to="/" className="tw-round" aria-label="Home"><GameArt name="home" /></Link>
        </div>

        <nav className="tw-menu" aria-label="Torres">
          {TOWERS.map((t) => (
            <button key={t.id} className={t.open ? "is-active" : "is-locked"} onClick={() => setNote(t.open ? null : `${t.name} ainda bloqueada`)}>
              <span className="tw-emblem"><img src={t.open ? towerEmblem : lockEmblem} alt="" /></span>
              <span>{t.name}</span>
            </button>
          ))}
        </nav>

        <section className="tw-panel" aria-label={`Andar ${floor}`}>
          <img src={challengePanel.url} alt="" aria-hidden className="tw-panel-frame" />
          <header className="tw-head">
            <div className="tw-title-ribbon">
              <img src={sectionRibbon.url} alt="" aria-hidden />
              <h2>Andar {floor}</h2>
            </div>
            <div className="tw-world-banner">
              <img src={scene.url} alt="" aria-hidden />
              <p className="tw-world">{atmo.world.name}{boss ? ` · ${boss.name}` : ""}</p>
            </div>
            <p className="tw-prog">
              <img className="tw-prog-tower" src={towerEmblem} alt="" aria-hidden />
              <span>Progresso: <strong>{inRegion} / 10</strong></span>
              <i aria-hidden><b style={{ width: `${inRegion * 10}%` }} /></i>
              <GameArt name="chest" className="tw-prog-chest" />
            </p>
          </header>

          <p className="tw-rec">
            <span className="tw-rec-side"><GameArt name="swords" /><span>Poder Recomendado<b>{recommended.toLocaleString("pt-BR")}</b></span></span>
            <span className="tw-rec-side is-team"><GameArt name="heroes" /><span>Poder da Equipe<strong>{myPower === null ? "—" : compact(myPower)}</strong></span></span>
          </p>
          {myPower !== null && myPower < recommended && <p className="tw-warn">Seu poder é menor — você ainda pode lutar.</p>}

          <h3 className="tw-section-title"><img src={sectionRibbon.url} alt="" aria-hidden /><span>Inimigos do Andar</span></h3>
          <div className="tw-enemies">
            <img className="tw-enemies-frame" src={enemyRowFrame.url} alt="" aria-hidden />
            {enemies.slice(0, 5).map((e, i) => (
              <button
                key={`${e.id}-${i}`}
                className={`tw-enemy${e.id === boss?.id ? " is-boss" : ""}`}
                style={{ "--er": RARITY[e.rarity].color, "--ec": CLASS_COLOR[e.class] ?? "#c9a04a" } as CSSProperties}
                onClick={() => setInfo(enemyInfo(e))}
                aria-label={`${e.name}, ${RARITY[e.rarity].label}, nível ${floor}`}
              >
                <img className="tw-enemy-frame" src={enemyCardFrame.url} alt="" aria-hidden />
                <img className="tw-enemy-portrait" src={e.portraitAsset} alt={e.name} />
                <ElementIcon element={e.element} className="tw-el" />
                <b className="tw-rar">{RARITY[e.rarity].label}</b>
                <span className="tw-lv">Lv.{floor}</span>
                <i className="tw-cls" aria-hidden />
                {e.id === boss?.id && <b className="tw-boss-tag">CHEFE</b>}
              </button>
            ))}
          </div>

          <h3 className="tw-section-title"><img src={sectionRibbon.url} alt="" aria-hidden /><span>Recompensas</span></h3>
          <div className="tw-rewards">
            {rewards.map((r, i) => (
              <button
                key={r.title}
                className={`tw-reward is-${["diamond", "gold", "floor"][i]}`}
                style={{ "--rf": i === 0 ? "#6ad8ff" : i === 1 ? "#f3cf6b" : "#b48cff" } as CSSProperties}
                onClick={() => setInfo(r)}
                aria-label={`${r.title}: ${r.rows[0]?.[1] ?? ""}`}
              >
                {i === 2 ? <img src={towerEmblem} alt="" /> : <GameArt name={i === 0 ? "diamond" : "gold"} className="h-full w-full" />}
                <span>{r.rows[0]?.[1]}</span>
                <em>{r.title}</em>
              </button>
            ))}
          </div>

          <button className="tw-go" onClick={challenge}><img className="tw-go-art" src={challengeButton.url} alt="" aria-hidden /><GameArt name="swords" /><span>Desafiar</span><GameArt name="swords" /></button>
          <p className="tw-best"><span aria-hidden>♛</span>Melhor Andar: <b>{Math.max(0, floor - 1)}</b></p>
          {note && <p className="tw-note">{note}</p>}
        </section>

        {info && (
          <div className="tw-modal" role="dialog" aria-label={info.title} onClick={() => setInfo(null)}>
            <div className="tw-modal-card" onClick={(e) => e.stopPropagation()}>
              {info.art ? <img src={info.art} alt="" /> : <GameArt name="oracle" className="h-16 w-16" />}
              <h4>{info.title}</h4>
              <p className="tw-modal-sub">{info.sub}</p>
              <dl className="tw-modal-rows">
                {info.rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              </dl>
              <p className="tw-modal-text">{info.text}</p>
              <button className="tw-modal-close" onClick={() => setInfo(null)}>Fechar</button>
            </div>
          </div>
        )}

        {battle && <BattleView setup={battle} onEnd={(win) => { if (win) { actions.winTower(); setNote(`Andar ${floor} concluído! +30 diamantes`); } else setNote("Derrota — fortaleça seus heróis e tente de novo"); setBattle(null); }} />}
      </main>
    </div>
  );
}
