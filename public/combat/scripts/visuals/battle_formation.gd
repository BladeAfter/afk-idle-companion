extends RefCounted
## Two front positions closer to the opponent, three rear positions behind.
const HERO_HEIGHT := 112.0
const ENEMY_HEIGHT := 100.0
const BOSS_HEIGHT := 120.0
const COMBAT_HERO_HEIGHT := 150.0
const COMBAT_ENEMY_HEIGHT := 140.0
const COMBAT_BOSS_HEIGHT := 165.0

static func slots(enemy := false, expanded := false) -> Array[Vector2]:
	var area := Vector2(1244,684 if expanded else 466)
	var normalized: Array[Vector2]=[Vector2(.39,.64),Vector2(.39,.82),Vector2(.25,.55),Vector2(.25,.73),Vector2(.25,.91)]
	var result: Array[Vector2]=[]
	for point in normalized:
		result.append(Vector2(1.0-point.x if enemy else point.x,point.y)*area)
	return result

static func height_for(slot: int, enemy := false, boss := false, expanded := false) -> float:
	var ys := [.64,.82,.55,.73,.91]
	var depth: float=.88+(float(ys[clampi(slot,0,4)])-.55)/.36*.20
	return (684.0 if expanded else 466.0)*.145*depth*(1.08 if boss else 1.0)
