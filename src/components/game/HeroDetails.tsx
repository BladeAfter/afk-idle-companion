import { useState } from "react";
import { power, type HeroDef } from "@/game/heroes";
import { actions, scaledHero, useGame } from "@/game/core/store";
import { UPGRADE_COST } from "@/game/core/economy";
import { EQUIP_SLOTS, MAX_EQUIP_LEVEL, MAX_SKILL_LEVEL, baseSkills, emptyEquip, equipCost, skillCost, skillMult, ultMult } from "@/game/core/progression";
import { useNavigate } from "@tanstack/react-router";
import { RARITY, ascendCost, currentRarity } from "@/game/core/rarity";
import { RarityBadge, rarityVars } from "./RarityBadge";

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
  const act = (b: string) => {
    if (b === "Upgrade") setNote(actions.upgrade(hero.id) ? `Nível ${hero.level + 1}!` : "Ouro insuficiente");
    else if (b === "Formation") navigate({ to: "/formation" });
    else setTab((t) => (t === b ? "info" : (b as "Equipment" | "Skills")));
  };
  const stats = [["HP", hero.maxHp], ["ATK", hero.attack], ["DEF", hero.defense], ["SPD", hero.speed]] as const;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-panel-strong/80 p-3 sm:items-center" onClick={onClose}>
      <div style={rarityVars(rarity)} className={`rarity-frame ${RARITY[rarity].animation} animate-fade-up max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl`} onClick={(e) => e.stopPropagation()}>
        <div className="relative">
          <div className="relative aspect-[10/7] overflow-hidden bg-panel">{hero.portraitAsset ? <img src={hero.portraitAsset} alt={hero.name} className="h-full w-full object-contain" /> : <span role="img" aria-label={`${hero.name}: arte pendente`} className="grid h-full place-items-center font-display text-sm text-ink-dim">Arte pendente</span>}</div>
          <button onClick={onClose} aria-label="Close" className="game-frame absolute right-2 top-2 h-8 w-8 rounded-full text-gold-soft">✕</button>
        </div>
        <div className="space-y-3 p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-gold-gradient font-display text-xl font-bold">{hero.name}</h2>
            <span className="flex items-center gap-1.5 font-display text-sm font-bold text-gold"><RarityBadge rarity={rarity} className="!text-[10px]" /> Lv.{hero.level}</span>
          </div>
          <p className="text-xs text-ink-dim">{hero.element} · {hero.class} · <span style={{ color: RARITY[rarity].color }}>{"★".repeat(RARITY[rarity].stars)}</span> · Power {power(hero).toLocaleString()}</p>
          <div className="flex items-center gap-2 rounded-lg bg-panel px-3 py-2 text-xs">
            <span className="flex-1">Raridade base <b>{RARITY[base.rarity].pt}</b> → atual <b style={{ color: RARITY[rarity].color }}>{RARITY[rarity].pt}</b><br /><span className="text-[10px] text-ink-dim">Fragmentos: {shards}{aCost !== null ? ` / ${aCost}` : ""} (via Summon)</span></span>
            <button disabled={aCost === null || shards < aCost} onClick={() => setNote(actions.ascend(base.id) ? "Raridade evoluída!" : "Fragmentos insuficientes")} className="bg-gold-gradient rounded-lg px-2 py-1 font-display text-[10px] font-bold text-panel-strong disabled:opacity-40">{aCost === null ? "MAX" : "Evoluir"}</button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {stats.map(([k, v]) => (
              <div key={k} className="rounded-lg bg-panel p-2 text-center">
                <div className="text-[10px] text-ink-dim">{k}</div>
                <div className="font-bold text-gold-soft">{v.toLocaleString()}</div>
              </div>
            ))}
          </div>
          {tab === "Equipment" && (
            <div className="space-y-1.5">
              {EQUIP_SLOTS.map((sl) => { const lv = (g.equip[base.id] ?? emptyEquip())[sl.id]; const c = equipCost(lv); return (
                <div key={sl.id} className="flex items-center gap-2 rounded-lg bg-panel px-3 py-2">
                  <span className="text-xl">{sl.icon}</span>
                  <div className="flex-1"><div className="text-sm font-bold">{sl.name} <span className="text-gold-soft">+{lv}</span></div><div className="text-[10px] text-ink-dim">{sl.stat}</div></div>
                  <button disabled={lv >= MAX_EQUIP_LEVEL} onClick={() => setNote(actions.upgradeEquip(base.id, sl.id) ? `${sl.name} +${lv + 1}!` : "Ouro insuficiente")} className="bg-gold-gradient rounded-lg px-2 py-1 font-display text-[10px] font-bold text-panel-strong disabled:opacity-40">{lv >= MAX_EQUIP_LEVEL ? "MAX" : `💰 ${c.toLocaleString()}`}</button>
                </div>); })}
            </div>
          )}
          {tab === "Skills" && (
            <div className="space-y-1.5">
              <p className="text-[10px] text-ink-dim">Usa Hero EXP: {Math.floor(g.exp).toLocaleString()} (ganho na campanha e no AFK)</p>
              {(["skill", "ultimate"] as const).map((k) => { const lv = (g.skills[base.id] ?? baseSkills())[k]; const sk = hero.skills.find((x) => x.kind === k)!; const c = skillCost(lv); const m = k === "skill" ? skillMult(lv) : ultMult(lv); return (
                <div key={k} className="flex items-center gap-2 rounded-lg bg-panel px-3 py-2">
                  <div className="flex-1"><div className="text-sm font-bold">{sk.name} <span className="text-gold-soft">Lv.{lv}</span></div><div className="text-[10px] text-ink-dim">Dano x{m.toFixed(1)}</div></div>
                  <button disabled={lv >= MAX_SKILL_LEVEL} onClick={() => setNote(actions.upgradeSkill(base.id, k) ? `${sk.name} Lv.${lv + 1}!` : "EXP insuficiente")} className="bg-gold-gradient rounded-lg px-2 py-1 font-display text-[10px] font-bold text-panel-strong disabled:opacity-40">{lv >= MAX_SKILL_LEVEL ? "MAX" : `✨ ${c.toLocaleString()}`}</button>
                </div>); })}
            </div>
          )}
          {tab === "info" && <div className="space-y-1.5">
            {hero.skills.map((s) => (
              <div key={s.name} className="rounded-lg bg-panel px-3 py-2">
                <div className="text-sm font-bold text-ink">{s.name} <span className="text-[10px] uppercase text-arcane">{s.kind}</span></div>
                <div className="text-xs text-ink-dim">{s.description}</div>
              </div>
            ))}
          </div>}
          <div className="grid grid-cols-4 gap-2">
            {["Upgrade", "Equipment", "Skills", "Formation"].map((b) => (
              <button key={b} onClick={() => act(b)} className="bg-gold-gradient rounded-lg py-2 font-display text-[10px] font-bold uppercase text-panel-strong active:scale-95">{b === "Upgrade" ? `Up · ${cost.toLocaleString()}` : b}</button>
            ))}
          </div>
          {note && <p className="text-center text-xs text-ink-dim">{note} · Ouro: {Math.floor(g.gold).toLocaleString()}</p>}
        </div>
      </div>
    </div>
  );
}
