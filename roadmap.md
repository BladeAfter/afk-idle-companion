# Roadmap — Arena Competitive Leagues & Season 1

- [x] Generate & clean 12 AAA transparent emblems (Iron -> Supreme) and upload via lovable-assets
- [x] Apply Cloud migration: arena_league_config, arena_seasons (Season 1 = 15 days), arena_season_results, arena_promotion_claims, arena_rating_history, updated arena_profiles (reset to 0 / Ferro III), Elo K=32 RPCs, matchmaking & admin RPCs
- [x] Build pure Arena Leagues module (`src/game/core/arenaLeagues.ts`) & update `arena.ts` + tests
- [x] Upgrade `src/lib/arena.functions.ts` with leagues, matchmaking, seasons, claims, promotion data, and admin controls
- [x] Rebuild Arena UI (compact header with emblem/progress/season/attempts, 5 tabs: Battle, Ranking/Supreme, Leagues, Rewards/History, Arena Shop, promotion modal, Supreme avatar frames)
- [x] Add Arena Leagues admin section in `/admin-economy` (`AdminArenaSection.tsx`)
- [x] Translate all new strings in all 10 locales & update Arena interactive tutorial
- [x] Verify build, unit tests, SQL checks, and Playwright screenshots on mobile & desktop
