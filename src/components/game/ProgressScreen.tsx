import { useI18n as useInterfaceLanguage } from "@/i18n";
import { LanguageButton } from "./LanguageSelector";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ALL_HEROES, power, type HeroDef } from "@/game/heroes";
import { currentRarity, RARITY } from "@/game/core/rarity";
import { stageLabel } from "@/game/core/economy";
import { permanentHero, setProfileHero, teamPower, useGame, profileHero } from "@/game/core/store";
import { compact } from "@/lib/format";
import { isHeroEvolved } from "@/game/core/progression";
import { getGuild } from "@/lib/guild.functions";
import { useI18n } from "@/i18n";
import { heroName } from "@/i18n/gameText";
import { GameArt } from "./GameArt";
import { ElementIcon } from "./ElementIcon";
import { HeroStars } from "./HeroStars";
import { rarityVars } from "./RarityBadge";
import { tgInitData } from "./GuildOnline";
import bg from "@/assets/profile/profile-bg.webp.asset.json";
import vipFrame from "@/assets/profile/vip-frame.webp.asset.json";
import grimoire from "@/assets/profile/grimoire.webp.asset.json";
import icXp from "@/assets/profile/ic-xp.webp.asset.json";
import icCrown from "@/assets/profile/ic-crown.webp.asset.json";
import icHelmets from "@/assets/profile/ic-helmets.webp.asset.json";
import icBanner from "@/assets/profile/ic-banner.webp.asset.json";
import icTeam from "@/assets/profile/ic-team.webp.asset.json";
import icStar from "@/assets/profile/ic-star.webp.asset.json";
import icStarburst from "@/assets/profile/ic-starburst.webp.asset.json";
import icCrystal from "@/assets/profile/ic-crystal.webp.asset.json";
import swords from "@/assets/ui/swords.webp.asset.json";

/** Visual tier of the VIP frame; derived only from the player's real VIP level. */
export const vipTier = (vip: number) => (vip <= 0 ? 0 : vip < 5 ? 1 : vip < 10 ? 2 : 3);

const tgUserId = () => (typeof window === "undefined" ? undefined : (window as unknown as { Telegram?: { WebApp?: { initDataUnsafe?: { user?: { id?: number } } } } }).Telegram?.WebApp?.initDataUnsafe?.user?.id);

/** Eases a number from 0 to its value once it changes; respects reduced motion. */
function useCountUp(value: number, ms = 900) {
  const [shown, setShown] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    if (typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setShown(value); return; }
    const start = performance.now(); const a = from.current;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      setShown(Math.round(a + (value - a) * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(step); else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}

function Count({ value, format = String }: { value: number; format?: (n: number) => string }) {
  return <>{format(useCountUp(value))}</>;
}

export function ProgressScreen() {
  const {t:uiT}=useInterfaceLanguage();
  const g = useGame();
  const { t } = useI18n();
  const [picking, setPicking] = useState(false);
  const [vipOpen, setVipOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [guild, setGuild] = useState<string | null | undefined>(undefined);
  const [userId, setUserId] = useState<number | undefined>(undefined);

  useEffect(() => {
    setUserId(tgUserId());
    const init = tgInitData();
    if (!init) { setGuild(null); return; }
    getGuild({ data: { initData: init } }).then((v) => setGuild(v.guild?.name ?? null)).catch(() => setGuild(null));
  }, []);
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(null), 2200); return () => clearTimeout(id); }, [note]);

  const heroes = ALL_HEROES.map((hero) => ({ hero, level: g.heroLevels[hero.id] ?? 1, ascensions: g.ascend[hero.id] ?? 0, starAscensions: g.starAscend[hero.id] ?? 0 }));
  const evolved = heroes.filter((item) => isHeroEvolved(item.level, item.ascensions) || item.starAscensions > 0);
  const ascended = heroes.filter((item) => item.ascensions > 0);
  const completedStages = Math.max(0, g.stage - 1);
  const featured: HeroDef = profileHero();
  const featuredArt = featured.summonAsset ?? featured.battleAsset ?? featured.portraitAsset;
  const tier = vipTier(g.vip);

  const copyId = async () => {
    if (userId === undefined) return;
    try { await navigator.clipboard.writeText(String(userId)); setNote(t("pf.copied")); } catch { setNote(t("pf.copy_fail")); }
  };

  return (
    <div className="reference-viewport">
      <main className="reference-stage pf" aria-label={t("pf.title")}>
        <img className="pf-bg" src={bg.url} alt="" aria-hidden />
        <div className="pf-motes" aria-hidden>{Array.from({ length: 14 }).map((_, i) => <i key={i} style={{ left: `${(i * 37) % 97}%`, animationDelay: `${(i * 0.9) % 9}s`, animationDuration: `${8 + (i % 5)}s` }} />)}</div>

        <div className="pf-scroll">
          <header className="pf-top">
            <Link to="/" className="pf-back" aria-label={t("pf.back")}><GameArt name="back" className="h-full w-full" /></Link>
            <h1 className="pf-title">{t("pf.title")}</h1>
            <Link to="/campaign" className="pf-campaign"><img src={swords.url} alt="" aria-hidden /><span>{t("pf.campaign")}</span></Link>
          </header>

          <div className="pf-language-slot" style={{display:"flex",justifyContent:"flex-end",marginBottom:"8px"}}><LanguageButton /></div>
          <section className="pf-banner pf-in">
            <img key={featured.id} className="pf-hero" src={featuredArt} alt={heroName(featured, t)} />
            <button className={`pf-medal is-t${tier}`} onClick={() => setVipOpen(true)} aria-label={`${t("pf.vip_title")}: VIP ${g.vip}`}>
              <span className="pf-medal-avatar"><img src={featured.portraitAsset} alt="" aria-hidden /></span>
              <img className="pf-medal-frame" src={vipFrame.url} alt="" aria-hidden />
              <span className="pf-medal-vip">{"VIP "+uiT("temple.lv")}{g.vip}</span>
            </button>
            <div className="pf-info">
              <div className="pf-name-row">
                <h2 className="pf-name">{g.playerName}</h2>
                <button className="pf-edit" onClick={() => setPicking(true)} aria-label={t("pf.edit")}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4" /></svg>
                </button>
              </div>
              <p className="pf-line"><img src={icStarburst.url} alt="" aria-hidden /><span>{t("pf.id")}: <b>{userId ?? "—"}</b></span>
                {userId !== undefined && <button className="pf-copy" onClick={copyId} aria-label={t("pf.copy_id")}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></svg></button>}
              </p>
              <p className="pf-line"><img src={icBanner.url} alt="" aria-hidden /><span>{t("pf.guild")}: <b>{guild === undefined ? "…" : guild ?? t("pf.guild_none")}</b></span></p>
              <p className="pf-line"><img src={icXp.url} alt="" aria-hidden /><span>{t("pf.level")}: <b>{g.playerLevel}</b></span></p>
            </div>
          </section>

          <div className="pf-cards pf-in">
            <div className="pf-card is-xp"><img src={icXp.url} alt="" aria-hidden /><span><small>{t("pf.account_level")}</small><b>{uiT("temple.lv")}<Count value={g.playerLevel} /></b></span></div>
            <button className={`pf-card is-vip is-t${tier}`} onClick={() => setVipOpen(true)}><img src={icCrown.url} alt="" aria-hidden /><span><small>VIP</small><b>{uiT("temple.lv")}<Count value={g.vip} /></b></span></button>
            <div className="pf-card is-evo"><img src={icHelmets.url} alt="" aria-hidden /><span><small>{t("pf.evolved")}</small><b><Count value={evolved.length} />/{ALL_HEROES.length}</b></span></div>
          </div>

          <section className="pf-panel pf-journey pf-in">
            <h2 className="pf-plaque">{t("pf.journey")}</h2>
            <div className="pf-stats">
              <Stat icon={swords.url} label={t("pf.stage")}>{stageLabel(g.stage)}</Stat>
              <Stat icon={icBanner.url} label={t("pf.stages_done")}><Count value={completedStages} /></Stat>
              <Stat icon={icTeam.url} label={t("pf.team_power")}><Count value={Math.floor(teamPower())} format={compact} /></Stat>
              <Stat icon={icStar.url} label={t("pf.rarities")}><Count value={ascended.length} /></Stat>
              <Stat icon={icStarburst.url} label={t("pf.star_asc")}><Count value={g.ascensionHistory.length} /></Stat>
              <Stat icon={swords.url} label={t("pf.battles")}><Count value={g.stats.battles} /></Stat>
              <Stat icon={icCrystal.url} label={t("pf.summons")}><Count value={g.stats.summons} /></Stat>
            </div>
          </section>

          <section className="pf-panel pf-evolved pf-in">
            <div className="pf-evo-head"><h2 className="pf-plaque is-left">{t("pf.evolved_heroes")}</h2><Link to="/heroes" className="pf-link">{t("pf.view_collection")} »</Link></div>
            {evolved.length ? (
              <div className="pf-gallery">
                {evolved.map(({ hero, level, ascensions, starAscensions }) => {
                  const rarity = currentRarity(hero.rarity, ascensions);
                  return (
                    <Link key={hero.id} to="/heroes" className="pf-hero-card" style={rarityVars(rarity) as CSSProperties}>
                      <span className="pf-hc-rarity">{RARITY[rarity].label}</span>
                      <ElementIcon element={hero.element} className="pf-hc-el" />
                      <img src={hero.portraitAsset} alt="" aria-hidden />
                      <span className="pf-hc-body">
                        <b>{heroName(hero, t)}</b>
                        <HeroStars baseStars={hero.stars} ascension={starAscensions} className="pf-hc-stars" />
                        <small>{t("pf.lv", { n: level })} · {t("pf.asc")} {ascensions}</small>
                        <small>{t("pf.power")} {compact(power(permanentHero(hero, level)))}</small>
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="pf-empty">
                <img src={grimoire.url} alt="" aria-hidden className="pf-grimoire" />
                <p>{t("pf.empty")}</p>
                <Link to="/heroes" className="pf-gold-btn">⮝ {t("pf.evolve")}</Link>
              </div>
            )}
          </section>
        </div>

        <p className="pf-toast" role="status">{note}</p>

        {picking && (
          <div className="pf-modal" onClick={() => setPicking(false)}>
            <div className="pf-modal-box" onClick={(e) => e.stopPropagation()}>
              <header><h2>{t("pf.pick_title")}</h2><button onClick={() => setPicking(false)} aria-label={t("pf.close")}>✕</button></header>
              <p>{t("pf.pick_hint")}</p>
              <div className="pf-pick-grid">
                {ALL_HEROES.map((hero) => (
                  <button key={hero.id} className={`pf-pick${hero.id === featured.id ? " is-on" : ""}`} style={rarityVars(currentRarity(hero.rarity, g.ascend[hero.id] ?? 0)) as CSSProperties} onClick={() => { setProfileHero(hero.id); setPicking(false); }} aria-pressed={hero.id === featured.id}>
                    <img src={hero.portraitAsset} alt="" aria-hidden /><span>{heroName(hero, t)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {vipOpen && (
          <div className="pf-modal" onClick={() => setVipOpen(false)}>
            <div className="pf-modal-box is-vip" onClick={(e) => e.stopPropagation()}>
              <header><h2>{t("pf.vip_title")}</h2><button onClick={() => setVipOpen(false)} aria-label={t("pf.close")}>✕</button></header>
              <div className={`pf-medal is-big is-t${tier}`}>
                <span className="pf-medal-avatar"><img src={featured.portraitAsset} alt="" aria-hidden /></span>
                <img className="pf-medal-frame" src={vipFrame.url} alt="" aria-hidden />
                <span className="pf-medal-vip">{"VIP "+uiT("temple.lv")}{g.vip}</span>
              </div>
              <p className="pf-vip-current">{t("pf.vip_current", { n: g.vip })}</p>
              <p>{t("pf.vip_note")}</p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function Stat({ icon, label, children }: { icon: string; label: string; children: ReactNode }) {
  return <div className="pf-stat"><img src={icon} alt="" aria-hidden /><span><small>{label}</small><b>{children}</b></span></div>;
}
