import { afterEach, describe, expect, it } from 'vitest';
import { vipDirectCost, vipDef, vipLevelForExp, vipUnclaimedGiftLevels } from './vip';
import { idleLoot } from './economy';
import { actions, freshGame, getGame, replaceGame } from './store';
import { applyEconomyOps, initialCloudSave } from '@/lib/economy-policy';

afterEach(() => replaceGame(freshGame()));
describe('permanent VIP', () => {
 it('charges 10000 diamonds for VIP 1 when 20000 EXP is accumulated', () => {
  expect(vipDirectCost(20000,1)).toBe(10000);
  replaceGame({ ...freshGame(), diamonds:10000, vipExp:20000 });
  expect(actions.buyVipDirectLocal(1)).toBeNull();
  expect(getGame().diamonds).toBe(0);
  expect(getGame().vipExp).toBe(30000);
  expect(getGame().vip).toBe(1);
 });
 it('supports jumping to VIP 15 with all earlier gifts unlocked', () => {
  expect(vipLevelForExp(5000000)).toBe(15);
  expect(vipUnclaimedGiftLevels(15,[1,2])).toEqual([3,4,5,6,7,8,9,10,11,12,13,14,15]);
 });
 it('claims gifts once without minting diamonds', () => {
  replaceGame({ ...freshGame(), vip:1,vipExp:30000,diamonds:123 });
  expect(actions.claimVipGiftLocal(1)).toBeNull();
  expect(getGame().gold).toBe(100000);
  expect(getGame().diamonds).toBe(123);
  expect(actions.claimVipGiftLocal(1)).toBe('Presente VIP já resgatado');
  expect(getGame().gold).toBe(100000);
 });
 it('applies VIP 15 totals without stacking or extending diamond rewards', () => {
  const loot=idleLoot(1,36*3600000,15);
  expect(loot.gold).toBe(285120);
  expect(loot.exp).toBe(129600);
  expect(loot.diamonds).toBe(idleLoot(1,36*3600000,0).diamonds);
  expect(vipDef(15).extraDungeonAttempts).toBe(5);
  expect(vipDef(0).arenaDailyAttempts).toBe(5);
  expect(vipDef(0).arenaDailyPurchases).toBe(2);
  expect(vipDef(15).arenaDailyAttempts).toBe(20);
  expect(vipDef(15).arenaDailyPurchases).toBe(10);
 });
 it('credits heroic consumption once and not free grants or basic gold summons', () => {
  const save={...initialCloudSave(1000),diamonds:10000,gold:100000};
  const first=applyEconomyOps(save,[{kind:'summon',mode:'heroic',count:1}],'vip-consumption',1000,()=>0);
  expect(first.data['vipExp']).toBe(10000);
  const repeated=applyEconomyOps(first.data,[{kind:'summon',mode:'heroic',count:1}],'vip-consumption',1000,()=>0);
  expect(repeated.data['vipExp']).toBe(10000);
  const basic=applyEconomyOps(save,[{kind:'summon',mode:'basic',count:1}],'basic-no-vip',1000,()=>0);
  expect(basic.data['vipExp']).toBe(0);
  const gift=applyEconomyOps(save,[{kind:'daily'}],'grant-no-vip',1000);
  expect(gift.data['vipExp']).toBe(0);
 });
});
