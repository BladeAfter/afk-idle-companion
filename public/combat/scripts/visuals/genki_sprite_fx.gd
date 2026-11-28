extends Node2D
## Generated raster animation, driven exclusively by the existing special timeline.
const ORB_PATH := "res://assets/dragon-ball/vfx/genki-orb.png"
const IMPACT_PATH := "res://assets/dragon-ball/vfx/genki-impact.png"
static var sheets: Dictionary = {}
var timeline
var orb: Sprite2D
var trails: Array[Sprite2D] = []
var motes: Array[Sprite2D] = []
var impacts: Array[Sprite2D] = []
var orb_frames: Array[Texture2D] = []
var impact_frames: Array[Texture2D] = []
var blend: CanvasItemMaterial

static func frames(path: String) -> Array[Texture2D]:
	if sheets.has(path): return sheets[path]
	var result: Array[Texture2D] = []
	if not ResourceLoader.exists(path): return result
	var texture: Texture2D=load(path)
	var cell:=texture.get_size()/Vector2(4,2)
	for i in range(8):
		var frame:=AtlasTexture.new()
		frame.atlas=texture
		frame.region=Rect2(Vector2(i%4,i/4)*cell,cell)
		result.append(frame)
	sheets[path]=result
	return result

func setup(special) -> void:
	timeline=special
	name="GenkiDamaSpriteAnimation"
	orb_frames=frames(ORB_PATH)
	impact_frames=frames(IMPACT_PATH)
	blend=CanvasItemMaterial.new()
	blend.blend_mode=CanvasItemMaterial.BLEND_MODE_ADD
	for i in range(3): trails.append(_sprite("EnergyTrail"+str(i)))
	orb=_sprite("SpiritBomb")
	for i in range(8): motes.append(_sprite("GatheredKi"+str(i)))
	for i in range(timeline.destinations.size()): impacts.append(_sprite("Impact"+str(i)))
	sync()

func _sprite(label: String) -> Sprite2D:
	var sprite:=Sprite2D.new()
	sprite.name=label
	sprite.material=blend
	sprite.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR
	add_child(sprite)
	sprite.hide()
	return sprite

func _show(sprite: Sprite2D, textures: Array[Texture2D], frame: int, at: Vector2, size: float, opacity: float) -> void:
	if textures.is_empty() or opacity<=0 or size<=0:
		sprite.hide()
		return
	sprite.texture=textures[clampi(frame,0,textures.size()-1)]
	sprite.position=at
	sprite.scale=Vector2.ONE*size/sprite.texture.get_height()
	sprite.modulate=Color(1,1,1,clampf(opacity,0,1))
	sprite.show()

func flight_point(progress: float) -> Vector2:
	var start: Vector2=timeline.source+Vector2(0,-155)
	var p:=clampf(progress,0,1)
	return start.lerp(timeline.destination,p*p)

func sync() -> void:
	if timeline.completed:
		hide()
		return
	var age: float=timeline.age
	var frame:=int(age*16.0)%8
	var start: Vector2=timeline.source+Vector2(0,-155)
	var contact: float=timeline.hit_times[0]
	var travel: float=contact-timeline.charge
	if age<timeline.charge:
		var p:=clampf(age/timeline.charge,0,1)
		var size:=lerpf(45,255,smoothstep(0,1,p))
		_show(orb,orb_frames,frame,start,size,1)
		for i in range(motes.size()):
			var phase:=fposmod(age*.8+i/8.0,1)
			var angle:=TAU*i/8.0+age*.32
			var radius:=lerpf(140,12,phase)
			_show(motes[i],orb_frames,(frame+i)%8,start+Vector2.from_angle(angle)*radius,lerpf(22,8,phase),sin(phase*PI)*.7)
	elif age<contact:
		for mote in motes: mote.hide()
		var progress: float=(age-timeline.charge)/travel
		_show(orb,orb_frames,frame,flight_point(progress),255,1)
		for i in range(trails.size()):
			var behind: float=progress-(i+1)*.075
			_show(trails[i],orb_frames,(frame+7-i)%8,flight_point(behind),220-i*28,.22-i*.055 if behind>=0 else 0)
	else:
		orb.hide()
		for trail in trails: trail.hide()
		for mote in motes: mote.hide()
	# Eight non-looping impact frames occupy the existing post-contact interval.
	var since: float=age-contact
	var lifetime: float=maxf(.01,timeline.duration-contact)
	for i in range(impacts.size()):
		if since<0 or since>=lifetime:
			impacts[i].hide()
			continue
		var p:=since/lifetime
		_show(impacts[i],impact_frames,mini(7,int(p*8)),timeline.destinations[i],335 if i==0 else 245,1-smoothstep(.7,1,p))
