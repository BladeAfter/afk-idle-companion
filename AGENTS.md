<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Game UI lives in src/components/game/; the home screen is a fixed-aspect stage (scene image + UI overlay image) with clickable hotspots defined in homeLayout.ts in source-image pixels, so buttons get behaviour later without touching the art.
- Home currency cards use ResourceCard with decorative transparent art and live DOM values/actions; this keeps resource updates independent of artwork and economy logic.
- Missions use a dedicated portrait journal dialog with separate decorative assets and live DOM; missionPresentation mirrors UTC/ISO resets and bulk collection awaits each existing cloud action without defining rewards.
- Ambassador verification uses fresh server-side Telegram getChat on each verify/claim; a server-only atomic RPC locks game_saves and records a unique account/day claim so concurrent economy saves cannot erase or duplicate its credit.
- Friendship uses a separate server-only wallet and social ledger; signed Telegram functions project public player fields only, and atomic RPCs lock accounts in stable order and save summon results by request ID. Its isolated screen leaves other summon modes unchanged.
- Inventory is a dedicated portrait route backed by a read-only core/inventory projection of the existing GameState; navigation-only item actions preserve cloud authority and all economic mechanics.
- Heroes live in src/game/heroes/ as data (HeroDef per universe file, registered in index.ts); battle units render via BattleSprite, which uses per-state animation assets when present and a marked placeholder otherwise.
- Game rules are pure functions in src/game/core/ (economy.ts, battle.ts, tested); inside Telegram all game state and formation live exclusively in Lovable Cloud (server-authoritative via economy.functions.ts, cloudsave.functions.ts, guild.functions.ts and atomic RPCs) with in-memory store reconciliation, while outside Telegram core/store.ts keeps local preview fallback.
- Hero equipment/skill levels live in GameState and apply via core/progression.ts (applyProgress, skill multipliers read by battle.ts) — one source of truth for stats.
- Cloud save is keyed by verified Telegram Mini App initData (lib/telegram.server.ts HMAC check); game_saves is only touched by server functions with the admin client, no client RLS policies — the app has no Supabase Auth users.
- AI battle advisor runs in lib/advisor.functions.ts via @lovable.dev/ai-gateway (Responses, json_schema) — prompts stay server-side.
- Analytics: window.__lovableEvents.track calls live in core/store.ts actions (project.campaign_battle, summon, resource_spent, hero_upgraded).
- Hero rarity: HeroDef.rarity is the base rarity from data; current rarity = core/rarity.ts currentRarity(base, GameState.ascend) and only changes frame/badge, never stats.
- Evolution stars are separate from rarity: core/stars.ts owns the 1–10 multipliers/costs, GameState.starAscend stores progress, and verified Telegram ascension goes through the atomic database function so concurrent/repeated requests cannot double-spend or duplicate rewards.
- Orientation is 100% vertical across every screen and tab: lib/orientation.ts requests Telegram fullscreen/portrait, RotateOverlay never shows a rotate-to-landscape prompt, BattleView always uses portrait layout, and src/styles/vertical-*.css (loaded after styles.css in __root) keeps every .reference-stage vertical (full-bleed on phones, centered 9:16 frame on wide viewports) using cqw units.
- Hero details showcase scenes come from src/game/heroes/heroScenes.ts (element defaults + per-hero overrides for scene, foot position, scale, light, particles); heroes stand on the scene's painted ground, never on a shared pedestal — keeps each hero's environment data-driven.
- Real guilds (guilds, guild_members, guild_boss_hits, guild_wars) are server-only via lib/guild.functions.ts with verified Telegram initData; war/boss results go through atomic DB functions with daily limits — no client access.
- Enemies are monsters from core/monsters.ts (120, 20 per element, last 5 per element are bosses); enemies.ts picks the chapter's element and puts a boss on stages x-5 and x-10 — campaign, tower and guild all share it.
- Campaign/Tower share bossEncounters generation and battle.ts effects; guild stays unchanged and reference coefficients stay simulation-only until approved.
- HeroAscensionSeals projects existing star progress and links to Temple; decorative assets never own costs or grants.
- Tower worlds keep an exclusive world-indexed boss and world-indexed lighting/particle ambience (core/ambience.ts, .battle-ambience.is-<kind> CSS), so encounters and atmosphere cannot drift between preview and combat.
- Temple screen cards use Temple-only bust portraits (src/assets/heroes/temple/<heroId>.webp.asset.json via game/heroes/templePortraits.ts), falling back to portraitAsset — so Temple art can change without touching battle sprites or card art.

- Fortuna uses its own layered scene and transparent wheel/reward assets; interactive labels remain DOM elements so scene art cannot duplicate controls.
- Invites: explicit grid rows (with a permanent status row) inside the frame; never rely on flex overflow or negative offsets.
- Translations: all visible text goes through src/i18n (useI18n().t with keys; one messages/<locale>.ts per language, lazy-loaded, pt-BR base, en-US fallback); i18n.test.ts enforces key/variable parity — keeps 10 languages in sync.
- Server error texts stay stable on the server and are translated on the client via src/i18n/serverMessages.ts (serverMessage(t, msg)) — no server contract change needed; data catalogs (missions, market, fortune prizes, star tiers, equipment) are translated by id keys in the UI, keeping data files language-neutral.
- Profile/Progress is its own vertical stage (ProgressScreen.tsx + src/styles/profile.css, art in src/assets/profile/); featured hero is GameState.profileHeroId (cosmetic only) and the VIP frame tier derives from GameState.vip — no VIP rules live there.
- Battle sprites are preloaded (components/game/battle/preloadBattleAssets.ts) and the intro waits for them; every battle <img> falls back to the hero's idle/portrait art on error — Telegram WebViews showed blank boxes otherwise.
- Telegram safe insets add up (frame = safeAreaInset + contentSafeAreaInset) in vertical-core.css; content insets are measured inside the device safe area.
- lib/imageGuard.ts (installed in __root) retries a failed <img> once then hides it app-wide; components with their own onError fallback run first. Battle/hero PNGs in public/combat/units are kept ≤640px (rigs use normalized image_size) so Android WebViews can decode them.
- Initial loading: components/game/LoadingScreen.tsx (mounted in __root) starts cloud sync and preloads fonts, team battle art/rigs and home art; its % counts only finished tasks and it opens the game only after them — keeps loading honest, art layered separately from live progress.
- Campaign AFK presentation is scoped in campaign-afk.css; decorate the existing idle scene without changing sprite coordinates, animation keyframes or action handlers, to keep presentation separate from gameplay.
- TON Connect config lives in `src/lib/ton.ts` and the public manifest; `WalletConnectionGate` verifies Telegram before constructing the provider, uses per-account storage and restores only a server-linked account's own session.
- Wallet TON: `player_wallets` is the verified one-to-one Telegram/address authority with server-only history and atomic RPCs; deposits and withdrawals require that linked session, withdrawals keep their original destination and wait 24 hours after link/change. Existing on-chain confirmation and `game_saves.walletNet` reconciliation remain authoritative.
- Hero ownership is projected by core/heroOwnership.ts: new saves use earned ownership with persistent acquired IDs and existing fragment/level grants, while unmarked legacy saves retain their collection; this avoids deleting existing progress when changing starter rules.
- Tutorials use core/tutorial.ts for pure validated state transitions, tutorial.functions.ts for verified Telegram CAS updates, and stable existing selectors for overlays; starter results persist in game_saves JSON and CAS retries reuse server entropy, preventing duplicate grants without resetting legacy saves.
- core/economyProposal.ts is audit-only and must not be imported into live resource handlers; proposed changes remain inactive until simulation, six-tier mapping, atomic RPC conformance and financial review are approved.
- Local and cloud summons share core/summonPool.ts so eligible tiers cannot diverge between display and authoritative rolls.
- Equipment summaries/recommendations are read-only projections (core/equipmentSummary.ts); confirming uses existing equip actions and skips copies worn by others.
- Equipment comparison art: fixed square frames with inset contain-fit images, so tall weapons never stretch rows or cross borders.
- Hero leveling uses core/heroLeveling quotes and a single dual-resource cloud intent with expected-level validation; permanent levels, not Temple resonance levels, determine charges.
- Hero potions are inventory consumables; core/heroPotions defines presentation defaults, hero_economy_config supplies server rules, and explicit use credits existing EXP. Battle receipt triggers/wrappers award complementary potions atomically without changing existing rewards; no administrative write endpoint is exposed.
- Potion use: one shared checked quote and one idempotent economy batch for every dialog, so bulk use never loses items on partial failure.
- VIP entry points navigate to the dedicated portrait /vip route; verified Telegram server functions call existing atomic purchase/claim RPCs and reconcile returned snapshots to avoid client-authoritative balances.

- Arsenal counts gearInv, not the catalog.

- Point stores: offers live in cloud table point_shop_offers; honor/guild coins change only via point_award/point_shop_purchase RPCs + ledger (core/pointShop.ts mirrors rules) — editable prices, server-authoritative balances.
- Official-shop stock is enforced by a shared database catalog/receipt engine with account row locks, UTC periods and audited reset cutoffs; legacy purchase entry points delegate to it so alternate APIs cannot bypass limits. Display uses server time anchored to monotonic elapsed time, never the device wall clock.
- HeroInsignia renders rarity and evolution stars from separate existing progress fields; HeroArtFrame is the read-only shop/inventory adapter, keeping decorative labels independent of grants and summon rules.
- Promotional packs: config in cloud table promo_packs (admin-editable, no code change per promo); Telegram Stars invoices from promo.functions.ts, rewards delivered only by the bot webhook (/api/public/telegram-webhook, secret = sha256("promo-webhook:"+token) prefix) via atomic promo_pack_deliver keyed on the unique charge id — never trust the client's "paid".
- Withdrawable diamonds are tracked only via record_diamond_accounting buckets (campaign/purchased); any new withdrawable source must credit bucket "campaign" server-side, everything else stays non-withdrawable.
- Asset cache: vite-plugin-pwa generateSW at /sw.js caches only public art (/assets, /__l5e/assets-v1, /combat|summon|menu|language) with no precache or navigation routes; registered only by lib/assetCache.ts outside previews — never add page/API/server-function routes, so private account data is never cached.
