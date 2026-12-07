import ironArt from "@/assets/arena/leagues/iron.webp.asset.json";
import bronzeArt from "@/assets/arena/leagues/bronze.webp.asset.json";
import silverArt from "@/assets/arena/leagues/silver.webp.asset.json";
import goldArt from "@/assets/arena/leagues/gold.webp.asset.json";
import platinumArt from "@/assets/arena/leagues/platinum.webp.asset.json";
import emeraldArt from "@/assets/arena/leagues/emerald.webp.asset.json";
import diamondArt from "@/assets/arena/leagues/diamond.webp.asset.json";
import masterArt from "@/assets/arena/leagues/master.webp.asset.json";
import grandmasterArt from "@/assets/arena/leagues/grandmaster.webp.asset.json";
import legendaryArt from "@/assets/arena/leagues/legendary.webp.asset.json";
import divineArt from "@/assets/arena/leagues/divine.webp.asset.json";
import supremeArt from "@/assets/arena/leagues/supreme.webp.asset.json";
import type { ArenaLeagueId } from "@/game/core/arenaLeagues";

export const ARENA_LEAGUE_EMBLEM: Record<ArenaLeagueId, string> = {
  iron: ironArt.url,
  bronze: bronzeArt.url,
  silver: silverArt.url,
  gold: goldArt.url,
  platinum: platinumArt.url,
  emerald: emeraldArt.url,
  diamond: diamondArt.url,
  master: masterArt.url,
  grandmaster: grandmasterArt.url,
  legendary: legendaryArt.url,
  divine: divineArt.url,
  supreme: supremeArt.url,
};