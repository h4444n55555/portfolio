"""Cuts public/evolution-plate.png into the jointed pieces the hero animates.

Writes
  public/walkers.png                              the figures in soft grey, cut out
  src/components/figures/walkers/walkers-data.ts  joints, boxes and tile runs

Run it again only if the artwork or the joints below change:
  python scripts/build-walkers.py
"""
import base64
import json

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

TILE = 8

# Every coordinate is a pixel of the 2500 x 1101 plate. Each figure faces right.
# "near" is the leg drawn in front of the body, "far" the one behind it.
# A leg is hip, knee, ankle, toe. Polygons say which ink belongs to which piece;
# neighbours overlap on purpose so a bent joint never opens a gap.
FIGURES = [
    dict(
        x=(0, 510),
        far=[(165, 830), (180, 965), (75, 1040), (120, 1093)],
        near=[(235, 830), (285, 925), (272, 1050), (365, 1091)],
        farThigh=[(80, 800), (215, 800), (212, 940), (190, 1003), (120, 1003), (85, 900)],
        farShin=[(212, 905), (205, 1003), (95, 1050), (40, 1062), (0, 1050), (0, 1000), (100, 935), (150, 900)],
        nearThigh=[(200, 800), (345, 800), (345, 900), (322, 965), (212, 965), (212, 850)],
        nearShin=[(212, 890), (342, 890), (308, 1060), (232, 1070), (212, 960)],
        nearFoot=[(225, 1025), (315, 1025), (370, 1060), (372, 1101), (225, 1101)],
        body=[(0, 500), (510, 500), (510, 760), (395, 830), (345, 880), (290, 875), (275, 800), (225, 830), (205, 880), (140, 895), (85, 868), (40, 830)],
        arm=[(340, 740), (390, 740), (460, 1000), (460, 1101), (372, 1101), (372, 1000), (340, 900)],
        shoulder=(362, 720), armSwing=11,
        head=[(345, 500), (510, 500), (510, 700), (392, 700), (345, 620)], neck=(352, 640),
        stride=300,
    ),
    dict(
        x=(520, 970),
        far=[(715, 700), (725, 880), (585, 1012), (645, 1094)],
        near=[(735, 700), (825, 850), (822, 1045), (935, 1091)],
        farThigh=[(600, 660), (770, 660), (755, 925), (665, 930), (640, 850), (600, 760)],
        farShin=[(765, 850), (755, 930), (640, 1010), (600, 1045), (530, 1045), (530, 990), (660, 880), (680, 850)],
        nearThigh=[(690, 660), (775, 660), (870, 830), (870, 905), (780, 905), (750, 865), (700, 800)],
        nearShin=[(752, 815), (872, 815), (860, 1060), (788, 1070), (775, 900)],
        nearFoot=[(780, 1025), (856, 1025), (950, 1068), (950, 1101), (780, 1101)],
        body=[(520, 300), (970, 300), (970, 480), (870, 480), (866, 625), (790, 690), (772, 735), (735, 768), (675, 795), (632, 775), (595, 740)],
        arm=[(800, 590), (850, 590), (940, 760), (940, 875), (855, 875), (855, 770), (775, 690)],
        shoulder=(815, 610), armSwing=9,
        head=[(800, 300), (970, 300), (970, 475), (850, 475), (800, 400)], neck=(815, 425),
        stride=380,
    ),
    dict(
        x=(990, 1482),
        far=[(1215, 745), (1215, 855), (1052, 1002), (1120, 1082)],
        near=[(1232, 745), (1295, 850), (1290, 1045), (1405, 1089)],
        farThigh=[(1150, 715), (1262, 715), (1240, 885), (1160, 895), (1150, 800)],
        farShin=[(1240, 815), (1235, 890), (1110, 985), (1080, 1035), (1000, 1035), (1000, 985), (1080, 870), (1155, 825)],
        nearThigh=[(1180, 715), (1300, 715), (1345, 800), (1345, 900), (1245, 900), (1240, 815), (1200, 780)],
        nearShin=[(1246, 820), (1345, 820), (1328, 1050), (1262, 1065), (1240, 940)],
        nearFoot=[(1255, 1022), (1325, 1022), (1420, 1062), (1420, 1101), (1255, 1101)],
        body=[(990, 150), (1482, 150), (1482, 330), (1310, 330), (1310, 510), (1275, 560), (1262, 660), (1300, 700), (1312, 745), (1240, 788), (1175, 775), (1150, 770), (1080, 770), (1080, 700)],
        arm=[(1262, 500), (1310, 500), (1400, 580), (1482, 580), (1482, 660), (1290, 695), (1262, 690), (1262, 670), (1300, 660), (1330, 640), (1270, 590)],
        shoulder=(1265, 480), armSwing=6,
        head=[(1195, 150), (1400, 150), (1400, 312), (1275, 312), (1195, 270)], neck=(1235, 300),
        stride=440,
    ),
    dict(
        x=(1470, 1962),
        far=[(1705, 700), (1690, 835), (1528, 1003), (1605, 1085)],
        near=[(1735, 700), (1818, 840), (1826, 1045), (1955, 1090)],
        farThigh=[(1645, 670), (1762, 670), (1738, 800), (1700, 862), (1645, 862), (1640, 780)],
        farShin=[(1728, 795), (1700, 868), (1590, 980), (1555, 1040), (1470, 1040), (1470, 980), (1560, 850), (1650, 795)],
        nearThigh=[(1690, 670), (1822, 670), (1862, 780), (1862, 880), (1768, 880), (1770, 800), (1735, 765)],
        nearShin=[(1768, 815), (1866, 815), (1860, 1050), (1800, 1062), (1770, 930)],
        nearFoot=[(1793, 1020), (1858, 1020), (1965, 1062), (1965, 1101), (1793, 1101)],
        body=[(1470, 50), (1962, 50), (1962, 260), (1830, 260), (1822, 440), (1790, 560), (1818, 650), (1830, 710), (1748, 762), (1680, 755), (1650, 715), (1590, 710)],
        arm=[(1790, 420), (1830, 420), (1915, 580), (1915, 660), (1835, 660), (1835, 590), (1790, 525)],
        shoulder=(1775, 330), armSwing=9,
        head=[(1665, 50), (1845, 50), (1845, 224), (1665, 205)], neck=(1725, 210),
        stride=500,
    ),
    dict(
        x=(1995, 2500),
        far=[(2235, 690), (2220, 830), (2062, 1005), (2145, 1085)],
        near=[(2265, 690), (2350, 830), (2360, 1045), (2495, 1090)],
        farThigh=[(2180, 660), (2290, 660), (2268, 790), (2235, 852), (2175, 852), (2175, 770)],
        farShin=[(2262, 790), (2235, 855), (2125, 975), (2090, 1035), (1995, 1035), (1995, 980), (2090, 845), (2185, 785)],
        nearThigh=[(2220, 660), (2352, 660), (2392, 760), (2392, 870), (2296, 870), (2300, 800), (2262, 755)],
        nearShin=[(2292, 805), (2394, 805), (2392, 1050), (2332, 1062), (2292, 930)],
        nearFoot=[(2324, 1020), (2392, 1020), (2500, 1060), (2500, 1101), (2324, 1101)],
        body=[(1995, 0), (2500, 0), (2500, 240), (2345, 240), (2342, 425), (2318, 520), (2346, 630), (2358, 695), (2285, 752), (2215, 745), (2182, 702), (2120, 690)],
        arm=[(2320, 415), (2370, 415), (2460, 540), (2460, 620), (2385, 620), (2385, 580), (2320, 500)],
        shoulder=(2305, 300), armSwing=10,
        head=[(2165, 0), (2350, 0), (2350, 160), (2290, 196), (2205, 196), (2165, 150)], neck=(2250, 185),
        stride=530,
    ),
]

# The far foot is caught mid-push in the artwork, toes bent, and never looks flat
# again once turned. The near one is drawn flat, so both legs use it.
for fig in FIGURES:
    fig["farFoot"] = fig["nearFoot"]

# How far each limb piece runs past its joints, so a bent knee stays round:
# leg, joint at the top, joint at the bottom, radius at each.
LIMBS = {
    "farThigh": ("far", 0, 1, 90, 44),
    "nearThigh": ("near", 0, 1, 90, 46),
    "farShin": ("far", 1, 2, 44, 40),
    "nearShin": ("near", 1, 2, 46, 40),
}
yy, xx = np.mgrid[0:1101, 0:2500]


def rounded(fig, piece):
    leg, i, j, top, bottom = LIMBS[piece]
    (ax, ay), (bx, by) = fig[leg][i], fig[leg][j]
    along = ((xx - ax) * (bx - ax) + (yy - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)
    return ((along >= 0) | (np.hypot(xx - ax, yy - ay) < top)) & ((along <= 1) | (np.hypot(xx - bx, yy - by) < bottom))


# Back to front. The renderer numbers its bones in this same order.
PIECES = ["arm", "farFoot", "farShin", "farThigh", "body", "head", "nearFoot", "nearShin", "nearThigh"]
# The first two apes swing the arm in front of the body.
ARM_IN_FRONT = {0, 1}

plate = Image.open("public/evolution-plate.png").convert("RGBA")
W, H = plate.size
a = np.array(plate).astype(float)
ink = ((255 - a[..., :3].mean(2)) * a[..., 3] / 255).astype(np.uint8)

# Drop the scanner specks floating off the figures.
blob = Image.fromarray(np.where(ink > 110, 255, 0).astype(np.uint8))
small = blob.resize((W // 4, H // 4), Image.BOX).point(lambda v: 255 if v > 60 else 0)
near = np.array(small.filter(ImageFilter.BoxBlur(6)).resize((W, H), Image.BILINEAR))
ink = np.where(near > 26, ink, 0).astype(np.uint8)
blob = Image.fromarray(np.where(ink > 110, 255, 0).astype(np.uint8))

# The silhouette: ink with the gaps between the dots closed over. It is painted
# as paper, so a leg passing in front really covers the one behind.
def close(size):
    pad = Image.new("L", (W + 100, H + 100), 0)
    pad.paste(blob, (50, 50))
    return np.array(pad.filter(ImageFilter.MaxFilter(size)).filter(ImageFilter.MinFilter(size)))[50:-50, 50:-50]


sil = np.maximum(close(23), ink)
# The two men are lit so brightly that some dots are missing altogether, along
# the face too. Bridge the wider gaps there.
lit = Image.new("L", (W, H), 0)
for fig in FIGURES[3:]:
    ImageDraw.Draw(lit).polygon(fig["head"], fill=255)
sil = np.where(np.array(lit) > 0, np.maximum(close(39), sil), sil)
# Any small hole left inside a figure is a missing dot, not a gap between limbs.
holes, n = ndimage.label(sil < 128)
size = np.bincount(holes.ravel())
sil = np.where((holes > 0) & (size[holes] < 1600), 255, sil).astype(np.uint8)
# Round off the stair steps of the original dots, which finer dots would show.
sil = np.where(np.array(Image.fromarray(sil).filter(ImageFilter.GaussianBlur(6))) > 118, 255, 0).astype(np.uint8)

# The dots are smoothed back into shades of grey. The renderer moves the greys
# and lays fresh dots over them every frame, so nothing is ever a rotated dot.
def blur(v, r):
    n = int(r * 3)
    k = np.exp(-0.5 * (np.arange(-n, n + 1) / r) ** 2)
    k /= k.sum()
    v = np.apply_along_axis(lambda m: np.convolve(m, k, "same"), 0, v)
    return np.apply_along_axis(lambda m: np.convolve(m, k, "same"), 1, v)


inside = (sil > 0).astype(np.float64)


def shade(r):
    return blur(ink / 255.0 * inside, r) / np.maximum(blur(inside, r), 0.05)


# Wide enough to lose the old dots, then sharpened to win the modelling back.
tone = shade(6.5)
tone = tone + 0.8 * (tone - shade(16))
# The men's upper bodies are printed twice as coarsely, so they need twice the blur.
coarse = shade(11.5)
coarse = coarse + 0.9 * (coarse - shade(26))
upper = np.clip((640 - yy) / 120, 0, 1) * np.clip((xx - 1500) / 40, 0, 1)
tone = tone * (1 - upper) + coarse * upper
# The artwork is drawn with a dark contour. Smoothing eats it, so put it back.
rim = 1 - np.array(Image.fromarray(sil).filter(ImageFilter.MinFilter(11)).filter(ImageFilter.GaussianBlur(2))) / 255.0
tone = np.maximum(tone, rim * 0.9)
out = np.zeros((H, W, 4), np.uint8)
out[..., :3] = (np.clip(1 - tone, 0, 1) * 255)[..., None]
out[..., 3] = sil
Image.fromarray(out).resize((W // 2, round(H / 2)), Image.LANCZOS).save("public/walkers.png", optimize=True)

runs, figures = [], []
cols, rows = -(-W // TILE), -(-H // TILE)
for f, fig in enumerate(FIGURES):
    x0, x1 = fig["x"]
    order = PIECES[1:] + ["arm"] if f in ARM_IN_FRONT else PIECES
    for piece in order:
        mask = Image.new("L", (W, H), 0)
        ImageDraw.Draw(mask).polygon(fig[piece], fill=255)
        m = (np.array(mask) > 0) & (sil > 0)
        if piece in LIMBS:
            m &= rounded(fig, piece)
        if piece == "body":
            cut = Image.new("L", (W, H), 0)
            ImageDraw.Draw(cut).polygon(fig["head"], fill=255)
            # Leave a collar under the head so turning it shows no seam.
            nx, ny = fig["neck"]
            ImageDraw.Draw(cut).ellipse((nx - 38, ny - 38, nx + 38, ny + 38), fill=0)
            m &= np.array(cut) == 0
        m[:, :x0] = False
        m[:, x1:] = False
        bone = f * len(PIECES) + PIECES.index(piece)
        for r in range(rows):
            band = m[r * TILE:(r + 1) * TILE]
            hit = [band[:, c * TILE:(c + 1) * TILE].any() for c in range(cols)]
            c = 0
            while c < cols:
                if hit[c]:
                    start = c
                    while c < cols and hit[c]:
                        c += 1
                    runs.append((bone, r, start, c - start))
                else:
                    c += 1
    ys, xs = np.nonzero(ink[:, x0:x1] > 110)
    figures.append(dict(
        box=[int(xs.min() + x0), int(ys.min()), int(xs.max() + x0), int(ys.max())],
        far=fig["far"], near=fig["near"], shoulder=fig["shoulder"], armSwing=fig["armSwing"],
        neck=fig["neck"], stride=fig["stride"],
    ))

packed = np.array(runs, dtype=np.uint16).reshape(-1)
with open("src/components/figures/walkers/walkers-data.ts", "w", encoding="utf-8", newline="\n") as fh:
    fh.write("// Generated by scripts/build-walkers.py. Edit the script, not this file.\n\n")
    fh.write(f"export const PLATE = {{ width: {W}, height: {H}, tile: {TILE} }} as const;\n\n")
    fh.write("export type Point = readonly [number, number];\n")
    fh.write("export type Leg = readonly [hip: Point, knee: Point, ankle: Point, toe: Point];\n")
    fh.write("export type Walker = {\n  box: readonly [number, number, number, number];\n  far: Leg;\n  near: Leg;\n"
             "  shoulder: Point;\n  armSwing: number;\n  neck: Point;\n  stride: number;\n};\n\n")
    fh.write("export const WALKERS: readonly Walker[] = " + json.dumps(figures) + ";\n\n")
    fh.write("/** Tile runs as little-endian uint16 quads: bone, row, first column, length. */\n")
    fh.write('export const RUNS =\n  "' + base64.b64encode(packed.astype("<u2").tobytes()).decode() + '";\n')
print(len(runs), "runs", sum(r[3] for r in runs), "tiles", [f["box"] for f in figures])
