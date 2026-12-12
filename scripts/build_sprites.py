"""Build clean-alpha body clips and independent weapon textures."""

import json
from math import cos, pi, radians, sin
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageOps

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "sprites"
CELL = 88
HEIGHT = 59
ANCHOR = (44, 71)
NEAREST = Image.Resampling.NEAREST
PHASES = {
    "idle": (0, 1, 1, 0),
    "walk": tuple(range(8)),
    "attack": (0, 1, 2, 3, 4, 5, 6),
}
ARM_ANGLES = (0, 29, 54, -42, -64, -32, 0)
SWEEP_ANGLES = (-110, -99, -76, -11, 45, 76, 86)


def blank(size=(CELL, CELL)):
    return Image.new("RGBA", size)


def normalize(image):
    alpha = image.getchannel("A").point(lambda value: 255 if value >= 128 else 0)
    image.putalpha(alpha)
    image = image.crop(alpha.getbbox())
    width = round(image.width * HEIGHT / image.height)
    sprite = image.resize((width, HEIGHT), NEAREST)
    return Image.composite(sprite, blank(sprite.size), sprite.getchannel("A"))


def mask_part(image, coordinates):
    mask = Image.new("1", image.size)
    ImageDraw.Draw(mask).polygon(coordinates, fill=1)
    part = blank(image.size)
    part.paste(image, mask=mask)
    return part, mask


def rotate_point(point, pivot, angle):
    x, y = point[0] - pivot[0], point[1] - pivot[1]
    return (pivot[0] + x * cos(angle) + y * sin(angle),
            pivot[1] - x * sin(angle) + y * cos(angle))


def create_arm(sprite, arm_config):
    width = sprite.width
    ratios, shoulder, grip = arm_config
    polygon = [(round(x * width), y) for x, y in ratios]
    arm, mask = mask_part(sprite, polygon)
    body = sprite.copy()
    body.paste(0, (0, 0), mask)
    return body, arm, (round(shoulder * width), 29), (round(grip * width), 41)


def render(sprite, rig, action, phase, heading, mirrored):
    frame = blank()
    body, arm, shoulder, grip = rig
    x, y = ANCHOR[0] - sprite.width // 2, ANCHOR[1] - HEIGHT
    angle, lean, bob = 0, 0, 0
    if action == "attack":
        angle = ARM_ANGLES[phase] * (-1 if heading == 2 else 1)
        lean = (0, -1, -2, 2, 3, 1, 0)[phase]
        bob = (0, 1, 1, -1, 0, 1, 0)[phase]
    elif action == "walk":
        angle = round(sin(phase * pi / 4) * 17)
        bob = (0, 1, 0, -1)[phase % 4]
    else:
        bob = phase
    if heading == 6:
        lean = 0
    if action == "walk":
        step = sin(phase * pi / 4)
        upper = body.crop((0, 0, sprite.width, 46))
        if heading == 0:
            leg = body.crop((0, 44, sprite.width, HEIGHT))
            far_leg = ImageEnhance.Brightness(leg).enhance(.68)
            frame.alpha_composite(far_leg, (x - round(step * 6), y + 44 - round(max(0, step) * 3)))
            frame.alpha_composite(leg, (x + round(step * 6), y + 44 - round(max(0, -step) * 3)))
        else:
            midpoint = sprite.width // 2
            for side, (left, right) in enumerate(((0, midpoint), (midpoint, sprite.width))):
                leg = body.crop((left, 44, right, HEIGHT))
                shift = round(step * (-1 if side == 0 else 1) * (3 if heading in (1, 7) else 1))
                lift = round(max(0, -step if side == 0 else step) * 3)
                frame.alpha_composite(leg, (x + left + shift, y + 44 - lift))
        frame.alpha_composite(upper, (x, y + bob))
    elif action == "idle":
        upper = body.crop((0, 0, sprite.width, 48))
        boots = body.crop((0, 47, sprite.width, HEIGHT))
        frame.alpha_composite(boots, (x, y + 47))
        frame.alpha_composite(upper, (x, y + bob))
    else:
        frame.alpha_composite(body, (x + lean, y + bob))
    arm_layer = blank()
    arm_layer.alpha_composite(arm, (x + lean, y + bob))
    pivot = (x + lean + shoulder[0], y + bob + shoulder[1])
    hand = rotate_point((x + lean + grip[0], y + bob + grip[1]), pivot, radians(angle))
    rotated = arm_layer.rotate(angle, NEAREST, center=pivot)
    frame.alpha_composite(rotated)
    if mirrored:
        frame = ImageOps.mirror(frame)
        hand = (CELL - hand[0], hand[1])
    return frame, [round(hand[0]), round(hand[1])]


def make_weapons():
    sword = blank((54, 24))
    draw = ImageDraw.Draw(sword)
    draw.polygon([(2, 9), (10, 9), (10, 5), (15, 5), (16, 8), (42, 8), (52, 11),
                  (43, 16), (16, 16), (15, 19), (10, 19), (10, 15), (2, 15)], fill="#1c1817")
    draw.rectangle((4, 11, 13, 13), fill="#9b5834")
    draw.line((13, 7, 13, 17), fill="#b48a52", width=2)
    draw.polygon([(16, 10), (42, 10), (48, 11), (41, 14), (16, 14)], fill="#a4a9a4")
    draw.line((17, 10, 42, 10), fill="#f5efcf")
    draw.line((17, 14, 42, 14), fill="#647777")
    axe = blank((54, 36))
    draw = ImageDraw.Draw(axe)
    draw.line((3, 18, 44, 18), fill="#1c1817", width=7)
    draw.line((5, 17, 41, 17), fill="#a06743", width=3)
    draw.polygon([(32, 12), (35, 5), (42, 1), (49, 4), (53, 9), (53, 20), (48, 24),
                  (40, 24), (35, 21), (31, 22)], fill="#1c1817")
    draw.polygon([(34, 13), (38, 6), (43, 4), (48, 6), (51, 10), (51, 19),
                  (47, 22), (41, 22), (36, 19), (34, 20)], fill="#778084")
    draw.line([(44, 5), (48, 7), (51, 11), (51, 17), (47, 21)], fill="#e8dcbc", width=2)
    draw.line((35, 15, 42, 11), fill="#aeb4a8", width=2)
    sword.save(OUT / "sword.png")
    axe.save(OUT / "axe.png")


def main():
    source = Image.open(ROOT / "art" / "directions-reference.png").convert("RGBA")
    width, height = source.size
    bounds = [(0, 0, width//2, height//2), (width//2, 0, width, height//2),
              (0, height//2, width//2, height), (width//2, height//2, width, height)]
    south, east, north, northeast = [normalize(source.crop(box)) for box in bounds]
    southeast = normalize(Image.open(ROOT / "art" / "approved-master.png").convert("RGBA"))
    views = [east, southeast, south, north, northeast]
    configs = [
        ([(.39, 27), (.57, 27), (.62, 32), (.58, 45), (.37, 46), (.30, 42), (.28, 35)], .49, .46),
        ([(.22, 26), (.35, 30), (.37, 34), (.31, 38), (.25, 42), (.20, 46), (0, 46), (0, 33)], .27, .11),
        ([(.89, 27), (.76, 27), (.70, 30), (.73, 36), (.77, 44), (1.02, 45), (1.02, 34)], .80, .91),
        ([(.19, 27), (.32, 27), (.35, 32), (.29, 40), (.25, 44), (-.03, 45), (-.03, 35)], .24, .11),
        ([(.73, 27), (.89, 28), (1.01, 32), (1.02, 45), (.69, 46), (.68, 40), (.62, 34)], .76, .85),
    ]
    rigs = [create_arm(view, config) for view, config in zip(views, configs)]
    mapping = [(0, False), (1, False), (2, False), (1, True), (0, True), (4, True), (3, False), (4, False)]
    atlas = blank((sum(map(len, PHASES.values())) * CELL, 8 * CELL))
    data = {"cell": CELL, "anchor": ANCHOR, "directions": [], "weapons": {
        "sword": {"grip": [9, 12]}, "axe": {"grip": [9, 18]},
    }}
    for direction, (view_index, mirrored) in enumerate(mapping):
        column = 0
        animations = {}
        for action, phases in PHASES.items():
            frames = []
            for phase in phases:
                frame, grip = render(views[view_index], rigs[view_index], action, phase, (0, 1, 2, 6, 7)[view_index], mirrored)
                assert set(frame.getchannel("A").getdata()) <= {0, 255}
                assert frame.getbbox()[0] > 0 and frame.getbbox()[2] < CELL
                atlas.alpha_composite(frame, (column * CELL, direction * CELL))
                if action == "attack":
                    angle = direction * 45 + SWEEP_ANGLES[phase] * (-1 if mirrored else 1)
                else:
                    angle = (62, 73, 100, 107, 112, 118, -65, -53)[direction] + (phase % 4 - 2) * (3 if action == "walk" else 1)
                frames.append({"column": column, "grip": grip, "angle": angle, "behind": direction in (5, 6, 7)})
                column += 1
            animations[action] = frames
        data["directions"].append(animations)
    OUT.mkdir(parents=True, exist_ok=True)
    atlas.save(OUT / "body.png", optimize=True)
    (OUT / "body.json").write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    make_weapons()


if __name__ == "__main__":
    main()
