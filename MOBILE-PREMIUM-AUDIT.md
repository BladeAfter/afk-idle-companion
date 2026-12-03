# Mobile and language implementation audit

## Implemented

- The profile hero selection is shared by the profile screen and the home HUD. The selection persists in the existing game save and does not change resources.
- The language gate appears after the loading screen when no confirmed preference exists. It offers ten native language names, previews a selected dictionary before saving, sets right-to-left direction for Persian and Arabic, and provides a profile control for later changes. Telegram preferences are stored through a server function; device storage is used outside Telegram.
- The bottom menu's second shortcut now opens a read-only Wallet. Gold and gems remain separate balances and display the virtual reference rates from the centralized economy constants.
- Save writes use compare-and-swap against the latest cloud-save timestamp and retain server-owned language preferences, ascension progress, market receipts, and currency history. Invalid, negative, fractional, and unsafe integer currency snapshots are rejected. The bounded journal records balance changes observed during save writes.
- Hero detail screens use three labeled tabs, localized hero/skill labels, compact equipment controls, and a smaller profile stage. The campaign AFK panel separates the field and rewards and positions preview sprites over contact shadows. Home building hotspots are projected against the unchanged source background while the five footer locations keep their source coordinates.
- Invite level labels, share copy, error copy, and clipboard feedback use locale dictionaries rather than fixed Portuguese text.

## Verification

- `npm test`: 154 tests pass across 43 test files.
- `npx tsc --noEmit`: passes.
- `npm run build`: passes. The build prints existing TanStack `inputValidator` deprecation notices and a Node crypto browser-externalization notice.
- `npx eslint` passes on the new selector, wallet, economy, save, and route modules.
- Playwright checked 12 screens at 360x640, 375x812, 390x844, and 430x932: 48 route/viewport checks passed, including horizontal overflow, the shared avatar, Wallet balance immutability, hero tabs, equipment controls, and campaign field/reward separation.
- The isolated language selector was checked at 360x640, 390x844, and 430x932. All ten languages, RTL preview, confirm, and cancel behavior passed.

## Remaining validation and limits

- The real Telegram account preference round trip has not been exercised with a signed live Telegram session. Automated coverage mocks the server function and verifies its save behavior and conflict handling.
- Currency history is an audit of snapshots submitted through cloud-save writes, not an authoritative record of each gameplay reward or spend. Existing atomic server functions still protect their own operations, but legacy client-awarded positive balances are not independently verified by this change. A complete server-authoritative economy requires migrating all reward and spend actions to server-owned operations; the repository instructions prohibit changing the database schema outside Lovable.
- Lovable-hosted `__l5e` images are unavailable on the local development host (the asset endpoint responds 403). Local screenshots therefore show missing placeholders for those existing hosted assets. The DOM and layout measurements passed, but the original hosted scenery and UI art could not be visually compared here.
- Several older sample messages and dynamic labels in legacy home panels still contain fixed-language copy. This pass removes the main screen literals and invite copy, but a complete catalog-wide content audit remains.
