import { PartyPopper, Gift, Mail, ScrollText, Store, type LucideIcon } from "lucide-react";
import { TapButton } from "./TapButton";

interface Item { id: string; label: string; icon: LucideIcon; badge?: number | true }

const LEFT: Item[] = [
  { id: "events", label: "Events", icon: PartyPopper, badge: true },
  { id: "daily", label: "Daily", icon: Gift, badge: 1 },
  { id: "shop", label: "Shop", icon: Store },
];
const RIGHT: Item[] = [
  { id: "mail", label: "Mail", icon: Mail, badge: 3 },
  { id: "quests", label: "Quests", icon: ScrollText, badge: true },
];

function Column({ items, side, onSelect }: { items: Item[]; side: "left" | "right"; onSelect: (id: string) => void }) {
  return (
    <div className={`absolute top-2 z-20 flex flex-col gap-2.5 ${side === "left" ? "left-2" : "right-2"}`}>
      {items.map((it) => (
        <TapButton key={it.id} onClick={() => onSelect(it.id)} aria-label={it.label} className="flex flex-col items-center gap-0.5">
          <span className="game-frame relative grid h-10 w-10 place-items-center rounded-xl">
            <it.icon className="h-5 w-5 text-gold" strokeWidth={1.9} />
            {it.badge !== undefined && (
              <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full border border-ink bg-alert px-0.5 font-ui text-[9px] font-black text-ink">
                {it.badge === true ? "!" : it.badge}
              </span>
            )}
          </span>
          <span className="font-ui text-[9px] font-extrabold text-ink text-shadow-game">{it.label}</span>
        </TapButton>
      ))}
    </div>
  );
}

export function SideMenu({ onSelect }: { onSelect: (id: string) => void }) {
  return (
    <>
      <Column items={LEFT} side="left" onSelect={onSelect} />
      <Column items={RIGHT} side="right" onSelect={onSelect} />
    </>
  );
}
