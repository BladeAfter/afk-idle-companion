import { TapButton } from "./TapButton";
import campaign from "@/assets/spot-campaign.webp";
import arena from "@/assets/spot-arena.webp";
import tower from "@/assets/spot-tower.webp";
import summon from "@/assets/spot-summon.webp";
import guild from "@/assets/spot-guild.webp";
import adventure from "@/assets/spot-adventure.webp";

interface Spot { id: string; label: string; img: string; left: string; top: string; size: string; badge?: boolean }

/** Floating-island locations placed over the scenery (percent positions). */
const SPOTS: Spot[] = [
  { id: "tower", label: "Tower", img: tower, left: "80%", top: "17%", size: "28%" },
  { id: "arena", label: "Arena", img: arena, left: "25%", top: "21%", size: "32%" },
  { id: "campaign", label: "Campaign", img: campaign, left: "52%", top: "44%", size: "44%", badge: true },
  { id: "summon", label: "Summon", img: summon, left: "24%", top: "68%", size: "34%", badge: true },
  { id: "guild", label: "Guild", img: guild, left: "78%", top: "66%", size: "34%" },
  { id: "adventure", label: "Adventure", img: adventure, left: "52%", top: "88%", size: "30%" },
];

export function WorldNavigation({ onSelect }: { onSelect: (id: string) => void }) {
  return (
    <div className="absolute inset-0 z-10">
      {SPOTS.map((s, i) => (
        <TapButton
          key={s.id}
          onClick={() => onSelect(s.id)}
          className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
          style={{ left: s.left, top: s.top, width: s.size }}
        >
          <span className="animate-float relative block w-full" style={{ animationDelay: `${i * 0.5}s` }}>
            <span className="animate-pulse-glow absolute inset-[15%] rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--arcane)_45%,transparent),transparent_70%)]" />
            <img src={s.img} alt="" width={420} height={420} className="relative w-full drop-shadow-[0_8px_10px_oklch(0_0_0/0.5)] transition-transform duration-300 group-hover:scale-105" />
          </span>
          <span className="relative -mt-[18%] flex items-center">
            <span className="h-3 w-2 bg-gold-gradient [clip-path:polygon(100%_0,0_50%,100%_100%)]" />
            <span className="game-frame relative overflow-hidden whitespace-nowrap rounded-md px-2.5 py-0.5 font-display text-[11px] font-bold tracking-wide text-gold-soft text-shadow-game">
              {s.label}
              <span className="animate-shine pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-gold-soft/30 to-transparent" />
            </span>
            <span className="h-3 w-2 bg-gold-gradient [clip-path:polygon(0_0,100%_50%,0_100%)]" />
            {s.badge && <span className="absolute -right-1 -top-1.5 h-3 w-3 rounded-full border border-ink bg-alert" />}
          </span>
        </TapButton>
      ))}
    </div>
  );
}
