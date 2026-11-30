import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resourceBalance } from "@/lib/resourceFormat";
import { useI18n } from "@/i18n";
import goldFrame from "@/assets/hud/gold-reference.webp.asset.json";
import diamondFrame from "@/assets/hud/diamond-reference.webp.asset.json";

/** Artwork is decorative; balances and actions remain live DOM controls. */
export function ResourceCard({ resource, value, onClick }: {
  resource: "gold" | "diamonds";
  value: number;
  onClick: () => void;
}) {
  const { t } = useI18n();
  const previous = useRef(value);
  const [received, setReceived] = useState(false);
  useEffect(() => {
    const increased = value > previous.current;
    previous.current = value;
    if (!increased) return;
    setReceived(true);
    const timer = setTimeout(() => setReceived(false), 550);
    return () => clearTimeout(timer);
  }, [value]);
  const label = t(resource === "gold" ? "tower.gold" : "tower.diamonds");
  const formatted = resourceBalance(value);
  return (
    <Button variant="ghost" className="hud-resource" onClick={onClick}
      aria-label={`${label}: ${formatted}`} title={label} data-resource={resource}>
      <img src={resource === "gold" ? goldFrame.url : diamondFrame.url} alt="" aria-hidden className="hud-resource-frame" />
      <span className={`hud-resource-value${received ? " is-received" : ""}`} aria-live="polite" aria-atomic="true">{formatted}</span>
      <span className="hud-resource-add" aria-hidden><Plus /></span>
    </Button>
  );
}