import type { NavTab } from "./types";
import { TapButton } from "./TapButton";
import { cn } from "@/lib/utils";
import { GameArt, type GameArtName } from "./GameArt";

const TABS: { id: NavTab; label: string; art: GameArtName }[] = [
  { id: "home", label: "Home", art: "home" },
  { id: "heroes", label: "Heroes", art: "heroes" },
  { id: "battle", label: "Battle", art: "swords" },
  { id: "summon", label: "Summon", art: "oracle" },
  { id: "guild", label: "Guild", art: "formation" },
];

export function BottomNavigation({ active, onChange }: { active: NavTab; onChange: (t: NavTab) => void }) {
  return (
    <nav className="pb-safe relative z-30 border-t-2 border-gold-deep bg-[var(--gradient-panel)] px-1 pt-1.5 shadow-[0_-6px_20px_oklch(0_0_0/0.5)]">
      <div className="absolute inset-x-6 -top-px h-px bg-gradient-to-r from-transparent via-gold-soft to-transparent" />
      <ul className="flex items-end justify-around">
        {TABS.map((t) => {
          const on = t.id === active;
          const center = t.id === "battle";
          return (
            <li key={t.id} className="flex-1">
              <TapButton onClick={() => onChange(t.id)} className="flex w-full flex-col items-center gap-0 pb-1" aria-current={on ? "page" : undefined}>
                <span className={cn("relative grid place-items-center rounded-full transition-all duration-300", center ? "-mt-7 h-16 w-16 bg-gold-gradient p-[2px]" : "h-11 w-11", on && !center && "-translate-y-1 bg-[radial-gradient(circle,color-mix(in_oklab,var(--arcane)_60%,transparent),transparent_70%)]", on && "glow-gold")}>
                  <span className={cn("grid h-full w-full place-items-center rounded-full", center && "bg-panel-strong")}>
                    <GameArt name={t.art} className={cn(center ? "h-12 w-12" : "h-10 w-10", on ? "scale-105" : "opacity-65 saturate-50")} />
                  </span>
                </span>
                <span className={cn("font-display text-[10px] font-bold uppercase tracking-wider transition-colors", on ? "text-gold-gradient" : "text-ink-dim")}>{t.label}</span>
                <span className={cn("h-0.5 rounded-full bg-gold transition-all duration-300", on ? "w-6 opacity-100" : "w-0 opacity-0")} />
              </TapButton>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
