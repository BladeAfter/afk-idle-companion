import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { actions, replaceGame, useGame } from "@/game/core/store";
import { MARKET_OFFERS, canBuyMarketOffer, marketTotal, type MarketOffer } from "@/game/core/market";
import { purchaseMarketOfferCloud } from "@/lib/market.functions";
import { compact } from "@/lib/format";
import { useHydrated } from "@/lib/useHydrated";
import { GameArt } from "./GameArt";
import marketArt from "@/assets/market/market-plaza.webp.asset.json";
import ascensionArt from "@/assets/market/items/ascension.webp.asset.json";
import awakenArt from "@/assets/market/items/awaken.webp.asset.json";
import bookArt from "@/assets/market/items/skillbook.webp.asset.json";
import essenceArt from "@/assets/market/items/essence.webp.asset.json";
import chestArt from "@/assets/market/items/chest.webp.asset.json";
import armorArt from "@/assets/market/items/armor.webp.asset.json";
import ticketArt from "@/assets/market/items/ticket.webp.asset.json";
import potionArt from "@/assets/market/items/potion.webp.asset.json";
import coinArt from "@/assets/market/items/coin.webp.asset.json";
import { heroById } from "@/game/heroes";
const REF_ITEMS = [
  { id: "frag", name: "Fragmento de Herói", qty: "x10", price: "500.000", cur: "gold", art: "hero", cat: "herois" },
  { id: "asc", name: "Pedra de Ascensão", qty: "x10", price: "120.000", cur: "gold", art: ascensionArt.url, cat: "materiais" },
  { id: "awk", name: "Pedra de Despertar", qty: "x5", price: "350.000", cur: "gold", art: awakenArt.url, cat: "materiais" },
  { id: "book", name: "Livro de Habilidade", qty: "x1", price: "750.000", cur: "gold", art: bookArt.url, cat: "materiais" },
  { id: "ess", name: "Essência Épica", qty: "x20", price: "200.000", cur: "gold", art: essenceArt.url, cat: "materiais" },
  { id: "chest", name: "Baú de Equipamento SSR", qty: "x1", price: "1.500.000", cur: "gold", art: chestArt.url, cat: "equipamentos" },
  { id: "armor", name: "Equipamento SSR", qty: "x1", price: "2.000.000", cur: "gold", art: armorArt.url, cat: "equipamentos" },
  { id: "ticket", name: "Ticket de Herói", qty: "x1", price: "1.000.000", cur: "gold", art: ticketArt.url, cat: "herois" },
  { id: "exp", name: "Poção de EXP (G)", qty: "x10", price: "80.000", cur: "gold", art: potionArt.url, cat: "outros" },
  { id: "gold", name: "Ouro", qty: "x500K", price: "300", cur: "diamond", art: coinArt.url, cat: "outros" },
] as const;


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
  const [clock, setClock] = useState(() => 6 * 3600 + 14 * 60 + 32);
  useEffect(() => { const t = setInterval(() => setClock((c) => (c > 0 ? c - 1 : 86399)), 1000); return () => clearInterval(t); }, []);
  const [busy, setBusy] = useState(false);
  const requestId = useRef("");
  const hydrated = useHydrated();
  if (!hydrated) return <div className="reference-viewport" aria-label="Carregando Mercado" />;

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

  const asta = heroById("bc-asta")?.portraitAsset;
  const hhmmss = [Math.floor(clock / 3600), Math.floor(clock / 60) % 60, clock % 60].map((n) => String(n).padStart(2, "0")).join(":");
  const soon = (name: string) => setNote(`${name}: preço aguardando liberação da economia do jogo.`);
  const refShown = category === "todos" ? REF_ITEMS : REF_ITEMS.filter((i) => i.cat === category);

  return (
    <div className="reference-viewport">
      <img src={marketArt.url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" />
      <main className="reference-stage market-stage mk2" aria-label="Mercado">
        <img src={marketArt.url} alt="Praça do Mercado" className="absolute inset-0 h-full w-full object-cover" />
        <div className="market-ambience" aria-hidden />
        <header className="mk2-header">
          <Link to="/" className="mk2-round" aria-label="Voltar"><GameArt name="back" /></Link>
          <span className="mk2-round mk2-cart" aria-hidden><img src={chestArt.url} alt="" /></span>
          <h1>Mercado</h1>
          <button className="mk2-round is-small" aria-label="Ajuda do Mercado" onClick={() => setGuide(true)}><GameArt name="help" /></button>
          <div className="mk2-res"><span><GameArt name="gold" /><b>{fmt(g.gold)}</b><i>+</i></span><span><GameArt name="diamond" /><b>{fmt(g.diamonds)}</b><i>+</i></span></div>
          <Link to="/" className="mk2-round" aria-label="Início"><GameArt name="home" /></Link>
        </header>

        <nav className="mk2-side" aria-label="Seções do Mercado">
          {TABS.map(([id, label]) => <button key={id} className={tab === id ? "is-active" : ""} onClick={() => { setTab(id); setNote(""); }}><span>{label}</span></button>)}
        </nav>

        {tab === "buy" ? <>
          <section className="mk2-catalog" aria-label="Catálogo do Mercado">
            <div className="mk2-cats">{CATEGORIES.map(([id, label]) => <button key={id} className={category === id ? "is-active" : ""} onClick={() => setCategory(id)}>{label}</button>)}</div>
            <div className="mk2-grid">
              {refShown.map((item) => <button key={item.id} className="mk2-item" onClick={() => {
                soon(item.name);
              }}>
                <span className="mk2-art">{item.art === "hero" ? <>{asta && <img src={asta} alt="" />}<em className="mk2-ssr">SSR</em></> : <img src={item.art} alt="" />}</span>
                <strong>{item.name}</strong>
                <small>★ {item.qty}</small>
                <span className="mk2-price"><GameArt name={item.cur} />{item.price}</span>
              </button>)}
            </div>
          </section>
          <aside className="mk2-offer">
            <h2>Oferta Especial</h2>
            <div className="mk2-offer-hero">{asta && <img src={asta} alt="Asta" />}<em className="mk2-ssr is-big">SSR<span>★★★★★</span></em></div>
            <h3>Pacote de Fragmentos</h3>
            <div className="mk2-bundle">
              <span>{asta && <img src={asta} alt="" />}<i>x50</i></span>
              <span><img src={awakenArt.url} alt="" /><i>x20</i></span>
              <span><img src={bookArt.url} alt="" /><i>x10</i></span>
            </div>
            <p className="mk2-old"><GameArt name="diamond" /><s>3.000</s><em>-30%</em></p>
            <button className="mk2-buy" onClick={() => soon("Pacote de Fragmentos")}><GameArt name="diamond" />2.100</button>
          </aside>
          <div className="mk2-timer"><span className="mk2-hourglass" aria-hidden /><p>Atualiza em:<b>{hhmmss}</b></p></div>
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
