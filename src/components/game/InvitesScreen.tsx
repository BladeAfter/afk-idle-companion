import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { getReferrals, REFERRAL_LEVELS, type ReferralView } from "@/lib/referral.functions";
import { tgInitData } from "./GuildOnline";
import { GameArt } from "./GameArt";
import { HomePanel } from "./HomePanels";
import scene from "@/assets/invites/invites-scene.webp";
import houseIcon from "@/assets/invites/invites-icon.webp";

const LEVEL_TEXT = ["Indicações diretas (seus amigos)", "Amigos dos seus indicados", "Amigos do 2º nível"];
const SHARE_TEXT = "Junte-se à nossa aventura! Colecione heróis, participe de batalhas e fortaleça sua equipe. Use meu convite para começar!";

export function InvitesScreen() {
  const fetchView = useServerFn(getReferrals);
  const [view, setView] = useState<ReferralView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [mail, setMail] = useState(false);
  const [level, setLevel] = useState<number | null>(null);

  useEffect(() => {
    const init = tgInitData();
    if (!init) { setError("Abra o jogo pelo Telegram para ver seu código de convite."); return; }
    fetchView({ data: { initData: init } }).then(setView).catch(() => setError("Não foi possível carregar seus convites."));
  }, [fetchView]);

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
        <div className="inv-sparks" aria-hidden>{Array.from({ length: 12 }).map((_, i) => <i key={i} style={{ left: `${6 + ((i * 23) % 30)}%`, animationDelay: `${(i * 0.7) % 6}s` }} />)}</div>
        <Link to="/" className="inv-back" aria-label="Voltar"><GameArt name="back" /></Link>
        <button className="inv-mail" onClick={() => setMail(true)}><GameArt name="oracle" /><span>Correio</span></button>
        <div className="inv-plaque"><img src={houseIcon} alt="" /><span>CONVITES</span></div>

        <section className="inv-panel">
          <header className="inv-title"><img src={houseIcon} alt="" /><h1>Convites de Amigos</h1>
            <button className="inv-help" aria-label="Ajuda" onClick={() => setNote("Compartilhe seu link. Quem entrar por ele vira sua indicação de nível 1; os amigos dele são nível 2 e os amigos desses, nível 3.")}>?</button>
          </header>
          <p className="inv-sub">Convide amigos, expanda a comunidade e ganhe recompensas em 3 níveis de indicação!</p>

          <div className="inv-codes">
            <div><b>Seu Código de Convite</b>
              <button className="inv-code" disabled={!view} onClick={() => view && copy(view.code, "Código")}><span>{view?.code ?? "······"}</span><i aria-label="Copiar código">⧉</i></button>
            </div>
            <div><b>Seu Link de Convite</b>
              <button className="inv-link" disabled={!view?.link} onClick={() => view?.link && copy(view.link, "Link")}><span>{view?.link ? view.link.replace("https://", "") : "—"}</span><i aria-label="Copiar link">⧉</i></button>
              {view?.bot && <small>Bot Oficial: @{view.bot}</small>}
            </div>
          </div>

          <h2 className="inv-section">Comissão por Indicação</h2>
          <div className="inv-levels">
            {REFERRAL_LEVELS.map((pct, i) => (
              <button key={pct} className={`inv-level is-l${i + 1}`} onClick={() => setLevel(i)}>
                <b>Nível {i + 1}</b><strong>{pct}%</strong><span>{LEVEL_TEXT[i]}</span>
              </button>
            ))}
          </div>

          <div className="inv-stats">
            <span>Convites Diretos<b>{c[0]}</b></span><span>Nível 2<b>{c[1]}</b></span><span>Nível 3<b>{c[2]}</b></span>
            <span>Total de Recompensas<b><GameArt name="diamond" />{view?.rewards ?? 0}</b></span>
          </div>

          <button className="inv-go" disabled={!view?.link} onClick={share}>Convidar Amigos</button>
          {(note || error) && <p className="inv-note">{error ?? note}</p>}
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
        {mail && <HomePanel id="mail" onClose={() => setMail(false)} startBattle={() => {}} />}
      </main>
    </div>
  );
}
