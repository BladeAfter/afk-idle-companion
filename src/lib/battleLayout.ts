export type BattleLayout = "landscape" | "portrait";
/** Explicit experiment; the regular game retains its horizontal battle layout. */
export function battleLayout(
  search = typeof window === "undefined" ? "" : window.location.search,
): BattleLayout {
  return new URLSearchParams(search).get("battleLayout") === "portrait" ? "portrait" : "landscape";
}
