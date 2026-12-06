# Equipment acquisition audit

## Confirmed on 2026-12-06

- Arsenal previously filtered `GEAR` directly, displaying 200/200 catalog definitions regardless of ownership. The catalog was not an inventory grant.
- New local and cloud saves previously granted one normal item of each of five types. Both constructors now start with empty `gearInv` and `gearOn`.
- Read-only database aggregation found four existing accounts with **22 equipment copies total**, not 200 copies per player. No rows were modified or deleted.
- Existing summon paths grant hero fragments/ownership, not equipment; a regression test verifies empty equipment inventory and slots after summoning.
- Existing equip actions verify class and available copies server-side. Multiple legitimate copies use catalog IDs and aggregate counts, not individual persistent instance IDs.

## Delivered

- Arsenal lists acquired definitions with live copy quantities; the header counts occupied copies out of the requested 200-space target, independent of filters.
- Collection lists all catalog definitions, visibly marking unacquired entries as locked. Inspecting them grants nothing.
- Type, rarity, element, class and equipped/available filters, rarity/power ordering and translated labels.
- Existing items, rewards, art and economy are preserved.

## Not activated

- Individual instance IDs, acquisition origin, per-copy enhancements/locks, dismantling and overflow storage require a coordinated additive inventory conversion across every grant/equip path. Current aggregate records cannot prove which starter items were erroneous; no deletion is justified.
- The 200-space target is displayed but not enforced until overflow storage is implemented; existing rewards must not be discarded.
- Drop distribution 50/30/14/5/0.9/0.1 is a proposed conditional table. Chance of any item per activity, content gates, new crafting/destruction prices, material costs and elemental bonus amounts are undefined. Existing reward tables remain unchanged pending approval.
- No administration panel is exposed, consistent with the previously selected report-only access.
- No new activity, weapon class, or economic bonus is created by this correction.
- Real Telegram verification remains unavailable; local interface checks do not prove a signed Telegram end-to-end grant/equip flow.

## Reported TS2339

The reported `src/pages/Index.tsx` is not an application entry point in this TanStack project. The quoted instruction-like property does not occur in source. No fictitious Window property was added; actual preview compilation is checked separately.