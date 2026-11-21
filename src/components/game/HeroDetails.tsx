import { useState } from "react";
import { power, type HeroDef } from "@/game/heroes";
import { actions, scaledHero, useGame } from "@/game/core/store";
import { UPGRADE_COST } from "@/game/core/economy";
import { EQUIP_SLOTS, MAX_EQUIP_LEVEL, MAX_SKILL_LEVEL, baseSkills, emptyEquip, equipCost, skillCost, skillMult, ultMult } from "@/game/core/progression";
import { useNavigate } from "@tanstack/react-router";
import { RARITY, ascendCost, currentRarity } from "@/game/core/rarity";
import { RarityBadge, rarityVars } from "./RarityBadge";
import { GameArt, type GameArtName } from "./GameArt";
import forest from "@/assets/landscape/forest.webp.asset.json";

const EQUIP_ART: Record<string, GameArtName> = { weapon: "weapon", armor: "armor", accessory: "amulet", boots: "boots" };

export function HeroDetails({ hero: base, onClose }: { hero: HeroDef; onClose: () => void }) {
  const [note, setNote] = useState<string | null>(null);
  const [tab, setTab] = useState<"info" | "Equipment" | "Skills">("info");
  const g = useGame();
  const navigate = useNavigate();
  const hero = scaledHero(base, g.heroLevels[base.id] ?? 1);
  const cost = UPGRADE_COST(hero.level);
  const rarity = currentRarity(base.rarity, g.ascend?.[base.id] ?? 0);
  const aCost = ascendCost(rarity);
  const shards = g.shards[base.id] ?? 0;
  const stats = [["HP", hero.maxHp], ["ATK", hero.attack], ["DEF", hero.defense], ["SPD", hero.speed]] as const;
  const tabTitle = tab === "info" ? "Informação" : tab === "Equipment" ? "Equipamento" : "Habilidades";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-panel-strong/90 font-ui" onClick={onClose}>
      <div className="reference-stage" onClick={(e) => e.stopPropagation()}>
        <img src={forest.url} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        <button onClick={onClose} aria-label="Fechar detalhes" className="reference-circle-button absolute left-[2%] top-[3%] z-40 grid h-[4.5cqw] w-[4.5cqw] place-items-center text-[3cqw] font-black">‹</button>
        <div className="absolute left-[7%] top-[4%] z-20 w-[38%] text-center text-ink text-shadow-game">
          <h2 className="truncate font-display text-[2.2cqw] font-black">{hero.name}</h2>
          <p className="font-ui text-[1.35cqw] font-black tracking-[0.2em] text-gold-soft">{"★".repeat(RARITY[rarity].stars)}</p>
        </div>
        <div style={rarityVars(rarity)} className="absolute bottom-[10%] left-[5%] top-[15%] w-[43%] [container-type:inline-size]">
          <img src={base.showcaseAsset || hero.portraitAsset} alt={hero.name} className="h-full w-full object-contain drop-shadow-2xl" />
          <RarityBadge rarity={rarity} className="absolute left-[3%] top-[3%]" />
        </div>
        <div className="absolute bottom-[3%] left-[8%] flex w-[37%] items-center justify-between font-ui text-[1.2cqw] font-black text-ink text-shadow-game">
          <span>{hero.element} · {hero.class}</span><span>Poder {power(hero).toLocaleString()}</span>
        </div>

        <section className="reference-panel absolute bottom-[5%] right-[7%] top-[7%] flex w-[41%] flex-col p-[1.4%] text-wood-dark">
          <h3 className="shrink-0 text-center font-display text-[1.7cqw] font-black">{tabTitle}</h3>
          <div className="reference-panel-inner mt-[2%] min-h-0 flex-1 overflow-y-auto rounded-[1.2cqw] p-[3%]">
            <div className="mb-[3%] flex items-center justify-between font-ui text-[1.2cqw] font-black text-parchment">
              <span>Lv. {hero.level}</span><span>{RARITY[rarity].label} · {shards}{aCost !== null ? `/${aCost}` : ""} fragmentos</span>
            </div>
            {tab === "info" && <>
              <div className="grid grid-cols-2 gap-[2%]">{stats.map(([k, v]) => <div key={k} className="reference-stat"><span>{k}</span><b>{v.toLocaleString()}</b></div>)}</div>
              <button onClick={() => setNote(actions.upgrade(hero.id) ? `Nível ${hero.level + 1}!` : "Ouro insuficiente")} className="reference-button-green mt-[3%] flex w-full items-center justify-center gap-[1cqw] rounded-[0.7cqw] py-[2%] font-display text-[1.25cqw] font-black">
                Evoluir · <GameArt name="gold" className="h-[1.8cqw] w-[1.8cqw]" />{cost.toLocaleString()}
              </button>
              <button disabled={aCost === null || shards < aCost} onClick={() => setNote(actions.ascend(base.id) ? "Raridade evoluída!" : "Fragmentos insuficientes")} className="reference-button mt-[2%] w-full rounded-[0.7cqw] py-[1.5%] font-display text-[1.05cqw] font-black disabled:opacity-40">{aCost === null ? "Raridade máxima" : `Evoluir raridade · ${aCost} fragmentos`}</button>
              <div className="mt-[3%] space-y-[1.5%]">{hero.skills.map((s) => <div key={s.name} className="rounded-[0.6cqw] bg-wood-dark/35 px-[3%] py-[2%] text-parchment"><p className="font-display text-[1.05cqw] font-bold">{s.name}</p><p className="font-ui text-[0.9cqw] text-parchment/75">{s.description}</p></div>)}</div>
            </>}
            {tab === "Equipment" && <div className="grid grid-cols-2 gap-[3%]">{EQUIP_SLOTS.map((sl) => { const lv = (g.equip[base.id] ?? emptyEquip())[sl.id]; const c = equipCost(lv); return (
              <div key={sl.id} className="rounded-[0.8cqw] bg-wood-dark/35 p-[5%] text-center text-parchment">
                <GameArt name={EQUIP_ART[sl.id] ?? "weapon"} className="mx-auto h-[4cqw] w-[4cqw]" />
                <p className="font-display text-[1cqw] font-bold">{sl.name} +{lv}</p><p className="text-[0.85cqw] text-parchment/70">{sl.stat}</p>
                <button disabled={lv >= MAX_EQUIP_LEVEL} onClick={() => setNote(actions.upgradeEquip(base.id, sl.id) ? `${sl.name} +${lv + 1}!` : "Ouro insuficiente")} className="reference-button mt-[4%] w-full rounded-[0.5cqw] py-[3%] text-[0.9cqw] font-black disabled:opacity-40">{lv >= MAX_EQUIP_LEVEL ? "MAX" : `${c.toLocaleString()} ouro`}</button>
              </div>); })}</div>}
            {tab === "Skills" && <div className="space-y-[3%]">
              <p className="text-[1cqw] text-parchment/80">Hero EXP disponível: {Math.floor(g.exp).toLocaleString()}</p>
              {(["skill", "ultimate"] as const).map((k) => { const lv = (g.skills[base.id] ?? baseSkills())[k]; const sk = hero.skills.find((x) => x.kind === k)!; const c = skillCost(lv); const m = k === "skill" ? skillMult(lv) : ultMult(lv); return (
                <div key={k} className="rounded-[0.8cqw] bg-wood-dark/35 p-[4%] text-parchment"><p className="font-display text-[1.1cqw] font-bold">{sk.name} · Lv.{lv}</p><p className="text-[0.9cqw]">Dano x{m.toFixed(1)}</p><button disabled={lv >= MAX_SKILL_LEVEL} onClick={() => setNote(actions.upgradeSkill(base.id, k) ? `${sk.name} Lv.${lv + 1}!` : "EXP insuficiente")} className="reference-button mt-[3%] w-full rounded-[0.5cqw] py-[2%] text-[0.95cqw] font-black disabled:opacity-40">{lv >= MAX_SKILL_LEVEL ? "MAX" : `Melhorar · ${c.toLocaleString()} EXP`}</button></div>); })}
            </div>}
            {note && <p className="mt-[3%] text-center text-[1cqw] font-bold text-gold-soft">{note}</p>}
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
