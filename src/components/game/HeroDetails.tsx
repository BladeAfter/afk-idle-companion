import { useState } from "react";
import { ALL_HEROES, power, type HeroDef } from "@/game/heroes";
import { actions, scaledHero, useGame } from "@/game/core/store";
import { UPGRADE_COST } from "@/game/core/economy";
import { EQUIP_SLOTS, MAX_EQUIP_LEVEL, MAX_SKILL_LEVEL, baseSkills, emptyEquip, equipCost, skillCost, skillMult, ultMult } from "@/game/core/progression";
import { useNavigate } from "@tanstack/react-router";
import { RARITY, ascendCost, currentRarity } from "@/game/core/rarity";
import { HeroStars } from "./HeroStars";
import { fxColor } from "./battle/arenaLayout";
import { GameArt, type GameArtName } from "./GameArt";
import forest from "@/assets/landscape/forest.webp.asset.json";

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
  const stats = [["HP", hero.maxHp], ["ATK", hero.attack], ["DEF", hero.defense], ["SPD", hero.speed]] as const;
  const tabTitle = tab === "info" ? "Informação" : tab === "Equipment" ? "Equipamento" : "Habilidades";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-panel-strong/90 font-ui" onClick={onClose}>
      <div className="reference-stage hero-details-stage" onClick={(e) => e.stopPropagation()}>
        <img src={forest.url} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        <button onClick={onClose} aria-label="Fechar detalhes" className="reference-circle-button absolute left-[2%] top-[3%] z-40 grid h-[4.5cqw] w-[4.5cqw] place-items-center text-[3cqw] font-black">‹</button>
        <div className="hero-details-resources">
          <span className="reference-resource"><GameArt name="gold" />{g.gold.toLocaleString("pt-BR")}</span>
          <span className="reference-resource"><GameArt name="diamond" />{g.diamonds.toLocaleString("pt-BR")}</span>
        </div>

        <div className="hero-details-name">
          <div><span className="hero-element-badge" style={{ background: fxColor(hero.element) }} aria-label={`Elemento ${hero.element}`}>{hero.element.charAt(0)}</span><h2>{hero.name}</h2></div>
          <HeroStars baseStars={base.stars} ascension={starAscension} />
        </div>
        <div className="hero-details-hero">
          <div className="hero-details-pedestal" aria-hidden />
          <img src={base.battleAsset ?? base.showcaseAsset ?? hero.portraitAsset} alt={hero.name} />
        </div>
        {onChange && heroes.length > 1 && <>
          <button onClick={() => cycleHero(-1)} className="hero-details-arrow is-previous" aria-label="Herói anterior"><span aria-hidden /></button>
          <button onClick={() => cycleHero(1)} className="hero-details-arrow is-next" aria-label="Próximo herói"><span aria-hidden /></button>
        </>}
        <div className="hero-details-meta"><span>{hero.element} · {hero.class}</span><span>Poder {power(hero).toLocaleString("pt-BR")}</span></div>

        <section className="reference-panel hero-details-panel absolute bottom-[5%] right-[7%] top-[7%] flex w-[41%] flex-col p-[1.4%]">
          <h3 className="shrink-0 text-center font-display text-[1.7cqw] font-black">{tabTitle}</h3>
          <div className="reference-panel-inner hero-details-inner mt-[2%] min-h-0 flex-1 overflow-y-auto rounded-[1.2cqw] p-[3%]">
            <div className="mb-[3%] flex items-center justify-between font-ui text-[1.05cqw] font-black">
              <span>Lv. {hero.level}</span><span>{RARITY[rarity].label} · {shards}{aCost !== null ? `/${aCost}` : ""} fragmentos</span>
            </div>
            {tab === "info" && <>
              <p className="hero-details-class">{hero.class} · {hero.element}</p>
              <div className="grid grid-cols-2 gap-[2%]">{stats.map(([k, v]) => <div key={k} className="reference-stat"><span>{k}</span><b>{v.toLocaleString("pt-BR")}</b></div>)}</div>
              <button onClick={() => setNote(actions.upgrade(hero.id) ? `Nível ${hero.level + 1}!` : "Ouro insuficiente")} className="reference-button-green mt-[3%] flex w-full items-center justify-center gap-[1cqw] rounded-[0.7cqw] py-[2%] font-display text-[1.25cqw] font-black">
                Evoluir · <GameArt name="gold" className="h-[1.8cqw] w-[1.8cqw]" />{cost.toLocaleString("pt-BR")}
              </button>
              <button onClick={() => navigate({ to: "/ascension/$heroId", params: { heroId: base.id } })} className="reference-button-green mt-[2%] w-full rounded-[0.7cqw] py-[1.5%] font-display text-[1.15cqw] font-black">Ascender estrelas</button>
              <button disabled={aCost === null || shards < aCost} onClick={() => setNote(actions.ascend(base.id) ? "Raridade evoluída!" : "Fragmentos insuficientes")} className="reference-button mt-[2%] w-full rounded-[0.7cqw] py-[1.5%] font-display text-[0.9cqw] font-black disabled:opacity-40">{aCost === null ? "Raridade máxima" : `Evoluir raridade · ${aCost} fragmentos`}</button>
              <div className="mt-[3%] space-y-[1.5%]">{hero.skills.map((s) => <div key={s.name} className="rounded-[0.6cqw] bg-wood-dark/35 px-[3%] py-[2%] text-parchment"><p className="font-display text-[1.05cqw] font-bold">{s.name}</p><p className="font-ui text-[0.9cqw] text-parchment/75">{s.description}</p></div>)}</div>
            </>}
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
        <div className="absolute right-[1%] top-[16%] flex w-[5%] flex-col gap-[1cqw]">
          <button onClick={() => setTab("info")} className={`reference-side-tab ${tab === "info" ? "is-active" : ""}`} aria-label="Informações"><GameArt name="heroes" className="h-[3cqw] w-[3cqw]" /></button>
          <button onClick={() => setTab("Equipment")} className={`reference-side-tab ${tab === "Equipment" ? "is-active" : ""}`} aria-label="Equipamentos"><GameArt name="armor" className="h-[3cqw] w-[3cqw]" /></button>
          <button onClick={() => setTab("Skills")} className={`reference-side-tab ${tab === "Skills" ? "is-active" : ""}`} aria-label="Habilidades"><GameArt name="oracle" className="h-[3cqw] w-[3cqw]" /></button>
          <button onClick={() => navigate({ to: "/formation" })} className="reference-side-tab" aria-label="Formação"><GameArt name="formation" className="h-[3cqw] w-[3cqw]" /></button>
        </div>
      </div>
    </div>
  );
}
