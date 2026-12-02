# Vertical combat rendering audit

## Scope

Presentation changes only. Campaign/AFK, Arena, Tower, guild/world bosses and
Home combat all call the same `BattleView`. No changes to `simulate`, damage,
stats, skill definitions, RNG, cooldowns, rewards, AI or original PNG assets.
The unused `ImportedSpecial` component is not part of the active rendering path.

## Causes and corrections

1. **Percentages represented incompatible quantities.** Generic bolts started
   14% of arena height above the feet and hits landed 12% above them, even after
   portrait character height was reduced. Generic effects were 20–34% of arena
   height. `combatGeometry.ts` now measures current unit rectangles inside the
   actual arena. Palms, torsos, damage labels and effect sizes derive from each
   sprite's visible height, including the existing flying offset.
2. **Visual identities collided.** Repeated enemies were identified by hero ID
   plus side. Battle units, health bars and Phaser casts now use simulation unit
   UIDs. This changes lookup identity only; the simulator still selects targets.
3. **Melee distances and transitions were disconnected.** The fixed 9% offset
   and fixed 260ms movement could overshoot small sprites and disagree with the
   replay at 2x. Approach distance now derives from both visible heights, with
   bounds checks and the target's foot row. Visual transition duration matches
   the unchanged replay approach/return times.
4. **Phaser inherited screen-sized offsets.** Rain originated at Y=80, Genki
   floated 155 units above its source, combos approached by 145 units and the
   shield expanded to 900 units. The active painted renderer now interprets
   authored effect sizes relative to hero height (180 is an art reference unit,
   not a screen resolution). Rain, Genki, combos and their endpoints use live
   actor geometry. Original charges, hit counts, intervals and return durations
   remain intact.
5. **Beam quads stretched two axes separately.** Existing beam frames now use
   uniform square scaling, rotate toward the live destination and grow along
   the actual source/target distance. No replacement art or procedural beam.
6. **Layer depth depended on portrait pixel height.** Phaser actor feet could
   exceed effect depth 1000. Actor depth is now normalized below the VFX layer.
   Shared DOM HP bars live in a separate overlay above effects and damage;
   the battle interface stays above the arena. The fixed center-screen burst
   and duplicate generic impact over Dragon Ball's authored impact were removed.
7. **Resize and memory.** Actor positions, authored size tweens, combo progress,
   auras and endpoints reproject when the field changes. Cookie size is retained
   across resize. Phaser remains transparent Canvas 2D, with backing resolution
   capped at 2x CSS resolution / 960 pixels wide to limit mobile memory use.

## Animation families reviewed

- Basic and ranged: shared bitmap projectile follows palm to target torso.
- Melee/sword: approach, original pose/strike, target-row contact, return.
- Energy/spiral/cookie beams: original frames, live endpoints, uniform scale.
- Disc/orb/barrage/rain/rainbow: original families and hit schedules.
- Area/triangle/shield/bind/impact: existing sprites scaled to actors/field.
- Transformations: original Saiyan art and aura retained and resized uniformly.
- Healing presentation: same recipient-centered anchor is verified by the
  isolated visual fixture. The current web simulator emits damage events only;
  this change does **not** invent healing events, HP gains or new skills.

## Files

- `BattleView.tsx`: shared replay-to-render wiring; UID lookup, approach, hit
  coordinates, damage labels and HP overlay. Simulation calls are unchanged.
- `battle/combatGeometry.ts`, `CombatHealthBars.tsx`, `CombatSpriteEffects.tsx`:
  arena-local CSS pixel projection, health layer and shared bitmap renderer.
- `battle/BattleUnit.tsx`, `PhaserSpecials.tsx`, `portrait-battle.css`: UID,
  visual movement duration, runtime adapter and render-layer ordering.
- `public/combat/phaser/{visual-space,painted-specials,battle-runtime,grounded-actor}.mjs`:
  existing Phaser attack presentation and grounded actor adapter.
- Tests/fixtures: `combatGeometry.test.ts`, `battleLayout.test.ts`,
  `vertical-combat-audit.html`, `tools/vertical-combat-audit.tsx`,
  `tools/verify-vertical-attacks.py`.

## Verification

- Pure geometry covers all 126 heroes and 130 enemies/bosses, both sides and
  all five slots, at 360×640, 390×844, 412×915, 540×960 and 1280×720.
- Browser matrix: all 20 Dragon Ball specials plus Genki Dama and cookie at
  360×640, 390×844 and 412×915 (66 presentations); generic ranged/melee/sword,
  both directions, area, recipient-centered healing presentation, return and
  resize during a beam. Checks uniform sprite size, HP layer and restoration.
- Original horizontal `verify-phaser-specials.py`: 22 cases preserve hit counts,
  completion and cancellation with procedural attack shapes disabled.
- Real `BattleView` audit: basic/enemy/boss/Black Clover events, SSJ, Kamehameha,
  Genki Dama and completion. Its legacy minimum width assertion is replaced by
  a portrait-compatible threshold when running against the now-vertical app.
- `battleLayout.test.ts` had a stale minimum row of 55, while the existing
  portrait back row is 54. The assertion now checks the existing five rows
  explicitly; no formation coordinate changed.

Run the fixture server with `npx vite --config tools/combat-vite.config.ts`,
then `python tools/verify-vertical-attacks.py`. Browser screenshots are written
outside the repository into `build/artifacts/`.
