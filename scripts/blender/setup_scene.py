"""
The modelling scene: units, the two driver cameras and the photo overlay.

- "Photo": the T_12831 pinhole fit at the photo's own 1344x896, for tracing.
- "Golden": the drive's camera at 1440x900 (79 deg horizontal FOV, pitched down
  12 deg, lens shifted so the optical centre sits at screen y 506).

The press photo is editorial-only: it's loaded from public/_ref (gitignored) as a
camera background in this Blender session only, never packed or exported.
"""

import math
import os

import bpy

ROOT = os.environ.get("C45P4R_ROOT", "/Users/c45p4r/Documents/WebProjects/c45p4r.dev")
PHOTO_PATH = os.path.join(ROOT, "public/_ref/T_12831.jpg")


def camera(name, width, height, hfov_deg, shift_y):
    cam = bpy.data.objects.get(name)
    if cam is None:
        cam = bpy.data.objects.new(name, bpy.data.cameras.new(name))
        bpy.context.scene.collection.objects.link(cam)
    cam.location = (0, 0, 0)
    # A Blender camera looks down its local -Z; tip it up to the horizon (+90) and down 12.
    cam.rotation_euler = (math.radians(90 - 12), 0, 0)
    d = cam.data
    d.sensor_fit = "HORIZONTAL"
    d.sensor_width = 36
    d.lens = 18 / math.tan(math.radians(hfov_deg) / 2)
    d.shift_x = 0
    d.shift_y = shift_y
    d.clip_start = 0.01
    d.clip_end = 100
    cam["resolution"] = (width, height)
    return cam


def use_camera(name):
    cam = bpy.data.objects[name]
    scene = bpy.context.scene
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = cam["resolution"]
    scene.render.resolution_percentage = 100


def main():
    scene = bpy.context.scene
    for n in ("Cube", "Light", "Camera"):
        o = bpy.data.objects.get(n)
        if o is not None:
            bpy.data.objects.remove(o, do_unlink=True)
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0

    hfov_photo = math.degrees(2 * math.atan(672 / 815))
    photo = camera("Photo", 1344, 896, hfov_photo, 0.0)
    # The golden frame's lens shift: 0.0622 of the frame height, in units of the width.
    golden = camera("Golden", 1440, 900, 79, 0.0622 * 900 / 1440)

    if os.path.exists(PHOTO_PATH):
        img = bpy.data.images.load(PHOTO_PATH, check_existing=True)
        for cam in (photo, golden):
            d = cam.data
            d.show_background_images = True
            d.background_images.clear()
            bg = d.background_images.new()
            bg.image = img
            bg.alpha = 0.45
            bg.display_depth = "FRONT"
            bg.frame_method = "FIT"
            # Only the photo camera matches the photo exactly; the golden one is for checks.
            bg.show_background_image = cam is photo
    use_camera("Photo")

    world = scene.world or bpy.data.worlds.new("World")
    scene.world = world
    try:
        world.color = (0.02, 0.02, 0.025)
    except AttributeError:
        pass
    print("cameras:", photo.data.lens, golden.data.lens, golden.data.shift_y, "photo:", os.path.exists(PHOTO_PATH))


main()
