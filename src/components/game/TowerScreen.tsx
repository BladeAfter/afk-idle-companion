import { towerWorld, stageForScene } from "@/game/core/scenes";
import { towerAtmosphere } from "@/game/core/ambience";
import { isBossFloor, towerEnemyTeam, worldBoss } from "@/game/core/towerBosses";
import towerEmblem from "@/assets/landscape/tw-tower-emblem.webp";
import lockEmblem from "@/assets/landscape/tw-lock-emblem.webp";
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import scene from "@/assets/landscape/tower-scene.webp.asset.json";
import { actions, battleTeam, useGame } from "@/game/core/store";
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

export function TowerScreen() {
  const g = useGame();
  const floor = g.towerFloor;
  const [battle, setBattle] = useState<BattleSetup | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const enemies = useMemo(() => towerEnemyTeam(floor), [floor]);
  const atmo = useMemo(() => towerAtmosphere(floor), [floor]);
  const boss = useMemo(() => (isBossFloor(floor) ? worldBoss(floor) : null), [floor]);
  const recommended = Math.round(enemies.reduce((s, e) => s + power(e), 0) * towerScale(floor));
  const rewards = [{ art: "diamond" as const, n: "30" }, { art: "gold" as const, n: compact(10_000 * floor) }];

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
          <Link to="/" className="tw-round" aria-label="Voltar"><span className="tw-arrow" aria-hidden /></Link>
          <h1>Torre dos Desafios</h1>
          <button className="tw-round is-small" aria-label="Ajuda" onClick={() => setNote("Vença cada andar para subir. Os inimigos ficam mais fortes a cada andar.")}>?</button>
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
              {"isNew" in t && t.isNew && <i className="tw-new" aria-label="Novidade">!</i>}
            </button>
          ))}
        </nav>

        <section className="tw-panel" aria-label={`Andar ${floor}`}>
          <h2>Andar {floor}</h2>
          <p className="tw-world">{atmo.world.name}{boss ? ` · ${boss.name}` : floor % 10 === 0 ? " · Chefão" : ""}</p>
          <p className="tw-rec"><GameArt name="swords" />Poder Recomendado: <b>{recommended.toLocaleString("pt-BR")}</b></p>
          <h3>Inimigos do Andar</h3>
          <div className="tw-enemies">
            {enemies.slice(0, 5).map((e, i) => (
              <div key={`${e.id}-${i}`} className={`tw-enemy${e.id === boss?.id ? " is-boss" : ""}`}>
                <img src={e.portraitAsset} alt={e.name} />
                <ElementIcon element={e.element} className="tw-el" />
                <span>Lv.{floor}</span>
                {e.id === boss?.id && <b className="tw-boss-tag">CHEFE</b>}
              </div>
            ))}
          </div>
          <h3>Recompensas</h3>
          <div className="tw-rewards">
            {rewards.map((r) => <div key={r.art} className={`tw-reward is-${r.art}`}><GameArt name={r.art} /><span>{r.n}</span></div>)}
            <GameArt name="chest" className="tw-chest" />
          </div>
          <button className="tw-go" onClick={challenge}><GameArt name="swords" />Desafiar</button>
          <p className="tw-best"><span aria-hidden>♛</span>Melhor Andar: <b>{Math.max(0, floor - 1)}</b></p>
          {note && <p className="tw-note">{note}</p>}
        </section>

        {battle && <BattleView setup={battle} onEnd={(win) => { if (win) { actions.winTower(); setNote(`Andar ${floor} concluído! +30 diamantes`); } else setNote("Derrota — fortaleça seus heróis e tente de novo"); setBattle(null); }} />}
      </main>
    </div>
  );
}
