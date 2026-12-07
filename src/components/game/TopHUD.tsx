import { useI18n as useInterfaceLanguage } from "@/i18n";
import { profileHero } from "@/game/core/store";
import type { PlayerState } from "./types";
import { TapButton } from "./TapButton";
import { GameArt, type GameArtName } from "./GameArt";
import { PlayerAvatar } from "./PlayerAvatar";

const fmt = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : `${n}`);

function Resource({ art, value }: { art: GameArtName; value: string }) {
  return <div className="game-frame flex h-7 items-center gap-1 rounded-full px-1"><GameArt name={art} className="h-6 w-6" /><span className="min-w-[2.4rem] text-center font-ui text-[11px] font-extrabold text-ink text-shadow-game">{value}</span></div>;
}

export function TopHUD({ player }: { player: PlayerState }) {
  const {t:uiT}=useInterfaceLanguage();
  const pct = Math.round((player.xp / player.xpMax) * 100);
  const avatar = profileHero();
  return (
    <header className="pt-safe relative z-20 flex flex-col gap-1.5 px-2.5">
      <div className="flex items-center gap-2">
        <div className="relative">
          <div className="h-12 w-12 overflow-hidden rounded-full bg-gold-gradient p-[2px] glow-gold"><PlayerAvatar hero={avatar} name={player.name} className="h-full w-full" eager /></div>
          <span className="absolute -bottom-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full border border-gold bg-panel-strong px-1 font-display text-[10px] font-bold text-gold">{player.level}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate font-display text-sm font-bold tracking-wide text-gold-gradient">{player.name}</span>
          <div className="game-frame relative h-2.5 w-full max-w-[9rem] overflow-hidden rounded-full"><div className="bg-xp-gradient h-full rounded-full" style={{ width: `${pct}%` }} /><span className="absolute inset-0 grid place-items-center font-ui text-[7px] font-bold text-ink text-shadow-game">{pct}%</span></div>
        </div>
        <TapButton aria-label={uiT("ui.settings")} className="game-frame rounded-full px-2.5 py-1.5 font-display text-[10px] font-bold text-gold">{uiT("ui.settings")}</TapButton>
      </div>
      <div className="flex justify-between gap-1"><Resource art="gold" value={fmt(player.gold)} /><Resource art="diamond" value={fmt(player.diamonds)} /><Resource art="energy" value={`${player.energy}/${player.energyMax}`} /></div>
    </header>
  );
}
