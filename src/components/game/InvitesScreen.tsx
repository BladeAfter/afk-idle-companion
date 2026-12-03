import { useI18n as useInterfaceLanguage } from "@/i18n";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { getReferralBot, getReferrals, REFERRAL_LEVELS, type ReferralView } from "@/lib/referral.functions";
import { tgInitData } from "./GuildOnline";
import { GameArt } from "./GameArt";
import { HomePanel } from "./HomePanels";
import scene from "@/assets/invites/invites-scene.webp";
import houseIcon from "@/assets/invites/invites-icon.webp";
import panelArt from "@/assets/invites/invites-royal-panel.png.asset.json";
import goldCard from "@/assets/invites/invites-level-gold.png.asset.json";
import violetCard from "@/assets/invites/invites-level-violet.png.asset.json";
import blueCard from "@/assets/invites/invites-level-blue.png.asset.json";

const LEVEL_TEXT = ["ui.direct_invites", "ui.level_two", "ui.level_three"] as const;
const LEVEL_CARDS = [goldCard, violetCard, blueCard];

function PeopleIcon({ className = "" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 64 48" fill="currentColor" aria-hidden><circle cx="32" cy="13" r="10" /><circle cx="12" cy="19" r="8" /><circle cx="52" cy="19" r="8" /><path d="M17 44c0-12 6-19 15-19s15 7 15 19H17Zm-17 0c0-9 4-15 11-17-3 4-4 9-4 17H0Zm64 0c0-9-4-15-11-17 3 4 4 9 4 17h7Z" /></svg>;
}
function CopyIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></svg>;
}
function ShareIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4" /></svg>;
}
function ScrollIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M6 3h12v16a2 2 0 0 1-2 2H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z" /><path d="M6 3a3 3 0 0 0 0 6h12M8 12h6M8 16h6" /></svg>;
}
function GiftIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M3 10h18v11H3zM2 6h20v4H2zM12 6v15" /><path d="M12 6H8.5A2.5 2.5 0 1 1 11 3.5L12 6Zm0 0h3.5A2.5 2.5 0 1 0 13 3.5L12 6Z" /></svg>;
}

export function InvitesScreen() {
  const {t:uiT}=useInterfaceLanguage();
  const fetchView = useServerFn(getReferrals);
  const fetchBot = useServerFn(getReferralBot);
  const [view, setView] = useState<ReferralView | null>(null);
  const [botName, setBotName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [mail, setMail] = useState(false);
  const [level, setLevel] = useState<number | null>(null);
  const [info, setInfo] = useState<"history" | "rewards" | null>(null);

  useEffect(() => {
    fetchBot().then((res) => setBotName(res.bot)).catch(() => undefined);
    const init = tgInitData();
    if (!init) { setError(uiT("guild.offline_short")); return; }
    fetchView({ data: { initData: init } }).then(setView).catch(() => setError(uiT("error.load")));
  }, [fetchBot, fetchView]);

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); setNote(uiT("pf.copied")); } catch { setNote(uiT("pf.copy_fail")); }
  };
  const share = () => {
    if (!view?.link) return;
    const shareText = `${uiT("ui.invite_description")} ${uiT("ui.invite_rewards")}`;
    const url = `https://t.me/share/url?url=${encodeURIComponent(view.link)}&text=${encodeURIComponent(shareText)}`;
    const tg = (window as unknown as { Telegram?: { WebApp?: { openTelegramLink?: (u: string) => void } } }).Telegram?.WebApp;
    if (tg?.openTelegramLink) tg.openTelegramLink(url); else window.open(url, "_blank");
  };
  const c = view?.counts ?? [0, 0, 0];

  return (
    <div className="reference-viewport">
      <main className="reference-stage inv" aria-label={uiT("ui.invites")}>
        <img className="inv-scene" src={scene} alt="" aria-hidden />
        <div className="inv-sparks" aria-hidden>{Array.from({ length: 12 }).map((_, i) => <i key={i} style={{ left: `${3 + ((i * 17) % 25)}%`, animationDelay: `${(i * 0.7) % 6}s` }} />)}</div>
        <Link to="/" className="inv-back" aria-label={uiT("pf.back")}><GameArt name="back" /></Link>
        <button className="inv-mail" onClick={() => setMail(true)}><GameArt name="oracle" /><span>{uiT("ui.mail")}</span></button>
        <div className="inv-plaque"><img src={houseIcon} alt="" /><span>{uiT("ui.invite_short")}</span></div>

        <section className="inv-panel">
          <img className="inv-panel-art" src={panelArt.url} alt="" aria-hidden />
          <header className="inv-title"><PeopleIcon /><h1>{uiT("ui.invites")}</h1>
            <button className="inv-help" aria-label={uiT("common.help")} onClick={() => setNote(`${uiT("ui.invite_description")} ${uiT("ui.invite_rewards")}`)}>?</button>
          </header>
          <p className="inv-sub">{uiT("ui.invite_description")}<br />{uiT("ui.invite_rewards")}</p>

          <div className="inv-codes">
            <div className="inv-code-box"><b>{uiT("ui.invite_code")}</b>
              <button className="inv-code" disabled={!view} onClick={() => view && copy(view.code)}><span>{view?.code ?? "······"}</span><i aria-label={uiT("ui.copy_code")}><CopyIcon /></i></button>
            </div>
            <div className="inv-code-box"><b>{uiT("ui.invite_link")}</b>
              <button className="inv-link" disabled={!view?.link} onClick={() => view?.link && copy(view.link)}><span>{view?.link ? view.link.replace("https://", "") : "—"}</span><i aria-label={uiT("ui.copy_link")}><CopyIcon /></i></button>
              <small>{uiT("ui.official_bot")}<b>@{view?.bot ?? botName ?? "—"}</b><em>✓</em></small>
            </div>
          </div>

          <h2 className="inv-section">{uiT("ui.referral_commission")}</h2>
          <div className="inv-levels">
            {REFERRAL_LEVELS.map((pct, i) => (
              <button key={pct} className={`inv-level is-l${i + 1}`} onClick={() => setLevel(i)}>
                <img src={LEVEL_CARDS[i]?.url} alt="" aria-hidden />
                <span className="inv-level-head"><PeopleIcon /><b>{uiT("pf.level")}{i + 1}</b></span>
                <strong>{pct}%</strong><span className="inv-level-copy">{uiT(LEVEL_TEXT[i]!)}</span>
              </button>
            ))}
          </div>

          <h2 className="inv-section inv-stats-title">{uiT("ui.your_stats")}</h2>
          <div className="inv-stats">
            {["ui.direct_invites", "ui.level_two", "ui.level_three"].map((label, i) => <span className={`is-l${i + 1}`} key={label}><PeopleIcon /><span>{uiT(label)}<b>{c[i]}</b></span></span>)}
            <span className="inv-total"><GameArt name="diamond" /><span>{uiT("ui.total_rewards")}<b>{(view?.rewards ?? 0).toLocaleString("pt-BR")}</b></span></span>
          </div>

          <div className="inv-actions">
            <button className="inv-secondary" onClick={() => setInfo("history")}><ScrollIcon /><span>{uiT("arena.history")}</span></button>
            <button className="inv-go" disabled={!view?.link} onClick={share}><ShareIcon /><span>{uiT("ui.invite_friends")}</span></button>
            <button className="inv-secondary inv-rewards" onClick={() => setInfo("rewards")}><GiftIcon /><span>{uiT("arena.rewards")}</span><i /></button>
          </div>
          <p className="inv-note" role="status">{error ?? note}</p>
        </section>

        {level !== null && (
          <div className="tw-modal" role="dialog" onClick={() => setLevel(null)}>
            <div className="tw-modal-card" onClick={(e) => e.stopPropagation()}>
              <h4>{uiT("pf.level")}{level + 1} — {REFERRAL_LEVELS[level]}%</h4>
              <p className="tw-modal-sub">{uiT(LEVEL_TEXT[level]!)}</p>
              <dl className="tw-modal-rows"><div><dt>{uiT("ui.referrals")}</dt><dd>{c[level]}</dd></div><div><dt>{uiT("ui.confirmed_rewards")}</dt><dd>0</dd></div></dl>
              <p className="tw-modal-text">{uiT("ui.commissions_start")}</p>
              <button className="tw-modal-close" onClick={() => setLevel(null)}>{uiT("pf.close")}</button>
            </div>
          </div>
        )}
        {info && (
          <div className="tw-modal" role="dialog" onClick={() => setInfo(null)}>
            <div className="tw-modal-card" onClick={(e) => e.stopPropagation()}>
              <h4>{info === "history" ? uiT("arena.history") : uiT("arena.rewards")}</h4>
              {info === "history" ? <>
                <p className="tw-modal-sub">{uiT("ui.network_summary")}</p>
                <dl className="tw-modal-rows"><div><dt>{uiT("ui.direct_invites")}</dt><dd>{c[0]}</dd></div><div><dt>{uiT("ui.level_two")}</dt><dd>{c[1]}</dd></div><div><dt>{uiT("ui.level_three")}</dt><dd>{c[2]}</dd></div></dl>
              </> : <>
                <dl className="tw-modal-rows"><div><dt>{uiT("ui.confirmed_balance")}</dt><dd>{(view?.rewards ?? 0).toLocaleString("pt-BR")}</dd></div><div><dt>{uiT("ui.pending")}</dt><dd>{view?.pending ?? 0}</dd></div></dl>
                <p className="tw-modal-text">{uiT("ui.commissions_pending")}</p>
              </>}
              <button className="tw-modal-close" onClick={() => setInfo(null)}>{uiT("pf.close")}</button>
            </div>
          </div>
        )}
        {mail && <HomePanel id="mail" onClose={() => setMail(false)} startBattle={() => {}} />}
      </main>
    </div>
  );
}
