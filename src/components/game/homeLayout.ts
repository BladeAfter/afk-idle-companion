/** Hotspot rectangles in source-image pixels (1086x1448 reference layout). */
export const STAGE_W = 1086;
export const STAGE_H = 1448;
export type Hotspot = { id: string; label: string; x: number; y: number; w: number; h: number };
export const HOTSPOTS: Hotspot[] = [
  { id: "profile", label: "Profile", x: 0, y: 0, w: 410, h: 145 },
  { id: "gold", label: "Gold", x: 432, y: 6, w: 200, h: 54 },
  { id: "diamonds", label: "Diamonds", x: 650, y: 6, w: 202, h: 54 },
  { id: "energy", label: "Energy", x: 872, y: 6, w: 202, h: 54 },
  { id: "events", label: "Events", x: 18, y: 150, w: 104, h: 112 },
  { id: "welfare", label: "Welfare", x: 18, y: 278, w: 104, h: 108 },
  { id: "daily", label: "Daily", x: 18, y: 400, w: 104, h: 110 },
  { id: "quests", label: "Quests", x: 18, y: 525, w: 104, h: 110 },
  { id: "mail", label: "Mail", x: 978, y: 145, w: 100, h: 100 },
  { id: "friends", label: "Friends", x: 978, y: 262, w: 100, h: 100 },
  { id: "ranking", label: "Ranking", x: 978, y: 378, w: 100, h: 102 },
  { id: "guide", label: "Guide", x: 978, y: 495, w: 100, h: 105 },
  { id: "arena", label: "Arena", x: 150, y: 340, w: 270, h: 200 },
  { id: "tower", label: "Tower", x: 740, y: 250, w: 220, h: 270 },
  { id: "campaign", label: "Campaign", x: 420, y: 400, w: 330, h: 360 },
  { id: "summon", label: "Summon", x: 120, y: 660, w: 310, h: 270 },
  { id: "guild", label: "Guild", x: 820, y: 630, w: 230, h: 270 },
  { id: "adventure", label: "Adventure", x: 420, y: 860, w: 330, h: 230 },
  { id: "nav-home", label: "Home", x: 28, y: 1270, w: 150, h: 140 },
  { id: "nav-heroes", label: "Heroes", x: 185, y: 1270, w: 130, h: 140 },
  { id: "nav-bag", label: "Bag", x: 320, y: 1270, w: 120, h: 140 },
  { id: "nav-battle", label: "Battle", x: 450, y: 1210, w: 190, h: 220 },
  { id: "nav-summon", label: "Summon", x: 660, y: 1270, w: 145, h: 140 },
  { id: "nav-guild", label: "Guild", x: 810, y: 1270, w: 120, h: 140 },
  { id: "nav-market", label: "Market", x: 935, y: 1270, w: 130, h: 140 },
];
