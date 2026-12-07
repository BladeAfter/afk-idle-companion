import type { HeroDef } from "@/game/heroes/types";

export const OFFICIAL_CLASSES = ["Warrior", "Tank", "Mage", "Assassin", "Ranger", "Support"] as const;
export type OfficialClass = (typeof OFFICIAL_CLASSES)[number];
export type Specialty = "healing" | "control" | "ward";
export const INFLICTED_EFFECTS = ["burn", "poison", "bleed", "freeze", "defense-down"] as const;
export type InflictedEffect = (typeof INFLICTED_EFFECTS)[number];
export type TargetPriority = "front" | "weak" | "group" | "threat" | "armored";
export type Growth = { hp: number; attack: number; defense: number; speed: number };
export type SkillEffect = { kind: InflictedEffect; duration: number; strength: number; chance: number };
export type ClassOverride = {
  class?: OfficialClass;
  priority?: TargetPriority;
  effects?: SkillEffect[];
};
export type CombatTuning = {
  growth?: Partial<Record<OfficialClass, Growth>>;
  balance?: Partial<Record<OfficialClass, { damage: number; specialDamage: number; damageReduction: number }>>;
  units?: Record<string, ClassOverride>;
};

type Assignment = { class: OfficialClass; specialty?: Specialty; effect?: InflictedEffect; reason: string; damage?: "physical" | "magic" };
const row = (role: OfficialClass, reason: string, options?: Omit<Assignment, "class" | "reason">): Assignment =>
  ({ class: role, reason, ...options });

const HEROES: Record<string, Assignment> = {
  "bc-asta": row("Warrior", "Espada antimagia e Corte do Exterminador", { effect: "defense-down" }),
  "bc-yuno": row("Mage", "Tornado do Espírito e magia de vento em área"),
  "bc-noelle": row("Mage", "Rugido do Dragão Marinho, magia ofensiva em área"),
  "bc-yami": row("Warrior", "Katana e Corte Dimensional", { effect: "defense-down" }),
  "bc-magna": row("Mage", "Bola de Fogo Explosiva", { effect: "burn" }),
  "bc-luck": row("Assassin", "Botas do Deus do Trovão e investidas rápidas"),
  "db-goku": row("Mage", "Kamehameha canalizado, ataque de ki"),
  "db-vegeta": row("Mage", "Final Flash, rajada de ki em área"),
  "db-gohan": row("Mage", "Masenko, rajada de energia"),
  "db-piccolo": row("Ranger", "Makankosappo de longo alcance e perfuração", { damage: "magic", effect: "defense-down" }),
  "db-trunks": row("Warrior", "Espada e Corte Relâmpago", { effect: "bleed" }),
  "db-goten": row("Mage", "Kamehameha Juvenil, projeção de ki"),
  "db-kuririn": row("Ranger", "Kienzan, disco preciso que corta à distância", { damage: "magic", effect: "bleed" }),
  "db-tenshinhan": row("Mage", "Kikoho projetado em área"),
  "db-yamcha": row("Warrior", "Rogafufuken, sequência física corpo a corpo"),
  "db-mestre-kame": row("Mage", "Kamehameha de Potência Máxima em área"),
  "db-android-18": row("Ranger", "Power Blitz, disparos concentrados", { damage: "magic" }),
  "db-android-17": row("Tank", "Barreira Explosiva e proteção com escudo"),
  "db-videl": row("Warrior", "Combo da Águia, sequência física próxima"),
  "db-pan": row("Mage", "Explosão da Donzela, ataque de ki em área"),
  "db-majin-boo": row("Mage", "Chuva de Ki em área e transformação de alvo", { specialty: "control" }),
  "db-uub": row("Mage", "Onda da Reencarnação, energia em área"),
  "db-chaos": row("Support", "Telecinese de interrupção, suporte por controle", { specialty: "control" }),
  "db-bardock": row("Ranger", "Canhão Espiritual, tiro concentrado à distância", { damage: "magic" }),
  "db-gogeta": row("Mage", "Stardust Breaker, explosão de energia"),
  "db-vegetto": row("Mage", "Final Kamehameha, rajada de energia em área"),
  "clover-adar": row("Tank", "Usa o escudo para provocar adversários e proteger aliados"),
  "clover-runa": row("Tank", "Usa o escudo para provocar adversários e proteger aliados"),
  "clover-mireth": row("Assassin", "Prioriza inimigos vulneráveis com cortes rápidos", { effect: "bleed" }),
  "clover-yarael": row("Support", "Cura feridos e concede regeneração", { specialty: "healing" }),
  "clover-tavian": row("Support", "Concede bônus de ataque, defesa e velocidade"),
  "clover-belric": row("Ranger", "Dispara à distância e perfura parte da defesa inimiga", { effect: "defense-down" }),
  "clover-rhoga": row("Tank", "Usa o escudo para provocar adversários e proteger aliados"),
  "clover-nyveth": row("Tank", "Usa o escudo para provocar adversários e proteger aliados"),
  "clover-kaiela": row("Assassin", "Prioriza inimigos vulneráveis com cortes rápidos", { effect: "bleed" }),
  "clover-renko": row("Assassin", "Prioriza inimigos vulneráveis com cortes rápidos", { effect: "bleed" }),
  "clover-saeli": row("Assassin", "Prioriza inimigos vulneráveis com cortes rápidos", { effect: "bleed" }),
  "clover-ammari": row("Support", "Cura feridos e concede regeneração", { specialty: "healing" }),
  "clover-velisse": row("Support", "Enfraquece e interrompe inimigos", { specialty: "control" }),
  "clover-tessara": row("Support", "Fortalece e protege aliados feridos com escudos", { specialty: "ward" }),
  "clover-ilyren": row("Ranger", "Dispara à distância e perfura parte da defesa inimiga"),
  "clover-erosk": row("Ranger", "Dispara à distância e perfura parte da defesa inimiga", { effect: "freeze" }),
  "clover-lothan": row("Warrior", "Ataca corpo a corpo e atinge outro alvo da mesma linha", { effect: "defense-down" }),
  "clover-tiravel": row("Mage", "Conjura magia ofensiva em área"),
  "clover-dorvan": row("Tank", "Usa o escudo para provocar adversários e proteger aliados"),
  "clover-aurevyn": row("Tank", "Usa o escudo para provocar adversários e proteger aliados"),
  "clover-isgarr": row("Tank", "Usa o escudo para provocar adversários e proteger aliados"),
  "clover-noxara": row("Assassin", "Prioriza inimigos vulneráveis com cortes rápidos", { effect: "bleed" }),
  "clover-serakis": row("Assassin", "Prioriza inimigos vulneráveis com cortes rápidos", { effect: "bleed" }),
  "clover-envira": row("Assassin", "Prioriza inimigos vulneráveis com cortes rápidos", { effect: "bleed" }),
  "clover-miradora": row("Support", "Cura feridos e concede regeneração", { specialty: "healing" }),
  "clover-velkanor": row("Support", "Enfraquece e interrompe inimigos", { specialty: "control" }),
  "clover-sayori": row("Ranger", "Dispara à distância e perfura parte da defesa inimiga", { effect: "burn" }),
  "clover-toriel": row("Ranger", "Dispara à distância e perfura parte da defesa inimiga", { effect: "defense-down" }),
  "clover-fenara": row("Ranger", "Dispara à distância e perfura parte da defesa inimiga", { effect: "poison" }),
  "clover-kharov": row("Warrior", "Ataca corpo a corpo e atinge outro alvo da mesma linha", { effect: "bleed" }),
  "clover-torvek": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-ilanor": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-bogdan": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-mavea": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-garren": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-nyra": row("Assassin", "Golpeia os alvos mais vulneráveis", { effect: "bleed" }),
  "clover-pietro": row("Assassin", "Golpeia os alvos mais vulneráveis"),
  "clover-ciela": row("Assassin", "Golpeia os alvos mais vulneráveis", { effect: "freeze" }),
  "clover-rakun": row("Assassin", "Golpeia os alvos mais vulneráveis", { effect: "bleed" }),
  "clover-brysa": row("Assassin", "Golpeia os alvos mais vulneráveis", { effect: "burn" }),
  "clover-fiora": row("Support", "Restaura vida e aplica regeneração a aliados", { specialty: "healing" }),
  "clover-emrik": row("Support", "Fortalece e ergue escudos para proteger aliados feridos", { specialty: "ward" }),
  "clover-nalia": row("Support", "Restaura vida e aplica regeneração a aliados", { specialty: "healing" }),
  "clover-quilian": row("Support", "Fortalece a equipe com bônus de combate"),
  "clover-hestri": row("Support", "Enfraquece e interrompe os adversários", { specialty: "control" }),
  "clover-louen": row("Ranger", "Atinge à distância e atravessa armadura"),
  "clover-begra": row("Ranger", "Atinge à distância e atravessa armadura", { effect: "defense-down" }),
  "clover-ornik": row("Ranger", "Atinge à distância e atravessa armadura"),
  "clover-tassil": row("Ranger", "Atinge à distância e atravessa armadura"),
  "clover-renilde": row("Warrior", "Pressiona a linha de frente com golpes amplos"),
  "clover-obel": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-kernis": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-sadren": row("Assassin", "Golpeia os alvos mais vulneráveis", { effect: "bleed" }),
  "clover-viska": row("Assassin", "Golpeia os alvos mais vulneráveis", { effect: "defense-down" }),
  "clover-nvir": row("Support", "Fortalece e ergue escudos para proteger aliados feridos", { specialty: "ward" }),
  "clover-sahari": row("Support", "Restaura vida e aplica regeneração a aliados", { specialty: "healing" }),
  "clover-morwen": row("Support", "Fortalece a equipe com bônus de combate"),
  "clover-corsin": row("Support", "Enfraquece e interrompe os adversários", { specialty: "control" }),
  "clover-yaelis": row("Ranger", "Atinge à distância e atravessa armadura", { effect: "burn" }),
  "clover-klem": row("Ranger", "Atinge à distância e atravessa armadura"),
  "clover-delga": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-banor": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-saor": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-kosma": row("Assassin", "Golpeia os alvos mais vulneráveis", { effect: "freeze" }),
  "clover-lurion": row("Assassin", "Golpeia os alvos mais vulneráveis", { effect: "bleed" }),
  "clover-sivra": row("Assassin", "Golpeia os alvos mais vulneráveis", { effect: "poison" }),
  "clover-iveka": row("Support", "Fortalece a equipe com bônus de combate"),
  "clover-dastor": row("Ranger", "Atinge à distância e atravessa armadura", { effect: "defense-down" }),
  "clover-celka": row("Ranger", "Atinge à distância e atravessa armadura"),
  "clover-munir": row("Mage", "Canaliza magia em área", { effect: "burn" }),
  "clover-orvina": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-talvyr": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-keidra": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-azerin": row("Assassin", "Golpeia os alvos mais vulneráveis", { effect: "bleed" }),
  "clover-maelis": row("Assassin", "Golpeia os alvos mais vulneráveis", { effect: "defense-down" }),
  "clover-kiona": row("Support", "Restaura vida e aplica regeneração a aliados", { specialty: "healing" }),
  "clover-drasen": row("Support", "Enfraquece e interrompe os adversários", { specialty: "control" }),
  "clover-astrya": row("Ranger", "Atinge à distância e atravessa armadura", { effect: "defense-down" }),
  "clover-veldrik": row("Ranger", "Atinge à distância e atravessa armadura"),
  "clover-yrven": row("Warrior", "Pressiona a linha de frente com golpes amplos", { effect: "bleed" }),
  "clover-melora": row("Support", "Restaura vida e aplica regeneração a aliados", { specialty: "healing" }),
  "clover-bartel": row("Ranger", "Atinge à distância e atravessa armadura"),
  "clover-aldrek": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-vesna": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-kalira": row("Assassin", "Golpeia os alvos mais vulneráveis", { effect: "bleed" }),
  "clover-barzim": row("Support", "Enfraquece e interrompe os adversários", { specialty: "control" }),
  "clover-roden": row("Ranger", "Atinge à distância e atravessa armadura"),
  "clover-zilene": row("Ranger", "Atinge à distância e atravessa armadura", { effect: "defense-down" }),
  "clover-valkari": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-torinna": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-velgar": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-irenzo": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-glyra": row("Tank", "Protege a formação com escudo e provocação"),
  "clover-amarik": row("Assassin", "Golpeia os alvos mais vulneráveis", { effect: "bleed" }),
  "clover-cyren": row("Assassin", "Golpeia os alvos mais vulneráveis"),
  "clover-yasven": row("Assassin", "Golpeia os alvos mais vulneráveis"),
  "clover-dravelle": row("Assassin", "Golpeia os alvos mais vulneráveis", { effect: "burn" }),
  "clover-kestrel": row("Assassin", "Golpeia os alvos mais vulneráveis", { effect: "defense-down" }),
  "clover-zelith": row("Assassin", "Golpeia os alvos mais vulneráveis", { effect: "poison" }),
  "clover-salma": row("Support", "Restaura vida e aplica regeneração a aliados", { specialty: "healing" }),
  "clover-orlanis": row("Support", "Restaura vida e aplica regeneração a aliados", { specialty: "healing" }),
  "clover-tefrin": row("Support", "Fortalece e ergue escudos para proteger aliados feridos", { specialty: "ward" }),
  "clover-brunor": row("Support", "Fortalece e ergue escudos para proteger aliados feridos", { specialty: "ward" }),
  "clover-yssara": row("Support", "Enfraquece e interrompe os adversários", { specialty: "control" }),
  "clover-vernon": row("Support", "Fortalece a equipe com bônus de combate"),
  "clover-althea": row("Ranger", "Atinge à distância e atravessa armadura", { effect: "poison" }),
  "clover-brask": row("Ranger", "Atinge à distância e atravessa armadura", { effect: "defense-down" }),
  "clover-lissandre": row("Ranger", "Atinge à distância e atravessa armadura"),
  "clover-fernov": row("Ranger", "Atinge à distância e atravessa armadura", { effect: "burn" }),
  "clover-kharena": row("Ranger", "Atinge à distância e atravessa armadura", { effect: "freeze" }),
};

/** Original heroes share named weapon and spell families, never numeric ID or art heuristics. */
function originalHero(hero: Pick<HeroDef, "id" | "skills" | "element">): Assignment | undefined {
  if (!/^clover-\d+$/.test(hero.id)) return;
  const skill = hero.skills.find((item) => item.kind === "skill")?.name ?? "";
  const element = hero.element.toLowerCase();
  if (skill.startsWith("Bastião")) return row("Tank", skill + ", proteção da linha de frente");
  if (skill.startsWith("Flecha")) return row("Ranger", skill + ", tiro físico de precisão");
  if (skill.startsWith("Dança das Adagas")) return row("Assassin", skill + ", golpes rápidos contra alvos vulneráveis", { effect: "bleed" });
  if (/^(Lâmina|Lança|Punho)/.test(skill)) return row("Warrior", skill + ", ofensiva física de frente");
  if (skill.startsWith("Bênção")) {
    if (hero.id === "clover-73" || hero.id === "clover-83") return row("Support", skill + ", neutralização e redução do ataque adversário", { specialty: "control" });
    const healing = ["water", "lightning", "forest"].includes(element);
    return healing
      ? row("Support", skill + ", cura e limpeza de efeitos", { specialty: "healing" })
      : row("Support", skill + ", fortalecimento de aliados", element === "earth" || element === "ice" ? { specialty: "ward" } : undefined);
  }
  if (/^(Espiral|Cataclismo|Julgamento)/.test(skill)) {
    const reason = skill + ", magia ofensiva em área";
    if (element === "fire") return row("Mage", reason, { effect: "burn" });
    if (element === "ice") return row("Mage", reason, { effect: "freeze" });
    if (element === "anti-magic") return row("Mage", reason, { effect: "defense-down" });
    return row("Mage", reason);
  }
  return undefined;
}

const ENEMY_GROUPS: [number[], Assignment][] = [
  [[1, 11, 21, 51], row("Ranger", "Lança projetada ou arco de longo alcance")],
  [[2, 71, 83, 86, 90], row("Support", "Ofício ritual, clerical ou medicinal voltado à sobrevivência", { specialty: "healing" })],
  [[7, 8, 12, 17, 27, 33, 36, 42, 47, 54, 58, 61, 66, 72, 84, 85, 92, 98, 99], row("Tank", "Casco, armadura ou corpo maciço para proteger a linha de frente")],
  [[0, 3, 6, 10, 15, 19, 22, 24, 25, 28, 30, 35, 43, 46, 50, 53, 59, 60, 62, 67, 73, 74, 75, 81, 88, 93], row("Assassin", "Emboscada, mobilidade ou arma leve para alcançar alvos vulneráveis", { effect: "bleed" })],
  [[4, 14, 18, 20, 29, 31, 34, 37, 39, 48, 63, 65, 70, 77, 78, 82, 89, 95, 96], row("Warrior", "Carga, lâmina ou golpes corporais de linha de frente")],
  [[5, 91, 94], row("Mage", "Esporos ou secreções tóxicas em área", { effect: "poison" })],
  [[40, 41, 44, 79, 80], row("Mage", "Projéteis de fogo, calor ou sopro dracônico", { effect: "burn" })],
  [[26], row("Mage", "Rajada de geada com congelamento", { effect: "freeze" })],
  [[9, 13, 16, 23, 32, 38, 45, 49, 52, 55, 56, 57, 64, 68, 69, 76, 87, 97], row("Mage", "Conjuração, descarga elemental ou poder rúnico em área")],
];
const BOSS_GROUPS: [number[], Assignment][] = [
  [[0, 3, 11, 16, 18, 24], row("Warrior", "Lidera com golpes pesados, armas ou carga frontal")],
  [[2, 5, 12, 13, 26, 29], row("Tank", "Colosso ou guardião resistente com controle de frente")],
  [[1, 6, 9, 17, 19, 20], row("Assassin", "Predador móvel que pressiona a retaguarda", { effect: "bleed" })],
  [[4, 8, 10, 15, 21, 23, 27, 28], row("Mage", "Conjuração, cataclismo ou sopro de grande área")],
  [[7, 22], row("Mage", "Ferrão ou veneno espalhado em área", { effect: "poison" })],
  [[14, 25], row("Mage", "Devastação de chamas e queimadura", { effect: "burn" })],
];
const ENEMIES = Object.fromEntries(
  ([["enemy", ENEMY_GROUPS], ["boss", BOSS_GROUPS]] as const).flatMap(([group, entries]) =>
    entries.flatMap(([ids, entry]) => ids.map((id) => ["clover-" + group + "-" + id, entry] as const))),
);

export const OFFICIAL_GROWTH: Record<OfficialClass, Growth> = {
  Warrior: { hp: 1.03, attack: 1.06, defense: 1.04, speed: 0.025 },
  Tank: { hp: 1.13, attack: 0.93, defense: 1.15, speed: 0.012 },
  Mage: { hp: 0.96, attack: 1.09, defense: 0.94, speed: 0.03 },
  Assassin: { hp: 0.93, attack: 1.06, defense: 0.94, speed: 0.055 },
  Ranger: { hp: 0.97, attack: 1.05, defense: 0.98, speed: 0.04 },
  Support: { hp: 1.04, attack: 0.94, defense: 1.02, speed: 0.035 },
};

export const CLASS_STATS: Record<OfficialClass, { crit: number; critDamage: number; accuracy: number; evasion: number; resistance: number; magicDefense: number; priority: TargetPriority; back: boolean }> = {
  Warrior: { crit: .07, critDamage: 1.38, accuracy: .97, evasion: .01, resistance: .07, magicDefense: .86, priority: "front", back: false },
  Tank: { crit: .04, critDamage: 1.3, accuracy: .96, evasion: .005, resistance: .18, magicDefense: .91, priority: "front", back: false },
  Mage: { crit: .06, critDamage: 1.4, accuracy: .98, evasion: .01, resistance: .1, magicDefense: 1.06, priority: "group", back: true },
  Assassin: { crit: .18, critDamage: 1.54, accuracy: .98, evasion: .045, resistance: .05, magicDefense: .8, priority: "weak", back: true },
  Ranger: { crit: .085, critDamage: 1.4, accuracy: 1.03, evasion: .025, resistance: .07, magicDefense: .87, priority: "armored", back: true },
  Support: { crit: .04, critDamage: 1.3, accuracy: .97, evasion: .02, resistance: .14, magicDefense: 1.03, priority: "front", back: true },
};

const EFFECTS: Record<InflictedEffect, SkillEffect> = {
  burn: { kind: "burn", duration: 2, strength: .11, chance: .86 },
  poison: { kind: "poison", duration: 3, strength: .075, chance: .86 },
  bleed: { kind: "bleed", duration: 2, strength: .095, chance: .8 },
  freeze: { kind: "freeze", duration: 1, strength: 1, chance: .68 },
  "defense-down": { kind: "defense-down", duration: 2, strength: .16, chance: .9 },
};

export function classAssignment(hero: Pick<HeroDef, "id" | "class"> & Partial<Pick<HeroDef, "skills" | "element">>): Assignment {
  const explicit = HEROES[hero.id] ?? ENEMIES[hero.id];
  if (explicit) return explicit;
  const original = hero.skills && hero.element ? originalHero({ id: hero.id, skills: hero.skills, element: hero.element }) : undefined;
  if (original) return original;
  if (hero.class === "Fighter") return row("Warrior", "Compatibilidade com a classe anterior de combate físico");
  if (hero.class === "Healer") return row("Support", "Cura individual e em grupo", { specialty: "healing" });
  if (hero.class === "Controller") return row("Support", "Neutralização de ameaças", { specialty: "control" });
  return row(hero.class, "Classe registrada no catálogo");
}

export function classifyCatalogUnit<T extends HeroDef>(hero: T): T {
  return { ...hero, gearClass: hero.gearClass ?? hero.class, class: classAssignment(hero).class };
}

export function officialClass(hero: Pick<HeroDef, "id" | "class"> & Partial<HeroDef>, tuning?: CombatTuning): OfficialClass {
  return tuning?.units?.[hero.id]?.class ?? classAssignment(hero).class;
}

export function unitSpecialty(hero: HeroDef, tuning?: CombatTuning) {
  const assignment = classAssignment(hero);
  return tuning?.units?.[hero.id]?.class && tuning.units[hero.id]!.class !== assignment.class ? undefined : assignment.specialty;
}

export function unitEffects(hero: HeroDef, tuning?: CombatTuning): SkillEffect[] {
  const effect = classAssignment(hero).effect;
  return tuning?.units?.[hero.id]?.effects ?? (effect ? [EFFECTS[effect]] : []);
}

export function unitCategory(hero: HeroDef) {
  return hero.boss || hero.id.startsWith("clover-boss-") ? "boss" : hero.elite || ELITE_IDS.has(hero.id) ? "elite" : "normal";
}
const ELITE_IDS = new Set(["clover-enemy-14", "clover-enemy-75", "clover-enemy-85", "clover-enemy-96", "clover-enemy-99"]);

export const growthFor = (hero: HeroDef, tuning?: CombatTuning) => {
  const role = officialClass(hero, tuning);
  return tuning?.growth?.[role] ?? OFFICIAL_GROWTH[role];
};

export const recommendedRow = (hero: HeroDef, tuning?: CombatTuning) => CLASS_STATS[officialClass(hero, tuning)].back ? "back" : "front";
