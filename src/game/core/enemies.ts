import type { HeroDef } from "@/game/heroes";
import { ELEMENT_ORDER } from "@/game/core/elements";
import { BOSS_LIST, MONSTERS, MONSTERS_PER_ELEMENT, BOSSES_PER_ELEMENT, bossKind } from "@/game/core/monsters";

/** Enemy team of monsters; each chapter (10 stages) has an element theme, x-5 and x-10 bring a boss. */
export function enemyTeam(seed: number): HeroDef[] {
  const stage = Math.max(1, Math.trunc(Math.abs(seed)) || 1);
  const chapter = Math.floor((stage - 1) / 10);
  const el = ELEMENT_ORDER[chapter % 6]!;
  const pool = MONSTERS.filter((m) => m.element === el && !m.boss);
  const out: HeroDef[] = [];
  const kind = bossKind(stage);
  if (kind) {
    const bosses = BOSS_LIST.filter((m) => m.element === el);
    const b = bosses[kind === "chapter" ? (2 + Math.floor(chapter / 6)) % BOSSES_PER_ELEMENT : Math.floor(chapter / 6) % 2]!;
    out.push(b);
  }
  for (let i = 0; out.length < 5 && i < pool.length; i++) {
    const m = pool[(stage * 7 + i * 3) % pool.length];
    if (m && !out.includes(m)) out.push(m);
  }
  for (const m of pool) {
    if (out.length >= 5) break;
    if (!out.includes(m)) out.push(m);
  }
  return out;
}
export { MONSTERS_PER_ELEMENT };
