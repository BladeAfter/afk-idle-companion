import { useCallback, useEffect, useState } from "react";
import { MISSIONS, missionClaimId, missionProgress, type MissionPeriod } from "@/game/core/missions";
import { actions, useGame } from "@/game/core/store";
import { gearArt, gearById } from "@/game/equipment/catalog";
import { RARITY } from "@/game/core/rarity";
import { compact } from "@/lib/format";
import { BOSS_HP, createGuild, getGuild, joinGuild, leaveGuild, type GuildView } from "@/lib/guild.functions";
import { GameArt } from "./GameArt";
import { GoldBtn, Modal } from "./Modal";

export const tgInitData = () => (typeof window === "undefined" ? "" : ((window as unknown as { Telegram?: { WebApp?: { initData?: string } } }).Telegram?.WebApp?.initData ?? ""));

/** Loads the verified guild state; null view = outside Telegram. */
export function useGuild() {
  const [view, setView] = useState<GuildView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const initData = typeof window === "undefined" ? "" : tgInitData();
  const run = useCallback(async (fn: () => Promise<GuildView>) => {
    setError(null);
    try { setView(await fn()); } catch (e) { setError(e instanceof Error ? e.message : "Erro"); } finally { setLoading(false); }
  }, []);
  useEffect(() => { if (!tgInitData()) { setLoading(false); return; } void run(() => getGuild({ data: { initData: tgInitData() } })); }, [run]);
  return { view, error, loading, online: !!initData, run, setView };
}
export type GuildCtl = ReturnType<typeof useGuild>;

const Offline = () => <p className="rounded-xl bg-panel p-3 text-center text-xs text-ink-dim">Abra o jogo pelo Telegram para participar de guildas reais com outros jogadores.</p>;

export function GuildMembersPanel({ ctl, onClose }: { ctl: GuildCtl; onClose: () => void }) {
  const [name, setName] = useState("");
  const v = ctl.view; const init = tgInitData();
  return (
    <Modal title={v?.guild ? v.guild.name : "Guildas"} onClose={onClose}>
      {!ctl.online ? <Offline /> : ctl.loading ? <p className="text-center text-xs">Carregando…</p> : (
        <div className="space-y-3">
          {ctl.error && <p className="text-center text-xs text-destructive">{ctl.error}</p>}
          {v?.guild ? (
            <>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[["Pontos", v.guild.points], ["Vitórias", v.guild.wins], ["Derrotas", v.guild.losses]].map(([k, n]) => <div key={k} className="rounded-xl bg-panel p-2"><p className="text-[9px] uppercase text-ink-dim">{k}</p><b className="font-display text-lg text-gold-soft">{n}</b></div>)}
              </div>
              <p className="text-center text-[10px] uppercase tracking-widest text-ink-dim">Membros {v.members.length}/30</p>
              {v.members.map((m, i) => (
                <div key={i} className={`flex items-center gap-2 rounded-xl border p-2 ${m.me ? "border-gold bg-gold/10" : "border-gold-deep/40 bg-panel"}`}>
                  <GameArt name="heroes" className="h-8 w-8" />
                  <div className="flex-1"><p className="font-display text-xs font-bold">{m.name}</p><p className="text-[10px] text-ink-dim">{m.role === "leader" ? "Líder" : "Membro"} · contribuição {m.contribution}</p></div>
                </div>
              ))}
              <GoldBtn onClick={() => ctl.run(() => leaveGuild({ data: { initData: init } }))}>Sair da guilda</GoldBtn>
            </>
          ) : (
            <>
              <div className="flex gap-2"><input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder="Nome da nova guilda" className="flex-1 rounded-lg bg-panel px-3 py-2 text-sm" /><GoldBtn disabled={name.trim().length < 3} onClick={() => ctl.run(() => createGuild({ data: { initData: init, name } }))}>Criar</GoldBtn></div>
              <p className="text-center text-[10px] uppercase tracking-widest text-ink-dim">Ou entre em uma guilda</p>
              {v?.ranking.length === 0 && <p className="text-center text-xs text-ink-dim">Ainda não existe nenhuma guilda. Crie a primeira!</p>}
              {v?.ranking.map((r) => (
                <div key={r.id} className="flex items-center gap-2 rounded-xl border border-gold-deep/40 bg-panel p-2">
                  <div className="flex-1"><p className="font-display text-xs font-bold">{r.name}</p><p className="text-[10px] text-ink-dim">{r.members}/30 membros · {r.points} pontos</p></div>
                  <GoldBtn disabled={r.members >= 30} onClick={() => ctl.run(() => joinGuild({ data: { initData: init, guildId: r.id } }))}>Entrar</GoldBtn>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

export function GuildRankingPanel({ ctl, onClose, onChallenge }: { ctl: GuildCtl; onClose: () => void; onChallenge: (id: string, name: string, points: number) => void }) {
  const v = ctl.view;
  return (
    <Modal title="Guerra de Guildas" onClose={onClose}>
      {!ctl.online ? <Offline /> : !v?.guild ? <p className="text-center text-xs text-ink-dim">Entre ou crie uma guilda em Membros para lutar.</p> : (
        <div className="space-y-2">
          <p className="text-center text-[10px] uppercase tracking-widest text-ink-dim">Vitória +30 · derrota −10 · {v.me.warsLeft} guerras hoje</p>
          {ctl.error && <p className="text-center text-xs text-destructive">{ctl.error}</p>}
          {v.ranking.map((r, i) => (
            <div key={r.id} className={`flex items-center gap-2 rounded-xl border p-2 ${r.id === v.guild!.id ? "border-gold bg-gold/10" : "border-gold-deep/40 bg-panel"}`}>
              <span className="w-6 text-center font-display text-lg font-black text-gold-soft">{i + 1}º</span>
              <div className="flex-1"><p className="font-display text-xs font-bold">{r.name}</p><p className="text-[10px] text-ink-dim">{r.points} pts · {r.wins}V/{r.losses}D · {r.members} membros</p></div>
              {r.id !== v.guild!.id && <GoldBtn disabled={v.me.warsLeft <= 0} onClick={() => onChallenge(r.id, r.name, r.points)}>Desafiar</GoldBtn>}
            </div>
          ))}
          {v.ranking.length < 2 && <p className="text-center text-xs text-ink-dim">Nenhuma guilda rival ainda — convide amigos para criar outras guildas.</p>}
        </div>
      )}
    </Modal>
  );
}

export function GuildBossPanel({ ctl, onClose, onFight }: { ctl: GuildCtl; onClose: () => void; onFight: () => void }) {
  const v = ctl.view;
  const left = Math.max(0, BOSS_HP - (v?.bossDamage ?? 0));
  return (
    <Modal title="Chefe da Guilda" onClose={onClose}>
      {!ctl.online ? <Offline /> : !v?.guild ? <p className="text-center text-xs text-ink-dim">Entre ou crie uma guilda em Membros para enfrentar o Chefe.</p> : (
        <div className="space-y-3 text-center">
          <GameArt name="swords" className="mx-auto h-16 w-16" />
          <p className="font-display text-sm font-bold">Dragão Abissal · hoje</p>
          <div className="h-3 overflow-hidden rounded-full bg-panel"><div className="h-full bg-destructive" style={{ width: `${(left / BOSS_HP) * 100}%` }} /></div>
          <p className="text-xs text-ink-dim">Vida {compact(left)} / {compact(BOSS_HP)} · dano da guilda {compact(v.bossDamage)}</p>
          {ctl.error && <p className="text-xs text-destructive">{ctl.error}</p>}
          <GoldBtn disabled={v.me.hitsLeft <= 0} onClick={onFight}>Atacar ({v.me.hitsLeft}/3 hoje)</GoldBtn>
        </div>
      )}
    </Modal>
  );
}

export function GuildMissionsPanel({ onClose }: { onClose: () => void }) {
  const g = useGame();
  const [period, setPeriod] = useState<MissionPeriod>("daily");
  const [msg, setMsg] = useState("");
  const list = MISSIONS.filter((m) => m.guild && m.period === period);
  return (
    <Modal title="Missões da Guilda" onClose={onClose}>
      <div className="mb-3 grid grid-cols-2 gap-2 rounded-xl bg-panel-strong/70 p-1">
        {(["daily", "weekly"] as const).map((p) => <button key={p} onClick={() => setPeriod(p)} className={`rounded-lg px-3 py-2 font-display text-xs font-bold uppercase ${period === p ? "bg-gold-gradient text-panel-strong" : "text-ink-dim"}`}>{p === "daily" ? "Diárias" : "Semanais"}</button>)}
      </div>
      {msg && <p className="mb-2 text-center text-xs text-gold-soft">{msg}</p>}
      <div className="space-y-2">
        {list.map((m) => {
          const prog = Math.min(m.target, missionProgress(m, g.missionStats));
          const claimed = g.questsClaimed.includes(missionClaimId(m));
          const gear = m.rewards.gear ? gearById(m.rewards.gear) : undefined;
          return (
            <article key={m.id} className="rounded-xl border border-gold-deep/50 bg-panel p-3">
              <p className="font-display text-xs font-bold">{m.title}</p>
              <div className="my-1 h-2 overflow-hidden rounded-full bg-panel-strong"><div className="h-full bg-gold-gradient" style={{ width: `${(prog / m.target) * 100}%` }} /></div>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="flex items-center gap-1"><GameArt name="diamond" className="h-4 w-4" />{m.rewards.diamonds}</span>
                <span className="flex items-center gap-1"><GameArt name="gold" className="h-4 w-4" />{compact(m.rewards.gold)}</span>
                {gear && <span className="flex items-center gap-1" style={{ color: RARITY[gear.rarity].color }}><img src={gearArt(gear)} alt="" className="h-5 w-5 object-contain" />{RARITY[gear.rarity].label} {gear.name}</span>}
                <span className="ml-auto">{compact(prog)}/{compact(m.target)}</span>
                <GoldBtn disabled={claimed || prog < m.target} onClick={() => actions.claimMission(m.id) && setMsg(`Recompensa de "${m.title}" coletada!`)}>{claimed ? "Coletado" : "Coletar"}</GoldBtn>
              </div>
            </article>
          );
        })}
      </div>
    </Modal>
  );
}
