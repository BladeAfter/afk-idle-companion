import { Link } from "@tanstack/react-router";
import { Home, Map, Shield, Users, type LucideIcon } from "lucide-react";

const TABS: { to: "/" | "/heroes" | "/campaign" | "/formation"; label: string; icon: LucideIcon }[] = [
  { to: "/", label: "Home", icon: Home },
  { to: "/heroes", label: "Heroes", icon: Users },
  { to: "/campaign", label: "Campaign", icon: Map },
  { to: "/formation", label: "Formação", icon: Shield },
];

/** Bottom tab bar for inner screens; active tab follows the current route. */
export function ScreenTabs() {
  return (
    <nav className="pb-safe relative z-30 border-t-2 border-gold-deep bg-[var(--gradient-panel)] px-1 pt-1">
      <ul className="flex justify-around">
        {TABS.map((t) => (
          <li key={t.to} className="flex-1">
            <Link to={t.to} activeOptions={{ exact: true }} className="group flex flex-col items-center gap-0.5 pb-1 text-ink-dim data-[status=active]:text-gold-soft">
              <span className="grid h-8 w-8 place-items-center rounded-full transition-all group-data-[status=active]:-translate-y-0.5 group-data-[status=active]:glow-gold"><t.icon className="h-5 w-5" /></span>
              <span className="font-display text-[10px] font-bold uppercase tracking-wider">{t.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
