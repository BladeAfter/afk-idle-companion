export interface GuildOpponent {
  id: string;
  name: string;
  points: number;
  seed: number;
  enemyScale: number;
}

export const GUILD_OPPONENTS: GuildOpponent[] = [
  { id: "golden-dawn", name: "Golden Dawn", points: 1_800, seed: 701, enemyScale: 1.25 },
  { id: "crimson-lions", name: "Crimson Lions", points: 1_500, seed: 702, enemyScale: 1.1 },
  { id: "silver-eagles", name: "Silver Eagles", points: 1_250, seed: 703, enemyScale: 0.95 },
  { id: "blue-rose", name: "Blue Rose", points: 1_050, seed: 704, enemyScale: 0.85 },
  { id: "violet-orca", name: "Violet Orca", points: 800, seed: 705, enemyScale: 0.75 },
];

export const guildScore = (points: number, win: boolean) => Math.max(0, points + (win ? 30 : -10));

export function guildRanking(playerPoints: number) {
  return [
    ...GUILD_OPPONENTS.map((guild) => ({ ...guild, player: false })),
    { id: "player", name: "Sua guilda", points: playerPoints, seed: 0, enemyScale: 0, player: true },
  ].sort((a, b) => b.points - a.points);
}
