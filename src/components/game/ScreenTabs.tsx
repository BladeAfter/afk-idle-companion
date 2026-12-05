import { Link } from "@tanstack/react-router";
import { useI18n } from "@/i18n";
import { GameArt, type GameArtName } from "./GameArt";

const TABS: { to: "/" | "/heroes" | "/campaign" | "/formation"; key: string; art: GameArtName }[] = [
  { to: "/", key: "nav.home", art: "home" },
  { to: "/heroes", key: "nav.heroes", art: "heroes" },
  { to: "/campaign", key: "nav.campaign", art: "campaign" },
  { to: "/formation", key: "heroes.formation", art: "formation" },
];

export function ScreenTabs() {
  const { t } = useI18n();
  return (
    <nav className="reference-dock flex h-[6cqw] items-center justify-around rounded-[2cqw] px-[2%]">
      {TABS.map((tab) => (
        <Link key={tab.to} to={tab.to} activeOptions={{ exact: true }} activeProps={{ className: "is-active" }} className="reference-dock-button group flex h-full flex-1 flex-col items-center justify-center">
          <GameArt name={tab.art} className="h-[3cqw] w-[3cqw]" />
          <span className="font-display text-[0.7cqw] font-black">{t(tab.key)}</span>
        </Link>
      ))}
    </nav>
  );
}
