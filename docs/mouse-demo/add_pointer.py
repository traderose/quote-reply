"""Draws a mouse pointer and click rings onto the mouse demo GIF with ffmpeg.

Usage: add_pointer.py <input.gif> <output.gif>
Times are seconds from the start of the GIF (taken from events.log); positions are pixels in the 1200x760 frame.
"""
import subprocess
import sys

from PIL import Image, ImageDraw

SUPERSAMPLE = 4
POINTER_MARGIN = 3
RING_RADIUS = 15

# (time, x, y) keyframes for the pointer tip; it eases between consecutive keyframes.
POINTER_PATH = [
    (0.4, 640, 600),
    (1.9, 110, 286),
    (8.1, 110, 286),
    (9.3, 90, 264),
    (9.42, 90, 264),
    (10.21, 190, 282),
]
POINTER_VISIBLE_FROM = 0.4
# (start, end, centre x, centre y) for each click ring.
CLICK_RINGS = [
    (2.2, 2.75, 110, 284),
    (9.42, 9.9, 90, 263),
]


def draw_pointer(file_name):
    outline_points = [(0, 0), (0, 17), (4.2, 13.2), (7, 19.5), (9.8, 18.3), (7.1, 12.2), (12.5, 12.2)]
    scale = 1.35 * SUPERSAMPLE
    size = int(24 * SUPERSAMPLE)
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas = ImageDraw.Draw(image)
    offset = POINTER_MARGIN * SUPERSAMPLE
    scaled_points = [(offset + x * scale, offset + y * scale) for x, y in outline_points]
    canvas.polygon(scaled_points, fill=(255, 255, 255, 255), outline=(0, 0, 0, 255), width=int(1.4 * SUPERSAMPLE))
    image.resize((size // SUPERSAMPLE, size // SUPERSAMPLE), Image.LANCZOS).save(file_name)


def draw_ring(file_name):
    size = (RING_RADIUS * 2 + 4) * SUPERSAMPLE
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas = ImageDraw.Draw(image)
    inset = 2 * SUPERSAMPLE
    canvas.ellipse([inset, inset, size - inset, size - inset], outline=(255, 196, 64, 255), width=3 * SUPERSAMPLE)
    image.resize((size // SUPERSAMPLE, size // SUPERSAMPLE), Image.LANCZOS).save(file_name)


def eased_coordinate_expression(axis_index):
    """Builds an ffmpeg expression in t for one pointer coordinate, easing between keyframes."""
    expression = str(POINTER_PATH[-1][axis_index] - POINTER_MARGIN)
    for keyframe_index in range(len(POINTER_PATH) - 2, -1, -1):
        start_time, *start_point = POINTER_PATH[keyframe_index]
        end_time, *end_point = POINTER_PATH[keyframe_index + 1]
        start_value = start_point[axis_index - 1] - POINTER_MARGIN
        end_value = end_point[axis_index - 1] - POINTER_MARGIN
        progress = f"clip((t-{start_time})/{end_time - start_time},0,1)"
        eased = f"({progress})*({progress})*(3-2*({progress}))"
        segment = f"{start_value}+({end_value - start_value})*{eased}"
        expression = f"if(lt(t,{end_time}),{segment},{expression})"
    return expression


def build_filter():
    pointer_x = eased_coordinate_expression(1)
    pointer_y = eased_coordinate_expression(2)
    ring_labels = "".join(f"[ringsource{index}]" for index in range(len(CLICK_RINGS)))
    filter_parts = [f"[2:v]split={len(CLICK_RINGS)}{ring_labels}"]
    current_label = "0:v"
    for ring_index, (start, end, centre_x, centre_y) in enumerate(CLICK_RINGS):
        next_label = f"ring{ring_index}"
        corner = RING_RADIUS + 2
        filter_parts.append(
            f"[{current_label}][ringsource{ring_index}]overlay=x={centre_x - corner}:y={centre_y - corner}"
            f":shortest=1:enable='between(t,{start},{end})'[{next_label}]"
        )
        current_label = next_label
    filter_parts.append(
        f"[{current_label}][1:v]overlay=x='{pointer_x}':y='{pointer_y}'"
        f":shortest=1:enable='gte(t,{POINTER_VISIBLE_FROM})':eval=frame,split[forpalette][forgif]"
    )
    filter_parts.append("[forpalette]palettegen=stats_mode=diff[palette]")
    filter_parts.append("[forgif][palette]paletteuse=dither=none:diff_mode=rectangle")
    return ";".join(filter_parts)


def main():
    input_gif, output_gif = sys.argv[1], sys.argv[2]
    draw_pointer("pointer.png")
    draw_ring("ring.png")
    command = [
        "ffmpeg", "-v", "error", "-y",
        "-i", input_gif,
        "-loop", "1", "-i", "pointer.png",
        "-loop", "1", "-i", "ring.png",
        "-filter_complex", build_filter(),
        "-shortest", output_gif,
    ]
    subprocess.run(command, check=True)


if __name__ == "__main__":
    main()
