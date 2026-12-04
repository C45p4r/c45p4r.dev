"""
Renders the cabin through a driver camera with Workbench (fast, flat material
colours) to test-results/blender/<name>.png, for overlaying on T_12831 outside
Blender. Set RENDER_CAMERA ("Photo" or "Golden") and RENDER_NAME.
"""

import os

import bpy

ROOT = os.environ.get("C45P4R_ROOT", "/Users/c45p4r/Documents/WebProjects/c45p4r.dev")


def main():
    scene = bpy.context.scene
    cam = bpy.data.objects[os.environ.get("RENDER_CAMERA", "Photo")]
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = cam["resolution"]
    scene.render.resolution_percentage = 100
    # The engine enum under-reports; assign and let a TypeError list the valid names.
    try:
        scene.render.engine = "BLENDER_WORKBENCH"
    except TypeError as e:
        scene.render.engine = next(w.strip("'\",()") for w in str(e).split() if "WORKBENCH" in w)
    shading = scene.display.shading
    shading.light = "STUDIO"
    shading.color_type = "MATERIAL"
    shading.show_cavity = True
    shading.cavity_type = "BOTH"
    shading.show_object_outline = False
    shading.show_specular_highlight = True
    scene.display.render_aa = "8"
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"
    out = os.path.join(ROOT, "test-results/blender", os.environ.get("RENDER_NAME", "check") + ".png")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print("wrote", out)


main()
