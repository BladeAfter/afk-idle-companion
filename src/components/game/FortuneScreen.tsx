import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { actions, useGame } from "@/game/core/store";
import { FORTUNE_COST_1, FORTUNE_COST_10, FORTUNE_MILESTONES, FORTUNE_SLOTS } from "@/game/core/fortune";
import { heroById } from "@/game/heroes";
import { Button } from "@/components/ui/button";
import { compact } from "@/lib/format";
import { useHydrated } from "@/lib/useHydrated";
import { GameArt } from "./GameArt";
import bg from "@/assets/fortune/bg.webp.asset.json";
import frame from "@/assets/fortune/frame.webp.asset.json";
import hub from "@/assets/fortune/hub.webp.asset.json";
import crest from "@/assets/fortune/crest.webp.asset.json";
import shardsSsr from "@/assets/fortune/prize_shards_ssr.webp.asset.json";
import shardsSr from "@/assets/fortune/prize_shards_sr.webp.asset.json";
import gearArt from "@/assets/fortune/prize_gear.webp.asset.json";
import goldBig from "@/assets/fortune/prize_gold_big.webp.asset.json";
import goldArt from "@/assets/fortune/prize_gold.webp.asset.json";
import expArt from "@/assets/fortune/prize_exp.webp.asset.json";
import energyArt from "@/assets/fortune/prize_energy.webp.asset.json";
import diamondArt from "@/assets/fortune/prize_diamond.webp.asset.json";
import menuWheel from "@/assets/fortune/menu_wheel.webp.asset.json";
import menuChest from "@/assets/fortune/menu_chest.webp.asset.json";
import menuScales from "@/assets/fortune/menu_scales.webp.asset.json";
import menuTrophy from "@/assets/fortune/menu_trophy.webp.asset.json";
import chest1 from "@/assets/fortune/chest_1.webp.asset.json";
import chest2 from "@/assets/fortune/chest_2.webp.asset.json";
import chest3 from "@/assets/fortune/chest_3.webp.asset.json";
import chest4 from "@/assets/fortune/chest_4.webp.asset.json";
import titlePlaque from "@/assets/fortune/title_plaque.webp.asset.json";
import menuPanel from "@/assets/fortune/menu-frame-royal.webp.asset.json";
import menuOption from "@/assets/tower/section-ribbon-royal.webp.asset.json";
import infoPanel from "@/assets/fortune/info_panel.webp.asset.json";
import buttonBlue from "@/assets/fortune/button_blue.webp.asset.json";
import buttonGold from "@/assets/fortune/button_gold.webp.asset.json";

const SEG = 360 / FORTUNE_SLOTS.length;
/** Showcase SSR hero for the "random SSR" prize art (Noelle is a base-SSR hero). */
const SHOWCASE_SSR = "bc-noelle";
const SSR_ART = heroById(SHOWCASE_SSR)?.portraitAsset ?? "";
const PRIZE_ART: Record<string, { art: string; qty: string }> = {
  "hero-ssr": { art: SSR_ART, qty: "SSR" },
  "shards-ssr": { art: shardsSsr.url, qty: "x30" },
  "shards-sr": { art: shardsSr.url, qty: "x50" },
  gear: { art: gearArt.url, qty: "x1" },
  "gold-500k": { art: goldBig.url, qty: "x500K" },
  exp: { art: expArt.url, qty: "x20K" },
  energy: { art: energyArt.url, qty: "x60" },
  "gold-100k": { art: goldArt.url, qty: "x100K" },
};
const MENU = [
  { id: "wheel", label: "Roleta da Fortuna", art: menuWheel.url, ready: true },
  { id: "chest", label: "Baú da Sorte", art: menuChest.url, ready: false },
  { id: "points", label: "Troca de Pontos", art: menuScales.url, ready: false },
  { id: "ranking", label: "Ranking", art: menuTrophy.url, ready: false },
];
const CHESTS = [chest1.url, chest2.url, chest3.url, chest4.url];
const MAX_MILESTONE = (FORTUNE_MILESTONES.at(-1)?.spins ?? 100);
type Result = { slot: number; label: string; heroId?: string };

export function FortuneScreen() {
  const g = useGame();
  const hydrated = useHydrated();
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [results, setResults] = useState<Result[] | null>(null);
  const [odds, setOdds] = useState(false);
  const [error, setError] = useState("");
  const spins = hydrated ? g.fortuneSpins ?? 0 : 0;

  const spin = (count: 1 | 10) => {
    if (spinning) return;
    const res = actions.spinFortune(count);
    if (!res) { setError("Diamantes insuficientes"); return; }
    setError(""); setResults(null); setSpinning(true);
    const target = res.find((r) => r.slot >= 0)?.slot ?? 0;
    const stop = 360 - (target * SEG + SEG / 2);
    setAngle((a) => a - (a % 360) + 360 * 5 + stop);
    setTimeout(() => { setSpinning(false); setResults(res); }, 3200);
  };

  return (
    <div className="reference-viewport">
      <img src={bg.url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl" />
      <main className="reference-stage ftn2" aria-label="Fortuna">
        <img src={bg.url} alt="" aria-hidden className="ftn2-bg" />

        <header className="ftn2-top">
          <Link to="/" className="ftn2-nav" aria-label="Voltar para Home"><GameArt name="back" className="h-full w-full" /></Link>
          <div className="ftn2-title">
            <img src={titlePlaque.url} alt="" aria-hidden className="ftn2-title-plaque" />
            <img src={crest.url} alt="" aria-hidden className="ftn2-crest" />
            <h1>Fortuna</h1>
          </div>
          <Button variant="ghost" type="button" className="ftn2-nav is-help" onClick={() => setOdds(true)} aria-label="Ver chances da Fortuna"><GameArt name="help" className="h-full w-full" /></Button>
          <div className="ftn2-res">
            <span><GameArt name="gold" className="ftn2-res-art" />{hydrated ? compact(g.gold) : "—"}<b>+</b></span>
            <span><GameArt name="diamond" className="ftn2-res-art" />{hydrated ? compact(g.diamonds) : "—"}<b>+</b></span>
          </div>
          <Link to="/" className="ftn2-round is-home" aria-label="Início"><GameArt name="home" className="h-[70%] w-[70%]" /></Link>
        </header>

        <nav className="ftn2-menu" aria-label="Sistemas da Fortuna">
          <img src={menuPanel.url} alt="" aria-hidden className="ftn2-menu-frame" />
          {MENU.map((m) => (
            <Button variant="ghost" key={m.id} type="button" disabled={!m.ready} className={m.ready ? "is-active" : ""} aria-current={m.ready ? "page" : undefined}>
              {m.ready
                ? <img src={buttonGold.url} alt="" aria-hidden className="ftn2-menu-active" />
                : <img src={menuOption.url} alt="" aria-hidden className="ftn2-menu-option" />}
              <span>{m.label}{!m.ready && <small>Em breve</small>}</span>
            </Button>
          ))}
        </nav>

        <section className="ftn2-wheel" aria-label="Roleta da Fortuna">
          <div className="ftn2-disk" style={{ transform: `rotate(${angle}deg)`, transition: spinning ? "transform 3.1s cubic-bezier(.17,.67,.12,1)" : "none" }}>
            {FORTUNE_SLOTS.map((s, i) => {
              const a = i * SEG + SEG / 2; const p = PRIZE_ART[s.id];
              if (!p) return null;
              return (
                <div key={s.id} className="ftn2-slot" style={{ transform: `rotate(${a}deg)` }}>
                  <div className={`ftn2-prize${s.id === "hero-ssr" ? " is-hero" : ""}`} style={{ transform: `rotate(${-a}deg)` }}>
                    <img src={p.art} alt={s.label} /><b>{p.qty}</b>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="ftn2-pointer" aria-hidden />
          <img src={frame.url} alt="" aria-hidden className="ftn2-frame" />
          <img src={hub.url} alt="" aria-hidden className={`ftn2-hub${spinning ? " is-spinning" : ""}`} />
        </section>

        <div className="ftn2-buttons">
          <Button variant="ghost" type="button" disabled={spinning} onClick={() => spin(1)} className="ftn2-spin is-blue">
            <img src={buttonBlue.url} alt="" aria-hidden className="ftn2-button-bg" />
            <span>Girar 1x<small><img src={diamondArt.url} alt="" aria-hidden />{FORTUNE_COST_1}</small></span>
          </Button>
          <Button variant="ghost" type="button" disabled={spinning} onClick={() => spin(10)} className="ftn2-spin is-gold">
            <img src={buttonGold.url} alt="" aria-hidden className="ftn2-button-bg" />
            <span>Girar 10x<small><img src={diamondArt.url} alt="" aria-hidden />{FORTUNE_COST_10}</small></span>
          </Button>
        </div>
        {error && <p className="ftn2-err" role="alert">{error}</p>}

        <aside className="ftn2-right">
          <section className="ftn2-card ftn2-main">
            <img src={infoPanel.url} alt="" aria-hidden className="ftn2-panel-frame" />
            <h2><img src={titlePlaque.url} alt="" aria-hidden /><span>Prêmio Principal</span></h2>
            <div className="ftn2-main-art">
              <img src={SSR_ART} alt="Herói SSR aleatório" />
              <em>SSR</em>
              <strong>Herói SSR Aleatório</strong>
            </div>
          </section>
          <section className="ftn2-card ftn2-extra">
            <img src={infoPanel.url} alt="" aria-hidden className="ftn2-panel-frame" />
            <h2><img src={titlePlaque.url} alt="" aria-hidden /><span>Recompensas Extras</span></h2>
            <div className="ftn2-chests">
              {FORTUNE_MILESTONES.map((m, i) => (
                <div key={m.spins} className={spins >= m.spins ? "is-done" : ""} title={m.label}><img src={CHESTS[i]} alt={`Baú de ${m.spins} giros: ${m.label}`} /><b>{m.spins}</b></div>
              ))}
            </div>
            <div className="ftn2-bar"><img src={menuWheel.url} alt="" aria-hidden /><div><i style={{ width: `${Math.min(100, (spins / MAX_MILESTONE) * 100)}%` }} /><span>{Math.min(spins, MAX_MILESTONE)}/{MAX_MILESTONE}</span></div></div>
          </section>
          <Button variant="ghost" type="button" className="ftn2-plate" onClick={() => setOdds(true)}><img src={infoPanel.url} alt="" aria-hidden className="ftn2-plate-bg" /><span><small>Chances da Roleta</small>Ver tabela</span></Button>
        </aside>

        {odds && (
          <div className="ftn2-modal" role="dialog" aria-modal="true" aria-label="Chances da Fortuna" onClick={() => setOdds(false)}>
            <section className="ftn2-card ftn2-dialog" onClick={(e) => e.stopPropagation()}>
              <h2>Chances</h2>
              <ul className="ftn2-odds">
                {FORTUNE_SLOTS.map((s) => <li key={s.id}><img src={PRIZE_ART[s.id]?.art} alt="" aria-hidden /><span>{s.label}</span><b>{s.chance}%</b></li>)}
              </ul>
              <p>Marcos: {FORTUNE_MILESTONES.map((m) => `${m.spins} giros — ${m.label}`).join(" · ")}</p>
              <Button variant="ghost" type="button" className="ftn2-spin is-gold is-small" onClick={() => setOdds(false)}><img src={buttonGold.url} alt="" aria-hidden className="ftn2-button-bg" /><span>Ok</span></Button>
            </section>
          </div>
        )}

        {results && (
          <div className="ftn2-modal" role="dialog" aria-modal="true" aria-label="Prêmios da Fortuna">
            <section className="ftn2-card ftn2-dialog">
              <h2>Prêmios</h2>
              <ul className="ftn2-results">
                {results.map((r, i) => {
                  const slot = r.slot >= 0 ? FORTUNE_SLOTS[r.slot] : undefined;
                  const art = r.heroId ? heroById(r.heroId)?.portraitAsset : slot ? PRIZE_ART[slot.id]?.art : CHESTS[3];
                  return <li key={i}><img src={art} alt="" aria-hidden /><span>{r.label}{r.heroId ? ` — ${heroById(r.heroId)?.name ?? ""}` : ""}</span></li>;
                })}
              </ul>
              <Button variant="ghost" type="button" className="ftn2-spin is-gold is-small" onClick={() => setResults(null)}><img src={buttonGold.url} alt="" aria-hidden className="ftn2-button-bg" /><span>Ok</span></Button>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
