import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import scene from "@/assets/arena/arena-coliseum.webp.asset.json";
import leagueEmblem from "@/assets/arena/league-crystal.png.asset.json";
import { challengeArena, getArena, saveArenaDefense } from "@/lib/arena.functions";
import { writeCloudSave } from "@/lib/cloudsave.functions";
import { getGame, replaceGame, teamPower, useGame } from "@/game/core/store";
import { loadFormation } from "@/game/heroes/formation";
import { arenaLeague, arenaSeason, type ArenaBattlePayload, type ArenaPlayer, type ArenaView } from "@/game/core/arena";
import { compact } from "@/lib/format";
import { tgInitData } from "./GuildOnline";
import { GameArt, type GameArtName } from "./GameArt";
import { BattleFormationModal } from "./BattleFormationModal";
import { BattleView, type BattleSetup } from "./BattleView";
import { ArenaAvatar, ArenaModal, PlayerStats, type ArenaPanel } from "./ArenaPanels";

const ACTIONS: { id: ArenaPanel; name: string; art: GameArtName }[] = [
  { id: "ranking", name: "Ranking", art: "campaign" },
  { id: "rewards", name: "Recompensas", art: "chest" },
  { id: "history", name: "Histórico", art: "oracle" },
  { id: "defense", name: "Defesa", art: "formation" },
  { id: "shop", name: "Loja da Arena", art: "gold" },
];

type ActiveFight = { setup: BattleSetup; payload: ArenaBattlePayload; view: ArenaView; opponentName: string };

export function ArenaScreen() {
  const g = useGame();
  const [view, setView] = useState<ArenaView | null>(null);
  const [online, setOnline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [panel, setPanel] = useState<ArenaPanel | null>(null);
  const [pending, setPending] = useState<ArenaPlayer | null>(null);
  const [fight, setFight] = useState<ActiveFight | null>(null);
  const [localPower, setLocalPower] = useState(0);
  const [countdown, setCountdown] = useState("");

  const fallback = useMemo<ArenaView>(() => ({
    me: { id: 0, name: g.playerName, rating: g.arenaPoints, rank: 0, wins: 0, losses: 0, defensePower: localPower, avatarHero: "", defense: [] },
    opponents: [], ranking: [], history: [], season: arenaSeason(new Date()),
  }), [g.playerName, g.arenaPoints, localPower]);
  const current = view ?? fallback;

  const load = useCallback(async () => {
    const initData = tgInitData();
    if (!initData) { setOnline(false); setLoading(false); return; }
    setOnline(true); setLoading(true); setError(null);
    try {
      const defenseIds = loadFormation().filter((id): id is string => !!id);
      setView(await getArena({ data: { initData, defenseIds } }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível carregar a Arena");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    let active = true;
    let attempts = 0;
    const tryLoad = () => {
      if (!active) return;
      if (tgInitData() || ++attempts > 16) void load();
    };
    const timer = setInterval(tryLoad, 150);
    tryLoad();
    return () => { active = false; clearInterval(timer); };
  }, [load]);

  useEffect(() => { setLocalPower(teamPower()); }, [g]);
  useEffect(() => {
    const update = () => {
      const ms = new Date(current.season.endsAt).getTime() - Date.now();
      const days = Math.max(0, Math.floor(ms / 86_400_000));
      const hours = Math.max(0, Math.floor((ms % 86_400_000) / 3_600_000));
      setCountdown(`${days}d ${hours}h`);
    };
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, [current.season.endsAt]);

  const syncProgress = async () => {
    const initData = tgInitData();
    if (!initData) throw new Error("Abra o jogo pelo Telegram para disputar a Arena online");
    await writeCloudSave({ data: { initData, data: JSON.stringify({ ...getGame(), formation: loadFormation() }) } });
    return initData;
  };

  const saveDefense = async (teamIds: string[]) => {
    setBusy(true); setError(null);
    try {
      const initData = await syncProgress();
      const next = await saveArenaDefense({ data: { initData, teamIds } });
      setView(next); setPanel(null); setNote("Defesa salva. Ela já pode ser desafiada por outros jogadores.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível salvar a defesa"); }
    finally { setBusy(false); }
  };

  const challenge = async () => {
    if (!pending) return;
    setBusy(true); setError(null);
    try {
      const initData = await syncProgress();
      const ids = loadFormation().filter((id): id is string => !!id);
      if (!ids.length) throw new Error("Escolha pelo menos um herói");
      const response = await challengeArena({ data: {
        initData,
        opponentId: pending.id,
        teamIds: ids,
        requestId: globalThis.crypto.randomUUID(),
      } });
      replaceGame(response.save);
      const payload = response.battle;
      setFight({
        payload,
        view: response.view,
        opponentName: pending.name,
        setup: {
          allies: payload.allies,
          enemies: payload.enemies,
          enemyScale: 1,
          seed: payload.seed,
          result: payload.result,
          title: `Arena · ${pending.name}`,
          sceneUrl: scene.url,
        },
      });
      setPending(null);
      window.__lovableEvents?.track?.("project.arena_battle", { opponent_id: pending.id, result: payload.win ? "win" : "loss", rating_delta: payload.ratingDelta });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível iniciar a batalha"); }
    finally { setBusy(false); }
  };

  const finishBattle = () => {
    if (!fight) return;
    setView(fight.view);
    setNote(fight.payload.win
      ? `Vitória contra ${fight.opponentName}! +${fight.payload.ratingDelta} pontos e ${fight.payload.gold.toLocaleString("pt-BR")} de ouro.`
      : `Derrota contra ${fight.opponentName}. ${fight.payload.ratingDelta} pontos e ${fight.payload.gold.toLocaleString("pt-BR")} de ouro.`);
    setFight(null);
  };

  return (
    <div className="reference-viewport">
      <img src={scene.url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl" />
      <main className="reference-stage arn" aria-label="Arena PvP">
        <img src={scene.url} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        <div className="arn-light" aria-hidden />
        <header className="tw-top arn-top">
          <Link to="/" className="tw-round tw-art-button" aria-label="Voltar"><GameArt name="back" /></Link>
          <img src={leagueEmblem.url} alt="" className="arn-title-emblem" />
          <h1>Arena PvP</h1>
          <button className="tw-round is-small tw-art-button" aria-label="Ajuda" onClick={() => setPanel("help")}><GameArt name="help" /></button>
        </header>
        <div className="tw-res arn-resources">
          <span><GameArt name="gold" />{g.gold.toLocaleString("pt-BR")}<b>+</b></span>
          <span><GameArt name="diamond" />{g.diamonds.toLocaleString("pt-BR")}<b>+</b></span>
          <Link to="/" className="tw-round" aria-label="Home"><GameArt name="home" /></Link>
        </div>
        <div className="arn-season"><b>{current.season.name}</b><span>Termina em {countdown || "—"}</span></div>

        <nav className="arn-side" aria-label="Menu da Arena">
          <button className="is-active" onClick={() => { setPanel(null); setNote(null); }}><GameArt name="swords" /><span>Arena PvP</span></button>
          <button onClick={() => setPanel("ranking")}><GameArt name="campaign" /><span>Classificação</span></button>
          <button onClick={() => setPanel("defense")}><GameArt name="formation" /><span>Minha Defesa</span></button>
        </nav>

        <section className="arn-opponents" aria-label="Adversários disponíveis">
          <img src={leagueEmblem.url} alt="Emblema da liga" className="arn-league-art" />
          <div className="arn-opponent-grid">
            {Array.from({ length: 3 }, (_, index) => {
              const opponent = current.opponents[index];
              return opponent ? (
                <article className="arn-opponent" key={opponent.id}>
                  <span className="arn-rank">#{opponent.rank || "—"}</span>
                  <ArenaAvatar heroId={opponent.avatarHero} name={opponent.name} />
                  <h2>{opponent.name}</h2>
                  <p>{arenaLeague(opponent.rating)} · {opponent.rating.toLocaleString("pt-BR")} pts</p>
                  <div className="arn-defense-team">{opponent.defense.slice(0, 5).map((hero) => <img key={hero.id} src={hero.portraitAsset} alt={hero.name} />)}</div>
                  <strong><GameArt name="swords" />{compact(opponent.defensePower)}</strong>
                  <button disabled={busy || !online} onClick={() => { setError(null); setPending(opponent); }}>Desafiar</button>
                </article>
              ) : (
                <article className="arn-opponent is-empty" key={`empty-${index}`}>
                  <GameArt name="heroes" />
                  <h2>Aguardando jogador</h2>
                  <p>Uma defesa real aparecerá aqui.</p>
                </article>
              );
            })}
          </div>
          {!online && !loading && <p className="arn-online-note">Abra pelo Telegram para encontrar jogadores reais e disputar o ranking.</p>}
          {loading && <p className="arn-online-note">Buscando defesas reais…</p>}
        </section>

        <aside className="arn-player" aria-label="Seu desempenho na Arena">
          <div className="arn-player-head"><ArenaAvatar heroId={current.me.avatarHero} name={current.me.name} /><div><h2>{current.me.name}</h2><p>{online ? "Jogador online" : "Perfil local"}</p></div></div>
          <PlayerStats view={current} />
          <button className="arn-refresh" disabled={busy || loading || !online} onClick={() => void load()}>Atualizar adversários</button>
        </aside>

        <nav className="arn-actions" aria-label="Recursos da Arena">
          {ACTIONS.map((action) => <button key={action.id} onClick={() => { setError(null); setPanel(action.id); }}><GameArt name={action.art} /><span>{action.name}</span></button>)}
        </nav>
        {(note || error) && <button className={`arn-note${error ? " is-error" : ""}`} onClick={() => { setNote(null); setError(null); }}>{error ?? note}<span>Fechar</span></button>}
        {busy && <div className="arn-busy" role="status">Validando batalha no servidor…</div>}

        {pending && <BattleFormationModal onClose={() => setPending(null)} onFight={() => void challenge()} />}
        {panel && <ArenaModal panel={panel} view={view} online={online} busy={busy} error={error} onClose={() => setPanel(null)} onSaveDefense={(ids) => void saveDefense(ids)} />}
        {fight && <BattleView setup={fight.setup} onEnd={finishBattle} />}
      </main>
    </div>
  );
}
