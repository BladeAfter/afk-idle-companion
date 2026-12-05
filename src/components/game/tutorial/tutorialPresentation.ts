import type { TutorialStep } from "@/game/core/tutorial";

export const STEP_PRESENTATION: Record<TutorialStep, { path: "/" | "/summon" | "/formation" | "/campaign" | "/heroes" | "/journey"; selector: string }> = {
  welcome: { path: "/", selector: '[data-hotspot="nav-summon"]' },
  summon: { path: "/summon", selector: '[data-tutorial="starter-summon"]' },
  formation: { path: "/formation", selector: '.formation-reference-grid' },
  battle: { path: "/campaign", selector: '.campaign-reference-main-action.is-battle' },
  upgrade: { path: "/heroes", selector: '.heroes-grid' },
  afk: { path: "/campaign", selector: '.campaign-reference-main-action.is-afk' },
  explore: { path: "/journey", selector: '.journey-contexts' },
};