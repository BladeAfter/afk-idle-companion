import { Coins, Gem, Settings, Zap, UserRound, Plus } from "lucide-react";
import type { PlayerState } from "./types";
import { TapButton } from "./TapButton";

const fmt = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : `${n}`);

function Resource({ icon, value, tone }: { icon: React.ReactNode; value: string; tone: string }) {
  return (
    <div className="game-frame flex h-6 items-center gap-1 rounded-full pl-0.5 pr-0.5">
      <span className={`grid h-5 w-5 place-items-center rounded-full bg-panel-strong ${tone}`}>{icon}</span>
      <span className="min-w-[2.4rem] text-center font-ui text-[11px] font-extrabold text-ink text-shadow-game">{value}</span>
      <span className="grid h-4 w-4 place-items-center rounded-full bg-gold-gradient text-panel-strong"><Plus className="h-3 w-3" strokeWidth={3.5} /></span>
    </div>
  );
}

export function TopHUD({ player }: { player: PlayerState }) {
  const pct = Math.round((player.xp / player.xpMax) * 100);
  return (
    <header className="pt-safe relative z-20 flex flex-col gap-1.5 px-2.5">
      <div className="flex items-center gap-2">
        <div className="relative">
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-gold-gradient p-[2px] glow-gold">
            <div className="grid h-full w-full place-items-center rounded-[10px] bg-panel-strong">
              <UserRound className="h-7 w-7 text-ink-dim" />
            </div>
          </div>
          <span className="absolute -bottom-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full border border-gold bg-panel-strong px-1 font-display text-[10px] font-bold text-gold">
            {player.level}
          </span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate font-display text-sm font-bold tracking-wide text-gold-gradient">{player.name}</span>
          <div className="game-frame relative h-2.5 w-full max-w-[9rem] overflow-hidden rounded-full">
            <div className="bg-xp-gradient h-full rounded-full" style={{ width: `${pct}%` }} />
            <span className="absolute inset-0 grid place-items-center font-ui text-[7px] font-bold text-ink text-shadow-game">{pct}%</span>
          </div>
        </div>
        <TapButton aria-label="Settings" className="game-frame grid h-9 w-9 place-items-center rounded-full">
          <Settings className="h-5 w-5 text-gold" />
        </TapButton>
      </div>
      <div className="flex justify-between gap-1">
        <Resource icon={<Coins className="h-3.5 w-3.5" />} value={fmt(player.gold)} tone="text-gold" />
        <Resource icon={<Gem className="h-3.5 w-3.5" />} value={fmt(player.diamonds)} tone="text-azure" />
        <Resource icon={<Zap className="h-3.5 w-3.5" />} value={`${player.energy}/${player.energyMax}`} tone="text-energy" />
      </div>
    </header>
  );
}
