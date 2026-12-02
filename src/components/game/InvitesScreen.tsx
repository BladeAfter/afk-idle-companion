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

const LEVEL_TEXT = ["Indicações diretas (seus amigos)", "Amigos dos seus indicados", "Amigos do 2º nível"];
const LEVEL_CARDS = [goldCard, violetCard, blueCard];
const SHARE_TEXT = "Junte-se à nossa aventura! Colecione heróis, participe de batalhas e fortaleça sua equipe. Use meu convite para começar!";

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
    if (!init) { setError("Abra o jogo pelo Telegram para ver seu código de convite."); return; }
    fetchView({ data: { initData: init } }).then(setView).catch(() => setError("Não foi possível carregar seus convites."));
  }, [fetchBot, fetchView]);

  const copy = async (text: string, label: string) => {
    try { await navigator.clipboard.writeText(text); setNote(`${label} copiado!`); } catch { setNote("Não foi possível copiar."); }
  };
  const share = () => {
    if (!view?.link) return;
    const url = `https://t.me/share/url?url=${encodeURIComponent(view.link)}&text=${encodeURIComponent(SHARE_TEXT)}`;
    const tg = (window as unknown as { Telegram?: { WebApp?: { openTelegramLink?: (u: string) => void } } }).Telegram?.WebApp;
    if (tg?.openTelegramLink) tg.openTelegramLink(url); else window.open(url, "_blank");
  };
  const c = view?.counts ?? [0, 0, 0];

  return (
    <div className="reference-viewport">
      <main className="reference-stage inv" aria-label="Convites de Amigos">
        <img className="inv-scene" src={scene} alt="" aria-hidden />
        <div className="inv-sparks" aria-hidden>{Array.from({ length: 12 }).map((_, i) => <i key={i} style={{ left: `${3 + ((i * 17) % 25)}%`, animationDelay: `${(i * 0.7) % 6}s` }} />)}</div>
        <Link to="/" className="inv-back" aria-label="Voltar"><GameArt name="back" /></Link>
        <button className="inv-mail" onClick={() => setMail(true)}><GameArt name="oracle" /><span>Correio</span></button>
        <div className="inv-plaque"><img src={houseIcon} alt="" /><span>Convites</span></div>

        <section className="inv-panel">
          <img className="inv-panel-art" src={panelArt.url} alt="" aria-hidden />
          <header className="inv-title"><PeopleIcon /><h1>Convites de Amigos</h1>
            <button className="inv-help" aria-label="Ajuda" onClick={() => setNote("Compartilhe seu link. Quem entrar por ele vira sua indicação de nível 1; os amigos dele são nível 2 e os amigos desses, nível 3.")}>?</button>
          </header>
          <p className="inv-sub">Convide novos jogadores, expanda sua rede e ganhe<br />recompensas em até 3 níveis de indicação!</p>

          <div className="inv-codes">
            <div className="inv-code-box"><b>Seu Código de Convite</b>
              <button className="inv-code" disabled={!view} onClick={() => view && copy(view.code, "Código")}><span>{view?.code ?? "······"}</span><i aria-label="Copiar código"><CopyIcon /></i></button>
            </div>
            <div className="inv-code-box"><b>Seu Link de Convite</b>
              <button className="inv-link" disabled={!view?.link} onClick={() => view?.link && copy(view.link, "Link")}><span>{view?.link ? view.link.replace("https://", "") : "—"}</span><i aria-label="Copiar link"><CopyIcon /></i></button>
              <small>Bot Oficial: <b>@{view?.bot ?? botName ?? "—"}</b><em>✓</em></small>
            </div>
          </div>

          <h2 className="inv-section">Comissão por Indicação</h2>
          <div className="inv-levels">
            {REFERRAL_LEVELS.map((pct, i) => (
              <button key={pct} className={`inv-level is-l${i + 1}`} onClick={() => setLevel(i)}>
                <img src={LEVEL_CARDS[i]?.url} alt="" aria-hidden />
                <span className="inv-level-head"><PeopleIcon /><b>Nível {i + 1}</b></span>
                <strong>{pct}%</strong><span className="inv-level-copy">{LEVEL_TEXT[i]}</span>
              </button>
            ))}
          </div>

          <h2 className="inv-section inv-stats-title">Suas Estatísticas</h2>
          <div className="inv-stats">
            {["Diretos", "Nível 2", "Nível 3"].map((label, i) => <span className={`is-l${i + 1}`} key={label}><PeopleIcon /><span>{label}<b>{c[i]}</b></span></span>)}
            <span className="inv-total"><GameArt name="diamond" /><span>Total de Recompensas<b>{(view?.rewards ?? 0).toLocaleString("pt-BR")}</b></span></span>
          </div>

          <div className="inv-actions">
            <button className="inv-secondary" onClick={() => setInfo("history")}><ScrollIcon /><span>Histórico</span></button>
            <button className="inv-go" disabled={!view?.link} onClick={share}><ShareIcon /><span>Convidar Amigos</span></button>
            <button className="inv-secondary inv-rewards" onClick={() => setInfo("rewards")}><GiftIcon /><span>Recompensas</span><i /></button>
          </div>
          <p className="inv-note" role="status">{error ?? note}</p>
        </section>

        {level !== null && (
          <div className="tw-modal" role="dialog" onClick={() => setLevel(null)}>
            <div className="tw-modal-card" onClick={(e) => e.stopPropagation()}>
              <h4>Nível {level + 1} — {REFERRAL_LEVELS[level]}%</h4>
              <p className="tw-modal-sub">{LEVEL_TEXT[level]}</p>
              <dl className="tw-modal-rows"><div><dt>Indicados</dt><dd>{c[level]}</dd></div><div><dt>Recompensas confirmadas</dt><dd>0</dd></div></dl>
              <p className="tw-modal-text">As comissões começam a ser pagas quando as regras de cálculo forem ativadas. Seus indicados já estão sendo registrados.</p>
              <button className="tw-modal-close" onClick={() => setLevel(null)}>Fechar</button>
            </div>
          </div>
        )}
        {info && (
          <div className="tw-modal" role="dialog" onClick={() => setInfo(null)}>
            <div className="tw-modal-card" onClick={(e) => e.stopPropagation()}>
              <h4>{info === "history" ? "Histórico de Convites" : "Recompensas"}</h4>
              {info === "history" ? <>
                <p className="tw-modal-sub">Resumo da sua rede de indicações</p>
                <dl className="tw-modal-rows"><div><dt>Convites diretos</dt><dd>{c[0]}</dd></div><div><dt>Nível 2</dt><dd>{c[1]}</dd></div><div><dt>Nível 3</dt><dd>{c[2]}</dd></div></dl>
              </> : <>
                <dl className="tw-modal-rows"><div><dt>Saldo confirmado</dt><dd>{(view?.rewards ?? 0).toLocaleString("pt-BR")}</dd></div><div><dt>Pendente</dt><dd>{view?.pending ?? 0}</dd></div></dl>
                <p className="tw-modal-text">Nenhuma comissão está sendo paga ainda. Os indicados continuam registrados enquanto as regras de recompensa não são ativadas.</p>
              </>}
              <button className="tw-modal-close" onClick={() => setInfo(null)}>Fechar</button>
            </div>
          </div>
        )}
        {mail && <HomePanel id="mail" onClose={() => setMail(false)} startBattle={() => {}} />}
      </main>
    </div>
  );
}
