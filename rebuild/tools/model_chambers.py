"""Build four original PBR instrument mounts with Blender.

blender -b --python tools/model_chambers.py -- /path/to/output
"""
import math
import sys
from pathlib import Path

import bpy

out = Path(sys.argv[sys.argv.index("--") + 1])
out.mkdir(parents=True, exist_ok=True)


def material(name, color, metallic, roughness):
    result = bpy.data.materials.new(name)
    result.use_nodes = True
    bsdf = result.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    return result


gold = material("Champagne brass", (.54, .325, .14), .88, .26)
bronze = material("Patinated bronze", (.23, .123, .056), .79, .39)
obsidian = material("Polished obsidian", (.024, .018, .031), .27, .24)
slate = material("Lunar slate", (.11, .12, .15), .13, .62)


def finish(name, surface):
    item = bpy.context.object
    item.name = name
    item.data.materials.append(surface)
    return item


def cylinder(name, xyz, radius, depth, surface, vertices=64, bevel=.02):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=xyz)
    item = finish(name, surface)
    if bevel:
        modifier = item.modifiers.new("Machined edges", "BEVEL")
        modifier.width = bevel
        modifier.segments = 2
    return item


def rim(name, xyz, radius, wire, surface):
    bpy.ops.mesh.primitive_torus_add(major_segments=64, minor_segments=8, major_radius=radius,
                                   minor_radius=wire, location=xyz)
    return finish(name, surface)


def rung(name, xyz, dimensions, angle, surface):
    bpy.ops.mesh.primitive_cube_add(size=1, location=xyz, rotation=(0, 0, angle))
    item = finish(name, surface)
    item.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bevel = item.modifiers.new("Softened edges", "BEVEL")
    bevel.width = .016
    bevel.segments = 2


for world in ("moon", "zodiac", "tarot", "horary"):
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    if world == "tarot":
        rung("Obsidian card table", (0, 0, .18), (3.4, 1.76, .34), 0, obsidian)
        rung("Bronze table edge", (0, 0, .38), (3.23, 1.62, .1), 0, bronze)
        rung("Raised card bed", (0, 0, .44), (2.96, 1.41, .08), 0, obsidian)
        for x in (-1.42, 1.42):
            for y in (-.66, .66):
                cylinder("Brass corner pin", (x, y, .49), .06, .03, gold, 12)
    else:
        sides = {"moon": 12, "zodiac": 72, "horary": 8}[world]
        cylinder("Chamber foundation", (0, 0, .11), 1.83, .22, obsidian, sides)
        cylinder("Inset bronze base", (0, 0, .25), 1.63, .10, bronze, sides)
        cylinder("Instrument deck", (0, 0, .37), 1.50, .14, slate if world == "moon" else obsidian, sides)
        for radius in (1.04, 1.31, 1.43):
            rim("Engraved metal lip", (0, 0, .445), radius, .011, gold)
        count = {"moon": 24, "zodiac": 48, "horary": 16}[world]
        for index in range(count):
            a = index * math.tau / count
            rung("Graduated scale", (1.21*math.cos(a), 1.21*math.sin(a), .45),
                 (.14 if index % 4 == 0 else .07, .027, .02), a, gold)
    bpy.ops.export_scene.gltf(filepath=str(out / f"{world}.glb"), export_format="GLB",
                             export_animations=False, export_yup=True)
