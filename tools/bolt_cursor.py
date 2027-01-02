#!/usr/bin/env python3
"""Draws the site's cursor: a lightning bolt, half red and half black, with a white edge so it shows on dark pages
and on bright maps. Needs Pillow. Run: python3 tools/bolt_cursor.py "My website/img"

The bolt leans so that its upper tip is the point farthest up and to the left, and that tip sits at the corner of
the picture. So the point that clicks (1 1 in the style sheets) stays on the tip at any size.

It writes two cursors, each as an SVG and as two PNGs (32 px and 64 px):
  cursor      the bolt
  cursor-on   the same bolt lit up, a little larger and with a glow, for what can be pressed
The SVGs have no size of their own on purpose: Chrome and Edge on Windows then draw them at the size the visitor
chose for the pointer in the system's accessibility settings. Other browsers skip them and take the PNG."""
import math, sys
from PIL import Image, ImageDraw

OUT = sys.argv[1] if len(sys.argv) > 1 else "My website/img"
BOLT = [(13, 0), (5.5, 19.5), (13.6, 19.5), (12.6, 32), (23.2, 12.5), (14.6, 12.5)]   # upper tip, left, notch, lower tip, right, notch
TURN, EDGE, RIM, GLOW = -22, 1.7, 0.8, 2.0                                             # degrees it leans; white edge, dark rim and glow, in px of a 32 px cursor
TALL, LIT = 24.8, 26.4                                                                  # how tall the bolt is, and lit: with its edge and glow it must fit in 32 px
RED, RED_ON, BLACK = (238, 28, 28), (255, 52, 44), (10, 10, 10)


def points(height):
    """The bolt turned, with its upper tip at EDGE + RIM from the corner and `height` px tall."""
    a = math.radians(TURN)
    t = [((x - 12) * math.cos(a) - (y - 16) * math.sin(a), (x - 12) * math.sin(a) + (y - 16) * math.cos(a)) for x, y in BOLT]
    assert min(p[0] for p in t) == t[0][0] and min(p[1] for p in t) == t[0][1], "the upper tip must be the point farthest up and left"
    k = height / (max(p[1] for p in t) - t[0][1])
    return [((x - t[0][0]) * k + EDGE + RIM, (y - t[0][1]) * k + EDGE + RIM) for x, y in t]


def parts(lit):
    p = points(LIT if lit else TALL)
    shine = [p[0], p[1], ((p[1][0] * 2 + p[2][0]) / 3, (p[1][1] * 2 + p[2][1]) / 3)]
    return p, [p[0], p[1], p[2], p[5]], [p[5], p[2], p[3], p[4]], shine


def svg(lit):
    p, upper, lower, shine = parts(lit)
    d = lambda q: "M" + " ".join(f"{x:.2f} {y:.2f}" for x, y in q) + "Z"
    glow = f'<path d="{d(p)}" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="{2 * (EDGE + GLOW):.1f}" stroke-linejoin="round"/>' if lit else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">{glow}'
            f'<path d="{d(p)}" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="{2 * (EDGE + RIM):.1f}" stroke-linejoin="round"/>'
            f'<path d="{d(p)}" fill="#fff" stroke="#fff" stroke-width="{2 * EDGE:.1f}" stroke-linejoin="round"/>'
            f'<path d="{d(upper)}" fill="#{"%02x%02x%02x" % (RED_ON if lit else RED)}"/><path d="{d(lower)}" fill="#0a0a0a"/>'
            f'<path d="{d(shine)}" fill="#fff" fill-opacity=".38"/></svg>\n')


def png(lit, px):
    s = 8; k = px / 32 * s; im = Image.new("RGBA", (px * s, px * s), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    p, upper, lower, shine = [[(x * k, y * k) for x, y in q] for q in parts(lit)]

    def ring(width, colour, on=None):
        layer = Image.new("RGBA", im.size, (0, 0, 0, 0)); dl = ImageDraw.Draw(layer)
        dl.line(p + [p[0], p[1]], fill=colour, width=int(round(width * 2 * k)), joint="curve"); r = width * k
        for x, y in p: dl.ellipse((x - r, y - r, x + r, y + r), fill=colour)
        return Image.alpha_composite(on, layer)

    if lit: im = ring(EDGE + GLOW, (255, 255, 255, 87), im)
    im = ring(EDGE + RIM, (0, 0, 0, 140), im); im = ring(EDGE, (255, 255, 255, 255), im); d = ImageDraw.Draw(im)
    d.polygon(p, fill=(255, 255, 255, 255)); d.polygon(upper, fill=(RED_ON if lit else RED) + (255,)); d.polygon(lower, fill=BLACK + (255,))
    top = Image.new("RGBA", im.size, (0, 0, 0, 0)); ImageDraw.Draw(top).polygon(shine, fill=(255, 255, 255, 97))
    return Image.alpha_composite(im, top).resize((px, px), Image.LANCZOS)


if __name__ == "__main__":
    for name, lit in (("cursor", False), ("cursor-on", True)):
        open(f"{OUT}/{name}.svg", "w", encoding="utf-8").write(svg(lit))
        png(lit, 32).save(f"{OUT}/{name}.png", optimize=True); png(lit, 64).save(f"{OUT}/{name}-2x.png", optimize=True)
    p = points(TALL)
    print("written to", OUT, "| the tip is at", [round(v, 2) for v in p[0]], "-> the style sheets say 1 1 | the bolt is", round(max(x for x, y in p) - p[0][0], 1), "x", TALL, "px, lit", LIT,
          "| lowest painted point, lit:", round(max(y for x, y in points(LIT)) + EDGE + GLOW, 1), "of 32")
