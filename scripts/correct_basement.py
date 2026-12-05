"""Basement flooring photos (Dec 5 2026): neutralise the green-yellow cast from the old lighting and
lift the shadows. Colour and exposure only; nothing in the room is changed.
Run from the repo root: python3 scripts/correct_basement.py"""
import numpy as np
from PIL import Image

def correct(src, dst, strength=0.5, lift=0.86):
    im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
    h, w, _ = im.shape
    region = im[int(h * .25):int(h * .45), int(w * .15):int(w * .85)].reshape(-1, 3)
    lum = region.mean(1)
    sel = region[(lum > np.percentile(lum, 40)) & (lum < np.percentile(lum, 95))]
    m = sel.mean(0)
    scale = 1 + strength * (m.mean() / m - 1)
    x = np.clip(im * scale / 255, 0, 1) ** lift           # brighten mid-tones and shadows
    Image.fromarray((x * 255).round().astype(np.uint8)).save(dst, quality=93)

if __name__ == '__main__':
    for n in ['basement-flooring-wide-view', 'basement-flooring-reverse-view']:
        correct(f'media_src/basement-flooring/{n}.jpg', f'media_src/basement-flooring/{n}-corrected.jpg')
