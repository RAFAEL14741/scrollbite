#!/usr/bin/env python3
"""Cut-out food for the app: reads the big PNG cut-outs of the deck, writes small webp files to src/assets/cuts/.

  python3 scripts/cuts.py [/tmp/deck/cut]

  -s  168 px  rows and tiles        -m  480 px  craving tiles and heroes        -l  720 px  Join and Checked in
sizes.json holds the shape of every food (width, height of the -s file) so the page never jumps while one loads.
The photos come from the deck (Unsplash, free license). The PNG files are not in this repo."""
import json, os, sys
import numpy as np
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/deck/cut'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'assets', 'cuts')
FOODS = 'hotdog2 donuts pretzel ramen dumplings sushi pizza_whole p2 burger_2 st penne wrap x1 pancakes toast crepes shake croissant cheesecake c2 salad bowl fries icetea tomato'.split()
SIZES = {'s': (168, 74), 'm': (480, 72), 'l': (720, 74)}
JOBS = {**{f: 'sm' for f in FOODS}, 'burger_hero': 'ml', 'half_top': 'l', 'half_bot': 'l'}
# Some photos ended in the middle of the food, which leaves a straight edge. Round those ends off.
# (which side, where it starts, centre x, centre y, radius x, radius y), all as a part of the width and height.
ROUND = {
    'tomato': [('left', .24, .24, .592, .24, .325), ('right', .76, .75, .70, .25, .30)],
    'croissant': [('right', .80, .80, .53, .20, .345)],
    'hotdog2': [('top', .125, .335, .13, .325, .13)],
}

def trim(im, cuts):
    a = np.asarray(im).astype(float).copy(); h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; x = (x + .5) / w; y = (y + .5) / h
    for side, at, cx, cy, rx, ry in cuts:
        r = np.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2)
        inside = np.clip((1 - r) * min(rx * w, ry * h) / 2 + .5, 0, 1)  # soft for two pixels, like the rest of the edge
        zone = {'left': (x < at) & (y > cy - ry), 'right': (x > at) & (y > cy - ry), 'top': y < at}[side]
        a[..., 3] = np.where(zone, a[..., 3] * inside, a[..., 3])
    return Image.fromarray(a.astype('uint8'), 'RGBA')

def main():
    os.makedirs(OUT, exist_ok=True); shape, total = {}, {}
    for food, kinds in JOBS.items():
        im = Image.open(f'{SRC}/{food}.png').convert('RGBA')
        if food in ROUND: im = trim(im, ROUND[food]); im = im.crop(im.getchannel('A').getbbox())
        k = 168 / max(im.size); shape[food] = [round(im.width * k), round(im.height * k)]
        for z in kinds:
            px, q = SIZES[z]; k = px / max(im.size)
            f = f'{OUT}/{food}-{z}.webp'
            im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).save(f, quality=q, method=6, alpha_quality=90)
            total[z] = total.get(z, 0) + os.path.getsize(f)
    json.dump(shape, open(f'{OUT}/sizes.json', 'w'), separators=(',', ':'))
    print({z: f'{n // 1024} KB' for z, n in total.items()})

main()
