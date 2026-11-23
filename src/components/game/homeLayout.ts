/** Clickable rectangles in the 1280 × 576 horizontal reference composition. */
export const STAGE_W = 1280;
export const STAGE_H = 576;

export type Hotspot = { id: string; label: string; x: number; y: number; w: number; h: number };

export const HOTSPOTS: Hotspot[] = [
  { id: "profile", label: "Abrir perfil", x: 48, y: 0, w: 105, h: 94 },
  { id: "daily", label: "Recompensa diária", x: 151, y: 0, w: 88, h: 89 },
  { id: "nav-bag", label: "Abrir bolsa", x: 232, y: 0, w: 72, h: 82 },
  { id: "gold", label: "Comprar ouro", x: 451, y: 0, w: 181, h: 52 },
  { id: "diamonds", label: "Usar diamantes", x: 643, y: 0, w: 184, h: 52 },
  { id: "welfare", label: "Prerrogativas", x: 1042, y: 0, w: 91, h: 91 },
  { id: "events", label: "Eventos", x: 1132, y: 0, w: 96, h: 91 },
  { id: "guild", label: "Jornada da guilda", x: 1041, y: 87, w: 94, h: 90 },
  { id: "ranking", label: "Ranking e eventos", x: 1132, y: 87, w: 98, h: 91 },
  { id: "guide", label: "Plano do Alvorecer", x: 1132, y: 174, w: 105, h: 80 },
  { id: "friends", label: "Amigos e conversas", x: 59, y: 147, w: 77, h: 75 },
  { id: "mail", label: "Correio", x: 59, y: 223, w: 77, h: 75 },
  { id: "friends", label: "Amigos", x: 59, y: 299, w: 77, h: 75 },
  { id: "guide", label: "Guia do jogador", x: 59, y: 374, w: 77, h: 75 },
  { id: "arena", label: "Arena", x: 155, y: 61, w: 179, h: 211 },
  { id: "nav-market", label: "Mercado", x: 0, y: 280, w: 153, h: 196 },
  { id: "tower", label: "Templo da Transição", x: 342, y: 214, w: 178, h: 160 },
  { id: "campaign", label: "Abrir Campanha", x: 526, y: 54, w: 211, h: 282 },
  { id: "nav-summon", label: "Círculo de Convocação", x: 378, y: 312, w: 300, h: 171 },
  { id: "nav-guild", label: "Guilda", x: 898, y: 251, w: 191, h: 175 },
  { id: "nav-heroes", label: "Heróis", x: 684, y: 317, w: 199, h: 162 },
  { id: "nav-battle", label: "Continuar Campanha", x: 49, y: 466, w: 219, h: 104 },
  { id: "guide", label: "Código de resgate e guia", x: 269, y: 477, w: 79, h: 93 },
  { id: "quests", label: "Missões", x: 739, y: 481, w: 81, h: 89 },
  { id: "nav-guild", label: "Corporação", x: 817, y: 481, w: 81, h: 89 },
  { id: "nav-bag", label: "Sacola", x: 893, y: 481, w: 81, h: 89 },
  { id: "nav-heroes", label: "Herói", x: 970, y: 481, w: 82, h: 89 },
  { id: "quests", label: "Lista de missões", x: 1051, y: 481, w: 70, h: 89 },
  { id: "nav-home", label: "Início", x: 1121, y: 459, w: 110, h: 111 },
];

/** Vertical home: hotspots in % of the 955 × 1647 portrait art (plaques and bottom menu are painted in). */
export const PORTRAIT_SPOTS: { id: string; label: string; x: number; y: number; w: number; h: number }[] = [
  { id: "arena", label: "Arena", x: 2, y: 10, w: 26, h: 16 },
  { id: "campaign", label: "Campanha", x: 30, y: 13, w: 42, h: 27 },
  { id: "tower", label: "Torre", x: 74, y: 9, w: 24, h: 17 },
  { id: "events", label: "Fortuna", x: 2, y: 28, w: 26, h: 14 },
  { id: "nav-guild", label: "Guilda", x: 75, y: 28, w: 24, h: 15 },
  { id: "welfare", label: "Templo", x: 2, y: 43, w: 26, h: 15 },
  { id: "nav-summon", label: "Círculo de Convocação", x: 30, y: 43, w: 40, h: 18 },
  { id: "nav-heroes", label: "Heróis", x: 74, y: 44, w: 24, h: 16 },
  { id: "nav-market", label: "Mercado", x: 2, y: 59, w: 40, h: 17 },
  { id: "invites", label: "Convites", x: 68, y: 59, w: 30, h: 17 },
  { id: "nav-battle", label: "Menu Campanha", x: 4, y: 88, w: 19, h: 11 },
  { id: "nav-heroes", label: "Menu Heróis", x: 23, y: 88, w: 18, h: 11 },
  { id: "nav-home", label: "Início", x: 41, y: 85, w: 18, h: 14 },
  { id: "quests", label: "Missões", x: 59, y: 88, w: 18, h: 11 },
  { id: "nav-bag", label: "Sacola", x: 77, y: 88, w: 19, h: 11 },
];
