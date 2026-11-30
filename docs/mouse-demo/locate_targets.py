"""Finds the reply link and the selection highlight in frames of the mouse demo GIF.

Usage: locate_targets.py <frame-before-click.png> <frame-with-selection.png>
Prints JSON with pixel boxes: the first link-coloured word under the names reply and the selection rows.
"""
import json
import sys

from PIL import Image


def find_row_runs(image, is_match):
    """Groups matching pixels into horizontal bands and returns (top, bottom, left, right) per band."""
    width, height = image.size
    pixels = image.load()
    bands = []
    current_band = None
    for row_index in range(height):
        matching_columns = [column for column in range(width) if is_match(pixels[column, row_index])]
        if matching_columns:
            if current_band is None:
                current_band = [row_index, row_index, min(matching_columns), max(matching_columns)]
            else:
                current_band[1] = row_index
                current_band[2] = min(current_band[2], min(matching_columns))
                current_band[3] = max(current_band[3], max(matching_columns))
        elif current_band is not None:
            bands.append(tuple(current_band))
            current_band = None
    if current_band is not None:
        bands.append(tuple(current_band))
    return bands


def is_link_colour(pixel):
    red, green, blue = pixel[:3]
    return blue > 170 and red < 170 and green < 170 and blue - red > 60


def is_selection_colour(pixel):
    red, green, blue = pixel[:3]
    return 30 <= red <= 90 and 60 <= green <= 120 and 100 <= blue <= 170 and blue - red > 50


def main():
    before_click = Image.open(sys.argv[1]).convert("RGB")
    with_selection = Image.open(sys.argv[2]).convert("RGB")
    link_bands = find_row_runs(before_click, is_link_colour)
    selection_bands = find_row_runs(with_selection, is_selection_colour)
    print(json.dumps({"link_bands": link_bands, "selection_bands": selection_bands}))


if __name__ == "__main__":
    main()
