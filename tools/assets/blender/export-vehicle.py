# Exports a vehicle body or wheel from a .blend to a glTF source model (assets/models/...),
# with its materials renamed to livery slot names (shared/src/livery/), so any skin fits it.
# Shader node trees are replaced by a plain Principled BSDF using the slot's main colour: the
# game draws its own skins, the colour only matters as a fallback.
#
# Run (Blender 4.2+):
#   blender -b <file.blend> --python tools/assets/blender/export-vehicle.py -- \
#     <object name> <output.glb> <material>=<slot> [<material>=<slot> ...] [--drop <material>]
# A material listed with --drop is removed; its faces move to the first slot given.
import sys

import bpy

args = sys.argv[sys.argv.index('--') + 1 :]
object_name, output = args[0], args[1]
renames, drops = {}, set()
i = 2
while i < len(args):
    if args[i] == '--drop':
        drops.add(args[i + 1])
        i += 2
        continue
    material, slot = args[i].split('=')
    renames[material] = slot
    i += 1

obj = bpy.data.objects[object_name]
# Mesh data edits only stick in object mode (the file may have been saved in edit mode)
if bpy.context.object is not None and bpy.context.object.mode != 'OBJECT':
    bpy.ops.object.mode_set(mode='OBJECT')
# Outlines and similar effects are drawn by the game, never baked into the mesh
for modifier in list(obj.modifiers):
    obj.modifiers.remove(modifier)

slots = [s.material.name if s.material else None for s in obj.material_slots]
missing = [name for name in slots if name not in renames and name not in drops]
if missing:
    raise SystemExit(f'No slot given for materials: {missing}')
kept = [name for name in slots if name not in drops]
fallback = kept.index(next(name for name in renames if name in kept))
new_index = {old: kept.index(name) if name in kept else fallback for old, name in enumerate(slots)}
for polygon in obj.data.polygons:
    polygon.material_index = new_index[polygon.material_index]
for index in reversed(range(len(slots))):
    if slots[index] in drops:
        obj.data.materials.pop(index=index)


def main_color(material):
    for node in material.node_tree.nodes:
        for name in ('Mono Color', 'Base Color', 'Color'):
            socket = node.inputs.get(name)
            if socket is not None and not socket.is_linked and hasattr(socket, 'default_value'):
                value = socket.default_value
                if len(value) == 4:
                    return tuple(value)
    return (0.8, 0.8, 0.8, 1.0)


for slot in obj.material_slots:
    material = slot.material
    color = main_color(material)
    material.name = renames[material.name]
    tree = material.node_tree
    tree.nodes.clear()
    bsdf = tree.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Base Color'].default_value = color
    out = tree.nodes.new('ShaderNodeOutputMaterial')
    tree.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

bpy.ops.object.select_all(action='DESELECT')
obj.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=output,
    export_format='GLB',
    use_selection=True,
    export_apply=False,
    export_animations=False,
    export_cameras=False,
    export_lights=False,
    export_yup=True,
    # Skins are colours per slot, no textures: UVs would only add download size
    export_texcoords=False,
)
print(f'Exported {object_name} to {output}')
