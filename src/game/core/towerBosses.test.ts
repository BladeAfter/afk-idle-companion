import { describe, expect, it } from "vitest";
import { TOWER_BOSSES, isBossFloor, towerEnemyTeam, worldBoss, worldIndex } from "./towerBosses";
import { TOWER_WORLDS } from "./scenes";
import { WORLD_AMBIENCE, worldAmbience } from "./ambience";

describe("tower world bosses", () => {
  it("has one exclusive boss per tower world", () => {
    expect(TOWER_BOSSES).toHaveLength(TOWER_WORLDS.length);
    expect(new Set(TOWER_BOSSES.map((b) => b.id)).size).toBe(TOWER_WORLDS.length);
    expect(TOWER_BOSSES.every((b) => b.battleAsset && b.portraitAsset)).toBe(true);
  });

  it("brings the boss on every 10th floor and it belongs to that world", () => {
    expect(isBossFloor(9)).toBe(false);
    expect(isBossFloor(10)).toBe(true);
    expect(worldIndex(10)).toBe(0);
    expect(worldIndex(20)).toBe(1);
    expect(worldBoss(10)!.id).toBe(TOWER_BOSSES[0]!.id);
    expect(worldBoss(20)!.id).toBe(TOWER_BOSSES[1]!.id);
    expect(worldBoss(95)!.id).toBe(TOWER_BOSSES[Math.floor(94 / 10) % TOWER_WORLDS.length]!.id);
  });

  it("boss floors lead the team with the world boss and keep five enemies", () => {
    const bossFloor = towerEnemyTeam(10);
    expect(bossFloor).toHaveLength(5);
    expect(bossFloor[0]!.id).toBe(TOWER_BOSSES[0]!.id);
    const normal = towerEnemyTeam(9);
    expect(normal).toHaveLength(5);
    expect(normal.some((e) => e.id.startsWith("tower-boss-"))).toBe(false);
  });

  it("each world has its own ambience kind and motion", () => {
    expect(WORLD_AMBIENCE).toHaveLength(TOWER_WORLDS.length);
    expect(new Set(WORLD_AMBIENCE.map((a) => a.kind)).size).toBe(TOWER_WORLDS.length);
    expect(worldAmbience(1)!.kind).toBe("forest");
    expect(worldAmbience(10)!.kind).toBe("forest");
    expect(worldAmbience(11)!.kind).toBe("vulcan");
    expect(worldAmbience(20)!.kind).toBe("vulcan");
  });
});
