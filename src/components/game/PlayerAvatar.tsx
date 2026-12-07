import { useEffect, useState } from "react";
import { heroById, preloadAvatarPortrait, type HeroDef } from "@/game/heroes";
import { useGraphics } from "@/lib/graphics";
import { GameArt } from "./GameArt";

export type PlayerAvatarSize = "xs" | "sm" | "md" | "lg" | "fill";

export interface PlayerAvatarProps {
  hero?: Pick<HeroDef, "id" | "name" | "portraitAsset" | "portrait_image"> | null | undefined;
  heroId?: string | null | undefined;
  src?: string | null | undefined;
  name?: string | undefined;
  size?: PlayerAvatarSize;
  framed?: boolean;
  eager?: boolean;
  decorative?: boolean;
  fallbackInitial?: string | undefined;
  className?: string | undefined;
}

/**
 * Reusable circular player avatar displaying each hero's dedicated close-up WebP portrait_image
 * (face and shoulders centered inside the circular frame, never a shrunken full-body sprite).
 */
export function PlayerAvatar({
  hero,
  heroId,
  src,
  name,
  size = "fill",
  framed = false,
  eager = false,
  decorative = false,
  fallbackInitial,
  className = "",
}: PlayerAvatarProps) {
  const { caps } = useGraphics();
  const resolved = hero ?? (heroId ? heroById(heroId) : undefined);
  const primarySrc = resolved?.portrait_image ?? (src || undefined);
  const fallbackSrc = resolved?.portraitAsset;
  const [failed, setFailed] = useState<string | null>(null);
  const imgSrc = failed === primarySrc
    ? (fallbackSrc && fallbackSrc !== primarySrc ? fallbackSrc : undefined)
    : failed === fallbackSrc
      ? undefined
      : primarySrc;

  useEffect(() => {
    setFailed(null);
    if (eager && caps.eagerAvatars && primarySrc) preloadAvatarPortrait(primarySrc);
  }, [primarySrc, eager, caps.eagerAvatars]);

  const classes = [
    "player-avatar",
    size !== "fill" ? `is-${size}` : "is-fill",
    framed ? "is-framed" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const altText = decorative ? "" : (name ?? resolved?.name ?? "");

  return (
    <span className={classes} aria-hidden={decorative ? true : undefined}>
      {imgSrc ? (
        <img
          key={resolved?.id ?? imgSrc}
          src={imgSrc}
          alt={altText}
          aria-hidden={decorative ? true : undefined}
          loading={eager && caps.eagerAvatars ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={eager && caps.eagerAvatars ? "high" : undefined}
          draggable={false}
          onError={() => {
            if (imgSrc) setFailed(imgSrc);
          }}
        />
      ) : fallbackInitial ? (
        <span className="player-avatar-initial" aria-hidden={decorative ? true : undefined}>{fallbackInitial}</span>
      ) : (
        <span className="player-avatar-empty" aria-hidden={decorative ? true : undefined}>
          <GameArt name="home" className="player-avatar-fallback" />
        </span>
      )}
    </span>
  );
}