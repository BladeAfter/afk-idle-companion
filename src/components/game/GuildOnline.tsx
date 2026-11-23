import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/i18n";
import { serverMessage } from "@/i18n/serverMessages";
import { MISSIONS, missionClaimId, missionProgress, type MissionPeriod } from "@/game/core/missions";
import { actions, useGame } from "@/game/core/store";
import { gearArt, gearById } from "@/game/equipment/catalog";
import { gearName } from "@/i18n/gameText";
import { RARITY } from "@/game/core/rarity";
import { compact } from "@/lib/format";
import {
  BOSS_HP, createGuild, getGuild, joinGuild, leaveGuild, searchGuilds,
  type GuildInfo, type GuildView,
} from "@/lib/guild.functions";
import { GameArt } from "./GameArt";
import { GoldBtn, Modal } from "./Modal";
import lionArt from "@/assets/guild/emblems/lion.webp.asset.json";
import dragonArt from "@/assets/guild/emblems/dragon.webp.asset.json";
import phoenixArt from "@/assets/guild/emblems/phoenix.webp.asset.json";
import wolfArt from "@/assets/guild/emblems/wolf.webp.asset.json";

export const tgInitData = () => (typeof window === "undefined" ? "" : ((window as unknown as { Telegram?: { WebApp?: { initData?: string } } }).Telegram?.WebApp?.initData ?? ""));

export const EMBLEM_ART: Record<string, string> = {
  lion: lionArt.url, dragon: dragonArt.url, phoenix: phoenixArt.url, wolf: wolfArt.url,
};
export const EMBLEM_NAMES: Record<string, string> = { lion: "Leão", dragon: "Dragão", phoenix: "Fênix", wolf: "Lobo" };
export const LANGUAGE_NAMES: Record<string, string> = { pt: "Português", en: "English", es: "Español" };

/** Loads the verified guild state; null view = outside Telegram. */
export function useGuild() {
  const { t } = useI18n();
  const [view, setView] = useState<GuildView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const initData = typeof window === "undefined" ? "" : tgInitData();
  const run = useCallback(async (fn: () => Promise<GuildView>) => {
    setError(null);
    try { const v = await fn(); setView(v); return v; }
    catch (e) { setError(e instanceof Error ? serverMessage(t, e.message) : t("common.error")); return null; }
    finally { setLoading(false); }
  }, [t]);
  useEffect(() => { if (!tgInitData()) { setLoading(false); return; } void run(() => getGuild({ data: { initData: tgInitData() } })); }, [run]);
  return { view, error, loading, online: !!initData, run, setView };
}
export type GuildCtl = ReturnType<typeof useGuild>;

const Offline = () => { const { t } = useI18n(); return <p className="rounded-xl bg-panel p-3 text-center text-xs text-ink-dim">{t("guild.offline")}</p>; };

/** Full creation form — every field is validated again on the server. */
export function GuildCreateModal({ ctl, onClose, onCreated }: { ctl: GuildCtl; onClose: () => void; onCreated: () => void }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [emblem, setEmblem] = useState("lion");
  const [description, setDescription] = useState("");
  const [language, setLanguage] = useState("pt");
  const [entry, setEntry] = useState<"free" | "approval">("free");
  const [minLevel, setMinLevel] = useState(1);
  const init = tgInitData();
  const submit = async () => {
    const v = await ctl.run(() => createGuild({ data: { initData: init, name: name.trim(), emblem, description: description.trim(), language, entry, minLevel } }));
    if (v?.guild) onCreated();
  };
  return (
    <Modal title={t("guild.create")} onClose={onClose}>
      {!ctl.online ? <Offline /> : (
        <div className="space-y-3">
          {ctl.error && <p className="text-center text-xs text-destructive">{ctl.error}</p>}
          <label className="block">
            <span className="text-[10px] uppercase tracking-widest text-ink-dim">{t("guild.name")}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder={t("guild.name_ph")} className="mt-1 w-full rounded-lg bg-panel px-3 py-2 text-sm" />
          </label>
          <div>
            <span className="text-[10px] uppercase tracking-widest text-ink-dim">{t("guild.emblem")}</span>
            <div className="mt-1 grid grid-cols-4 gap-2">
              {Object.keys(EMBLEM_ART).map((id) => (
                <button key={id} onClick={() => setEmblem(id)} aria-pressed={emblem === id}
                  className={`rounded-xl border p-2 transition ${emblem === id ? "border-gold bg-gold/15" : "border-gold-deep/40 bg-panel"}`}>
                  <img src={EMBLEM_ART[id]} alt={t(`guild.emblem.${id}`)} className="mx-auto h-12 w-auto object-contain" />
                  <p className="mt-1 text-center text-[10px] font-bold">{t(`guild.emblem.${id}`)}</p>
                </button>
              ))}
            </div>
          </div>
          <label className="block">
            <span className="text-[10px] uppercase tracking-widest text-ink-dim">{t("guild.description")}</span>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={120} rows={2} placeholder={t("guild.description_ph")} className="mt-1 w-full resize-none rounded-lg bg-panel px-3 py-2 text-sm" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[10px] uppercase tracking-widest text-ink-dim">{t("guild.language")}</span>
              <select value={language} onChange={(e) => setLanguage(e.target.value)} className="mt-1 w-full rounded-lg bg-panel px-2 py-2 text-sm">
                {Object.entries(LANGUAGE_NAMES).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] uppercase tracking-widest text-ink-dim">{t("guild.min_level")}</span>
              <input type="number" min={1} max={999} value={minLevel} onChange={(e) => setMinLevel(Math.max(1, Math.min(999, Number(e.target.value) || 1)))} className="mt-1 w-full rounded-lg bg-panel px-3 py-2 text-sm" />
            </label>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-widest text-ink-dim">{t("guild.entry")}</span>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {([["free", t("guild.free")], ["approval", t("guild.approval")]] as const).map(([id, label]) => (
                <button key={id} onClick={() => setEntry(id)} aria-pressed={entry === id}
                  className={`rounded-lg border px-3 py-2 font-display text-xs font-bold uppercase ${entry === id ? "border-gold bg-gold/15 text-gold-soft" : "border-gold-deep/40 bg-panel"}`}>{label}</button>
              ))}
            </div>
          </div>
          <p className="text-center text-[10px] uppercase tracking-widest text-ink-dim">{t("guild.create_free")}</p>
          <div className="flex justify-center"><GoldBtn disabled={name.trim().length < 3} onClick={submit}>{t("guild.confirm_create")}</GoldBtn></div>
        </div>
      )}
    </Modal>
  );
}

/** Search available guilds; free ones admit at once, approval ones record a request. */
export function GuildSearchModal({ ctl, onClose, onJoined }: { ctl: GuildCtl; onClose: () => void; onJoined: () => void }) {
  const { t: tr } = useI18n();
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<(GuildInfo & { pending: boolean })[] | null>(null);
  const [busy, setBusy] = useState(false);
  const init = tgInitData();
  useEffect(() => {
    let alive = true;
    const t = setTimeout(async () => {
      if (!init) return;
      setBusy(true);
      try { const r = await searchGuilds({ data: { initData: init, query } }); if (alive) setRows(r); }
      catch { if (alive) setRows([]); }
      finally { if (alive) setBusy(false); }
    }, 220);
    return () => { alive = false; clearTimeout(t); };
  }, [query, init]);

  const act = async (r: GuildInfo & { pending: boolean }) => {
    const v = await ctl.run(() => joinGuild({ data: { initData: init, guildId: r.id } }));
    if (!v) return;
    if (v.me.guildId === r.id) onJoined();
    else setRows((prev) => (prev ?? []).map((x) => (x.id === r.id ? { ...x, pending: true } : x)));
  };

  return (
    <Modal title={tr("guild.search")} onClose={onClose}>
      {!ctl.online ? <Offline /> : (
        <div className="space-y-3">
          <input value={query} onChange={(e) => setQuery(e.target.value)} maxLength={24} placeholder={tr("guild.search_ph")} className="w-full rounded-lg bg-panel px-3 py-2 text-sm" />
          {ctl.error && <p className="text-center text-xs text-destructive">{ctl.error}</p>}
          {busy && !rows && <p className="text-center text-xs">{tr("guild.loading")}</p>}
          {rows?.length === 0 && <p className="text-center text-xs text-ink-dim">{tr("guild.empty")}</p>}
          <div className="max-h-[46vh] space-y-2 overflow-y-auto">
            {(rows ?? []).map((r) => (
              <article key={r.id} className="flex items-center gap-3 rounded-xl border border-gold-deep/40 bg-panel p-2">
                <img src={EMBLEM_ART[r.emblem] ?? EMBLEM_ART["lion"]} alt="" className="h-10 w-auto object-contain" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-xs font-bold">{r.name}</p>
                  <p className="text-[10px] text-ink-dim">{tr("guild.result_line", { level: r.level, members: r.members, power: compact(r.power), language: LANGUAGE_NAMES[r.language] ?? r.language })}</p>
                  <p className="text-[10px] text-ink-dim">{tr("guild.entry_rule", { entry: r.entry === "approval" ? tr("guild.approval") : tr("guild.open_entry"), level: r.minLevel })}</p>
                </div>
                <GoldBtn disabled={r.members >= 30 || r.pending} onClick={() => act(r)}>
                  {r.pending ? tr("guild.pending") : r.entry === "approval" ? tr("guild.request") : tr("guild.join")}
                </GoldBtn>
              </article>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}

export function GuildMembersPanel({ ctl, onClose }: { ctl: GuildCtl; onClose: () => void }) {
  const v = ctl.view; const init = tgInitData(); const { t } = useI18n();
  return (
    <Modal title={v?.guild ? v.guild.name : t("guild.title")} onClose={onClose}>
      {!ctl.online ? <Offline /> : ctl.loading ? <p className="text-center text-xs">{t("guild.loading")}</p> : !v?.guild ? (
        <p className="text-center text-xs text-ink-dim">{t("guild.no_membership")}</p>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2 text-center">
            {[[t("guild.points"), v.guild.points], [t("guild.wins"), v.guild.wins], [t("guild.losses"), v.guild.losses]].map(([k, n]) => <div key={k} className="rounded-xl bg-panel p-2"><p className="text-[9px] uppercase text-ink-dim">{k}</p><b className="font-display text-lg text-gold-soft">{n}</b></div>)}
          </div>
          <p className="text-center text-[10px] uppercase tracking-widest text-ink-dim">{t("guild.member_count", { n: v.members.length })}</p>
          {v.members.map((m, i) => (
            <div key={i} className={`flex items-center gap-2 rounded-xl border p-2 ${m.me ? "border-gold bg-gold/10" : "border-gold-deep/40 bg-panel"}`}>
              <GameArt name="heroes" className="h-8 w-8" />
              <div className="flex-1"><p className="font-display text-xs font-bold">{m.name}</p><p className="text-[10px] text-ink-dim">{m.role === "leader" ? t("guild.leader") : t("guild.member")} · {t("guild.contribution", { n: m.contribution })}</p></div>
            </div>
          ))}
          <GoldBtn onClick={() => ctl.run(() => leaveGuild({ data: { initData: init } }))}>{t("guild.leave")}</GoldBtn>
        </div>
      )}
    </Modal>
  );
}

export function GuildRankingPanel({ ctl, onClose, onChallenge }: { ctl: GuildCtl; onClose: () => void; onChallenge: (id: string, name: string, points: number) => void }) {
  const v = ctl.view; const { t } = useI18n();
  return (
    <Modal title={t("guild.war")} onClose={onClose}>
      {!ctl.online ? <Offline /> : !v?.guild ? <p className="text-center text-xs text-ink-dim">{t("guild.join_to_fight")}</p> : (
        <div className="space-y-2">
          <p className="text-center text-[10px] uppercase tracking-widest text-ink-dim">{t("guild.war_rule", { n: v.me.warsLeft })}</p>
          {ctl.error && <p className="text-center text-xs text-destructive">{ctl.error}</p>}
          {v.ranking.map((r, i) => (
            <div key={r.id} className={`flex items-center gap-2 rounded-xl border p-2 ${r.id === v.guild!.id ? "border-gold bg-gold/10" : "border-gold-deep/40 bg-panel"}`}>
              <span className="w-6 text-center font-display text-lg font-black text-gold-soft">{t("arena.rank", { n: i + 1 })}</span>
              <div className="flex-1"><p className="font-display text-xs font-bold">{r.name}</p><p className="text-[10px] text-ink-dim">{t("guild.member_line", { points: r.points, wins: r.wins, losses: r.losses, members: r.members })}</p></div>
              {r.id !== v.guild!.id && <GoldBtn disabled={v.me.warsLeft <= 0} onClick={() => onChallenge(r.id, r.name, r.points)}>{t("guild.challenge")}</GoldBtn>}
            </div>
          ))}
          {v.ranking.length < 2 && <p className="text-center text-xs text-ink-dim">{t("guild.no_rivals")}</p>}
        </div>
      )}
    </Modal>
  );
}

export function GuildBossPanel({ ctl, onClose, onFight }: { ctl: GuildCtl; onClose: () => void; onFight: () => void }) {
  const v = ctl.view;
  const { t } = useI18n();
  const left = Math.max(0, BOSS_HP - (v?.bossDamage ?? 0));
  return (
    <Modal title={t("guild.boss")} onClose={onClose}>
      {!ctl.online ? <Offline /> : !v?.guild ? <p className="text-center text-xs text-ink-dim">{t("guild.join_boss")}</p> : (
        <div className="space-y-3 text-center">
          <GameArt name="swords" className="mx-auto h-16 w-16" />
          <p className="font-display text-sm font-bold">{t("guild.abyssal_dragon")}</p>
          <div className="h-3 overflow-hidden rounded-full bg-panel"><div className="h-full bg-destructive" style={{ width: `${(left / BOSS_HP) * 100}%` }} /></div>
          <p className="text-xs text-ink-dim">{t("guild.hp_line", { left: compact(left), max: compact(BOSS_HP), damage: compact(v.bossDamage) })}</p>
          {ctl.error && <p className="text-xs text-destructive">{ctl.error}</p>}
          <GoldBtn disabled={v.me.hitsLeft <= 0} onClick={onFight}>{t("guild.attack_today", { n: v.me.hitsLeft })}</GoldBtn>
        </div>
      )}
    </Modal>
  );
}

export function GuildMissionsPanel({ onClose }: { onClose: () => void }) {
  const g = useGame();
  const { t } = useI18n();
  const title = (m: { id: string; title: string }) => t(`mission.${m.id}`) || m.title;
  const [period, setPeriod] = useState<MissionPeriod>("daily");
  const [msg, setMsg] = useState("");
  const list = MISSIONS.filter((m) => m.guild && m.period === period);
  return (
    <Modal title={t("missions.guild")} onClose={onClose}>
      <div className="mb-3 grid grid-cols-2 gap-2 rounded-xl bg-panel-strong/70 p-1">
        {(["daily", "weekly"] as const).map((p) => <button key={p} onClick={() => setPeriod(p)} className={`rounded-lg px-3 py-2 font-display text-xs font-bold uppercase ${period === p ? "bg-gold-gradient text-panel-strong" : "text-ink-dim"}`}>{p === "daily" ? t("missions.daily") : t("missions.weekly")}</button>)}
      </div>
      {msg && <p className="mb-2 text-center text-xs text-gold-soft">{msg}</p>}
      <div className="space-y-2">
        {list.map((m) => {
          const prog = Math.min(m.target, missionProgress(m, g.missionStats));
          const claimed = g.questsClaimed.includes(missionClaimId(m));
          const gear = m.rewards.gear ? gearById(m.rewards.gear) : undefined;
          return (
            <article key={m.id} className="rounded-xl border border-gold-deep/50 bg-panel p-3">
              <p className="font-display text-xs font-bold">{title(m)}</p>
              <div className="my-1 h-2 overflow-hidden rounded-full bg-panel-strong"><div className="h-full bg-gold-gradient" style={{ width: `${(prog / m.target) * 100}%` }} /></div>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="flex items-center gap-1"><GameArt name="diamond" className="h-4 w-4" />{m.rewards.diamonds}</span>
                <span className="flex items-center gap-1"><GameArt name="gold" className="h-4 w-4" />{compact(m.rewards.gold)}</span>
                {gear && <span className="flex items-center gap-1" style={{ color: RARITY[gear.rarity].color }}><img src={gearArt(gear)} alt="" className="h-5 w-5 object-contain" />{RARITY[gear.rarity].label} {gearName(gear, t)}</span>}
                <span className="ml-auto">{compact(prog)}/{compact(m.target)}</span>
                <GoldBtn disabled={claimed || prog < m.target} onClick={() => actions.claimMission(m.id) && setMsg(t("missions.collected_msg", { title: title(m) }))}>{claimed ? t("missions.collected") : t("missions.collect")}</GoldBtn>
              </div>
            </article>
          );
        })}
      </div>
    </Modal>
  );
}
