import { Home, Users, Swords, Sparkles, Shield, type LucideIcon } from "lucide-react";
import type { NavTab } from "./types";
import { TapButton } from "./TapButton";
import { cn } from "@/lib/utils";

const TABS: { id: NavTab; label: string; icon: LucideIcon }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "heroes", label: "Heroes", icon: Users },
  { id: "battle", label: "Battle", icon: Swords },
  { id: "summon", label: "Summon", icon: Sparkles },
  { id: "guild", label: "Guild", icon: Shield },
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
              <TapButton onClick={() => onChange(t.id)} className="flex w-full flex-col items-center gap-0.5 pb-1" aria-current={on ? "page" : undefined}>
                <span
                  className={cn(
                    "relative grid place-items-center rounded-full transition-all duration-300",
                    center ? "-mt-6 h-14 w-14 bg-gold-gradient p-[2px]" : "h-10 w-10",
                    on && !center && "-translate-y-1 bg-[radial-gradient(circle,color-mix(in_oklab,var(--arcane)_60%,transparent),transparent_70%)]",
                    on && "glow-gold",
                  )}
                >
                  <span className={cn("grid h-full w-full place-items-center rounded-full", center && "bg-panel-strong")}>
                    <t.icon className={cn(center ? "h-7 w-7" : "h-6 w-6", on ? "text-gold-soft" : "text-ink-dim")} strokeWidth={on ? 2.2 : 1.7} />
                  </span>
                </span>
                <span className={cn("font-display text-[10px] font-bold uppercase tracking-wider transition-colors", on ? "text-gold-gradient" : "text-ink-dim")}>
                  {t.label}
                </span>
                <span className={cn("h-0.5 rounded-full bg-gold transition-all duration-300", on ? "w-6 opacity-100" : "w-0 opacity-0")} />
              </TapButton>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
