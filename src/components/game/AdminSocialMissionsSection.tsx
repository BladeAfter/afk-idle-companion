import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useI18n } from "@/i18n";
import { serverMessage } from "@/i18n/serverMessages";
import {
  adminListSocialMissions,
  adminToggleSocialMission,
  adminUpsertSocialMission,
} from "@/lib/social-missions.functions";
import type { SocialMissionAdminDto, SocialMissionIcon } from "@/lib/social-missions-policy";

interface DraftForm {
  id: string;
  title: string;
  description: string;
  channelUsername: string;
  channelUrl: string;
  rewardGold: number;
  iconKey: SocialMissionIcon;
  sortOrder: number;
  active: boolean;
}

const EMPTY_FORM: DraftForm = {
  id: "",
  title: "",
  description: "",
  channelUsername: "@",
  channelUrl: "https://t.me/",
  rewardGold: 10000,
  iconKey: "banner",
  sortOrder: 10,
  active: true,
};

export function AdminSocialMissionsSection() {
  const { t, n } = useI18n();
  const listFn = useServerFn(adminListSocialMissions);
  const upsertFn = useServerFn(adminUpsertSocialMission);
  const toggleFn = useServerFn(adminToggleSocialMission);
  const [missions, setMissions] = useState<SocialMissionAdminDto[]>([]);
  const [form, setForm] = useState<DraftForm>(EMPTY_FORM);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData) return;
    setBusy(true);
    setErr(null);
    try {
      setMissions(await listFn({ data: { initData } }));
    } catch (e) {
      setErr(e instanceof Error ? serverMessage(t, e.message) : t("mining.err_generic"));
    } finally { setBusy(false); }
  }, [listFn, t]);

  useEffect(() => { void load(); }, [load]);

  const startEdit = (m: SocialMissionAdminDto) => {
    setForm({
      id: m.id,
      title: m.title,
      description: m.description,
      channelUsername: m.channelUsername,
      channelUrl: m.channelUrl,
      rewardGold: m.rewardGold,
      iconKey: m.iconKey,
      sortOrder: m.sortOrder,
      active: m.active,
    });
    setEditing(true);
    setNote(null);
    setErr(null);
  };

  const handleToggle = async (m: SocialMissionAdminDto) => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData || busy) return;
    setBusy(true);
    setNote(null);
    setErr(null);
    try {
      await toggleFn({ data: { initData, id: m.id, active: !m.active } });
      setNote(t("admin.saved"));
      await load();
    } catch (e) {
      setErr(e instanceof Error ? serverMessage(t, e.message) : t("mining.err_generic"));
    } finally { setBusy(false); }
  };

  const handleSave = async () => {
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData || busy) return;
    setBusy(true);
    setNote(null);
    setErr(null);
    try {
      await upsertFn({ data: { initData, ...form, rewardGold: Math.max(1, Math.floor(form.rewardGold)) } });
      setNote(t("admin.saved"));
      setForm(EMPTY_FORM);
      setEditing(false);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? serverMessage(t, e.message) : t("mining.err_generic"));
    } finally { setBusy(false); }
  };

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-bold text-primary">{t("admin.social_title")} ({missions.length})</h2>
        {editing && (
          <button type="button" className="rounded border border-border px-2 py-0.5" onClick={() => { setForm(EMPTY_FORM); setEditing(false); }}>
            {t("admin.social_new")}
          </button>
        )}
      </div>
      {err && <p className="rounded border border-destructive/50 bg-destructive/15 p-2 text-center font-bold text-destructive-foreground">{err}</p>}
      {note && <p className="rounded border border-primary/50 bg-primary/15 p-2 text-center font-bold text-primary">{note}</p>}
      <div className="flex flex-col gap-1.5">
        {missions.map((m) => (
          <div key={m.id} className="flex items-center justify-between gap-2 rounded border border-border bg-background/60 p-2">
            <div className="min-w-0">
              <b className="block truncate">{m.title}</b>
              <span className="text-muted-foreground">{m.channelUsername} · {n(m.rewardGold)} · {t("admin.social_claims", { n: m.claimCount })}</span>
            </div>
            <div className="flex shrink-0 gap-1">
              <button type="button" disabled={busy} onClick={() => startEdit(m)} className="rounded border border-border px-2 py-1">{t("admin.social_edit")}</button>
              <button type="button" disabled={busy} onClick={() => void handleToggle(m)} className="rounded border border-primary/60 px-2 py-1 text-primary">
                {t(m.active ? "admin.social_disable" : "admin.social_enable")}
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1.5 border-t border-border pt-2">
        <label className="flex flex-col gap-0.5">
          <span>{t("admin.social_id")}</span>
          <input value={form.id} disabled={editing} onChange={(e) => setForm({ ...form, id: e.target.value })} placeholder="social_join_vip" className="rounded border border-border bg-background px-2 py-1" />
        </label>
        <label className="flex flex-col gap-0.5">
          <span>{t("admin.social_reward")}</span>
          <input type="number" min={1} value={form.rewardGold} onChange={(e) => setForm({ ...form, rewardGold: Math.max(1, Number(e.target.value) || 0) })} className="rounded border border-border bg-background px-2 py-1" />
        </label>
        <label className="col-span-2 flex flex-col gap-0.5">
          <span>{t("admin.social_name")}</span>
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="rounded border border-border bg-background px-2 py-1" />
        </label>
        <label className="col-span-2 flex flex-col gap-0.5">
          <span>{t("admin.social_desc")}</span>
          <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded border border-border bg-background px-2 py-1" />
        </label>
        <label className="flex flex-col gap-0.5">
          <span>{t("admin.social_channel")}</span>
          <input value={form.channelUsername} onChange={(e) => setForm({ ...form, channelUsername: e.target.value })} className="rounded border border-border bg-background px-2 py-1" />
        </label>
        <label className="flex flex-col gap-0.5">
          <span>{t("admin.social_icon")}</span>
          <select value={form.iconKey} onChange={(e) => setForm({ ...form, iconKey: e.target.value as SocialMissionIcon })} className="rounded border border-border bg-background px-2 py-1">
            <option value="banner">Banner</option>
            <option value="chest">Chest</option>
            <option value="scroll">Scroll</option>
            <option value="ambassador">Ambassador</option>
          </select>
        </label>
        <label className="col-span-2 flex flex-col gap-0.5">
          <span>{t("admin.social_url")}</span>
          <input value={form.channelUrl} onChange={(e) => setForm({ ...form, channelUrl: e.target.value })} className="rounded border border-border bg-background px-2 py-1" />
        </label>
      </div>
      <button type="button" disabled={busy || !form.id || !form.title} onClick={() => void handleSave()} className="rounded-full bg-primary py-2 font-bold text-primary-foreground">
        {t(editing ? "admin.save_btn" : "admin.social_create")}
      </button>
    </section>
  );
}