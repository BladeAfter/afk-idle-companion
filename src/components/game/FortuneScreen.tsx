import { useState } from "react";
import { actions, useGame } from "@/game/core/store";
import { FORTUNE_COST_1, FORTUNE_COST_10, FORTUNE_MILESTONES, FORTUNE_SLOTS } from "@/game/core/fortune";
import { heroById } from "@/game/heroes";
import { compact } from "@/lib/format";
import { useHydrated } from "@/lib/useHydrated";
import { LandscapeStage } from "./LandscapeStage";
import { GameArt } from "./GameArt";
import ringOuter from "@/assets/landscape/summon-ring-outer.png.asset.json";

const SEG = 360 / FORTUNE_SLOTS.length;
type Result = { slot: number; label: string; heroId?: string };

export function FortuneScreen() {
  const g = useGame();
  const hydrated = useHydrated();
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [results, setResults] = useState<Result[] | null>(null);
  const [error, setError] = useState("");
  const spins = hydrated ? g.fortuneSpins ?? 0 : 0;

  const spin = (count: 1 | 10) => {
    if (spinning) return;
    const res = actions.spinFortune(count);
    if (!res) { setError("Diamantes insuficientes"); return; }
    setError(""); setResults(null); setSpinning(true);
    const target = res.find((r) => r.slot >= 0)!.slot;
    const stop = 360 - (target * SEG + SEG / 2);
    setAngle((a) => a - (a % 360) + 360 * 5 + stop);
    setTimeout(() => { setSpinning(false); setResults(res); }, 3200);
  };

  return (
    <LandscapeStage scene="summon" label="Fortuna" back>
      <div className="ftn">
        <aside className="ftn-side ftn-panel">
          <h2>Marcos de giros</h2>
          <p className="ftn-count">{spins} giros</p>
          {FORTUNE_MILESTONES.map((m) => (
            <div key={m.spins} className={`ftn-mile${spins >= m.spins ? " is-done" : ""}`}><b>{m.spins}</b><span>{m.label}</span></div>
          ))}
        </aside>
        <div className="ftn-wheel-wrap">
          <img src={ringOuter.url} alt="" aria-hidden className="ftn-ring" />
          <div className="ftn-wheel" style={{ transform: `rotate(${angle}deg)`, transition: spinning ? "transform 3.1s cubic-bezier(.17,.67,.12,1)" : "none" }}>
            {FORTUNE_SLOTS.map((s, i) => (
              <span key={s.id} className={`ftn-seg is-${s.prize.kind}`} style={{ transform: `rotate(${i * SEG + SEG / 2}deg)` }}><em>{s.label}</em></span>
            ))}
          </div>
          <div className="ftn-pointer" aria-hidden />
          <div className="ftn-hub">FORTUNA</div>
        </div>
        <aside className="ftn-side ftn-panel">
          <h2>Chances</h2>
          {FORTUNE_SLOTS.map((s) => <div key={s.id} className="ftn-odd"><span>{s.label}</span><b>{s.chance}%</b></div>)}
          <div className="ftn-buttons">
            <button type="button" disabled={spinning} onClick={() => spin(1)} className="ftn-btn">Girar 1x<small><GameArt name="diamond" className="ftn-ico" /> {FORTUNE_COST_1}</small></button>
            <button type="button" disabled={spinning} onClick={() => spin(10)} className="ftn-btn is-gold">Girar 10x<small><GameArt name="diamond" className="ftn-ico" /> {FORTUNE_COST_10}</small></button>
          </div>
          <p className="ftn-bal">Diamantes: {hydrated ? compact(g.diamonds) : "—"}</p>
          {error && <p className="ftn-err" role="alert">{error}</p>}
        </aside>
        {results && (
          <div className="ftn-result" role="dialog" aria-label="Prêmios da Fortuna">
            <div className="ftn-panel ftn-result-box">
              <h2>Prêmios</h2>
              <ul>{results.map((r, i) => <li key={i}>{r.label}{r.heroId ? ` — ${heroById(r.heroId)?.name ?? ""}` : ""}</li>)}</ul>
              <button type="button" className="ftn-btn is-gold" onClick={() => setResults(null)}>Ok</button>
            </div>
          </div>
        )}
      </div>
    </LandscapeStage>
  );
}
