"""16:9 poster thumbnails extracted from each video (frame time fraction, vertical crop centre 0-1)."""
import json, subprocess, sys
from PIL import Image, ImageFilter, ImageEnhance
ROOT = sys.argv[1]
V = f'{ROOT}/public/assets/video'
PICK = {
    'panel-bathroom-walkthrough': (.90, .55), 'shower-remodel-glass-door': (.60, .50), 'bathroom-double-vanity-walkthrough': (.12, .55),
    'fluted-wall-walkthrough': (.12, .60), 'panel-bathroom-installation': (.28, .40), 'basement-hallway-walkthrough': (.60, .58),
    'tub-surround-work-in-progress': (.12, .50), 'plank-flooring-walkthrough': (.76, .55), 'interior-renovation-walkthrough': (.44, .45),
    'tub-surround-walkthrough': (.28, .55),
    'basement-block-wall-framing': (.45, .50), 'garage-epoxy-floor-coating': (.85, .52),
}
m = json.load(open(f'{ROOT}/media.json'))['videos']
for stem, (frac, fy) in PICK.items():
    t = m[stem]['duration'] * frac
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t:.2f}', '-i', f'{V}/{stem}.mp4', '-frames:v', '1', '/tmp/f.png'], check=True)
    im = Image.open('/tmp/f.png').convert('RGB'); w, h = im.size; ch = round(w * 9 / 16)
    top = max(0, min(h - ch, round(fy * h - ch / 2)))
    c = im.crop((0, top, w, top + ch)).resize((1152, 648), Image.LANCZOS)
    c = c.filter(ImageFilter.UnsharpMask(radius=1.6, percent=70, threshold=3))
    c = ImageEnhance.Contrast(c).enhance(1.04)
    c.save(f'{V}/{stem}-thumb.webp', 'WEBP', quality=82)
    c.resize((640, 360), Image.LANCZOS).save(f'{V}/{stem}-thumb-640.webp', 'WEBP', quality=80)
print('thumbs', len(PICK))
