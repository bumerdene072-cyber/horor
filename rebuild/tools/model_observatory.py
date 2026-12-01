"""Build original low-poly PBR architecture with Blender 4.3."""
import bpy
import math
import sys
from pathlib import Path

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

def material(name, color, metallic, roughness):
    result=bpy.data.materials.new(name)
    result.diffuse_color=(*color,1)
    result.use_nodes=True
    shader=result.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*color,1)
    shader.inputs['Metallic'].default_value=metallic
    shader.inputs['Roughness'].default_value=roughness
    return result

obsidian=material('Obsidian',(.021,.016,.028),.23,.26)
bronze=material('Brushed bronze',(.36,.21,.086),.77,.31)
gold=material('Champagne gold',(.71,.48,.21),.87,.24)
stone=material('Basalt',(.031,.025,.036),.08,.62)
luminous=material('Violet glass',(.24,.092,.42),.35,.32)
shader=luminous.node_tree.nodes.get('Principled BSDF')
shader.inputs['Emission Color'].default_value=(.28,.066,.58,1)
shader.inputs['Emission Strength'].default_value=.55

def finish(name,mat):
    ob=bpy.context.object
    ob.name=name
    ob.data.materials.append(mat)
    return ob

def cylinder(name,x,y,z,r,d,mat,vertices=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=d,location=(x,y,z))
    return finish(name,mat)

def ring(name,x,y,z,r,thickness,mat,angle=0):
    bpy.ops.mesh.primitive_torus_add(major_segments=56,minor_segments=7,major_radius=r,minor_radius=thickness,
        location=(x,y,z),rotation=(angle,0,0))
    return finish(name,mat)

cylinder('Foundation',0,0,-.34,16.5,.70,stone,80)
cylinder('Polished obsidian floor',0,0,-.025,16.2,.07,obsidian,80)
for r in [2.1,3.85,8.95,11.1,14.35,15.85]:
    ring('Engraved bronze orbit',0,0,.015,r,.025,bronze)

for i in range(12):
    a=i*math.tau/12
    x,y=14.15*math.cos(a),14.15*math.sin(a)
    if y < -8:
        continue
    cylinder('Foot',x,y,.18,.69,.36,stone,10)
    cylinder('Gold collar',x,y,.44,.58,.12,gold,10)
    cylinder('Fluted column',x,y,2.6,.39,4.3,stone,10)
    for j in range(8):
        angle=j*math.tau/8
        cylinder('Bronze flute',x+.36*math.cos(angle),y+.36*math.sin(angle),2.6,.047,4.18,bronze,6)
    cylinder('Capital',x,y,4.7,.67,.29,gold,10)
    bpy.ops.mesh.primitive_cone_add(vertices=8,radius1=.72,radius2=.14,depth=1.74,location=(x,y,5.66))
    finish('Observatory tower',obsidian)
    cylinder('Tower light',x,y,6.51,.16,.25,luminous,12)

# Merge by material to keep the architecture to five draw calls.
for mat in (obsidian, bronze, gold, stone, luminous):
    meshes=[ob for ob in bpy.context.scene.objects if ob.type=='MESH' and ob.data.materials[0]==mat]
    if len(meshes)<2:
        continue
    bpy.ops.object.select_all(action='DESELECT')
    for ob in meshes:
        ob.select_set(True)
    bpy.context.view_layer.objects.active=meshes[0]
    bpy.ops.object.join()
    bpy.context.object.name=mat.name+' geometry'

out=Path(sys.argv[sys.argv.index('--')+1])
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_animations=False,export_yup=True)
