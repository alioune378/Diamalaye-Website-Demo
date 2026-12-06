"""Add a batch of photos/videos to the site (incremental; updates media.json).
Usage: python3 scripts/add_media.py batch.json
batch.json: {"images": [["/path/src.jpg", "group", "name"], ...], "videos": [["/path/src.mov", "stem"], ...]}"""
import json, sys, subprocess
from pathlib import Path
from PIL import Image, ImageOps, ImageFilter, ImageEnhance
ROOT = Path(__file__).resolve().parent.parent
IMG_OUT, VID_OUT = ROOT / 'public/assets/img', ROOT / 'public/assets/video'
WIDTHS = [480, 800, 1200, 1600]
media = json.load(open(ROOT / 'media.json'))
batch = json.load(open(sys.argv[1]))
for src, group, name in batch.get('images', []):
    im = ImageOps.exif_transpose(Image.open(src)).convert('RGB')
    w0, h0 = im.size
    out = IMG_OUT / group; out.mkdir(parents=True, exist_ok=True)
    made = []
    for w in WIDTHS:
        if w > w0 and made: continue
        ww = min(w, w0); hh = round(h0 * ww / w0)
        im.resize((ww, hh), Image.LANCZOS).save(out / f'{name}-{ww}.webp', 'WEBP', quality=78, method=6)
        made.append(ww)
    media['images'][f'{group}/{name}'] = {'w': w0, 'h': h0, 'widths': sorted(set(made))}
    print('img', group, name, w0, h0)
for v in batch.get('videos', []):
    src, stem = v[0], v[1]; frac = v[2] if len(v) > 2 else .4; fy = v[3] if len(v) > 3 else .4
    VID_OUT.mkdir(parents=True, exist_ok=True)
    dst = VID_OUT / f'{stem}.mp4'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-an', '-vf', "scale='min(720,iw)':-2", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26',
                    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(dst)], check=True)
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(dst)], capture_output=True, text=True).stdout or 2)
    tmp = VID_OUT / f'{stem}-poster.png'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{dur * 0.4:.2f}', '-i', str(dst), '-frames:v', '1', str(tmp)], check=True)
    p = Image.open(tmp).convert('RGB'); p.thumbnail((1000, 1000)); p.save(VID_OUT / f'{stem}-poster.webp', 'WEBP', quality=80); tmp.unlink()
    j = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', str(dst)], capture_output=True, text=True).stdout)
    media['videos'][stem] = {'w': j['streams'][0]['width'], 'h': j['streams'][0]['height'], 'duration': round(float(j['format']['duration']), 1), 'bytes': dst.stat().st_size}
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{dur * frac:.2f}', '-i', str(dst), '-frames:v', '1', '/tmp/f.png'], check=True)
    im = Image.open('/tmp/f.png').convert('RGB'); w, h = im.size; ch = round(w * 9 / 16)
    top = max(0, min(h - ch, round(fy * h - ch / 2)))
    c = im.crop((0, top, w, top + ch)).resize((1152, 648), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.6, percent=70, threshold=3))
    c.save(VID_OUT / f'{stem}-thumb.webp', 'WEBP', quality=82)
    c.resize((640, 360), Image.LANCZOS).save(VID_OUT / f'{stem}-thumb-640.webp', 'WEBP', quality=80)
    print('vid', stem, media['videos'][stem])
json.dump(media, open(ROOT / 'media.json', 'w'), indent=1)
