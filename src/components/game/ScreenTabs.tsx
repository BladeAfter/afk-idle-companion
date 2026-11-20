import { Link } from "@tanstack/react-router";
import { GameArt, type GameArtName } from "./GameArt";

const TABS: { to: "/" | "/heroes" | "/campaign" | "/formation"; label: string; art: GameArtName }[] = [
  { to: "/", label: "Home", art: "home" },
  { to: "/heroes", label: "Heroes", art: "heroes" },
  { to: "/campaign", label: "Campaign", art: "campaign" },
  { to: "/formation", label: "Formação", art: "formation" },
];

/** Bottom tab bar for inner screens; active tab follows the current route. */
export function ScreenTabs() {
  return (
    <nav className="pb-safe relative z-30 border-t-2 border-gold-deep bg-[var(--gradient-panel)] px-1 pt-1">
      <ul className="flex justify-around">
        {TABS.map((t) => (
          <li key={t.to} className="flex-1">
            <Link to={t.to} activeOptions={{ exact: true }} className="group flex flex-col items-center gap-0 pb-1 text-ink-dim data-[status=active]:text-gold-soft">
              <span className="grid h-10 w-12 place-items-center rounded-full transition-all group-data-[status=active]:-translate-y-0.5 group-data-[status=active]:glow-gold">
                <GameArt name={t.art} className="h-10 w-10 opacity-70 saturate-75 transition group-data-[status=active]:scale-110 group-data-[status=active]:opacity-100 group-data-[status=active]:saturate-100" />
              </span>
              <span className="font-display text-[10px] font-bold uppercase tracking-wider">{t.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
