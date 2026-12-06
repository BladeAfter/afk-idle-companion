import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { actions, useGame } from "@/game/core/store";
import { HERO_POTIONS, type HeroPotionId, type PotionInventory } from "@/game/core/heroPotions";
import { potionConsumptionQuote } from "@/game/core/potionConsumption";
import { useI18n } from "@/i18n";
import { HERO_POTION_ART } from "./HeroPotionArt";
import "./potion-use.css";

export function PotionUseDialog({ initialId, onClose }: { initialId?: HeroPotionId; onClose: () => void }) {
  const g = useGame();
  const { t, n } = useI18n();
  const [id, setId] = useState<HeroPotionId | "all">(initialId ?? "all");
  const [input, setInput] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const lock = useRef(false);
  const stock = g.potionInv;
  const available = HERO_POTIONS.filter(potion => (stock[potion.id] ?? 0) > 0);
  const selected: PotionInventory = id === "all" ? Object.fromEntries(available.map(p => [p.id, stock[p.id]])) : { [id]: Number(input) };
  const quote = potionConsumptionQuote(stock, selected, g.exp);
  const confirm = async () => {
    if (lock.current || !quote.valid) return;
    lock.current = true; setBusy(true); setError(false);
    try {
      if (await actions.consumePotions(selected)) onClose();
      else setError(true);
    } catch { setError(true); }
    finally { lock.current = false; setBusy(false); }
  };
  return <Dialog open onOpenChange={open => { if (!open && !lock.current) onClose(); }}>
    <DialogContent className="potion-use-dialog" onClick={event => event.stopPropagation()} onPointerDownOutside={event => { if (busy) event.preventDefault(); }} onEscapeKeyDown={event => { if (busy) event.preventDefault(); }}>
      <DialogTitle>{t("potion.consume")}</DialogTitle>
      <DialogDescription>{t("potion.shared")}</DialogDescription>
      <div className="potion-use-stock">
        {available.map(potion => <Button key={potion.id} variant="ghost" className="potion-use-choice" disabled={busy} aria-pressed={id === potion.id} onClick={() => { setId(potion.id); setInput("1"); setError(false); }}>
          <img src={HERO_POTION_ART[potion.id]} alt="" /><strong>{t(`potion.${potion.id}`)}</strong><span dir="ltr">×{n(stock[potion.id] ?? 0)}</span>
        </Button>)}
      </div>
      {!available.length && <p>{t("potion.empty")}</p>}
      {id !== "all" && <>
        <nav className="potion-use-modes" aria-label={t("inventory.quantity")}>
          {([1, 5, 10, 50, "max"] as const).map(value => <Button key={value} variant="ghost" disabled={busy || (value !== "max" && value > (stock[id] ?? 0))} onClick={() => setInput(String(value === "max" ? stock[id] ?? 0 : value))}>{value === "max" ? t("hd.max") : `×${value}`}</Button>)}
        </nav>
        <label className="potion-use-custom">{t("potion.custom")}<Input aria-label={t("potion.custom")} type="number" inputMode="numeric" min={1} max={stock[id] ?? 0} step={1} value={input} disabled={busy} onChange={event => setInput(event.target.value)} /></label>
      </>}
      <Button variant="ghost" className="potion-use-confirm" disabled={busy || !available.length} aria-pressed={id === "all"} onClick={() => { setId("all"); setError(false); }}>{t("potion.all_types")}</Button>
      <div className="potion-use-summary"><span>{t("potion.total_count", { n: n(quote.quantity) })}</span><b dir="ltr">+{n(quote.xp)} EXP</b><span>{t("level.balance", { n: n(g.exp) })} → {n(g.exp + (quote.valid ? quote.xp : 0))}</span></div>
      {error && <p role="alert">{t("potion.consume_failed")}</p>}
      <Button variant="ghost" className="potion-use-confirm" disabled={busy || !quote.valid} onClick={() => void confirm()}>{busy ? t("level.confirming") : t("potion.confirm")}</Button>
    </DialogContent>
  </Dialog>;
}