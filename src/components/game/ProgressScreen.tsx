import { Link } from "@tanstack/react-router";
import { ALL_HEROES } from "@/game/heroes";
import { currentRarity, RARITY } from "@/game/core/rarity";
import { stageLabel } from "@/game/core/economy";
import { teamPower, useGame } from "@/game/core/store";
import { compact } from "@/lib/format";
import { isHeroEvolved } from "@/game/core/progression";
import { GameArt } from "./GameArt";
import { ScreenShell } from "./ScreenShell";

export function ProgressScreen() {
  const g = useGame();
  const heroes = ALL_HEROES.map((hero) => ({ hero, level: g.heroLevels[hero.id] ?? 1, ascensions: g.ascend[hero.id] ?? 0, starAscensions: g.starAscend[hero.id] ?? 0 }));
  const evolved = heroes.filter((item) => isHeroEvolved(item.level, item.ascensions) || item.starAscensions > 0);
  const ascended = heroes.filter((item) => item.ascensions > 0);
  const completedStages = Math.max(0, g.stage - 1);

  return (
    <ScreenShell title="Progresso" resources={false} right={<Link to="/campaign" className="bg-gold-gradient rounded-full px-3 py-1 font-display text-xs font-bold text-panel-strong">Campanha</Link>}>
      <section className="game-frame relative overflow-hidden rounded-2xl p-4 text-center">
        <div className="absolute inset-0 bg-gradient-to-b from-gold/10 to-transparent" />
        <div className="relative">
          <GameArt name="heroes" className="mx-auto h-20 w-20 animate-float" />
          <p className="mt-1 font-display text-xl font-bold text-gold-soft">{g.playerName}</p>
          <p className="text-[10px] uppercase tracking-[0.25em] text-ink-dim">Jornada do jogador</p>
        </div>
      </section>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <ProgressStat art="exp" label="Nível" value={String(g.playerLevel)} detail="Nível da conta" />
        <ProgressStat art="diamond" label="VIP" value={String(g.vip)} detail="Status atual" />
        <ProgressStat art="heroes" label="Evoluídos" value={`${evolved.length}/${ALL_HEROES.length}`} detail="Nível, raridade ou estrelas" />
      </div>

      <section className="game-frame mt-3 rounded-2xl p-3">
        <h2 className="font-display text-sm font-bold uppercase tracking-widest text-gold-soft">Conquistas da jornada</h2>
        <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
          <JourneyRow label="Fase atual" value={stageLabel(g.stage)} />
          <JourneyRow label="Fases concluídas" value={String(completedStages)} />
          <JourneyRow label="Poder da equipe" value={compact(teamPower())} />
          <JourneyRow label="Raridades evoluídas" value={String(ascended.length)} />
          <JourneyRow label="Ascensões de estrelas" value={String(g.ascensionHistory.length)} />
          <JourneyRow label="Batalhas" value={String(g.stats.battles)} />
          <JourneyRow label="Invocações" value={String(g.stats.summons)} />
        </div>
      </section>

      <section className="game-frame mt-3 rounded-2xl p-3">
        <div className="flex items-center justify-between"><h2 className="font-display text-sm font-bold uppercase tracking-widest text-gold-soft">Heróis evoluídos</h2><Link to="/heroes" className="text-[10px] font-bold uppercase text-gold-soft">Ver coleção</Link></div>
        {evolved.length ? (
          <div className="mt-3 grid grid-cols-4 gap-2">
            {evolved.map(({ hero, level }) => (
              <div key={hero.id} className="overflow-hidden rounded-xl border border-gold-deep/60 bg-panel text-center">
                <img src={hero.portraitAsset} alt={hero.name} className="aspect-square w-full object-contain" />
                <p className="truncate px-1 pt-1 text-[9px] font-bold">{hero.name}</p>
                <p className="pb-1 text-[9px] text-gold-soft">Nv. {level} · {RARITY[currentRarity(hero.rarity, g.ascend[hero.id] ?? 0)].label}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-6 text-center"><GameArt name="weapon" className="mx-auto h-12 w-12 opacity-60" /><p className="mt-2 text-xs text-ink-dim">Evolua um herói para começar sua coleção de progresso.</p><Link to="/heroes" className="bg-gold-gradient mt-3 inline-block rounded-lg px-4 py-2 font-display text-xs font-bold text-panel-strong">Evoluir herói</Link></div>
        )}
      </section>
    </ScreenShell>
  );
}

function ProgressStat({ art, label, value, detail }: { art: "exp" | "diamond" | "heroes"; label: string; value: string; detail: string }) {
  return <div className="game-frame rounded-2xl px-2 py-3 text-center"><GameArt name={art} className="mx-auto h-9 w-9" /><p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-ink-dim">{label}</p><p className="font-display text-2xl font-black text-gold-soft">{value}</p><p className="text-[8px] text-ink-dim">{detail}</p></div>;
}

function JourneyRow({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-panel px-3 py-2"><p className="text-[9px] uppercase text-ink-dim">{label}</p><p className="font-display text-sm font-bold text-ink">{value}</p></div>;
}
