import { describe, expect, it } from 'vitest';
import { heroById } from '@/game/heroes';
import { GEAR, canEquip, SLOT_OF } from '@/game/equipment/catalog';
import { emptyEquip } from './progression';
import { recommendBestEquipment, summarizeHeroEquipment } from './equipmentSummary';

const hero = heroById('bc-asta');
if (!hero) throw new Error('Required test hero is missing');
const weapon = GEAR.find(item => item.type === 'sword' && canEquip(item, hero));
if (!weapon) throw new Error('Required compatible weapon is missing');

describe('equipment recommendations', () => {
 it('reports only real equipped bonuses and six displayed slots', () => {
  const summary = summarizeHeroEquipment(hero, 1, hero.stars, emptyEquip(), { weapon: weapon.id });
  expect(summary.attack).toBe(weapon.value);
  expect(summary.maxHp).toBe(0);
  expect(summary.defense).toBe(0);
  expect(summary.speed).toBe(0);
  expect(summary.equippedCount).toBe(1);
  expect(summary.totalSlots).toBe(6);
  expect(summary.activeSetBonus).toBeNull();
 });
 it('never recommends the only copy worn by another hero', () => {
  const inventory = { [weapon.id]: 1 };
  const worn = { other: { weapon: weapon.id } };
  const before = JSON.stringify({ inventory, worn });
  const plan = recommendBestEquipment(hero, 1, hero.stars, emptyEquip(), inventory, worn);
  expect(plan.changes).toEqual([]);
  expect(JSON.stringify({ inventory, worn })).toBe(before);
 });
 it('uses an available duplicate without stripping another hero', () => {
  const plan = recommendBestEquipment(hero, 1, hero.stars, emptyEquip(), { [weapon.id]: 2 }, { other: { weapon: weapon.id } });
  expect(plan.changes.map(change => change.recommended.id)).toEqual([weapon.id]);
  expect(plan.after.attack).toBe(weapon.value);
 });
 it('preserves class restrictions and never downgrades equipped items', () => {
  const compatible = GEAR.filter(item => SLOT_OF[item.type] === 'weapon' && canEquip(item, hero)).sort((a,b) => b.value-a.value);
  const best = compatible[0];
  if (!best) throw new Error('Missing equipment');
  const inventory = Object.fromEntries(GEAR.map(item => [item.id,1]));
  const plan = recommendBestEquipment(hero, 1, hero.stars, emptyEquip(), inventory, { [hero.id]: { weapon: best.id } });
  expect(plan.changes.some(change => change.slot === 'weapon')).toBe(false);
  expect(plan.changes.every(change => canEquip(change.recommended,hero))).toBe(true);
 });
});
