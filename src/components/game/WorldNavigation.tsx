import { Castle, Swords, TowerControl, Sparkles, Shield, Compass, type LucideIcon } from "lucide-react";
import { TapButton } from "./TapButton";

interface Spot { id: string; label: string; icon: LucideIcon; left: string; top: string; locked?: boolean; badge?: boolean }

/** Points of interest placed onto the scenery (percent positions over the background). */
const SPOTS: Spot[] = [
  { id: "campaign", label: "Campaign", icon: Castle, left: "50%", top: "40%", badge: true },
  { id: "tower", label: "Tower", icon: TowerControl, left: "82%", top: "18%" },
  { id: "arena", label: "Arena", icon: Swords, left: "26%", top: "24%" },
  { id: "summon", label: "Summon", icon: Sparkles, left: "80%", top: "56%", badge: true },
  { id: "guild", label: "Guild", icon: Shield, left: "22%", top: "57%" },
  { id: "adventure", label: "Adventure", icon: Compass, left: "52%", top: "72%" },
];

export function WorldNavigation({ onSelect }: { onSelect: (id: string) => void }) {
  return (
    <div className="absolute inset-0 z-10">
      {SPOTS.map((s, i) => (
        <TapButton
          key={s.id}
          onClick={() => onSelect(s.id)}
          className="animate-float absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5"
          style={{ left: s.left, top: s.top, animationDelay: `${i * 0.45}s` }}
        >
          <span className="relative grid h-12 w-12 place-items-center rounded-full bg-gold-gradient p-[2px] glow-arcane">
            <span className="grid h-full w-full place-items-center rounded-full bg-[radial-gradient(circle_at_50%_30%,color-mix(in_oklab,var(--arcane)_70%,var(--panel-strong)),var(--panel-strong))]">
              <s.icon className="h-6 w-6 text-gold-soft" strokeWidth={1.8} />
            </span>
            {s.badge && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border border-ink bg-alert" />}
          </span>
          <span className="game-frame relative overflow-hidden rounded-md px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wider text-gold-soft text-shadow-game">
            {s.label}
            <span className="animate-shine pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-gold-soft/30 to-transparent" />
          </span>
        </TapButton>
      ))}
    </div>
  );
}
