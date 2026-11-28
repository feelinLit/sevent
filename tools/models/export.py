import bpy, sys
argv = sys.argv[sys.argv.index("--")+1:]
out = argv[0]; maxsub = int(argv[1]) if len(argv)>1 else 1
exclude = set(argv[2].split(',')) if len(argv)>2 and argv[2] else set()
vl = bpy.context.view_layer
# realize collection instances (wheels etc.) manually
import mathutils
for o in list(bpy.data.objects):
    if o.type=='EMPTY' and o.instance_type=='COLLECTION' and o.instance_collection:
        ic=o.instance_collection
        if ic.name in ('roue','etrie'):
            o.instance_type='NONE'; continue
        off=mathutils.Matrix.Translation(-ic.instance_offset)
        for src in ic.all_objects:
            if src.type!='MESH': continue
            n=src.copy(); n.parent=None
            n.matrix_world = o.matrix_world @ off @ src.matrix_world
            n.name='INST_'+ic.name.strip()+'_'+src.name
            bpy.context.scene.collection.objects.link(n)
        o.instance_type='NONE'
if len(argv)>3 and argv[3]=='gls':
    import math
    k=0.213
    for side,(x) in (('L',-0.74),('R',0.74)):
        for axle,y in (('F',1.2),('B',-1.35)):
            for n in ('Plane06.000','Plane06.001'):
                src=bpy.data.objects[n]; c=src.copy(); c.parent=None
                c.matrix_world = mathutils.Matrix.Translation((x,y,-0.415)) @ mathutils.Matrix.Rotation(math.radians(90 if x>0 else -90),4,'Z') @ mathutils.Matrix.Scale(k,4)
                c.name='WHEEL_'+side+axle+'_'+('rim' if n.endswith('000') else 'tyre')
                bpy.context.scene.collection.objects.link(c)
# drop non-renderable stuff
for o in list(bpy.data.objects):
    hidden = o.hide_render or any(c.hide_render for c in o.users_collection)
    if hidden or o.type in ('CAMERA','LIGHT','FONT','LATTICE','EMPTY','ARMATURE') and o.type not in ('EMPTY','ARMATURE','LATTICE'):
        if o.type not in ('EMPTY','ARMATURE','LATTICE'):
            bpy.data.objects.remove(o, do_unlink=True)
for o in list(bpy.data.objects):
    if o.type=='MESH' and (o.name in exclude or o.name.startswith('Plan.') or len(o.data.polygons)<=2):
        bpy.data.objects.remove(o, do_unlink=True)
for o in bpy.data.objects:
    if o.type=='MESH':
        for m in o.modifiers:
            if m.type=='SUBSURF':
                m.levels = min(m.levels, maxsub); m.render_levels = min(m.render_levels, maxsub)
# ---- material roles
import re, json
cfg = json.loads(argv[4]) if len(argv)>4 else {}
ROLE = {
 'paint':  dict(c=(0.9,0.9,0.9,1), m=0.6, r=0.25),
 'glass':  dict(c=(0.02,0.03,0.04,1), m=0.0, r=0.05, a=0.55),
 'chrome': dict(c=(0.8,0.8,0.82,1), m=1.0, r=0.18),
 'tyre':   dict(c=(0.035,0.035,0.035,1), m=0.0, r=0.85),
 'trim':   dict(c=(0.03,0.03,0.03,1), m=0.1, r=0.55),
 'light_red': dict(c=(0.6,0.02,0.02,1), m=0.0, r=0.2, e=(1,0.05,0.03)),
 'light_amber': dict(c=(1,0.5,0.0,1), m=0.0, r=0.2),
 'light_white': dict(c=(0.95,0.97,1,1), m=0.0, r=0.1, e=(0.9,0.95,1)),
 'interior': dict(c=(0.06,0.06,0.065,1), m=0.0, r=0.8),
}
mats={}
def role_mat(r):
    if r in mats: return mats[r]
    m=bpy.data.materials.new(r); m.use_nodes=True
    b=[n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]; d=ROLE[r]
    b.inputs['Base Color'].default_value=d['c']; b.inputs['Metallic'].default_value=d['m']; b.inputs['Roughness'].default_value=d['r']
    if 'a' in d: b.inputs['Alpha'].default_value=d['a']; m.surface_render_method='BLENDED'
    if 'e' in d: b.inputs['Emission Color'].default_value=(*d['e'],1); b.inputs['Emission Strength'].default_value=1.0
    mats[r]=m; return m
mrules=[(re.compile(k),v) for k,v in cfg.get('mat',{}).items()]
orules=[(re.compile(k),v) for k,v in cfg.get('obj',{}).items()]
for o in bpy.data.objects:
    if o.type!='MESH': continue
    orole=next((v for k,v in orules if k.search(o.name)),None)
    if orole and not o.material_slots: o.data.materials.append(None)
    for i,sl in enumerate(o.material_slots):
        r=orole or (next((v for k,v in mrules if sl.material and k.search(sl.material.name)),None))
        if r:
            sl.link='DATA'
            o.data.materials[i]=role_mat(r)
# ---- normalize: apply modifiers happens at export; here compute bbox & transform roots
import mathutils, math
dg=bpy.context.evaluated_depsgraph_get()
meshes=[o for o in bpy.data.objects if o.type=='MESH' and o.name in bpy.context.scene.objects]
for o in meshes:
    if o.modifiers:
        e=o.evaluated_get(dg); nm=bpy.data.meshes.new_from_object(e, preserve_all_data_layers=True, depsgraph=dg)
        o.modifiers.clear(); o.data=nm
dg.update()
rot=mathutils.Matrix.Rotation(math.radians(cfg.get('rotz',0)),4,'Z')
mn=mathutils.Vector((1e9,)*3); mx=-mn
for o in meshes:
    e=o.evaluated_get(dg)
    for c in e.bound_box:
        w=rot@e.matrix_world@mathutils.Vector(c); mn=mathutils.Vector(map(min,mn,w)); mx=mathutils.Vector(map(max,mx,w))
L=mx.y-mn.y; k=cfg.get('length',4.8)/L
T=mathutils.Matrix.Scale(k,4)@mathutils.Matrix.Translation((-(mn.x+mx.x)/2,-(mn.y+mx.y)/2,-mn.z))@rot
for o in bpy.data.objects:
    if o.parent is None:
        o.matrix_world = T @ o.matrix_world
print("NORMALIZED k=",k,"L=",L)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_visible=False, use_renderable=True,
    export_apply=True, export_yup=True, export_cameras=False, export_lights=False,
    export_animations=False, export_skins=False, export_image_format='AUTO')
print("EXPORTED", out)
