#!/usr/bin/env python3
"""Crop character portraits for the La Liga del Desayuno library site.
Sources: the party poster (cover.jpg) and the Tinsel illustration.
Run from anywhere; paths are absolute. Output: campaign-library/docs/img/*.jpg (4:5)."""
from PIL import Image
import os

OUT = os.path.expanduser('~/workspace/campaign-library/docs/img')  # Phase 49: the served tree is docs/
os.makedirs(OUT, exist_ok=True)

poster = Image.open(os.path.expanduser('~/workspace/dnd/witchlight-oneshot-audio/novel/cover.jpg'))
print('poster', poster.size)  # expect 831x1248

# (name, (x0,y0,x1,y1)) in poster pixels; faces located with visual grounding.
CROPS = {
    'groto':      (402, 318, 742, 743),   # face (572,448); includes chef hat + shoulders
    'braunduril': (185, 520, 525, 945),   # face (363,698); Velken rides his left shoulder
    'arlet':      (491, 790, 831, 1215),  # face (677,962); reclining, star brooch in frame
    'divad':      (200, 330, 480, 680),   # face (321,459); starts below the title lettering
    'tlahco':     (0, 425, 306, 808),     # face (146,597); braid + shells
    'velken':     (205, 640, 355, 828),   # tiny faerie at (275,740); upscaled below
}
for name, box in CROPS.items():
    c = poster.crop(box)
    if name == 'velken':
        c = c.resize((c.width * 3, c.height * 3), Image.LANCZOS)
    c.save(os.path.join(OUT, name + '.jpg'), quality=88)
    print(name, box, '->', c.size)

tinsel = Image.open(os.path.expanduser('~/workspace/proactivity/oneshot-images/tinsel.png'))
print('tinsel src', tinsel.size)  # 1408x1760
t = tinsel.crop((240, 260, 1000, 1210)).resize((608, 760), Image.LANCZOS)
t.save(os.path.join(OUT, 'tinsel.jpg'), quality=88)
print('tinsel', (240, 260, 1000, 1210), '->', t.size)
