extends Node2D
## Presentation only. Never changes attack timing, damage, energy or source textures.
signal form_changed(form: String)
const LABELS := {"base":"Normal", "ssj":"Super Saiyajin", "blue":"Saiyajin Blue", "ultra":"Ultra Instinto"}
const COLORS := {"ssj":Color("ffd64a"), "blue":Color("29cfff"), "ultra":Color("dcecff")}
const SkinRig = preload("res://scripts/visuals/premium_skeleton_rig.gd")
const SkinProfiles = preload("res://scripts/visuals/skeletal_rig_profiles.gd")
const AuraSprites = preload("res://scripts/visuals/saiyan_aura_sprites.gd")
var skin_rig: Node2D
var actor
var overlay: Sprite2D
var aura: Node2D
var form := "base"
var pending := "base"
var transitioning := false
var elapsed := 0.0
var phase := 0.0
var atlas: Texture2D
var frames: Array[Texture2D] = []
var original_alpha := 1.0
var owns_draw := false
var draw_clock := 0.0

static func supports(id: int) -> bool:
	return id in [106,107]

static func default_form(id: int) -> String:
	return "ssj" if supports(id) else "base"

static func options(id: int) -> Array:
	return ["base","ssj","blue","ultra"] if id==106 else ["base","ssj","blue"] if id==107 else ["base"]

func setup(owner_actor) -> void:
	actor=owner_actor
	name="SaiyanTransformation"
	original_alpha=actor.body.self_modulate.a
	if is_instance_valid(actor.skeletal_rig): original_alpha=actor.skeletal_rig.original_self_modulate.a
	overlay=Sprite2D.new()
	overlay.name="TransformedPose"
	overlay.texture_filter=actor.body.texture_filter
	overlay.hide()
	actor.body.add_child(overlay)
	aura=AuraSprites.new()
	aura.z_index=-1
	actor.add_child(aura)
	aura.setup(self)

func request(next_form: String) -> bool:
	if next_form not in options(actor.hero_id): return false
	pending=next_form
	return true

func active_visual() -> bool:
	return actor.alive and actor.cookie_turns==0 and (form!="base" or transitioning)

func advance(delta: float) -> void:
	phase+=delta
	if not actor.alive:
		_release_draw()
		aura.hide()
		return
	if not transitioning and pending!=form and not actor.attacking and actor.cookie_turns==0:
		transitioning=true
		elapsed=0
	if transitioning:
		elapsed+=delta
		# Wait for any attack already started by combat; never seize its state or clock.
		if elapsed>=.55 and form!=pending and not actor.attacking and actor.cookie_turns==0:
			_load_form(pending)
		if elapsed>=1.1 and form==pending: transitioning=false
	if active_visual(): aura.show()
	else: aura.hide()
	if form!="base" and actor.cookie_turns==0 and not frames.is_empty():
		var path: String=actor.body.texture.resource_path
		var pose := 2 if path.contains("genki-dama-pose") else 1 if path.contains("kamehameha-pose") else 0
		overlay.texture=frames[mini(pose,frames.size()-1)]
		var ratio: float=actor.body.texture.get_height()/float(overlay.texture.get_height())
		overlay.scale=Vector2.ONE*ratio
		overlay.offset=actor.body.offset/ratio
		overlay.flip_h=actor.body.flip_h
		var flare: float=maxf(0,1.0-absf(elapsed-.55)/.18) if transitioning else 0.0
		overlay.modulate=Color(1+flare*.7,1+flare*.7,1+flare*.7)
		overlay.show()
		actor.body.self_modulate.a=0
		owns_draw=true
		if is_instance_valid(actor.skeletal_rig): actor.skeletal_rig.hide()
		_advance_skin_rig(delta,pose)
	else:
		_release_draw()
	draw_clock+=delta
	if draw_clock>=1.0/30.0:
		draw_clock=0
		aura.sync()

func _load_form(value: String) -> void:
	if is_instance_valid(skin_rig): skin_rig.free()
	if value!="base":
		var hero: String="goku" if actor.hero_id==106 else "vegeta"
		var path: String="res://assets/dragon-ball/transformations/"+hero+"-"+value+".png"
		if hero=="goku" and value=="blue": path="res://assets/dragon-ball/transformations/goku-blue-v2.png"
		if not ResourceLoader.exists(path):
			pending=form
			transitioning=false
			push_warning("Missing transformation art: "+path)
			return
		atlas=load(path)
		frames.clear()
		var count: int=3 if actor.hero_id==106 else 1
		for i in range(count):
			var frame := AtlasTexture.new()
			frame.atlas=atlas
			frame.region=Rect2(i*atlas.get_width()/float(count),0,atlas.get_width()/float(count),atlas.get_height())
			frames.append(frame)
	else:
		frames.clear()
		atlas=null
		overlay.texture=null
	form=value
	form_changed.emit(form)

func _advance_skin_rig(delta: float, pose: int) -> void:
	if not actor.skeletal_prototype_enabled:
		if is_instance_valid(skin_rig): skin_rig.hide()
		overlay.self_modulate.a=1
		return
	if pose!=0:
		if is_instance_valid(skin_rig):
			skin_rig.suspend_for_special_pose=true
			skin_rig.advance(delta)
		else: overlay.self_modulate.a=1
		return
	if not is_instance_valid(skin_rig):
		var definition: Dictionary=SkinProfiles.definition(actor.hero_id,form)
		if definition.is_empty(): return
		skin_rig=SkinRig.new()
		overlay.self_modulate.a=1
		overlay.add_child(skin_rig)
		skin_rig.setup(actor,overlay,definition)
		skin_rig.phase=phase
	skin_rig.suspend_for_special_pose=false
	skin_rig.advance(delta)

func _release_draw() -> void:
	overlay.hide()
	if owns_draw:
		# A visible skeletal mesh owns the base draw, otherwise restore the original sprite.
		actor.body.self_modulate.a=0 if is_instance_valid(actor.skeletal_rig) and actor.skeletal_rig.visible else original_alpha
		owns_draw=false
