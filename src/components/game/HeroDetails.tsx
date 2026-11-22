import { ElementIcon } from "./ElementIcon";
import { ELEMENTS, toElement, weakTo } from "@/game/core/elements";
import { useState } from "react";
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
    if (!actions.upgrade(hero.id)) { setNote(maxed ? "Nível máximo" : "Ouro insuficiente"); return; }
    setNote(`Nível ${hero.level + 1}! Poder ${power(next).toLocaleString("pt-BR")}`);
    setPulse((n) => n + 1);
  };
  const stats = [["HP", "HP", hero.maxHp, next.maxHp], ["ATQ", "Ataque", hero.attack, next.attack], ["DEF", "Defesa", hero.defense, next.defense], ["SPD", "Velocidade", hero.speed, next.speed]] as const;
  const SKILL_KIND = { basic: "Ataque", skill: "Habilidade", ultimate: "Suprema" } as const;
  const tabTitle = tab === "info" ? "Informação" : tab === "Equipment" ? "Equipamento" : "Habilidades";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-panel-strong/90 font-ui" onClick={onClose}>
      <div className={`reference-stage hero-details-stage ${tab === "Equipment" ? "is-equip" : ""}`} onClick={(e) => e.stopPropagation()}>
        <img src={scene.image} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" data-scene={scene.sceneId} />
        <div className={`hd-ambient is-${scene.particles}`} style={{ ["--scene-light" as string]: scene.light }} aria-hidden>{Array.from({ length: 12 }).map((_, i) => <i key={i} style={{ left: `${4 + ((i * 37) % 44)}%`, animationDelay: `${(i * 0.7) % 5}s` }} />)}</div>
        <button onClick={onClose} aria-label="Fechar detalhes" className="reference-circle-button absolute left-[2%] top-[3%] z-40 grid h-[4.5cqw] w-[4.5cqw] place-items-center text-[3cqw] font-black">‹</button>
        <div className="hero-details-resources">
          <span className="reference-resource"><GameArt name="gold" />{g.gold.toLocaleString("pt-BR")}</span>
          <span className="reference-resource"><GameArt name="diamond" />{g.diamonds.toLocaleString("pt-BR")}</span>
        </div>

        <section className="hero-details-showcase" aria-label={`Apresentação de ${hero.name}`}>
          <div className="hero-details-name">
            <div className="hero-details-titlebar"><ElementIcon element={hero.element} className="h-[2.6cqw] w-[2.6cqw]" /><h2>{hero.name}</h2></div>
            <HeroStars baseStars={base.stars} ascension={starAscension} />
          </div>
          <div className="hd-ground-glow" style={{ left: `${scene.footX}%`, top: `${scene.footY}%`, width: `${scene.shadow * 1.6}%`, ["--scene-light" as string]: scene.light }} aria-hidden />
          <div className="hd-contact-shadow" style={{ left: `${scene.footX}%`, top: `${scene.footY}%`, width: `${scene.shadow}%` }} aria-hidden />
          <img key={pulse} src={base.battleAsset ?? base.showcaseAsset ?? hero.portraitAsset} alt={hero.name} className={`hd-scene-hero ${pulse ? "is-elevated" : ""}`} style={{ left: `${scene.footX}%`, top: `${scene.footY}%`, height: `${scene.height}%`, ["--scene-light" as string]: scene.light }} />
          {onChange && heroes.length > 1 && <>
            <button onClick={() => cycleHero(-1)} className="hero-details-arrow is-previous" aria-label="Herói anterior"><span aria-hidden /></button>
            <button onClick={() => cycleHero(1)} className="hero-details-arrow is-next" aria-label="Próximo herói"><span aria-hidden /></button>
          </>}
          <div className="hero-details-meta"><span>{ELEMENTS[toElement(hero.element)].name} · forte vs {ELEMENTS[ELEMENTS[toElement(hero.element)].strongVs].name} (+25%) · fraco vs {ELEMENTS[weakTo(toElement(hero.element))].name}</span><span>Poder {power(hero).toLocaleString("pt-BR")}</span></div>
        </section>

        {tab === "Equipment" && <EquipmentView hero={hero} base={base} onClose={() => setTab("info")} />}
        <section className="reference-panel hero-details-panel hd-scroll absolute bottom-[5%] right-[7%] top-[7%] flex w-[41%] flex-col p-[1.4%]">
          <h3 className="shrink-0 text-center font-display text-[1.7cqw] font-black">{tabTitle}</h3>
          <div className="reference-panel-inner hero-details-inner mt-[2%] min-h-0 flex-1 overflow-y-auto rounded-[1.2cqw] p-[3%]">
            {tab === "info" && <div className="hd-info">
              <header className="hd-head">
                <div><strong>{hero.name}</strong><span className="hd-rarity-chip" style={{ ["--rc" as string]: RARITY[rarity].color }}>{RARITY[rarity].label}</span><span className="hd-class-chip">{hero.class}</span></div>
                <div><span className="hd-lv">Nv. <b>{hero.level}</b>/{levelCap}</span><span className="hd-power"><GameArt name="swords" />{power(hero).toLocaleString("pt-BR")}</span></div>
              </header>
              <div className="hd-section-title"><span>Camada de evolução</span><button onClick={() => navigate({ to: "/ascension/$heroId", params: { heroId: base.id } })}>Ascender ›</button></div>
              <div className="hd-runes">{[0, 1, 2, 3].map((i) => { const st = i < Math.min(4, starAscension) ? "done" : i === starAscension ? "ready" : "locked"; return <span key={i} className={`hd-rune is-${st}`} aria-label={`Camada ${i + 1}: ${st === "done" ? "concluída" : st === "ready" ? "disponível" : "bloqueada"}`}><i /></span>; })}<small>Fragmentos {shards}</small></div>
              <div className="hd-section-title"><span>{maxed ? "Nível máximo" : `Próximo nível · Nv. ${hero.level + 1}`}</span></div>
              <div className="hd-preview">
                {stats.map(([k, label, now, nxt]) => <div key={k} className="hd-prow"><span><i className={`hd-ico is-${k}`} aria-hidden />{label}</span><b>{now.toLocaleString("pt-BR")}</b>{!maxed && <><em aria-hidden>→</em><b className={nxt > now ? "is-up" : ""}>{nxt.toLocaleString("pt-BR")}</b></>}</div>)}
              </div>
              <div className="hd-elevate">
                <span className={`hd-cost ${canUp || maxed ? "" : "is-short"}`}><GameArt name="gold" />{maxed ? "—" : cost.toLocaleString("pt-BR")}</span>
                <button disabled={!canUp} onClick={elevate} className="hd-elevar" aria-label={maxed ? "Nível máximo" : `Elevar por ${cost.toLocaleString("pt-BR")} ouro`}><span aria-hidden className="hd-elevar-arrow" />{maxed ? "MÁX" : "ELEVAR"}</button>
              </div>
              <div className="hd-skills">{hero.skills.slice(0, 3).map((sk) => <button key={sk.name} onClick={() => setTab("Skills")} className={`hd-skill-chip is-${sk.kind}`} style={{ ["--c" as string]: fxColor(hero.element) }} title={sk.description}><span>{sk.name.charAt(0)}</span><small>{SKILL_KIND[sk.kind]}</small><b>{sk.name}</b></button>)}</div>
              {aCost !== null && <button disabled={shards < aCost} onClick={() => setNote(actions.ascend(base.id) ? "Raridade evoluída!" : "Fragmentos insuficientes")} className="hd-rarity">{RARITY[rarity].label} · evoluir raridade {shards}/{aCost}</button>}
            </div>}
            {tab === "Equipment" && <>
              <div className="hero-equipment-board">
                {EQUIP_SLOTS.map((sl) => {
                  const lv = (g.equip[base.id] ?? emptyEquip())[sl.id];
                  const c = equipCost(lv);
                  return (
                    <button key={sl.id} disabled={lv >= MAX_EQUIP_LEVEL} onClick={() => setNote(actions.upgradeEquip(base.id, sl.id) ? `${sl.name} +${lv + 1}!` : "Ouro insuficiente")} aria-label={`Melhorar ${sl.name} por ${c.toLocaleString("pt-BR")} ouro`} className={`hero-equipment-slot is-${sl.id}`}>
                      <GameArt name={EQUIP_ART[sl.id] ?? "weapon"} />
                      <strong>{sl.name} +{lv}</strong>
                      <small>{sl.stat}</small>
                      <span>{lv >= MAX_EQUIP_LEVEL ? "MAX" : `${c.toLocaleString("pt-BR")} ouro`}</span>
                    </button>
                  );
                })}
                <div className="hero-equipment-slot is-future-top" aria-label="Espaço de equipamento futuro"><GameArt name="lock" /><strong>Em breve</strong></div>
                <div className="hero-equipment-slot is-future-bottom" aria-label="Espaço de equipamento futuro"><GameArt name="lock" /><strong>Em breve</strong></div>
              </div>
              <p className="hero-equipment-hint">Toque em um equipamento para melhorá-lo</p>
            </>}
            {tab === "Skills" && <div className="space-y-[3%]">
              <p className="text-[1cqw]">Hero EXP disponível: {Math.floor(g.exp).toLocaleString("pt-BR")}</p>
              {(["skill", "ultimate"] as const).map((k) => { const lv = (g.skills[base.id] ?? baseSkills())[k]; const sk = hero.skills.find((x) => x.kind === k)!; const c = skillCost(lv); const m = k === "skill" ? skillMult(lv) : ultMult(lv); return (
                <div key={k} className="rounded-[0.8cqw] bg-wood-dark/35 p-[4%] text-parchment"><p className="font-display text-[1.1cqw] font-bold">{sk.name} · Lv.{lv}</p><p className="text-[0.9cqw]">Dano x{m.toFixed(1)}</p><button disabled={lv >= MAX_SKILL_LEVEL} onClick={() => setNote(actions.upgradeSkill(base.id, k) ? `${sk.name} Lv.${lv + 1}!` : "EXP insuficiente")} className="reference-button mt-[3%] w-full rounded-[0.5cqw] py-[2%] text-[0.95cqw] font-black disabled:opacity-40">{lv >= MAX_SKILL_LEVEL ? "MAX" : `Melhorar · ${c.toLocaleString("pt-BR")} EXP`}</button></div>); })}
            </div>}
            {note && <p className="mt-[3%] text-center text-[1cqw] font-bold text-wood-dark">{note}</p>}
          </div>
        </section>
        <div className="hero-details-tabs absolute right-[1%] top-[16%] flex w-[5%] flex-col gap-[1cqw]">
          <button onClick={() => setTab("info")} className={`reference-side-tab ${tab === "info" ? "is-active" : ""}`} aria-label="Informações"><GameArt name="heroes" className="h-[3cqw] w-[3cqw]" /></button>
          <button onClick={() => setTab("Equipment")} className={`reference-side-tab ${tab === "Equipment" ? "is-active" : ""}`} aria-label="Equipamentos"><GameArt name="armor" className="h-[3cqw] w-[3cqw]" /></button>
        </div>
      </div>
    </div>
  );
}
