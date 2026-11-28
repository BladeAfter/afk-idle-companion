extends Node2D
## Texture-preserving Skeleton2D presentation. No gameplay or effect ownership.
static var mesh_cache: Dictionary = {}
var actor
var sprite: Sprite2D
var profile: Dictionary
var skeleton: Skeleton2D
var mesh: Polygon2D
var bones: Dictionary = {}
var pivots: Dictionary = {}
var rest_positions: Dictionary = {}
var reference_texture: Texture2D
var original_self_modulate := Color.WHITE
var phase := 0.0
var state := "idle"
var forced_state := ""
var transition := 0.0
var recover_time := 0.0
var lod_clock := 0.0
var paused := false
var amplitude := 1.0
var debug_bones := false
var rest_only := false
var overlay: Node2D
var build_microseconds := 0
var last_pose_microseconds := 0
var pose_updates := 0
var suspend_for_special_pose := false

class Overlay extends Node2D:
	var rig
	func _draw() -> void:
		if not rig.debug_bones: return
		for entry in rig.profile.bones:
			var bone: Bone2D=rig.bones[entry.name]
			var point:=to_local(bone.global_position)
			draw_circle(point,5,Color("ffd46f"))
			if not str(entry.parent).is_empty():
				var parent: Bone2D=rig.bones[entry.parent]
				draw_line(to_local(parent.global_position),point,Color("42d5dd"),2,true)

func setup(owner_actor, body: Sprite2D, definition: Dictionary) -> void:
	actor=owner_actor
	sprite=body
	profile=definition
	if profile.get("version",1)>=2: phase=fposmod(float(profile.hero_id)*.73,TAU)
	reference_texture=body.texture
	original_self_modulate=body.self_modulate
	name="PremiumSkeleton"
	var started:=Time.get_ticks_usec()
	skeleton=Skeleton2D.new()
	skeleton.name="Skeleton2D"
	add_child(skeleton)
	for entry in profile.bones:
		var bone:=Bone2D.new()
		bone.name=entry.name
		bone.set_autocalculate_length_and_angle(false)
		bone.set_length(30)
		var pivot:=Vector2(entry.pivot[0],entry.pivot[1])
		pivots[entry.name]=pivot
		var parent_pivot: Vector2=pivots.get(entry.parent,Vector2.ZERO)
		bone.position=pivot-parent_pivot
		bone.rest=bone.transform
		if str(entry.parent).is_empty(): skeleton.add_child(bone)
		else: bones[entry.parent].add_child(bone)
		bone.rest=bone.transform
		bones[entry.name]=bone
		rest_positions[entry.name]=bone.position
	var mesh_data:=_mesh_data()
	mesh=Polygon2D.new()
	mesh.name="SkinnedOriginalTexture"
	mesh.texture=reference_texture
	mesh.texture_filter=body.texture_filter
	mesh.material=body.material
	mesh.polygon=mesh_data.vertices
	mesh.uv=mesh_data.vertices
	# Polygon2D UVs address the source sheet directly. Never allocate cropped PNGs.
	if reference_texture is AtlasTexture and (reference_texture.region.position!=Vector2.ZERO or reference_texture.region.size!=reference_texture.atlas.get_size()):
		mesh.texture=reference_texture.atlas
		var atlas_uv:=PackedVector2Array()
		for point in mesh_data.vertices: atlas_uv.append(reference_texture.region.position+point)
		mesh.uv=atlas_uv
	mesh.polygons=mesh_data.triangles
	add_child(mesh)
	mesh.skeleton=mesh.get_path_to(skeleton)
	for entry in profile.bones:
		mesh.add_bone(skeleton.get_path_to(bones[entry.name]),mesh_data.weights[entry.name])
	_sync_origin()
	overlay=Overlay.new()
	overlay.rig=self
	overlay.z_index=100
	add_child(overlay)
	build_microseconds=Time.get_ticks_usec()-started
	set_process(false)

func _mesh_data() -> Dictionary:
	var key: String=str(profile.get("key",str(profile.hero_id)+":reference"))+":"+str(profile.grid_cells)
	if mesh_cache.has(key): return mesh_cache[key]
	var vertices:=PackedVector2Array()
	var triangles: Array[PackedInt32Array]=[]
	var weights: Dictionary={}
	var cells:=int(profile.grid_cells)
	var size:=Vector2(profile.image_size[0],profile.image_size[1])
	for entry in profile.bones: weights[entry.name]=PackedFloat32Array()
	for y in range(cells+1):
		for x in range(cells+1):
			var point:=Vector2(float(x)/cells,float(y)/cells)*size
			vertices.append(point)
			var influences:=weights_at(point)
			for entry in profile.bones: weights[entry.name].append(float(influences.get(entry.name,0)))
	for y in range(cells):
		for x in range(cells):
			var a:=y*(cells+1)+x
			triangles.append(PackedInt32Array([a,a+1,a+cells+2]))
			triangles.append(PackedInt32Array([a,a+cells+2,a+cells+1]))
	var result: Dictionary={"vertices":vertices,"triangles":triangles,"weights":weights}
	mesh_cache[key]=result
	return result

func weights_at(point: Vector2) -> Dictionary:
	if profile.get("weight_mode","")=="landmarks": return _landmark_weights(point)
	for region in profile.regions:
		var polygon:=PackedVector2Array()
		for p in region.polygon: polygon.append(Vector2(p[0],p[1]))
		if not Geometry2D.is_point_in_polygon(point,polygon): continue
		var distance:=INF
		for i in range(polygon.size()):
			distance=minf(distance,point.distance_to(Geometry2D.get_closest_point_to_segment(point,polygon[i],polygon[(i+1)%polygon.size()])))
		var weight:=smoothstep(0,float(region.feather),distance)
		var parent:=_parent_name(str(region.bone))
		return {str(region.bone):lerpf(.3,1.0,weight),parent:1.0-lerpf(.3,1.0,weight)}
	if point.y<510: return {"Head":1.0}
	if point.y<635: return {"Chest":1.0}
	if point.y<755: return {"Spine":1.0}
	if point.y<845: return {"Pelvis":1.0}
	var side: String="L" if point.x<600 else "R"
	if point.y<970: return {"Thigh"+side:1.0}
	if point.y<1100: return {"Calf"+side:1.0}
	return {"Foot"+side:1.0}

func _landmark_weights(point: Vector2) -> Dictionary:
	var face: Array=profile.face_rect
	if Rect2(face[0],face[1],face[2],face[3]).has_point(point): return {"Head":1.0}
	for capsule in profile.rigid_capsules:
		var a:=Vector2(capsule.a[0],capsule.a[1])
		var b:=Vector2(capsule.b[0],capsule.b[1])
		if point.distance_to(Geometry2D.get_closest_point_to_segment(point,a,b))<float(capsule.radius): return {str(capsule.bone):1.0}
	for capsule in profile.limb_capsules:
		var a:=Vector2(capsule.a[0],capsule.a[1])
		var b:=Vector2(capsule.b[0],capsule.b[1])
		var distance:=point.distance_to(Geometry2D.get_closest_point_to_segment(point,a,b))
		var radius:=float(capsule.radius)
		if distance<radius:
			var bone_name: String=capsule.bone
			var amount:=lerpf(.45,1.0,smoothstep(0,radius*.55,radius-distance))
			return {bone_name:amount,_parent_name(bone_name):1-amount}
	var bands: Array=profile.body_bands
	if point.y<float(bands[0]): return {"Head":1.0}
	if point.y<float(bands[1]): return {"Chest":1.0}
	if point.y<float(bands[2]): return {"Spine":1.0}
	if point.y<float(bands[3]): return {"Pelvis":1.0}
	var side: String="L" if point.x<float(profile.split_x) else "R"
	if point.y<pivots["Calf"+side].y: return {"Thigh"+side:1.0}
	if point.y<pivots["Foot"+side].y: return {"Calf"+side:1.0}
	return {"Foot"+side:1.0}

func _parent_name(bone_name: String) -> String:
	for entry in profile.bones:
		if entry.name==bone_name: return str(entry.parent)
	return "Root"

func _sync_origin() -> void:
	var origin:=sprite.offset-reference_texture.get_size()*.5
	skeleton.position=origin
	mesh.position=origin
	scale.x=-1.0 if sprite.flip_h else 1.0

func advance(delta: float) -> void:
	if not is_instance_valid(sprite): return
	if not actor.is_visible_in_tree(): return
	var canvas_transform:=sprite.get_global_transform_with_canvas()
	var padding:=reference_texture.get_height()*canvas_transform.get_scale().length()
	if not get_viewport_rect().grow(padding).has_point(canvas_transform.origin): return
	var external_pose: bool=sprite.texture!=reference_texture or actor.cookie_turns>0 or not actor.alive or suspend_for_special_pose
	if external_pose:
		if state!="external_pose": reset_to_rest()
		visible=false
		sprite.self_modulate=original_self_modulate
		transition=0
		state="external_pose"
		return
	visible=true
	sprite.self_modulate=Color(original_self_modulate,0)
	_sync_origin()
	if paused: return
	var next_state:=forced_state
	if next_state.is_empty():
		if actor.attacking: next_state="attack";recover_time=.25
		elif recover_time>0: next_state="recover";recover_time=maxf(0,recover_time-delta)
		elif actor.stun_turns>0: next_state="stunned"
		elif actor.energy>=85: next_state="ready"
		else: next_state="idle"
	state=next_state
	phase+=delta
	transition=move_toward(transition,0.0 if rest_only else 1.0,delta/maxf(.01,float(profile.transition_seconds)))
	lod_clock+=delta
	var displayed_height: float=reference_texture.get_height()*absf(sprite.global_scale.y)
	var interval:=1.0/30.0 if displayed_height<280 else 0.0
	if lod_clock<interval: return
	var elapsed:=lod_clock
	lod_clock=0
	var began:=Time.get_ticks_usec()
	_apply_pose(elapsed)
	last_pose_microseconds=Time.get_ticks_usec()-began
	if debug_bones: overlay.queue_redraw()

func _apply_pose(delta: float) -> void:
	pose_updates+=1
	var weight:=transition*clampf(amplitude,0.0,1.0)
	var breath:=sin(phase*TAU/3.8)
	var secondary:=sin(phase*TAU/4.6-.7)
	var blend:=1.0-exp(-delta*13.0)
	var motion_scale:=float(profile.get("motion_scale",1.0))
	for entry in profile.bones:
		var bone: Bone2D=bones[entry.name]
		var angle:=0.0
		var offset:=Vector2.ZERO
		match str(entry.name):
			"Pelvis": offset=Vector2(breath*.3,-breath*.25)
			"Spine": offset.y=-breath*.65
			"Chest": offset.y=-breath*1.7;angle=breath*.002
			"Neck": offset.y=-breath*.25
			"Head": angle=sin(phase*TAU/5.5)*.007
			"UpperArmL": angle=breath*.014
			"ForearmL": angle=sin(phase*TAU/3.8-.3)*.014
			"HandL": angle=secondary*.009
			"UpperArmR": angle=-breath*.012
			"ForearmR": angle=-sin(phase*TAU/3.8-.4)*.018
			"HandR": angle=-secondary*.01
			"HairRoot": angle=secondary*.004
			"HairLeft": angle=sin(phase*TAU/4.6-1.1)*.012
			"HairRight": angle=sin(phase*TAU/4.6-1.6)*.014
			"Forelock": angle=sin(phase*TAU/4.6-.5)*.007
			"BeltTail": angle=sin(phase*TAU/4.1-1.0)*.025
			"ClothL": angle=secondary*.007
			"ClothR": angle=-sin(phase*TAU/4.6-1.2)*.008
		# Additional hair/cape/cloth chains are authored per hero, never guessed.
		if entry.get("secondary") is Dictionary:
			var secondary_config: Dictionary=entry.secondary
			angle+=sin(phase*TAU/float(secondary_config.get("period",4.5))-float(secondary_config.get("lag",0.8)))*float(secondary_config.get("swing",0.01))
		if state=="ready" and str(entry.name) in ["UpperArmL","ForearmL","UpperArmR"]: angle+=.02
		if state=="attack" and str(entry.name) in ["UpperArmL","ForearmL","UpperArmR","ForearmR"]: angle+=.04
		if state=="recover" and entry.name=="Head": angle-=.008
		if state=="stunned": angle*=.3
		offset*=motion_scale*float(profile.get("breath_gain",1.0))
		if entry.name!="Head": angle*=float(profile.get("sway_gain",1.0))
		bone.rotation=lerp_angle(bone.rotation,angle*weight,blend)
		bone.position=bone.position.lerp(rest_positions[entry.name]+offset*weight,blend)
	_solve_leg("L")
	_solve_leg("R")

func _solve_leg(side: String) -> void:
	var hip: Bone2D=bones["Thigh"+side]
	var knee: Bone2D=bones["Calf"+side]
	var foot: Bone2D=bones["Foot"+side]
	var hip_point:=skeleton.to_local(hip.global_position)
	var target:=Vector2(profile.foot_anchors["Foot"+side][0],profile.foot_anchors["Foot"+side][1])
	var rest_upper: Vector2=pivots["Calf"+side]-pivots["Thigh"+side]
	var rest_lower: Vector2=pivots["Foot"+side]-pivots["Calf"+side]
	var a:=rest_upper.length()
	var b:=rest_lower.length()
	var direction:=target-hip_point
	var distance:=clampf(direction.length(),absf(a-b)+.001,a+b-.001)
	var bend:=1.0 if rest_upper.cross(rest_lower)>=0 else -1.0
	var upper_angle:=direction.angle()-bend*acos(clampf((a*a+distance*distance-b*b)/(2*a*distance),-1,1))
	hip.rotation=upper_angle-rest_upper.angle()-(hip.get_parent().global_rotation-skeleton.global_rotation)
	var knee_point:=skeleton.to_local(knee.global_position)
	knee.rotation=(target-knee_point).angle()-rest_lower.angle()-(hip.global_rotation-skeleton.global_rotation)
	foot.rotation=-(knee.global_rotation-skeleton.global_rotation)
	# Pin the end effector after the analytic solve to remove fractional drift.
	foot.position=knee.to_local(skeleton.to_global(target))

func reset_to_rest() -> void:
	for entry in profile.bones: bones[entry.name].apply_rest()
	transition=0
	phase=0

func _exit_tree() -> void:
	if is_instance_valid(sprite): sprite.self_modulate=original_self_modulate

func statistics() -> Dictionary:
	var data:=_mesh_data()
	return {"bones":bones.size(),"vertices":data.vertices.size(),"triangles":data.triangles.size(),"texture_shared":mesh.texture==reference_texture or (reference_texture is AtlasTexture and mesh.texture==reference_texture.atlas),"build_us":build_microseconds,"pose_us":last_pose_microseconds,"state":state,"hero":profile.hero_id,"max_influences":2,"pose_updates":pose_updates,"mobile_pose_hz":30,"mesh_cache_entries":mesh_cache.size()}
