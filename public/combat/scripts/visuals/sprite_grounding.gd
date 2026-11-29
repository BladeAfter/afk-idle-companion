extends RefCounted
## Visual coordinates only. Actor roots, timers, targeting and damage remain unchanged.
static var book: Dictionary = {}
static func metric(actor, sprite: Sprite2D) -> Dictionary:
	if book.is_empty(): book=JSON.parse_string(FileAccess.get_file_as_string("res://assets/rigs/sprite-grounding.json"))
	var path: String=sprite.texture.resource_path
	var key: String=path.get_file()
	if sprite.texture is AtlasTexture:
		path=sprite.texture.atlas.resource_path
		if path.contains("/transformations/"):
			var hero: String="106" if path.get_file().begins_with("goku") else "107"
			var form: String="blue" if "blue" in path else "ultra" if "ultra" in path else "ssj"
			key="form-"+hero+"-"+form+".png"
			if hero=="106" and form=="ssj" and sprite.texture.region.position.x>0:
				key="goku-ssj-genki.png" if sprite.texture.region.position.x>sprite.texture.region.size.x*1.5 else "goku-ssj-kame.png"
	if not book.has(key):
		key=("clover-boss-" if actor.get_meta("boss",false) else "clover-enemy-")+str(actor.get_meta("encounter_id",0))+".png" if actor.has_meta("encounter_id") else "hero-"+str(actor.hero_id)+".png"
	return book.get(key,{"bounds":[0,0,1,1],"foot":[.5,1],"flying":false})

static func apply(actor) -> void:
	if not is_instance_valid(actor.body) or actor.body.texture==null: return
	var body: Sprite2D=actor.body
	var m:=metric(actor,body)
	var span: float=maxf(.2,float(m.foot[1])-float(m.bounds[1]))
	var stamp: int=body.texture.get_instance_id()
	if actor.get_meta("ground_texture",0)!=stamp:
		actor.set_meta("ground_texture",stamp)
		if not actor.attacking and actor.cookie_turns==0: body.scale=Vector2.ONE*actor.height/(body.texture.get_height()*span)
	var visual: Sprite2D=body
	if is_instance_valid(actor.transformation) and is_instance_valid(actor.transformation.overlay) and actor.transformation.overlay.visible and actor.transformation.overlay.texture!=null:
		visual=actor.transformation.overlay
		m=metric(actor,visual)
	var size: Vector2=visual.texture.get_size()
	var x: float=1.0-float(m.foot[0]) if visual.flip_h else float(m.foot[0])
	var point: Vector2=(Vector2(x,float(m.foot[1]))-Vector2(.5,.5))*size+visual.offset
	if visual!=body: point=visual.transform*point
	var display_height: float=size.y*maxf(.2,float(m.foot[1])-float(m.bounds[1]))*absf(visual.scale.y)
	if visual!=body: display_height*=absf(body.scale.y)
	var hover: float=display_height*.11 if bool(m.flying) else 0.0
	body.position=-body.transform.basis_xform(point)-Vector2(0,hover)
	actor.set_meta("ground_flying",bool(m.flying))
	actor.z_index=roundi(actor.position.y)
	if is_instance_valid(actor.health):
		actor.health.size.x=display_height*.8
		actor.health.position=Vector2(-actor.health.size.x*.5,-display_height*1.09-hover)
	if is_instance_valid(actor.mana):
		actor.mana.size.x=display_height*.8
		actor.mana.position=Vector2(-actor.mana.size.x*.5,-display_height*1.025-hover)
