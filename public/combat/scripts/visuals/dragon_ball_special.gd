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

func _orb(point: Vector2, radius: float, color: Color, fade := 1.0) -> void:
	for i in range(13,-1,-1):
		var ratio := float(i)/13.0
		var r := radius*lerpf(.16,1.7,ratio)
		var tint := color.lerp(Color.WHITE,pow(1-ratio,2.0))
		draw_circle(point,maxf(1,r),Color(tint,(.10+(1-ratio)*.32)*fade))
	draw_circle(point,radius*.20,Color(1,1,1,.95*fade))
	draw_arc(point,radius*1.16,0,TAU,40,Color(color,.75*fade),2.0,true)

func _draw() -> void:
	if config.is_empty() or completed: return
	if config.type=="genki": return # Textured sprite animation owns the entire Genki Dama presentation.
	var color := Color("#%06x" % int(config.color))
	var accent := Color("#%06x" % int(config.accent))
	var t := age-charge
	var direction := (destination-source).normalized()
	var normal := direction.orthogonal()
	if age < charge:
		var p := clampf(age/charge,0,1)
		var point := source + Vector2(0,-155) if config.type == "genki" else source
		var radius := lerpf(12,88,p) if config.type == "genki" else lerpf(7,32,p)
		_orb(point,radius,color)
		for i in range(14):
			var angle := float(i)/14.0*TAU+age*1.4
			var outer := point+Vector2.from_angle(angle)*(radius+22+(1-p)*75)
			draw_line(outer,point+Vector2.from_angle(angle)*(radius+5),Color(color,0.7),2,true)
		return
	var fade := 1.0-clampf((age-duration+0.3)/0.3,0,1)
	match str(config.type):
		"beam","spiral","cookie":
			var reach := clampf(t/0.18,0,1)
			var end := source.lerp(destination,reach)
			var width := float(config.get("width",25)) * fade
			if config.type == "cookie": width = 8.0*fade
			if t <= attack:
				draw_line(source,end,Color(color,0.12*fade),width*2.8,true)
				draw_line(source,end,Color(color,0.85*fade),width,true)
				draw_line(source,end,Color(accent,fade),maxf(1,width*.32),true)
				_orb(end,maxf(4,width*.6),color,fade)
				_orb(source,maxf(4,width*.55),color,fade)
				if config.type=="beam":
					for band in range(2):
						var flow:=PackedVector2Array()
						for i in range(33):
							var along:=float(i)/32.0*source.distance_to(end)
							flow.append(source+direction*along+normal*sin(along*.04-age*22+band*PI)*width*.3)
						draw_polyline(flow,Color(accent,.45*fade),1.5,true)
				if config.type in ["spiral","cookie"]:
					var points := PackedVector2Array()
					for i in range(61):
						var along := float(i)/60.0*source.distance_to(end)
						points.append(source+direction*along+normal*sin(along*.06-age*24)*(width*.65+7))
					draw_polyline(points,accent,3,true)
		"genki","orb","disc":
			var start := source+Vector2(0,-155) if config.type == "genki" else source
			var p := clampf(t/(attack*.75),0,1)
			var point := start.lerp(destination,p*p)
			var radius := 88.0 if config.type=="genki" else 29.0
			if t<attack*.75+0.1:
				if config.type=="disc":
					draw_set_transform(point,0,Vector2(1,0.22))
					_orb(Vector2.ZERO,45,color,fade)
					draw_set_transform(Vector2.ZERO)
				else: _orb(point,radius,color,fade)
		"barrage","rain","rainbow":
			var count := int(config.get("hits",5))
			var rainbow := [Color("ff72be"),Color("ffd65a"),Color("71ffae"),Color("79cfff"),Color("c68aff")]
			for i in range(count):
				var p := (t-float(i)*.065)/.35
				if p<0 or p>1: continue
				var start := destination+Vector2(-130+i*35,-300) if config.type=="rain" else source+Vector2(0,(i-count*.5)*8)
				var point := start.lerp(destination,p)
				_orb(point,15,rainbow[i%5] if config.type=="rainbow" else color)
		"combo","sword":
			if t<attack:
				var flip := 1.0 if int(t/.10)%2==0 else -1.0
				draw_line(destination+Vector2(-65,-50*flip),destination+Vector2(65,50*flip),color,9 if config.type=="sword" else 5,true)
				draw_line(destination+Vector2(-65,-50*flip),destination+Vector2(65,50*flip),Color.WHITE,2,true)
		"triangle":
			var radius := 95.0-35.0*fmod(t,.15)/.15
			var points := PackedVector2Array([destination+Vector2(0,-radius),destination+Vector2(radius*.9,radius*.6),destination+Vector2(-radius*.9,radius*.6),destination+Vector2(0,-radius)])
			draw_polyline(points,Color(color,fade),5,true)
		"shield":
			var radius := lerpf(45,380,clampf(t/attack,0,1))
			draw_circle(source,radius,Color(color,.06*fade))
			draw_arc(source,radius,0,TAU,80,Color(color,fade),4,true)
		"bind":
			for i in range(3):
				draw_set_transform(destination+Vector2(0,(i-1)*35),0,Vector2(1,.25))
				draw_arc(Vector2.ZERO,75,0,TAU,40,Color(color,fade),5,true)
				draw_set_transform(Vector2.ZERO)
	for contact in hit_times:
		var since := age-contact
		if since<0 or since>.4: continue
		for point in destinations:
			var radius := 12+since*180
			draw_arc(point,radius,0,TAU,36,Color(color,(1-since/.4)*fade),4,true)
			for i in range(10):
				var ray := Vector2.from_angle(float(i)/10*TAU)
				draw_line(point+ray*radius*.55,point+ray*radius,Color(accent,1-since/.4),2,true)
