import { enemyTeam } from "@/game/core/enemies";
import { teamUnitPower } from "@/game/core/battle";
import { GUILD_OPPONENTS, guildRanking, type GuildOpponent } from "@/game/core/guild";
import { useGame } from "@/game/core/store";
import { compact } from "@/lib/format";
import { GameArt } from "./GameArt";
import { GoldBtn, Modal } from "./Modal";
import { useI18n } from "@/i18n";

export function GuildWarPanel({ onClose, onChallenge }: { onClose: () => void; onChallenge: (guild: GuildOpponent) => void }) {
  const g = useGame();
  const { t, n } = useI18n();
  const ranking = guildRanking(g.guild.points);
  return (
    <Modal title={t("guild.war")} onClose={onClose}>
      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-panel p-2"><p className="text-[9px] uppercase text-ink-dim">{t("guild.wins")}</p><b className="font-display text-lg text-gold-soft">{g.guild.wins}</b></div>
        <div className="rounded-xl bg-panel p-2"><p className="text-[9px] uppercase text-ink-dim">{t("guild.losses")}</p><b className="font-display text-lg text-gold-soft">{g.guild.losses}</b></div>
        <div className="rounded-xl bg-panel p-2"><p className="text-[9px] uppercase text-ink-dim">{t("guild.points")}</p><b className="font-display text-lg text-gold-soft">{g.guild.points}</b></div>
      </div>
      <p className="mb-2 text-center text-[10px] uppercase tracking-widest text-ink-dim">{t("guild.ranking")}</p>
      <div className="space-y-2">
        {ranking.map((guild, index) => {
          const opponent = GUILD_OPPONENTS.find((item) => item.id === guild.id);
          const power = opponent ? teamUnitPower(enemyTeam(opponent.seed), opponent.enemyScale) : 0;
          return (
            <div key={guild.id} className={`flex items-center gap-2 rounded-xl border p-2 ${guild.player ? "border-gold bg-gold/10" : "border-gold-deep/40 bg-panel"}`}>
              <span className="w-6 text-center font-display text-lg font-black text-gold-soft">{t("arena.rank", { n: index + 1 })}</span>
              <GameArt name={guild.player ? "heroes" : "swords"} className="h-9 w-9" />
              <div className="min-w-0 flex-1"><p className="truncate font-display text-xs font-bold">{guild.name}</p><p className="text-[10px] text-ink-dim">{t("guild.rank_points", { points: guild.points })}{opponent ? ` · ${t("guild.power", { power: compact(power) })}` : ""}</p></div>
              {opponent && <GoldBtn onClick={() => onChallenge(opponent)}>{t("guild.challenge")}</GoldBtn>}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
