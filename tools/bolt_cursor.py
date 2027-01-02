#!/usr/bin/env python3
"""Draws the cursor of the forecast model maps: a lightning bolt, half red and half black, with a white edge so it
shows on a dark map and on a bright one. The bolt is sharp at both ends and leans so its upper end is up and to the
left, where an arrow's tip is. Needs Pillow. Run: python3 tools/bolt_cursor.py "My website/models"
It writes bolt.png (32 px) and bolt-2x.png, and prints the hotspot that models.css must name."""
import math, sys
from PIL import Image, ImageDraw
OUT, TURN = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else -20
BOLT = [(14.6, 0), (1, 18.8), (10.7, 18.8), (8.1, 32), (21.8, 13.2), (12, 13.2)]   # in a box of 24 by 32: upper tip, left, notch, lower tip, right, notch
def turn(p):
    a = math.radians(TURN); x, y = p[0] - 12, p[1] - 16
    return (12 + x * math.cos(a) - y * math.sin(a), 16 + x * math.sin(a) + y * math.cos(a))
P = [turn(p) for p in BOLT]
UPPER, LOWER = [P[0], P[1], P[2], P[5]], [P[5], P[2], P[3], P[4]]
SIZE, EDGE, RIM, PAD = 32, 1.7, 0.8, 2.6
minx, miny = min(p[0] for p in P), min(p[1] for p in P); scale = (SIZE - 2 * PAD) / max(max(p[0] for p in P) - minx, max(p[1] for p in P) - miny)
def at(p, k=1): return ((p[0] - minx) * scale * k + PAD * k, (p[1] - miny) * scale * k + PAD * k)
HOT = at(P[0])
def draw(px):
    S = 8; k = px / SIZE * S; im = Image.new("RGBA", (px * S, px * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); Q = [at(p, k) for p in P]
    def ring(width, colour):
        d.line(Q + [Q[0], Q[1]], fill=colour, width=int(round(width * 2 * k)), joint="curve"); r = width * k
        for x, y in Q: d.ellipse((x - r, y - r, x + r, y + r), fill=colour)
    ring(EDGE + RIM, (0, 0, 0, 140)); ring(EDGE, (255, 255, 255, 255)); d.polygon(Q, fill=(255, 255, 255, 255))
    d.polygon([at(p, k) for p in UPPER], fill=(238, 28, 28, 255)); d.polygon([at(p, k) for p in LOWER], fill=(10, 10, 10, 255))
    a, b, c = at(P[0], k), at(P[1], k), at(P[2], k); shine = Image.new("RGBA", im.size, (0, 0, 0, 0)); ImageDraw.Draw(shine).polygon([a, b, ((b[0] * 2 + c[0]) / 3, (b[1] * 2 + c[1]) / 3)], fill=(255, 135, 125, 135)); im = Image.alpha_composite(im, shine)
    return im.resize((px, px), Image.LANCZOS)
for px, name in ((32, "bolt.png"), (64, "bolt-2x.png")): draw(px).save(f"{OUT}/{name}", optimize=True)
print("turn", TURN, "| hotspot:", round(HOT[0]), round(HOT[1]), "| exact", [round(v, 2) for v in HOT], "| size on screen (px):", round((max(p[0] for p in P) - minx) * scale, 1), "x", round((max(p[1] for p in P) - miny) * scale, 1))
