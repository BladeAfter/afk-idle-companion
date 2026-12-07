import { useCallback, useEffect, useState } from "react";
import { translate, useI18n } from "@/i18n";
import { serverMessage } from "@/i18n/serverMessages";
import { MISSIONS, missionClaimId, missionFragmentHero, missionProgress, type MissionPeriod } from "@/game/core/missions";
import { actions, replaceGame, useGame } from "@/game/core/store";
import { GUILD_CREATE_COST } from "@/game/core/guildEconomy";
import { gearArt, gearById } from "@/game/equipment/catalog";
import { RARITY } from "@/game/core/rarity";
import { compact } from "@/lib/format";
import {
  createGuild, getGuild, joinGuild, leaveGuild, manageGuildMember, reviewGuildRequest, searchGuilds,
  type GuildInfo, type GuildView,
} from "@/lib/guild.functions";
import { GameArt, type GameArtName } from "./GameArt";
import { ClassBadge } from "./ClassBadge";
import { PlayerAvatar } from "./PlayerAvatar";
import { VipBadge } from "./VipBadge";
import { GUILD_BOSS, GUILD_BOSS_HP as BOSS_HP } from "@/game/core/battleEncounter";
import { Modal } from "./Modal";
import lionArt from "@/assets/guild/emblems/lion.webp.asset.json";
import dragonArt from "@/assets/guild/emblems/dragon.webp.asset.json";
import phoenixArt from "@/assets/guild/emblems/phoenix.webp.asset.json";
import wolfArt from "@/assets/guild/emblems/wolf.webp.asset.json";
import abyssalDragon from "@/assets/guild/abyssal-dragon.webp";

export const tgInitData = () => (typeof window === "undefined" ? "" : ((window as unknown as { Telegram?: { WebApp?: { initData?: string } } }).Telegram?.WebApp?.initData ?? ""));

export const EMBLEM_ART: Record<string, string> = {
  lion: lionArt.url, dragon: dragonArt.url, phoenix: phoenixArt.url, wolf: wolfArt.url,
};
export const EMBLEM_NAMES: Record<string, string> = { lion: "Leão", dragon: "Dragão", phoenix: "Fênix", wolf: "Lobo" };
export const LANGUAGE_NAMES: Record<string, string> = { pt: "Português", en: "English", es: "Español" };

/** Loads the verified guild state; null view = outside Telegram. */
export function useGuild() {
  const { locale } = useI18n();
  const [view, setView] = useState<GuildView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const initData = tgInitData();
  const run = useCallback(async (fn: () => Promise<GuildView>) => {
    setError(null);
    try { const next = await fn(); setView(next); return next; }
    catch (e) {
      const t = (key: string, vars?: Record<string, string | number>) => translate(locale, key, vars);
      setError(e instanceof Error ? serverMessage(t, e.message) : t("common.error"));
      return null;
    }
    finally { setLoading(false); }
  }, [locale]);
  const refresh = useCallback(() => run(() => getGuild({ data: { initData } })), [initData, run]);
  useEffect(() => { if (initData) void refresh(); else setLoading(false); }, [initData, refresh]);
  return { view, error, loading, online: !!initData, run, refresh };
}
export type GuildCtl = ReturnType<typeof useGuild>;

function Offline() {
  const { t } = useI18n();
  return <p className="gd-inline-note">{t("guild.offline")}</p>;
}

export function GuildSectionHeader({ title, subtitle, art, onBack }: { title: string; subtitle?: string; art: GameArtName; onBack: () => void }) {
  const { t } = useI18n();
  return (
    <header className="gd-section-head">
      <button type="button" className="gd-section-back" onClick={onBack} aria-label={t("common.back")}><GameArt name="back" /></button>
      <span className="gd-section-icon"><GameArt name={art} /></span>
      <div className="gd-section-title">
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </header>
  );
}

/** Guild creation form. All fields are validated again by the server action. */
export function GuildCreateModal({ ctl, onClose, onCreated }: { ctl: GuildCtl; onClose: () => void; onCreated: () => void }) {
  const { t, n } = useI18n();
  const g = useGame();
  const [name, setName] = useState("");
  const [emblem, setEmblem] = useState("lion");
  const [description, setDescription] = useState("");
  const [language, setLanguage] = useState("pt");
  const [entry, setEntry] = useState<"free" | "approval">("free");
  const [minLevel, setMinLevel] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [requestId] = useState(() => globalThis.crypto?.randomUUID?.() ?? `guild-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const missing = g.diamonds < GUILD_CREATE_COST;
  const submit = async () => {
    if (submitting || missing) return;
    setSubmitting(true);
    const result = await ctl.run(() => createGuild({ data: {
      initData: tgInitData(), name: name.trim(), emblem, description: description.trim(), language, entry, minLevel, requestId,
    } }));
    setSubmitting(false);
    if (result?.save) replaceGame(JSON.parse(result.save) as Record<string, unknown>);
    if (result?.guild) onCreated();
  };
  return (
    <Modal title={t("guild.create")} onClose={onClose} variant="guild">
      {!ctl.online ? <Offline /> : (
        <div className="gd-form">
          {ctl.error && <p className="gd-inline-note is-error" role="alert">{ctl.error}</p>}
          <label className="gd-field">
            <span>{t("guild.name")}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder={t("guild.name_ph")} />
          </label>
          <div className="gd-field">
            <span>{t("guild.emblem")}</span>
            <div className="gd-emblem-options">
              {Object.keys(EMBLEM_ART).map((id) => (
                <button key={id} type="button" onClick={() => setEmblem(id)} aria-pressed={emblem === id} className={emblem === id ? "is-selected" : ""}>
                  <img src={EMBLEM_ART[id]} alt="" />
                  <small>{t("guild.emblem." + id)}</small>
                </button>
              ))}
            </div>
          </div>
          <label className="gd-field">
            <span>{t("guild.description")}</span>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={120} rows={2} placeholder={t("guild.description_ph")} />
          </label>
          <div className="gd-form-row">
            <label className="gd-field">
              <span>{t("guild.language")}</span>
              <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                {Object.entries(LANGUAGE_NAMES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <label className="gd-field">
              <span>{t("guild.min_level")}</span>
              <input type="number" min={1} max={999} value={minLevel} onChange={(e) => setMinLevel(Math.max(1, Math.min(999, Number(e.target.value) || 1)))} />
            </label>
          </div>
          <div className="gd-field">
            <span>{t("guild.entry")}</span>
            <div className="gd-entry-options">
              {([["free", t("guild.free")], ["approval", t("guild.approval")]] as const).map(([id, label]) => (
                <button key={id} type="button" onClick={() => setEntry(id)} aria-pressed={entry === id} className={entry === id ? "is-selected" : ""}>{label}</button>
              ))}
            </div>
          </div>
          <p className="gd-form-note gd-form-cost">
            <span>{t("guild.create_cost", { cost: GUILD_CREATE_COST })}</span>
            <b><GameArt name="diamond" />{n(GUILD_CREATE_COST)}</b>
          </p>
          <button type="button" className="gd-action gd-action-primary gd-form-submit" disabled={name.trim().length < 3 || submitting || missing} onClick={submit}>
            {missing ? t("guild.not_enough_gems") : t("guild.confirm_create")}
          </button>
        </div>
      )}
    </Modal>
  );
}

/** Search available guilds; free ones admit at once, approval ones record a request. */
export function GuildSearchModal({ ctl, onClose, onJoined }: { ctl: GuildCtl; onClose: () => void; onJoined: () => void }) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<(GuildInfo & { pending: boolean })[] | null>(null);
  const [busy, setBusy] = useState(false);
  const init = tgInitData();
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(async () => {
      if (!init) return;
      setBusy(true);
      try {
        const result = await searchGuilds({ data: { initData: init, query } });
        if (alive) setRows(result);
      } catch {
        if (alive) setRows([]);
      } finally {
        if (alive) setBusy(false);
      }
    }, 220);
    return () => { alive = false; clearTimeout(timer); };
  }, [query, init]);

  const act = async (guild: GuildInfo & { pending: boolean }) => {
    const result = await ctl.run(() => joinGuild({ data: { initData: init, guildId: guild.id } }));
    if (!result) return;
    if (result.me.guildId === guild.id) onJoined();
    else setRows((prev) => (prev ?? []).map((item) => item.id === guild.id ? { ...item, pending: true } : item));
  };

  return (
    <Modal title={t("guild.search")} onClose={onClose} variant="guild">
      {!ctl.online ? <Offline /> : (
        <div className="gd-search">
          <label className="gd-field">
            <span>{t("guild.search")}</span>
            <input value={query} onChange={(e) => setQuery(e.target.value)} maxLength={24} placeholder={t("guild.search_ph")} />
          </label>
          {ctl.error && <p className="gd-inline-note is-error" role="alert">{ctl.error}</p>}
          {busy && <p className="gd-inline-note" role="status">{t("guild.loading")}</p>}
          {rows?.length === 0 && !busy && <p className="gd-inline-note">{t("guild.empty")}</p>}
          <div className="gd-scroll-list">
            {(rows ?? []).map((guild) => (
              <article key={guild.id} className="gd-search-card">
                <span className="gd-search-crest"><img src={EMBLEM_ART[guild.emblem] ?? EMBLEM_ART["lion"]} alt="" /></span>
                <div className="gd-search-copy">
                  <h3>{guild.name}</h3>
                  <p>{t("guild.result_line", { level: guild.level, members: guild.members, power: compact(guild.power), language: LANGUAGE_NAMES[guild.language] ?? guild.language })}</p>
                  <small>{t("guild.entry_rule", { entry: guild.entry === "approval" ? t("guild.approval") : t("guild.open_entry"), level: guild.minLevel })}</small>
                </div>
                <button type="button" className="gd-action gd-action-primary gd-search-action" disabled={guild.members >= 30 || guild.pending || busy} onClick={() => act(guild)}>
                  {guild.pending ? t("guild.pending") : guild.entry === "approval" ? t("guild.request") : t("guild.join")}
                </button>
              </article>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}

export function GuildMembersPanel({ ctl, onClose }: { ctl: GuildCtl; onClose: () => void }) {
  const { t, n } = useI18n();
  const g = useGame();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showRequests, setShowRequests] = useState(false);
  const [target, setTarget] = useState<GuildView["members"][number] | null>(null);
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const view = ctl.view;
  const leave = async () => {
    if (busy) return;
    setBusy(true);
    const result = await ctl.run(() => leaveGuild({ data: { initData: tgInitData() } }));
    setBusy(false);
    if (result && !result.guild) onClose();
  };
  if (!ctl.online) return <section className="gd-sheet gd-subpage"><Offline /></section>;
  if (ctl.loading) return <section className="gd-sheet gd-subpage"><p className="gd-inline-note">{t("guild.loading")}</p></section>;
  if (!view?.guild) return <section className="gd-sheet gd-subpage"><p className="gd-inline-note">{t("guild.no_membership")}</p></section>;

  const guild = view.guild;
  const changeMember = async (action: "promote" | "demote" | "remove") => {
    if (busy || !target?.manageId) return;
    const memberId = target.manageId;
    setBusy(true);
    const result = await ctl.run(() => manageGuildMember({ data: { initData: tgInitData(), guildId: guild.id, memberId, action } }));
    setBusy(false);
    if (result) setTarget(null);
  };
  const review = async (requestId: string, approve: boolean) => {
    if (busy) return;
    setBusy(true);
    await ctl.run(() => reviewGuildRequest({ data: { initData: tgInitData(), guildId: guild.id, requestId, approve } }));
    setBusy(false);
  };
  const error = ctl.error && <p className="gd-inline-note is-error" role="alert">{ctl.error}</p>;
  return (
    <section className="gd-sheet gd-subpage">
      <GuildSectionHeader title={t("guild.members")} subtitle={guild.name} art="heroes" onBack={onClose} />
      <div className="gd-mini-stats">
        <span><small>{t("guild.points")}</small><b>{n(guild.points)}</b></span>
        <span><small>{t("guild.wins")}</small><b>{guild.wins}</b></span>
        <span><small>{t("guild.losses")}</small><b>{guild.losses}</b></span>
      </div>
      <div className="gd-member-heading">
        <span>{t("guild.member_count", { n: view.members.length })}</span>
        <span>{t("guild.contribution", { n: "" }).replace(/\s+$/, "")}</span>
      </div>
      <div className="gd-member-list">
        {view.members.map((item, index) => {
          const leader = item.role === "leader";
          const initial = item.name.trim().charAt(0).toLocaleUpperCase() || "?";
          const avatarHero = item.me ? (g.profileHeroId || item.avatarHero) : item.avatarHero;
          return (
            <article key={item.name + index} className={"gd-member" + (leader ? " is-leader" : "") + (item.me ? " is-me" : "")}>
              <span className="gd-member-rank">{String(index + 1).padStart(2, "0")}</span>
              <PlayerAvatar heroId={avatarHero} name={item.name} fallbackInitial={initial} className="gd-member-avatar" />
              <span className="gd-member-copy">
                <b className="inline-flex items-center gap-1">{item.name}<VipBadge level={item.vip} clickable={item.me} /></b>
                <small>{t(leader ? "guild.leader" : item.role === "deputy" ? "guild.deputy" : "guild.member")}</small>
              </span>
              <span className="gd-member-contribution">{n(item.contribution)}</span>
              {item.manageId !== null && <button type="button" className="gd-action gd-action-secondary gd-member-manage" onClick={() => { setTarget(item); setConfirmRemoval(false); }}>{t("guild.manage")}</button>}
            </article>
          );
        })}
      </div>
      <div className="gd-button-row">
        {view.me.role === "leader" && <button type="button" className="gd-action gd-action-secondary" onClick={() => { setShowRequests(true); void ctl.refresh(); }}>{t("guild.requests", { n: view.requests.length })}</button>}
        <button type="button" className="gd-action gd-action-danger" onClick={() => setConfirm(true)}>{t("guild.leave")}</button>
      </div>
      {confirm && (
        <Modal variant="guild" title={t("guild.leave")} onClose={() => !busy && setConfirm(false)}>
          <p>{t("guild.leave_confirm")}</p>
          {error}
          <button type="button" className="gd-action gd-action-danger" disabled={busy} onClick={leave}>{busy ? t("guild.loading") : t("guild.leave")}</button>
        </Modal>
      )}
      {target && (
        <Modal variant="guild" title={target.name} onClose={() => !busy && setTarget(null)}>
          {error}
          {confirmRemoval ? (
            <>
              <p>{t("guild.remove_confirm", { name: target.name })}</p>
              <button type="button" className="gd-action gd-action-danger" disabled={busy} onClick={() => void changeMember("remove")}>{t("guild.remove_member")}</button>
            </>
          ) : (
            <div className="gd-button-row">
              <button type="button" className="gd-action gd-action-primary" disabled={busy} onClick={() => void changeMember(target.role === "deputy" ? "demote" : "promote")}>{t(target.role === "deputy" ? "guild.demote" : "guild.promote")}</button>
              <button type="button" className="gd-action gd-action-danger" disabled={busy} onClick={() => setConfirmRemoval(true)}>{t("guild.remove_member")}</button>
            </div>
          )}
        </Modal>
      )}
      {showRequests && (
        <Modal variant="guild" title={t("guild.requests", { n: view.requests.length })} onClose={() => !busy && setShowRequests(false)}>
          {error}
          {view.requests.length === 0 && <p className="gd-inline-note">{t("guild.requests_empty")}</p>}
          <div className="gd-scroll-list">
            {view.requests.map((request) => (
              <article key={request.id} className="gd-request">
                <b>{request.name}</b>
                <div className="gd-button-row">
                  <button type="button" className="gd-action gd-action-primary" disabled={busy} onClick={() => void review(request.id, true)}>{t("guild.approve")}</button>
                  <button type="button" className="gd-action gd-action-secondary" disabled={busy} onClick={() => void review(request.id, false)}>{t("guild.reject")}</button>
                </div>
              </article>
            ))}
          </div>
        </Modal>
      )}
    </section>
  );
}

export function GuildRankingPanel({ ctl, onClose, onChallenge }: { ctl: GuildCtl; onClose: () => void; onChallenge: (id: string, name: string, points: number) => void }) {
  const { t, n } = useI18n();
  const view = ctl.view;
  if (!ctl.online) return <section className="gd-sheet gd-subpage"><GuildSectionHeader title={t("guild.war")} art="formation" onBack={onClose} /><Offline /></section>;
  if (!view?.guild) return <section className="gd-sheet gd-subpage"><GuildSectionHeader title={t("guild.war")} art="formation" onBack={onClose} /><p className="gd-inline-note">{t("guild.join_to_fight")}</p></section>;

  const rivals = view.ranking.filter((item) => item.id !== view.guild?.id);
  return (
    <section className="gd-sheet gd-subpage">
      <GuildSectionHeader title={t("guild.war")} subtitle={t("guild.war_rule", { n: view.me.warsLeft })} art="formation" onBack={onClose} />
      <div className="gd-war-summary">
        <div><small>{t("guild.wins")}</small><b>{n(view.guild.wins)}</b></div>
        <span className="gd-war-vs">VS</span>
        <div><small>{t("guild.losses")}</small><b>{n(view.guild.losses)}</b></div>
        <div className="gd-war-available"><small>{t("guild.wars")}</small><b>{view.me.warsLeft}/5</b></div>
      </div>
      {ctl.error && <p className="gd-inline-note is-error" role="alert">{ctl.error}</p>}
      <h3 className="gd-list-title">{t("guild.ranking")}</h3>
      {rivals.length ? (
        <div className="gd-rival-list">
          {rivals.map((rival, index) => (
            <article key={rival.id} className="gd-rival">
              <span className="gd-rival-rank">{index + 1}</span>
              <span className="gd-rival-crest"><img src={EMBLEM_ART[rival.emblem] ?? EMBLEM_ART["lion"]} alt="" /></span>
              <div className="gd-rival-copy">
                <h3>{rival.name}</h3>
                <p>{t("guild.member_line", { points: n(rival.points), wins: rival.wins, losses: rival.losses, members: rival.members })}</p>
                <small>{t("guild.power", { power: compact(rival.power) })}</small>
              </div>
              <button type="button" className="gd-action gd-action-primary gd-challenge" disabled={view.me.warsLeft <= 0} onClick={() => onChallenge(rival.id, rival.name, rival.points)}>
                {t("guild.challenge")}
              </button>
            </article>
          ))}
        </div>
      ) : <p className="gd-empty-state"><GameArt name="swords" /><span>{t("guild.no_rivals")}</span></p>}
    </section>
  );
}

export function GuildBossPanel({ ctl, onClose, onFight }: { ctl: GuildCtl; onClose: () => void; onFight: () => void }) {
  const { t } = useI18n();
  const view = ctl.view;
  const damage = view?.bossDamage ?? 0;
  const remaining = Math.max(0, BOSS_HP - damage);
  const healthPercent = Math.max(0, Math.min(100, remaining / BOSS_HP * 100));
  if (!ctl.online) return <section className="gd-sheet gd-subpage"><GuildSectionHeader title={t("guild.boss")} art="swords" onBack={onClose} /><Offline /></section>;
  if (!view?.guild) return <section className="gd-sheet gd-subpage"><GuildSectionHeader title={t("guild.boss")} art="swords" onBack={onClose} /><p className="gd-inline-note">{t("guild.join_boss")}</p></section>;
  return (
    <section className="gd-sheet gd-subpage gd-boss-page">
      <GuildSectionHeader title={t("guild.boss")} art="swords" onBack={onClose} />
      <ClassBadge hero={GUILD_BOSS} />
      <div className="gd-boss-stage">
        <span className="gd-boss-halo" aria-hidden />
        <img className="gd-boss-dragon" src={abyssalDragon} alt={t("guild.abyssal_dragon")} />
        <p>{t("guild.abyssal_dragon")}</p>
      </div>
      <div className="gd-boss-hp">
        <div><b>HP</b><span>{compact(remaining)} / {compact(BOSS_HP)}</span></div>
        <div className="gd-boss-track"><i style={{ width: healthPercent + "%" }} /></div>
      </div>
      <div className="gd-boss-stats">
        <span><small>{t("guild.damage_total")}</small><b>{compact(damage)}</b></span>
        <span><small>{t("guild.attempts_remaining")}</small><b>{view.me.hitsLeft}/{view.me.bossLimit ?? 3}</b></span>
      </div>
      {ctl.error && <p className="gd-inline-note is-error" role="alert">{ctl.error}</p>}
      <button type="button" className="gd-action gd-action-primary gd-boss-attack" disabled={remaining === 0 || view.me.hitsLeft <= 0} onClick={onFight}>
        <GameArt name="swords" />{t("guild.attack_today", { n: view.me.hitsLeft })}
      </button>
      <p className="gd-reset">{t("guild.daily_reset")}</p>
      {view.bossRanking.length > 0 && (
        <section className="gd-economy-history">
          <h3>{t("arena.ranking")}</h3>
          {view.bossRanking.map((item, index) => <p key={item.name + index}><span className="inline-flex items-center gap-1.5">{index + 1}. <PlayerAvatar heroId={item.avatarHero} name={item.name} fallbackInitial={item.name.trim().charAt(0).toLocaleUpperCase() || "?"} size="xs" framed className="gd-boss-rank-avatar" />{item.name}<VipBadge level={item.vip} /></span><b>{compact(item.damage)}</b></p>)}
        </section>
      )}
    </section>
  );
}

export function GuildMissionsPanel({ onClose }: { onClose: () => void }) {
  const game = useGame();
  const { t } = useI18n();
  const [period, setPeriod] = useState<MissionPeriod>("daily");
  const [msg, setMsg] = useState("");
  const list = MISSIONS.filter((mission) => mission.guild && mission.period === period);
  const missionTitle = (mission: { id: string; title: string }) => t("mission." + mission.id) || mission.title;

  return (
    <section className="gd-sheet gd-subpage">
      <GuildSectionHeader title={t("missions.guild")} subtitle={t("guild.missions")} art="campaign" onBack={onClose} />
      <div className="gd-period-tabs">
        {(["daily", "weekly"] as const).map((item) => (
          <button key={item} type="button" className={period === item ? "is-active" : ""} aria-pressed={period === item} onClick={() => setPeriod(item)}>
            {item === "daily" ? t("missions.daily") : t("missions.weekly")}
          </button>
        ))}
      </div>
      {msg && <p className="gd-inline-note is-success" role="status">{msg}</p>}
      <div className="gd-mission-list">
        {list.map((mission) => {
          const progress = Math.min(mission.target, missionProgress(mission, game.missionStats));
          const claimed = game.questsClaimed.includes(missionClaimId(mission));
          const fraction = mission.target > 0 ? progress / mission.target : 0;
          const gear = mission.rewards.gear ? gearById(mission.rewards.gear) : undefined;
          const fragmentHero = missionFragmentHero(mission);
          return (
            <article key={mission.id} className={"gd-mission" + (claimed ? " is-claimed" : fraction >= 1 ? " is-ready" : "")}>
              <div className="gd-mission-heading">
                <span className="gd-mission-state">{claimed ? t("missions.collected") : fraction >= 1 ? t("missions.collect") : t("guild.in_progress")}</span>
                <h3>{missionTitle(mission)}</h3>
              </div>
              <div className="gd-mission-progress">
                <div className="gd-progress-track"><i style={{ width: (fraction * 100) + "%" }} /></div>
                <b>{compact(progress)}/{compact(mission.target)}</b>
              </div>
              <div className="gd-mission-footer">
                <div className="gd-rewards">
                  {mission.rewards.gold > 0 && <span><GameArt name="gold" />{compact(mission.rewards.gold)}</span>}
                  {mission.rewards.diamonds > 0 && <span><GameArt name="diamond" />{compact(mission.rewards.diamonds)}</span>}
                  {mission.rewards.exp > 0 && <span><GameArt name="exp" />{compact(mission.rewards.exp)}</span>}
                  {mission.rewards.fragments > 0 && <span><img src={fragmentHero.portraitAsset} alt="" />{mission.rewards.fragments}</span>}
                  {gear && <span style={{ color: RARITY[gear.rarity].color }}><img src={gearArt(gear)} alt="" />{RARITY[gear.rarity].label}</span>}
                </div>
                <button type="button" className="gd-action gd-action-primary gd-collect" disabled={claimed || fraction < 1} onClick={() => actions.claimMission(mission.id) && setMsg(t("missions.collected_msg", { title: missionTitle(mission) }))}>
                  {claimed ? t("missions.collected") : t("missions.collect")}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
