"""Blanks Claude Code's 'Advisor Tool (experimental)' notice in every frame of the demo.

Usage: mask_notice.py <frames-dir> <template-frame.png> <template-top> <template-bottom>
The notice is always drawn at the same columns, so its pixels in one frame (rows template-top to
template-bottom, columns NOTICE_LEFT to NOTICE_RIGHT) are a template: any frame holding that exact
strip at some row gets that strip filled with the background. Nothing else is touched.
"""
import pathlib
import sys

from PIL import Image, ImageChops

NOTICE_LEFT = 400
NOTICE_RIGHT = 1150
MATCH_TOLERANCE = 6


def strip_matches(frame, template_strip, top_row):
    candidate = frame.crop((NOTICE_LEFT, top_row, NOTICE_RIGHT, top_row + template_strip.height))
    difference = ImageChops.difference(candidate, template_strip).convert("L")
    histogram = difference.histogram()
    total_difference = sum(level * count for level, count in enumerate(histogram))
    return total_difference / (template_strip.width * template_strip.height) < MATCH_TOLERANCE


def main():
    frames_dir = pathlib.Path(sys.argv[1])
    template_frame = Image.open(sys.argv[2]).convert("RGB")
    template_top, template_bottom = int(sys.argv[3]), int(sys.argv[4])
    template_strip = template_frame.crop((NOTICE_LEFT, template_top, NOTICE_RIGHT, template_bottom + 1))
    background = template_frame.getpixel((5, 5))
    masked_count = 0
    for frame_path in sorted(frames_dir.glob("frame-*.png")):
        frame = Image.open(frame_path).convert("RGB")
        for top_row in range(0, frame.height - template_strip.height):
            if strip_matches(frame, template_strip, top_row):
                frame.paste(background, (NOTICE_LEFT, top_row, NOTICE_RIGHT, top_row + template_strip.height))
                frame.save(frame_path)
                masked_count += 1
                break
    print(f"masked {masked_count} frames, template {template_strip.size}, background {background}")


if __name__ == "__main__":
    main()
