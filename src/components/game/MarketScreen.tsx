import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { actions, replaceGame, useGame } from "@/game/core/store";
import { MARKET_OFFERS, canBuyMarketOffer, marketTotal, type MarketOffer } from "@/game/core/market";
import { purchaseMarketOfferCloud } from "@/lib/market.functions";
import { compact } from "@/lib/format";
import { useHydrated } from "@/lib/useHydrated";
import { GameArt } from "./GameArt";
import marketArt from "@/assets/market/marketplace.webp.asset.json";

const CATEGORIES = [["todos", "Todos"], ["herois", "Heróis"], ["equipamentos", "Equipamentos"], ["materiais", "Materiais"], ["outros", "Outros"]] as const;
const TABS = [["buy", "Comprar"], ["sell", "Vender"], ["auction", "Leilão"], ["trade", "Troca"], ["points", "Loja de Pontos"]] as const;
type Tab = (typeof TABS)[number][0];
const fmt = (n: number) => n.toLocaleString("pt-BR");

export function MarketScreen() {
  const g = useGame();
  const cloudPurchase = useServerFn(purchaseMarketOfferCloud);
  const [tab, setTab] = useState<Tab>("buy");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number][0]>("todos");
  const [selected, setSelected] = useState<MarketOffer | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [quantityText, setQuantityText] = useState("1");
  const [note, setNote] = useState("");
  const [guide, setGuide] = useState(false);
  const [busy, setBusy] = useState(false);
  const requestId = useRef("");
  const hydrated = useHydrated();
  if (!hydrated) return <div className="reference-viewport" aria-label="Carregando Mercado" />;
  const offers = category === "todos" ? MARKET_OFFERS : MARKET_OFFERS.filter((offer) => offer.category === category);

  const selectOffer = (offer: MarketOffer) => {
    setSelected(offer); setQuantity(1); setQuantityText("1"); setNote(""); requestId.current = "";
  };
  const changeQuantity = (value: number) => {
    const safe = Math.max(1, Math.min(99, Math.trunc(value) || 1));
    setQuantity(safe); setQuantityText(String(safe)); requestId.current = "";
  };
  const buy = async () => {
    if (!selected || busy || !canBuyMarketOffer(selected, quantity, g.diamonds)) return;
    setBusy(true); setNote("");
    if (!requestId.current) requestId.current = globalThis.crypto.randomUUID();
    try {
      const initData = window.Telegram?.WebApp?.initData;
      if (initData) {
        const result = await cloudPurchase({ data: { initData, offerId: selected.id, quantity, requestId: requestId.current } });
        replaceGame(JSON.parse(result.data) as Record<string, unknown>);
      } else {
        const give = { gold: selected.gold * quantity, energy: selected.energy * quantity };
        if (!actions.buy(marketTotal(selected, quantity), give)) throw new Error("Diamantes insuficientes");
      }
      window.__lovableEvents?.track?.("project.market_purchase", { offer_id: selected.id, quantity, diamonds: marketTotal(selected, quantity) });
      setNote(`Compra concluída: ${quantity}× ${selected.name}.`);
      setSelected(null);
    } catch (error) {
      setNote(error instanceof Error ? error.message : "A compra não pôde ser concluída.");
    } finally { setBusy(false); }
  };

  return (
    <div className="reference-viewport">
      <img src={marketArt.url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" />
      <main className="reference-stage market-stage" aria-label="Mercado Real">
        <img src={marketArt.url} alt="Mercado medieval mágico" className="absolute inset-0 h-full w-full object-cover" />
        <div className="market-ambience" aria-hidden />
        <header className="market-header">
          <Link to="/" className="tw-art-button" aria-label="Voltar"><GameArt name="back" /></Link>
          <h1>Mercado</h1>
          <button className="tw-art-button is-small" aria-label="Ajuda do Mercado" onClick={() => setGuide(true)}><GameArt name="help" /></button>
          <div className="market-resources">
            <span><GameArt name="gold" />{compact(g.gold)}</span>
            <span><GameArt name="diamond" />{compact(g.diamonds)}</span>
            <span><GameArt name="energy" />{g.energy}</span>
          </div>
          <Link to="/" className="market-home" aria-label="Início"><GameArt name="home" /></Link>
        </header>

        <nav className="market-tabs" aria-label="Seções do Mercado">
          {TABS.map(([id, label]) => <button key={id} className={tab === id ? "is-active" : ""} onClick={() => { setTab(id); setNote(""); }}>{label}</button>)}
        </nav>

        {tab === "buy" ? <>
          <section className="market-catalog" aria-label="Catálogo do Mercado">
            <div className="market-categories">{CATEGORIES.map(([id, label]) => <button key={id} className={category === id ? "is-active" : ""} onClick={() => setCategory(id)}>{label}</button>)}</div>
            <div className="market-grid">
              {offers.map((offer) => <button className="market-item" key={offer.id} onClick={() => selectOffer(offer)}>
                <span className="market-item-art"><GameArt name={offer.gold ? "gold" : "energy"} /></span>
                <strong>{offer.name}</strong>
                <small>{offer.gold ? `× ${fmt(offer.gold)}` : `× ${offer.energy}`}</small>
                <span className="market-price"><GameArt name="diamond" />{fmt(offer.diamonds)}</span>
                <em>Disponível</em>
              </button>)}
              {!offers.length && <p className="market-empty">Nenhum item com preço aprovado nesta categoria.</p>}
            </div>
          </section>
          <aside className="market-feature">
            <h2>Destaque do Mercado</h2>
            <GameArt name="gold" />
            <h3>Tesouro Real</h3><p>1.200.000 de ouro</p>
            <span>Preço regular · sem desconto</span>
            <button onClick={() => selectOffer(MARKET_OFFERS[1]!)}><GameArt name="diamond" />1.000 · COMPRAR</button>
          </aside>
        </> : <MarketInactive tab={tab} />}

        {note && <p className="market-note" role="status">{note}</p>}
        {selected && <div className="market-modal-backdrop" onClick={() => !busy && setSelected(null)}>
          <section className="market-modal" role="dialog" aria-modal="true" aria-label={`Comprar ${selected.name}`} onClick={(event) => event.stopPropagation()}>
            <GameArt name={selected.gold ? "gold" : "energy"} />
            <h2>{selected.name}</h2><p>{selected.description}</p>
            <div className="market-quantity"><button onClick={() => changeQuantity(quantity - 1)} disabled={quantity <= 1 || busy}>−</button><label>Quantidade<input aria-label="Quantidade desejada" inputMode="numeric" value={quantityText} disabled={busy} onChange={(e) => { setQuantityText(e.target.value); const n = Number(e.target.value); if (Number.isInteger(n) && n >= 1 && n <= 99) { setQuantity(n); requestId.current = ""; } }} onBlur={() => changeQuantity(Number(quantityText))} /></label><button onClick={() => changeQuantity(quantity + 1)} disabled={quantity >= 99 || busy}>+</button></div>
            <p className="market-total">Total: <GameArt name="diamond" />{fmt(marketTotal(selected, quantity))}</p>
            <button className="market-confirm" disabled={busy || !canBuyMarketOffer(selected, quantity, g.diamonds)} onClick={() => void buy()}>{busy ? "CONFIRMANDO…" : g.diamonds < marketTotal(selected, quantity) ? "DIAMANTES INSUFICIENTES" : "CONFIRMAR COMPRA"}</button>
          </section>
        </div>}
        {guide && <div className="market-modal-backdrop" onClick={() => setGuide(false)}><section className="market-modal market-guide" role="dialog" aria-modal="true" aria-label="Como funciona o Mercado" onClick={(e) => e.stopPropagation()}><h2>Como funciona</h2><p>O Mercado usa somente os preços que já existiam no jogo. No Telegram, o saldo e a entrega são confirmados no servidor antes de atualizar seu progresso.</p><p>Venda, Leilão, Troca e Loja de Pontos serão liberados somente quando suas regras econômicas forem definidas.</p><button className="market-confirm" onClick={() => setGuide(false)}>ENTENDI</button></section></div>}
      </main>
    </div>
  );
}

function MarketInactive({ tab }: { tab: Exclude<Tab, "buy"> }) {
  const copy = {
    sell: ["Venda do inventário", "Os preços de venda e as taxas ainda não foram definidos. Nenhum item pode ser vendido até essa regra ser aprovada."],
    auction: ["Casa de Leilões", "Ainda não existem regras de taxas, duração ou lances. Nenhum anúncio fictício é exibido."],
    trade: ["Troca entre jogadores", "A negociação será ativada quando os itens elegíveis e as regras de confirmação forem aprovados."],
    points: ["Loja de Pontos", "Não existe uma moeda de pontos do Mercado aprovada. Pontos de Arena e Guilda não serão convertidos."],
  }[tab];
  return <section className="market-inactive"><GameArt name={tab === "points" ? "formation" : "chest"} /><h2>{copy[0]}</h2><p>{copy[1]}</p><button disabled>INDISPONÍVEL</button></section>;
}
