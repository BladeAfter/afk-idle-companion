import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDownWideNarrow, ArrowUpDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGame } from "@/game/core/store";
import { HERO_POTIONS } from "@/game/core/heroPotions";
import { HERO_POTION_ART } from "./HeroPotionArt";
import { PotionUseDialog } from "./PotionUseDialog";
import "./potion-shop.css";
import { heroById } from "@/game/heroes";
import { gearArt, gearById } from "@/game/equipment/catalog";
import { RARITY, currentRarity } from "@/game/core/rarity";
import { HeroArtFrame } from "./HeroInsignia";
import { inventoryItems, organizeInventory, INVENTORY_CATEGORIES, type InventoryItem, type InventoryCategory } from "@/game/core/inventory";
import { useI18n } from "@/i18n";
import { gearName } from "@/i18n/gameText";
import { useGraphics } from "@/lib/graphics";
import { sceneUrl } from "@/lib/responsiveAssets";
import { playUiClick } from "@/lib/audio";
import { GameArt, type GameArtName } from "./GameArt";
import fragment from "@/assets/market/items/fragment.webp.asset.json";
import energy from "@/assets/ui/energy.webp.asset.json";
import exp from "@/assets/ui/exp.webp.asset.json";
import { PROMO_MATERIAL_ART } from "./PromoPack";
import "./inventory.css";

const RESOURCE_ART: Record<string, string> = { energy: energy.url, exp: HERO_POTION_ART.basic };
const RESOURCE_KEYS: Record<string, string> = { energy: "ui.energy", exp: "ui.hero_exp" };
const CATEGORY_ART: Record<InventoryCategory, GameArtName> = { all: "home", resources: "exp", consumables: "energy", fragments: "heroes", special: "amulet", chests: "chest" };
const PAGE_SIZE = 9;
function itemArt(item: InventoryItem) {
  if (item.kind === "potion") { const potion = HERO_POTIONS.find(p => p.id === item.sourceId); return potion ? HERO_POTION_ART[potion.id] : exp.url; }
  if (item.kind === "material") return PROMO_MATERIAL_ART[item.sourceId] ?? fragment.url;
  if (item.kind === "resource") return RESOURCE_ART[item.sourceId] ?? fragment.url;
  if (item.kind === "fragment") { const h = heroById(item.sourceId); return h?.portrait_image ?? h?.portraitAsset ?? fragment.url; }
  const gear = gearById(item.sourceId);
  return (gear && gearArt(gear)) || fragment.url;
}

export function InventoryScreen() {
  const g = useGame();
  const { t, n } = useI18n();
  const { caps } = useGraphics();
  const bgUrl = sceneUrl("inventory-vault", caps);
  const [category, setCategory] = useState<InventoryCategory>("all");
  const [sort, setSort] = useState<"rarity" | "quantity">("quantity");
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState("energy");
  const [potionDialog, setPotionDialog] = useState<"closed" | "all" | typeof HERO_POTIONS[number]["id"]>("closed");
  const [newItems, setNewItems] = useState<Set<string>>(new Set());
  const previous = useRef<Map<string, number> | null>(null);
  const items = inventoryItems(g);
  const signature = JSON.stringify(items.map(i => [i.id, i.quantity]));
  useEffect(() => {
    const quantities = new Map<string, number>(JSON.parse(signature));
    const prior = previous.current;
    if (prior) {
      const increased = [...quantities].filter(([id, quantity]) => quantity > (prior.get(id) ?? 0)).map(([id]) => id);
      if (increased.length) setNewItems(current => new Set([...current, ...increased]));
    }
    previous.current = quantities;
  }, [signature]);
  const list = organizeInventory(items, category, sort);
  const total = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const currentPage = Math.min(page, total - 1);
  const visible = list.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const selected = list.find(i => i.id === selectedId) ?? list[0];
  const name = (item: InventoryItem) => {
    if (item.kind === "potion") return t(`potion.${item.sourceId}`);
    if (item.kind === "material") return t(`promo.${item.sourceId}`);
    if (item.kind === "resource") return t(RESOURCE_KEYS[item.sourceId] ?? "inventory.resource");
    if (item.kind === "fragment") return t("inventory.fragment_name", { hero: heroById(item.sourceId)?.name ?? item.sourceId });
    const gear = gearById(item.sourceId);
    return gear ? gearName(gear, t) : item.sourceId;
  };
  const choose = (item: InventoryItem) => {
    playUiClick();
    setSelectedId(item.id);
    setNewItems(current => { const next = new Set(current); next.delete(item.id); return next; });
  };
  const action = (item: InventoryItem) => {
    if (item.kind === "potion") {
      const potion = HERO_POTIONS.find(p => p.id === item.sourceId);
      if (!potion) return null;
      return <div className="potion-use-actions"><Button variant="ghost" onClick={() => setPotionDialog(potion.id)}>{t("potion.consume")}</Button><Button variant="ghost" onClick={() => setPotionDialog("all")}>{t("potion.all_types")}</Button></div>;
    }
    if (item.kind === "material") return null;
    const label = item.kind === "fragment" ? "view_temple" : item.kind === "gear" ? "view_arsenal" : ({ energy: "view_campaign", exp: "view_heroes" } as Record<string, string>)[item.sourceId];
    if (item.kind === "fragment") {
      const hero = heroById(item.sourceId);
      return hero ? <Button asChild className="inv-action"><Link to="/ascension/$heroId" params={{ heroId: hero.id }}>{t("inventory.view_temple")}</Link></Button> : <Button asChild className="inv-action"><Link to="/temple">{t("inventory.view_temple")}</Link></Button>;
    }
    const to = item.kind === "gear" ? "/arsenal" : item.sourceId === "energy" ? "/campaign" : "/heroes";
    return <Button asChild className="inv-action"><Link to={to}>{t(`inventory.${label}`)}</Link></Button>;
  };
  const categoryCount = (cat: InventoryCategory) => (cat === "all" ? items.length : items.filter(i => i.category === cat).length);
  const fragmentHero = (item: InventoryItem) => item.kind === "fragment" ? heroById(item.sourceId) : undefined;
  const shownRarity = (item: InventoryItem) => { const hero = fragmentHero(item); return hero ? currentRarity(hero.rarity, g.ascend[hero.id] ?? 0) : item.rarity; };
  const art = (item: InventoryItem) => { const hero = fragmentHero(item); return hero ? <HeroArtFrame hero={hero} /> : <img src={itemArt(item)} alt={name(item)} loading="lazy" decoding="async" draggable={false} />; };
  return <div className="reference-viewport inv-viewport">
    {caps.animatedBackgrounds && <img src={bgUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" />}
    <main className="reference-stage inv-stage" aria-label={t("inventory.title")}>
      <img className="inv-scenery" src={bgUrl} alt="" aria-hidden />
      <div className="inv-layout">
        <header className="inv-header">
          <span className="inv-emblem-wrap" aria-hidden><GameArt name="chest" className="inv-emblem" /></span>
          <h1>{t("inventory.title")}</h1>
          <Button asChild variant="ghost" size="icon" className="inv-close" title={t("common.close")}><Link to="/" aria-label={t("common.close")}><X /></Link></Button>
        </header>
        <nav className="inv-categories" aria-label={t("inventory.title")}>
          {INVENTORY_CATEGORIES.map(cat => {
            const count = categoryCount(cat);
            return <Button key={cat} variant="ghost" className={`inv-tab${category === cat ? " is-active" : ""}`} aria-pressed={category === cat} onClick={() => { playUiClick(); setCategory(cat); setPage(0); }}>
              <GameArt name={CATEGORY_ART[cat]} className="inv-tab-icon" />
              <span className="inv-tab-label">{t(`inventory.${cat}`)}</span>
              {count > 0 && <em className="inv-tab-count" dir="ltr">{count}</em>}
            </Button>;
          })}
        </nav>
        <div className="inv-toolbar">
          <span className="inv-count-pill">{t("inventory.items", { n: list.length })}</span>
          <div className="inv-sort-group">
            <Button variant="ghost" size="icon" title={t("inventory.sort_rarity")} aria-label={t("inventory.sort_rarity")} aria-pressed={sort === "rarity"} onClick={() => { playUiClick(); setSort("rarity"); setPage(0); }}><ArrowUpDown /></Button>
            <Button variant="ghost" size="icon" title={t("inventory.sort_quantity")} aria-label={t("inventory.sort_quantity")} aria-pressed={sort === "quantity"} onClick={() => { playUiClick(); setSort("quantity"); setPage(0); }}><ArrowDownWideNarrow /></Button>
          </div>
        </div>
        <div className="inv-grid-shell">
          <section className="inv-grid" aria-label={t(`inventory.${category}`)}>
            {visible.map(item => <Button key={item.id} variant="ghost" data-inventory-id={item.id} data-rarity={shownRarity(item)} data-kind={item.kind} className={`inv-item${selected?.id === item.id ? " is-selected" : ""}`} aria-pressed={selected?.id === item.id} aria-label={`${name(item)}: ${n(item.quantity)}`} title={name(item)} onClick={() => choose(item)}>
              <span className="inv-item-art">
                {art(item)}
              </span>
              {item.kind !== "resource" && item.kind !== "fragment" && <small className="inv-rarity">{RARITY[item.rarity].label}</small>}
              {newItems.has(item.id) && <span className="inv-new" aria-label={t("inventory.new")} title={t("inventory.new")} />}
              <b className="inv-item-quantity" dir="ltr">{n(item.quantity)}</b>
            </Button>)}
            {!list.length && <div className="inv-empty"><GameArt name={CATEGORY_ART[category]} className="inv-empty-art" /><p>{t("inventory.empty")}</p></div>}
          </section>
        </div>
        <nav className="inv-pagination" aria-label={t("inventory.title")}>
          <Button variant="ghost" size="icon" aria-label={t("inventory.previous")} disabled={currentPage === 0} onClick={() => { playUiClick(); setPage(currentPage - 1); }}><ChevronLeft /></Button>
          <span className="inv-page-pill" dir="ltr">{t("inventory.page", { page: currentPage + 1, total })}</span>
          <Button variant="ghost" size="icon" aria-label={t("inventory.next")} disabled={currentPage >= total - 1} onClick={() => { playUiClick(); setPage(currentPage + 1); }}><ChevronRight /></Button>
        </nav>
        <aside className="inv-details" data-rarity={selected?.rarity ?? "n"} aria-label={t("inventory.details")}>
          {selected ? <>
            <div className="inv-detail-top">
              <div className="inv-detail-frame" data-rarity={shownRarity(selected)}>
                {art(selected)}
              </div>
              <div className="inv-detail-meta">
                {selected.kind !== "fragment" && <small className="inv-detail-badge">{selected.kind === "resource" ? t("inventory.resource") : `${t("inventory.rarity")} · ${RARITY[selected.rarity].label}`}</small>}
                <h2>{name(selected)}</h2>
                <p>{selected.kind === "resource" ? t(`inventory.${selected.sourceId}_desc`) : selected.kind === "fragment" ? t("inventory.fragment_desc", { hero: heroById(selected.sourceId)?.name ?? selected.sourceId }) : selected.kind === "material" ? t("promo.material_desc") : selected.kind === "potion" ? t("potion.xp", { n: n(HERO_POTIONS.find(p => p.id === selected.sourceId)?.xp ?? 0) }) : t("inventory.gear_desc")}</p>
              </div>
            </div>
            <div className="inv-detail-quantity"><span>{t("inventory.quantity")}</span><strong dir="ltr">{n(selected.quantity)}</strong></div>
            <div className="inv-detail-actions">{action(selected)}</div>
          </> : <p className="inv-detail-empty">{t("inventory.empty")}</p>}
        </aside>
      </div>
    </main>
    {potionDialog !== "closed" && <PotionUseDialog {...(potionDialog === "all" ? {} : { initialId: potionDialog })} onClose={() => setPotionDialog("closed")} />}
  </div>;
}
