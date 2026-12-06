import { Button } from "@/components/ui/button";
import { useNavigate } from "@tanstack/react-router";
import { clampVipLevel, vipVisualTier } from "@/game/core/vip";
import tier1 from "@/assets/vip/vip-tier-1.webp.asset.json";
import tier2 from "@/assets/vip/vip-tier-2.webp.asset.json";
import tier3 from "@/assets/vip/vip-tier-3.webp.asset.json";
import tier4 from "@/assets/vip/vip-tier-4.webp.asset.json";
import tier5 from "@/assets/vip/vip-tier-5.webp.asset.json";
import tier6 from "@/assets/vip/vip-tier-6.webp.asset.json";

export const VIP_TIER_ART: Record<number, string> = {
  1: tier1.url,
  2: tier2.url,
  3: tier3.url,
  4: tier4.url,
  5: tier5.url,
  6: tier6.url,
};

/** Discreet inline VIP crest badge; optionally navigates to /vip when tapped. */
export function VipBadge({
  level,
  clickable = false,
  showZero = false,
  className = "",
}: {
  level: number | undefined;
  clickable?: boolean;
  showZero?: boolean;
  className?: string;
}) {
  const navigate = useNavigate();
  const vip = clampVipLevel(level ?? 0);
  if (vip === 0 && !showZero) return null;
  const tier = vipVisualTier(vip);
  const art = VIP_TIER_ART[tier];
  const classes = `vip-pill is-t${tier} ${clickable ? "is-clickable" : ""} ${className}`.trim();

  if (clickable) {
    return (
      <Button variant="ghost"
        type="button"
        className={classes}
        onClick={(event) => {
          event.stopPropagation();
          void navigate({ to: "/vip" });
        }}
        aria-label={`VIP ${vip}`}
      >
        {art && <img src={art} alt="" aria-hidden />}
        <span>VIP {vip}</span>
      </Button>
    );
  }

  return (
    <span className={classes} aria-label={`VIP ${vip}`}>
      {art && <img src={art} alt="" aria-hidden />}
      <span>VIP {vip}</span>
    </span>
  );
}