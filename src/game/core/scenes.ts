/** 40 AI battle backdrops; the scene changes every SCENE_EVERY stages and loops after 40. */
export const SCENE_COUNT = 40;
export const SCENE_EVERY = 5;
export const sceneIndex = (stage: number) => Math.floor((Math.max(1, stage) - 1) / SCENE_EVERY) % SCENE_COUNT;

/** Tower worlds: the environment changes every 10 floors (scene = 1-based backdrop number). */
export const TOWER_WORLDS = [
  { name: "Floresta Encantada", scene: 4 }, { name: "Fortaleza Vulcânica", scene: 2 },
  { name: "Palácio Glacial", scene: 25 }, { name: "Reino das Sombras", scene: 12 },
  { name: "Santuário Celestial", scene: 6 }, { name: "Deserto Esquecido", scene: 8 },
  { name: "Abismo Oceânico", scene: 13 }, { name: "Reino dos Dragões", scene: 31 },
  { name: "Dimensão Astral", scene: 22 },
] as const;
export const towerWorld = (floor: number) => TOWER_WORLDS[Math.floor((Math.max(1, floor) - 1) / 10) % TOWER_WORLDS.length]!;
/** BattleSetup.scene is a stage number; convert a backdrop number into the first stage that shows it. */
export const stageForScene = (scene: number) => (scene - 1) * SCENE_EVERY + 1;
