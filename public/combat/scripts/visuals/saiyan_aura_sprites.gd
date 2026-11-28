extends Node2D
## Authored flame animation, shared atlases, two sprites and no procedural outlines.
const PATHS := {"ssj":"res://assets/dragon-ball/vfx/aura-ssj.png","blue":"res://assets/dragon-ball/vfx/aura-blue.png","ultra":"res://assets/dragon-ball/vfx/aura-ultra.png"}
static var cache: Dictionary = {}
var controller
var rear: Sprite2D
var foreground: Sprite2D
var selected := ""
var frames: Array[Texture2D] = []
var frame_index := 0
static var ground_anchors: Dictionary = {}

func setup(owner_controller) -> void:
	controller=owner_controller
	name="SaiyanAuraSprites"
	var blend:=CanvasItemMaterial.new()
	blend.blend_mode=CanvasItemMaterial.BLEND_MODE_ADD
	rear=Sprite2D.new()
	rear.name="FlameEnvelope"
	rear.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR
	# Preserve the painted blue/gold volume on bright scenery; add light separately.
	add_child(rear)
	foreground=Sprite2D.new()
	foreground.name="ForegroundEnergy"
	foreground.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR
	foreground.material=blend
	foreground.z_index=2
	add_child(foreground)
	set_process(false)
	if ground_anchors.is_empty() and FileAccess.file_exists("res://assets/dragon-ball/vfx/aura-layout.json"):
		ground_anchors=JSON.parse_string(FileAccess.get_file_as_string("res://assets/dragon-ball/vfx/aura-layout.json"))

static func load_frames(form: String) -> Array[Texture2D]:
	if cache.has(form): return cache[form]
	var result: Array[Texture2D] = []
	if not PATHS.has(form) or not ResourceLoader.exists(PATHS[form]): return result
	var atlas: Texture2D=load(PATHS[form])
	var cell:=atlas.get_size()/Vector2(4,2)
	for i in range(8):
		var texture:=AtlasTexture.new()
		texture.atlas=atlas
		texture.region=Rect2(Vector2(i%4,i/4)*cell,cell)
		result.append(texture)
	cache[form]=result
	return result

func sync() -> void:
	if not controller.active_visual():
		hide()
		return
	var next: String=controller.pending if controller.transitioning and controller.pending!="base" else controller.form
	if controller.transitioning and controller.pending=="base" and not selected.is_empty(): next=selected
	if next!=selected:
		selected=next
		frames=load_frames(next)
	if frames.is_empty():
		hide()
		return
	show()
	var h: float=controller.actor.height
	var phase: float=controller.phase+controller.actor.hero_id*.13
	frame_index=int(phase*16)%8
	var boost: float=sin(clampf(controller.elapsed/1.1,0,1)*PI) if controller.transitioning else 0.0
	var size: float=h*(1.58+.10*boost)
	var fade: float=clampf((1.1-controller.elapsed)/.55,0,1) if controller.transitioning and controller.pending=="base" else 1.0
	var texture: Texture2D=frames[frame_index]
	rear.texture=texture
	rear.scale=Vector2.ONE*size/texture.get_height()
	var anchors: Array=ground_anchors.get(selected,[.94,.94,.94,.94,.94,.94,.94,.94])
	rear.position=Vector2(0,size*(.5-float(anchors[frame_index]))+h*.05)
	rear.modulate=Color(1,1,1,(.88+boost*.10)*fade)
	foreground.texture=frames[(frame_index+2)%8]
	foreground.scale=rear.scale
	foreground.position=Vector2(0,size*(.5-float(anchors[(frame_index+2)%8]))+h*.05)
	foreground.modulate=Color(1,1,1,(.10+boost*.08)*fade)
