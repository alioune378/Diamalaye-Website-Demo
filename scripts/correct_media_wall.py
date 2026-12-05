"""Media wall photos (Dec 5 2026): soften the glare from the ceiling fixture, lift the dim room,
neutralise the colour cast, and crop the finished shot below the fixture.
Exposure, colour and crop only; nothing in the room is changed.
Run from the repo root: python3 scripts/correct_media_wall.py"""
import numpy as np
from PIL import Image

def tone(im, wb=0.45, lift=0.85, shoulder=0.82):
    x = np.asarray(im.convert('RGB')).astype(np.float32) / 255
    flat = x.reshape(-1, 3); lum = flat.mean(1)
    mid = flat[(lum > np.percentile(lum, 20)) & (lum < np.percentile(lum, 90))].mean(0)
    x = x * (1 + wb * (mid.mean() / mid - 1))                 # partial grey-world white balance
    x = np.clip(x, 0, None) ** lift                           # brighten shadows and mid-tones
    k = shoulder                                              # soft highlight roll-off (tames the fixture glare)
    x = np.where(x > k, k + (1 - k) * np.tanh((x - k) / (1 - k)), x)
    return Image.fromarray((np.clip(x, 0, 1) * 255).round().astype(np.uint8))

if __name__ == '__main__':
    D = 'media_src/media-wall/'
    for n in ['media-wall-near-completion', 'media-wall-finishing-work', 'media-wall-panel-installation']:
        im = Image.open(D + n + '.jpg')
        if n == 'media-wall-near-completion':
            w, h = im.size
            im = im.crop((0, int(h * 0.275), w, int(h * 0.94)))   # start below the ceiling fixture
        tone(im).save(D + n + '-corrected.jpg', quality=93)
        print(n, im.size)
