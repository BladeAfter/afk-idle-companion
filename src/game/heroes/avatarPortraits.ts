import aliases from "./legacyAliases.json";
import type { HeroDef } from "./types";

const rawAvatars = import.meta.glob<{ url: string }>("/src/assets/avatars/*.webp.asset.json", {
  eager: true,
  import: "default",
});

const AVATAR_PORTRAITS: Record<string, string> = Object.fromEntries(
  Object.entries(rawAvatars).map(([path, asset]) => {
    const file = path.split("/").pop() ?? "";
    const id = file.replace(/\.webp\.asset\.json$/, "");
    return [id, asset.url];
  }),
);

const preloaded = new Set<string>();

/** Dedicated close-up WebP face-and-shoulders portrait URL for a hero id (accepts legacy aliases). */
export function avatarPortraitUrl(heroId: string | null | undefined): string | undefined {
  if (!heroId) return undefined;
  const canonical = (aliases as Record<string, string>)[heroId] ?? heroId;
  return AVATAR_PORTRAITS[canonical];
}

/** Independent full-body and close-up portrait URLs for any hero definition. */
export function resolveHeroImages(
  hero: Pick<HeroDef, "id" | "portraitAsset" | "battleAsset" | "summonAsset">,
): { full_body_image: string; portrait_image: string } {
  const full_body_image = hero.summonAsset ?? hero.battleAsset ?? hero.portraitAsset;
  const portrait_image = avatarPortraitUrl(hero.id) ?? hero.portraitAsset;
  return { full_body_image, portrait_image };
}

/** Warms the browser image cache once per portrait URL for smooth Telegram WebView transitions. */
export function preloadAvatarPortrait(url: string | null | undefined): void {
  if (typeof window === "undefined" || !url || preloaded.has(url)) return;
  preloaded.add(url);
  const img = new Image();
  img.decoding = "async";
  img.src = url;
}