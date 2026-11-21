import { Link } from "@tanstack/react-router";
import { GameArt, type GameArtName } from "./GameArt";

const TABS: { to: "/" | "/heroes" | "/campaign" | "/formation"; label: string; art: GameArtName }[] = [
  { to: "/", label: "Home", art: "home" },
  { to: "/heroes", label: "Heróis", art: "heroes" },
  { to: "/campaign", label: "Campanha", art: "campaign" },
  { to: "/formation", label: "Formação", art: "formation" },
];

export function ScreenTabs() {
  return (
    <nav className="reference-dock flex h-[6cqw] items-center justify-around rounded-[2cqw] px-[2%]">
      {TABS.map((t) => (
        <Link key={t.to} to={t.to} activeOptions={{ exact: true }} activeProps={{ className: "is-active" }} className="reference-dock-button group flex h-full flex-1 flex-col items-center justify-center">
          <GameArt name={t.art} className="h-[3cqw] w-[3cqw]" />
          <span className="font-display text-[0.7cqw] font-black">{t.label}</span>
        </Link>
      ))}
    </nav>
  );
}
