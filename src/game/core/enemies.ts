import { ALL_HEROES, type HeroDef } from "@/game/heroes";
export function enemyTeam(seed: number): HeroDef[] {
  const n = ALL_HEROES.length; const out: HeroDef[] = [];
  for (let i = 0; out.length < 5; i++) { const h = ALL_HEROES[(seed * 7 + i * 3) % n]!; if (!out.includes(h)) out.push(h); }
  return out;
}
