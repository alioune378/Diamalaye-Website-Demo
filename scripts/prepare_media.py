"""One-off media preparation: responsive WebP variants, posters, muted MP4s, brand files.
Run locally from the repo root:  python3 scripts/prepare_media.py <master_asset_dir>
Outputs are committed under public/ so Netlify builds need no image tooling."""
import json, sys, subprocess, shutil
from pathlib import Path
from PIL import Image, ImageOps

MASTER = Path(sys.argv[1])
ROOT = Path(__file__).resolve().parent.parent
IMG_OUT = ROOT / 'public/assets/img'
VID_OUT = ROOT / 'public/assets/video'
WIDTHS = [480, 800, 1200, 1600]
manifest = {}

def variants(src: Path, group: str, name: str):
    im = ImageOps.exif_transpose(Image.open(src)).convert('RGB')
    w0, h0 = im.size
    out = IMG_OUT / group
    out.mkdir(parents=True, exist_ok=True)
    made = []
    for w in WIDTHS:
        if w > w0 and made:
            continue
        ww = min(w, w0)
        hh = round(h0 * ww / w0)
        im.resize((ww, hh), Image.LANCZOS).save(out / f'{name}-{ww}.webp', 'WEBP', quality=78, method=6)
        made.append(ww)
    manifest[f'{group}/{name}'] = {'w': w0, 'h': h0, 'widths': sorted(set(made))}

# 1. Existing optimized web photos from the master package
for f in sorted((MASTER / 'website').glob('*/*.webp')):
    variants(f, f.parent.name, f.stem)
# 2. Later batches (Dec 4). Fence photos and photos showing third parties are kept in
#    media_src/ only (not published) until the owner confirms scope and permissions.
PUBLISH = {
    'interior-renovation': None,  # all
    'fluted-wall': {'fluted-wall-panel-adhesive'},
    'plank-flooring': None,
    'shower-remodel': {'shower-remodel-01-demolition', 'shower-remodel-02-open-framing', 'shower-remodel-03-shower-base',
                       'shower-remodel-05-wall-tile-setting', 'shower-remodel-06-grout-cleanup', 'shower-remodel-10-shower-head',
                       'shower-remodel-12-glass-door', 'shower-remodel-08-toilet-and-vanity'},
    'panel-bathroom': None,  # stills taken from the owner's walkthrough video
    # Dec 4 (late): sharper originals of the kitchen pair replace the master versions;
    # media_src/held/ (AI-edited images, commercial site, new-build site, electrical) is never published.
    'kitchen': None, 'basement-flooring': None, 'gray-vanity': None, 'basement-framing': None,
    'garage': None, 'cabinet-install': None, 'media-wall': None,  # Dec 5: owner-approved 4K enhanced originals
}
for group, keep in PUBLISH.items():
    for f in sorted((ROOT / 'media_src' / group).glob('*.[jp][pn]g')):
        if keep is None or f.stem in keep:
            variants(f, group, f.stem)

# 3. Videos: strip audio (muted web versions), faststart, posters
VID_OUT.mkdir(parents=True, exist_ok=True)
# Clips whose stage (before/after) is unclear are not published until reviewed.
UNREVIEWED = {'bathroom-walkthrough-01', 'bathroom-walkthrough-02', 'project-video-01'}
videos = {p.stem: p for p in (MASTER / 'video').glob('*.mp4') if p.stem not in UNREVIEWED}
videos['interior-renovation-walkthrough'] = ROOT / 'media_src/interior-renovation-walkthrough.mov'
for name in ['plank-flooring-walkthrough.mov', 'fluted-wall-walkthrough.mp4', 'shower-remodel-glass-door.mp4',
             'panel-bathroom-walkthrough.mp4', 'panel-bathroom-installation.mp4',
             'basement-block-wall-framing.mov', 'garage-epoxy-floor-coating.mp4']:
    videos[Path(name).stem] = ROOT / 'media_src/videos' / name
vmeta = {}
for stem, src in sorted(videos.items()):
    dst = VID_OUT / f'{stem}.mp4'
    if src.suffix == '.mov' or src.parent.name == 'videos':
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(dst)], check=True)
    else:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-an', '-c:v', 'copy', '-movflags', '+faststart', str(dst)], check=True)
    poster = VID_OUT / f'{stem}-poster.webp'
    tmp = VID_OUT / f'{stem}-poster.png'
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(dst)], capture_output=True, text=True).stdout or 2)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{dur * 0.4:.2f}', '-i', str(dst), '-frames:v', '1', str(tmp)], check=True)
    im = Image.open(tmp).convert('RGB'); im.thumbnail((1000, 1000)); im.save(poster, 'WEBP', quality=80); tmp.unlink()
    pr = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', str(dst)], capture_output=True, text=True)
    j = json.loads(pr.stdout)
    vmeta[stem] = {'w': j['streams'][0]['width'], 'h': j['streams'][0]['height'], 'duration': round(float(j['format']['duration']), 1), 'bytes': dst.stat().st_size}

# 4. Brand
B = ROOT / 'public/brand'
B.mkdir(parents=True, exist_ok=True)
for f in ['diamalaye-horizontal.svg', 'diamalaye-shield.svg', 'diamalaye-stacked.svg', 'diamalaye-horizontal.png', 'diamalaye-shield.png']:
    shutil.copy(MASTER / 'brand' / f, B / f)
shield = Image.open(MASTER / 'brand/diamalaye-shield.png').convert('RGBA')
def square(im, size, pad=0.06, bg=None):
    c = Image.new('RGBA', (size, size), bg or (0, 0, 0, 0))
    t = im.copy(); t.thumbnail((int(size * (1 - 2 * pad)),) * 2, Image.LANCZOS)
    c.paste(t, ((size - t.width) // 2, (size - t.height) // 2), t); return c
square(shield, 32, 0.02).save(ROOT / 'public/favicon-32.png')
square(shield, 180, 0.1, (249, 247, 238, 255)).convert('RGB').save(ROOT / 'public/apple-touch-icon.png')
square(shield, 512, 0.1, (249, 247, 238, 255)).save(ROOT / 'public/icon-512.png')
shutil.copy(MASTER / 'brand/diamalaye-shield.svg', ROOT / 'public/favicon.svg')
# Open Graph image: finished kitchen photo + logo strip
k = ImageOps.fit(Image.open(MASTER / 'website/kitchen/kitchen-remodel-after.webp').convert('RGB'), (1200, 630), Image.LANCZOS, centering=(0.5, 0.55))
strip = Image.new('RGBA', (1200, 130), (249, 247, 238, 240))
logo = Image.open(MASTER / 'brand/diamalaye-horizontal.png').convert('RGBA'); logo.thumbnail((360, 110), Image.LANCZOS)
strip.paste(logo, (40, (130 - logo.height) // 2), logo)
k.paste(strip, (0, 500), strip); k.save(ROOT / 'public/og-image.jpg', quality=84)

json.dump({'images': manifest, 'videos': vmeta}, open(ROOT / 'media.json', 'w'), indent=1)
print(len(manifest), 'images;', len(vmeta), 'videos')
