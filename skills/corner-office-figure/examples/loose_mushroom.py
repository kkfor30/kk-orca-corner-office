"""Makes the practice model for way C: a mushroom with no skeleton, in centimetres, off the ground and facing sideways, with a painted cap.
blender -b --factory-startup -P loose_mushroom.py -- <file.glb>"""
import bpy, math, sys
from mathutils import Matrix, Vector
bpy.ops.wm.read_factory_settings(use_empty=True); K = 40.

def mat(name, rgb, rough=.7, image=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough
    if image: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = image; m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    return m
def ball(at, r, m, seg=64, squash=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=[v * K for v in at]); o = bpy.context.object; o.scale = [v * K for v in (r if hasattr(r, '__len__') else (r,) * 3)]; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o

W, H = 512, 256; px = [0.] * (W * H * 4); dots = [(.08, .72, .055), (.22, .60, .04), (.34, .76, .05), (.47, .62, .045), (.60, .74, .055), (.72, .60, .04), (.86, .74, .05), (.96, .58, .035), (.15, .88, .05), (.55, .90, .05), (.80, .90, .045)]
for j in range(H):
    v = (j + .5) / H
    for i in range(W):
        u = (i + .5) / W; c = (.98, .93, .84) if any(math.hypot(min(abs(u - a), 1 - abs(u - a)) * 2 * math.cos((v - .5) * math.pi), v - b) < r for a, b, r in dots) else (.24, .52, .60) if v > .5 else (.93, .80, .62)
        px[(j * W + i) * 4:(j * W + i) * 4 + 4] = (*c, 1)
img = bpy.data.images.new('cap', W, H); img.pixels.foreach_set(px); img.pack()
cream, dark, blush, boots = mat('stem', (.86, .72, .52)), mat('ink', (.012, .008, .012), .15), mat('blush', (.85, .28, .22)), mat('boots', (.10, .24, .28))
ball((0, 0, .34), (.25, .23, .32), cream, 96); ball((0, 0, .62), (.27, .25, .24), cream, 96); cap = ball((0, 0, .86), (.62, .60, .40), mat('cap', (1, 1, 1), .5, img), 160)
for v in cap.data.vertices:
    if v.co.z < 0: v.co.z *= .22
for k in (1, -1):
    ball((k * .12, -.03, .065), (.10, .14, .065), boots, 32); a = ball((k * .30, -.03, .36), (.065, .065, .15), cream, 32); a.rotation_euler = (0, k * -.55, 0)
    ball((k * .105, -.226, .63), (.036, .02, .046), dark, 32); ball((k * .105 + .012, -.243, .645), (.012, .008, .013), mat('shine', (1, 1, 1), .2), 16); ball((k * .185, -.185, .565), (.034, .014, .022), blush, 24)
bpy.ops.mesh.primitive_torus_add(major_radius=.035 * K, minor_radius=.0065 * K, location=(0, -.236 * K, .585 * K), rotation=(math.radians(82), 0, 0)); o = bpy.context.object; o.data.materials.append(dark)
bpy.context.view_layer.update(); T = Matrix.Translation((90, -35, 22)) @ Matrix.Rotation(math.radians(90), 4, 'Z')
for o in list(bpy.context.scene.objects): o.matrix_world = T @ o.matrix_world
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format='GLB'); print('saved', sys.argv[-1])
