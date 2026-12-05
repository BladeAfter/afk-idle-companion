import { enemyTeam } from "@/game/core/enemies";
import { teamUnitPower } from "@/game/core/battle";
import { GUILD_OPPONENTS, guildRanking, type GuildOpponent } from "@/game/core/guild";
import { useGame } from "@/game/core/store";
import { compact } from "@/lib/format";
import { GameArt } from "./GameArt";
import { GoldBtn, Modal } from "./Modal";
import { useI18n } from "@/i18n";

export function GuildWarPanel({ onClose, onChallenge }: { onClose: () => void; onChallenge: (guild: GuildOpponent) => void }) {
  const game = useGame();
  const { t } = useI18n();
  const ranking = guildRanking(game.guild.points);
  return (
    <Modal title={t("guild.war")} onClose={onClose} variant="guild">
      <div className="gd-war-summary gd-campaign-war-summary">
        <div><small>{t("guild.wins")}</small><b>{game.guild.wins}</b></div>
        <span className="gd-war-vs">VS</span>
        <div><small>{t("guild.losses")}</small><b>{game.guild.losses}</b></div>
        <div className="gd-war-available"><small>{t("guild.points")}</small><b>{game.guild.points}</b></div>
      </div>
      <p className="gd-list-title">{t("guild.ranking")}</p>
      <div className="gd-rival-list gd-campaign-rivals">
        {ranking.map((guild, index) => {
          const opponent = GUILD_OPPONENTS.find((item) => item.id === guild.id);
          const power = opponent ? teamUnitPower(enemyTeam(opponent.seed), opponent.enemyScale) : 0;
          return (
            <article key={guild.id} className={guild.player ? "gd-rival is-player" : "gd-rival"}>
              <span className="gd-rival-rank">{t("arena.rank", { n: index + 1 })}</span>
              <span className="gd-rival-crest"><GameArt name={guild.player ? "heroes" : "swords"} /></span>
              <div className="gd-rival-copy">
                <h3>{guild.name}</h3>
                <p>{t("guild.rank_points", { points: guild.points })}{opponent ? " · " + t("guild.power", { power: compact(power) }) : ""}</p>
              </div>
              {opponent && <GoldBtn variant="guild" onClick={() => onChallenge(opponent)}>{t("guild.challenge")}</GoldBtn>}
            </article>
          );
        })}
      </div>
    </Modal>
  );
}
