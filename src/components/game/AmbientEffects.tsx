import { useMemo } from "react";

/** Floating magic motes + crystal glows. Deterministic so SSR and client match. */
export function AmbientEffects() {
  const motes = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
        return {
          left: `${r(1) * 100}%`,
          bottom: `${r(2) * 40}%`,
          size: 2 + r(3) * 4,
          dur: `${7 + r(4) * 9}s`,
          delay: `${-r(5) * 14}s`,
          gold: r(6) > 0.5,
        };
      }),
    [],
  );
  const crystals = [
    { left: "4%", top: "58%" },
    { left: "92%", top: "68%" },
    { left: "82%", top: "47%" },
    { left: "26%", top: "56%" },
  ];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {crystals.map((c, i) => (
        <span
          key={i}
          className="animate-pulse-glow absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--arcane)_55%,transparent),transparent_70%)] mix-blend-screen"
          style={{ left: c.left, top: c.top, animationDelay: `${i * 0.7}s` }}
        />
      ))}
      {motes.map((m, i) => (
        <span
          key={i}
          className={`animate-rise absolute rounded-full ${m.gold ? "bg-gold-soft glow-gold" : "bg-azure glow-arcane"}`}
          style={{ left: m.left, bottom: m.bottom, width: m.size, height: m.size, animationDuration: m.dur, animationDelay: m.delay }}
        />
      ))}
    </div>
  );
}
