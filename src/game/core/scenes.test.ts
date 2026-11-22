import { expect, it } from "vitest";
import { sceneIndex } from "./scenes";
it("changes scene every 5 stages and loops after 40", () => {
  expect(sceneIndex(1)).toBe(0); expect(sceneIndex(5)).toBe(0); expect(sceneIndex(6)).toBe(1);
  expect(sceneIndex(200)).toBe(39); expect(sceneIndex(201)).toBe(0);
});
import { towerWorld, stageForScene } from "./scenes";
it("tower world changes every 10 floors", () => {
  expect(towerWorld(10).name).toBe("Floresta Encantada");
  expect(towerWorld(11).name).toBe("Fortaleza Vulcânica");
  expect(towerWorld(45).name).toBe("Santuário Celestial");
  expect(sceneIndex(stageForScene(4))).toBe(3);
});
