import gold from "@/assets/ui/gold.webp.asset.json";
import diamond from "@/assets/ui/diamond.webp.asset.json";
import energy from "@/assets/ui/energy.webp.asset.json";
import exp from "@/assets/ui/exp.webp.asset.json";
import chest from "@/assets/ui/chest.webp.asset.json";
import swords from "@/assets/ui/swords.webp.asset.json";
import lock from "@/assets/ui/lock.webp.asset.json";
import oracle from "@/assets/ui/oracle.webp.asset.json";
import home from "@/assets/ui/home.webp.asset.json";
import heroes from "@/assets/ui/heroes.webp.asset.json";
import campaign from "@/assets/ui/campaign.webp.asset.json";
import formation from "@/assets/ui/formation.webp.asset.json";
import weapon from "@/assets/ui/weapon.webp.asset.json";
import armor from "@/assets/ui/armor.webp.asset.json";
import amulet from "@/assets/ui/amulet.webp.asset.json";
import boots from "@/assets/ui/boots.webp.asset.json";
import back from "@/assets/ui/back.webp.asset.json";
import help from "@/assets/ui/campaign-help.webp.asset.json";

const ART = { gold, diamond, energy, exp, chest, swords, lock, oracle, home, heroes, campaign, formation, weapon, armor, amulet, boots, back, help } as const;
export type GameArtName = keyof typeof ART;

/** Painted, transparent game props shared by every screen. Decorative: nearby text supplies the label. */
export function GameArt({ name, className = "h-6 w-6" }: { name: GameArtName; className?: string }) {
  return <img src={ART[name].url} alt="" aria-hidden draggable={false} className={`pointer-events-none shrink-0 select-none object-contain ${className}`} />;
}
