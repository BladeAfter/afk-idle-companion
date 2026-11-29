extends Node2D
## Native Godot timelines: charge -> actual impact events -> cleanup.
signal impact(index: int)
signal finished(cancelled: bool)
const GenkiSpriteFX = preload("res://scripts/visuals/genki_sprite_fx.gd")
var genki_sprites: Node2D
static var definitions: Dictionary = {}
var game
var caster: Node2D
var victims: Array = []
var config: Dictionary = {}
var age := 0.0
var completed := false
var emitted := 0
var source := Vector2.ZERO
var destination := Vector2.ZERO
var destinations: Array[Vector2] = []
var charge := 0.5
var attack := 0.7
var duration := 1.7
var original := Vector2.ZERO
var original_z_index := 0
var melee_contact := Vector2.ZERO
var original_scale := Vector2.ONE
var original_rotation := 0.0
var original_texture: Texture2D
var original_offset := Vector2.ZERO
var pose_scale := Vector2.ONE
var hit_times: Array[float] = []

static func definition(hero: String, preference := "auto", counter := 0) -> Dictionary:
	if definitions.is_empty():
		var data = JSON.parse_string(FileAccess.get_file_as_string("res://assets/dragon-ball/specials.json"))
		for entry in data.skills: definitions[entry.id] = entry
	var result: Dictionary = definitions[hero].duplicate(true)
	result["targets"] = 1
	result["multiplier"] = 1.0
	if hero == "goku" and (preference == "genki_dama" or (preference == "auto" and counter % 2 == 1)):
		result.merge({"skill":"Genki Dama","type":"genki","charge":1250,"attack":700,"color":0x51d9ff,"accent":0xffffff,"targets":5,"multiplier":1.45,"hits":1},true)
	elif hero == "majin-boo" and (preference == "cookie" or (preference == "auto" and counter % 2 == 0)):
		result.merge({"skill":"Transformação em Biscoito","type":"cookie","charge":450,"attack":800,"color":0xff83dd,"accent":0xffe1fb,"hits":1},true)
	elif hero in ["vegetto","gogeta","majin-boo","android-18","android-17"]:
		result.targets = 3
	return result

func _ready() -> void:
	z_index = 950
	original = caster.position
	original_z_index = caster.z_index
	original_scale = caster.body.scale
	original_rotation = caster.body.rotation
	original_texture=caster.body.texture
	original_offset=caster.body.offset
	pose_scale=original_scale
	if config.id=="goku":
		var path := "res://assets/dragon-ball/goku-genki-dama-pose.png" if config.type=="genki" else "res://assets/dragon-ball/goku-kamehameha-pose.png"
		if ResourceLoader.exists(path):
			var texture: Texture2D=load(path)
			caster.body.texture=texture
			pose_scale=Vector2.ONE*caster.height/texture.get_height()
			caster.body.scale=pose_scale
			caster.body.offset=Vector2(0,-texture.get_height()*.42)
	var direction := 1.0 if victims[0].position.x > caster.position.x else -1.0
	source = caster.position + Vector2(direction * caster.height * 0.20, -caster.height * 0.62)
	if config.id=="goku" and config.type!="genki": source=caster.position+Vector2(direction*caster.height*.28,-caster.height*.43)
	if config.type == "cookie": source = caster.position + Vector2(0,-caster.height*0.95)
	for victim in victims: destinations.append(victim.position + Vector2(0,-victim.height*0.5))
	destination = destinations[0]
	# Move on the target's ground row, not its torso/effect anchor.
	# Both the sprite and its ground shadow travel together in the field's space.
	melee_contact = caster.get_parent().to_local(victims[0].global_position) - Vector2(direction*110,0)
	charge = float(config.charge)/1000.0
	attack = float(config.attack)/1000.0
	var count := int(config.get("hits",1))
	for i in range(count):
		var contact := 0.18
		if config.type in ["orb","disc","genki"]: contact = attack * 0.75
		elif config.type in ["combo","sword"]: contact = 0.16 + i * 0.10
		elif config.type in ["rain","rainbow","barrage"]: contact = 0.35 + i * 0.065
		elif config.type == "triangle": contact = 0.12 + i * 0.15
		hit_times.append(charge + contact)
	duration = maxf(charge+attack,hit_times[-1]) + 0.45
	caster.attacking = true
	if config.type=="genki":
		genki_sprites=GenkiSpriteFX.new()
		add_child(genki_sprites)
		genki_sprites.setup(self)
	queue_redraw()

func _process(delta: float) -> void:
	advance(delta * float(game.speed))

func advance(delta: float) -> void:
	if completed: return
	if not is_instance_valid(caster) or not caster.alive or not game.fighting:
		cancel()
		return
	age += delta
	if is_instance_valid(caster):
		var progress := clampf(age/charge,0,1)
		caster.body.scale = pose_scale * (1.0 + sin(progress*PI)*0.055 if age<charge else 1.0)
		if config.type in ["combo","sword"] and age >= charge:
			var t := age-charge
			var toward := clampf(t/0.14,0,1) * (1.0-clampf((t-attack+0.18)/0.18,0,1))
			caster.position = original.lerp(melee_contact,toward)
			caster.z_index = int(caster.position.y)
	while emitted < hit_times.size() and age >= hit_times[emitted]:
		emitted += 1
		impact.emit(emitted)
	if age >= duration: _finish(false)
	if is_instance_valid(genki_sprites): genki_sprites.sync()
	queue_redraw()

func cancel() -> void: _finish(true)

func _finish(cancelled: bool) -> void:
	if completed: return
	completed = true
	if is_instance_valid(genki_sprites): genki_sprites.hide()
	_restore()
	finished.emit(cancelled)
	queue_free()

func _restore() -> void:
	if is_instance_valid(caster):
		caster.position = original
		caster.z_index = original_z_index
		caster.attacking = false
		if is_instance_valid(caster.body):
			caster.body.texture=original_texture
			caster.body.offset=original_offset
			caster.body.scale = original_scale
			caster.body.rotation = original_rotation

func _exit_tree() -> void:
	if not completed:
		completed = true
		_restore()
		finished.emit(true)

static var painted_textures: Dictionary = {}

func _paint(path: String, columns: int, rows: int, row: int, frame: int, point: Vector2, size: Vector2, rotation_angle := 0.0, alpha := 1.0) -> void:
	if not painted_textures.has(path):
		var image := Image.load_from_file(ProjectSettings.globalize_path(path))
		painted_textures[path] = ImageTexture.create_from_image(image)
	var texture: Texture2D = painted_textures[path]
	var cell := texture.get_size() / Vector2(columns,rows)
	var region := Rect2(Vector2(frame % columns,row)*cell,cell)
	draw_set_transform(point,rotation_angle)
	draw_texture_rect_region(texture,Rect2(-size*.5,size),region,Color(1,1,1,clampf(alpha,0,1)))
	draw_set_transform(Vector2.ZERO)

func _element_row() -> int:
	var tint := Color("#%06x" % int(config.color))
	if tint.r>.75 and tint.g>.5: return 5
	if tint.g>tint.r*1.2 and tint.g>tint.b*1.1: return 1
	if tint.r>tint.g*1.2 and tint.b>tint.g*1.2: return 0
	if tint.r>tint.b*1.2: return 4
	if tint.b>tint.r*1.1: return 2
	return 3

func _paint_element(point: Vector2, size: float, alpha := 1.0) -> void:
	_paint("res://assets/combat/elements-atlas.png",4,6,_element_row(),int(age*16)%4,point,Vector2.ONE*size,0,alpha)

func _paint_family(row: int, point: Vector2, size: float, rotation_angle := 0.0, alpha := 1.0) -> void:
	_paint("res://assets/combat/skill-families.png",4,5,row,int(age*16)%4,point,Vector2.ONE*size,rotation_angle,alpha)

func _draw() -> void:
	if config.is_empty() or completed or config.type=="genki": return
	var t := age-charge
	if age<charge:
		_paint_element(source,lerpf(18,68,clampf(age/charge,0,1)))
		return
	var fade := 1.0-clampf((age-duration+.3)/.3,0,1)
	match str(config.type):
		"beam","spiral","cookie":
			if t<=attack:
				var end := source.lerp(destination,clampf(t/.18,0,1))
				var length := source.distance_to(end)
				var center := (source+end)*.5
				var angle := (end-source).angle()
				var blue: bool = str(config.id) in ["goku","goten","mestre-kame","vegetto"]
				var sheet := "res://assets/dragon-ball/vfx/kamehameha-beam-v2.png" if blue else "res://assets/combat/beam-families.png"
				var index := int(age*20)%8 if blue else int(age*20)%4
				var row := int(index/4) if blue else (1 if config.type=="cookie" or config.id=="piccolo" else 0)
				_paint(sheet,4,2 if blue else 4,row,index%4,center,Vector2(length/.93,maxf(70,float(config.get("width",25))*2.4)),angle,fade)
		"orb","disc":
			var progress := clampf(t/(attack*.75),0,1)
			var point := source.lerp(destination,progress*progress)
			if t<attack*.75+.1:
				if config.type=="disc": _paint_family(0,point,100,0,fade)
				else: _paint_element(point,75,fade)
		"barrage","rain","rainbow":
			var count := int(config.get("hits",5))
			for i in range(count):
				var progress := (t-float(i)*.065)/.35
				if progress<0 or progress>1: continue
				var start := destination+Vector2(-130+i*35,-300) if config.type=="rain" else source+Vector2(0,(i-count*.5)*8)
				_paint_element(start.lerp(destination,progress),55,fade)
		"combo","sword":
			if t<attack: _paint_family(1,destination,190,.65 if int(t/.1)%2 else -.65,fade)
		"triangle": _paint_family(4,destination,210,0,fade)
		"shield": _paint_family(2,source,lerpf(110,760,clampf(t/attack,0,1)),0,fade*.7)
		"bind": _paint_family(3,destination,230,0,fade)
	for contact in hit_times:
		var since := age-contact
		if since<0 or since>.4: continue
		for point in destinations: _paint_element(point,100+since*160,(1-since/.4)*fade)
