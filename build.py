#!/usr/bin/env python3
"""Static site generator for Diamalaye Home Remodeling (no dependencies beyond Python 3.8+).

Environment variables (see .env.example):
  SITE_ENV        demo | staging | production   (default demo)
  SITE_URL        https://www.example.com        (required for canonical URLs + sitemap in production)
  GA4_ID          G-XXXXXXX                      (optional; loads only after visitor consent)
  GSC_VERIFICATION                               (optional Search Console meta token)
  LINK_MODE       pretty | files                 (files = links end in index.html, for file-based previews)
  FORM_MODE       demo | netlify                 (default: netlify in production, demo otherwise)
  ENABLE_DEMO_DASHBOARD  true                    (production only: expose the local demo dashboard)
"""
import html, json, os, re, shutil
from pathlib import Path
from content import *

ROOT = Path(__file__).resolve().parent
DIST = ROOT / os.environ.get('OUT_DIR', 'dist')
ENV = os.environ.get('SITE_ENV', 'demo').strip().lower()
SITE_URL = os.environ.get('SITE_URL', '').strip().rstrip('/')
GA4_ID = os.environ.get('GA4_ID', '').strip()
GSC = os.environ.get('GSC_VERIFICATION', '').strip()
LINK_MODE = os.environ.get('LINK_MODE', 'pretty')
PROD = ENV == 'production'
FORM_MODE = os.environ.get('FORM_MODE', '').strip().lower() or ('netlify' if PROD else 'demo')
if FORM_MODE not in ('netlify', 'demo'):
    FORM_MODE = 'demo'
DEMO_DASHBOARD = (not PROD) or os.environ.get('ENABLE_DEMO_DASHBOARD', '').lower() == 'true'
MEDIA = json.load(open(ROOT / 'media.json'))
import hashlib
def _ver(*paths):
    h = hashlib.md5()
    for p in paths:
        h.update((ROOT / p).read_bytes())
    return h.hexdigest()[:10]
# Cache-busting versions: assets are cached for a week, so every changed file gets a new URL.
VER_CSS = _ver('src/site.css')
VER_JS = _ver('src/site.js', 'src/dashboard.js')
VER_MEDIA = _ver('media.json')
B = BUSINESS
e = html.escape
pages_built = []

# ------------------------------------------------------------------ helpers
class Ctx:
    depth = 0
    path = ''
    absolute = False  # 404 page is served at arbitrary URLs, so it uses root-absolute links
ctx = Ctx()

def up():
    return '/' if ctx.absolute else '../' * ctx.depth

def link(target):
    """Relative link to a site path like 'services/' or '' (home)."""
    t = up() + target
    if LINK_MODE == 'files' and (target == '' or target.endswith('/')):
        t += 'index.html'
    return t or './'

def asset(p):
    return up() + p

def abs_url(p):
    return f'{SITE_URL}/{p}' if SITE_URL else ''

ICONS = {
    'phone': '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    'mail': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    'arrow': '<path d="M5 12h14M13 6l6 6-6 6"/>',
    'menu': '<path d="M4 7h16M4 12h16M4 17h16"/>',
    'close': '<path d="M6 6l12 12M18 6 6 18"/>',
    'play': '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
    'pin': '<path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    'check': '<path d="m5 12 4 4 10-10"/>',
    'camera': '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    'expand': '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>',
}

def icon(name, size=20, cls='icon'):
    return (f'<svg class="{cls}" width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
            f'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">{ICONS[name]}</svg>')

def srcset(key):
    m = MEDIA['images'][key]
    return ', '.join(f"{asset(f'assets/img/{key}-{w}.webp')} {w}w" for w in m['widths']), m

def img(pkey, sizes='100vw', eager=False, cls='', badge=False, alt=None, focus=None):
    key, alt0, stage = P[pkey]
    ss, m = srcset(key)
    default_w = m['widths'][min(1, len(m['widths']) - 1)] if not eager else m['widths'][-1 if m['widths'][-1] <= 1200 else -2]
    attrs = 'loading="eager" fetchpriority="high"' if eager else 'loading="lazy"'
    style = f' style="object-position:{focus}"' if focus else ''
    tag = (f'<img src="{asset(f"assets/img/{key}-{default_w}.webp")}" srcset="{ss}" sizes="{sizes}" width="{m["w"]}" height="{m["h"]}" '
           f'alt="{e(alt if alt is not None else alt0)}" {attrs} decoding="async"{style}>')
    b = f'<span class="badge badge--{stage}">{STAGE_LABEL[stage]}</span>' if badge and stage in STAGE_LABEL else ''
    return f'<span class="media {cls}">{tag}{b}</span>' if (cls or b) else tag

def full_src(pkey):
    key = P[pkey][0]
    return asset(f'assets/img/{key}-{MEDIA["images"][key]["widths"][-1]}.webp')

def completed_first(keys):
    return sorted(keys, key=lambda k: STAGE_RANK.get(P[k][2], 2))

def gallery(keys, group, cols='gallery', keep_order=False):
    items = []
    for k in (keys if keep_order else completed_first(keys)):
        items.append(f'<li><a class="gallery__item" href="{full_src(k)}" data-lightbox="{group}" data-caption="{e(P[k][1])}">'
                     f'{img(k, "(min-width: 1000px) 30vw, (min-width: 640px) 45vw, 92vw", badge=True, cls="media--frame")}'
                     f'<span class="gallery__zoom">{icon("expand", 18)}<span class="sr-only">View larger photo</span></span></a></li>')
    return f'<ul class="{cols}" role="list">{"".join(items)}</ul>'

def MEDIA_DUR(vkey):
    d = MEDIA['videos'][V[vkey][0]]['duration']
    return f'{int(d // 60)}:{int(d % 60):02d}'

def vthumb_srcset(stem):
    return f"{asset(f'assets/video/{stem}-thumb-640.webp')} 640w, {asset(f'assets/video/{stem}-thumb.webp')} 1152w"

def video(vkey, featured=False, heading='h3'):
    """16:9 poster thumbnail that opens the video in a lightbox. The video file loads only when opened."""
    stem, label, title = V[vkey]
    m = MEDIA['videos'][stem]
    dur = f"{int(m['duration'] // 60)}:{int(m['duration'] % 60):02d}"
    sizes = '(min-width: 1100px) 760px, (min-width: 700px) 66vw, 100vw' if featured else '(min-width: 1100px) 380px, (min-width: 700px) 31vw, 46vw'
    return (f'<figure class="vcard{" vcard--featured" if featured else ""}">'
            f'<button type="button" class="vcard__btn" data-video="{asset(f"assets/video/{stem}.mp4")}?v={VER_MEDIA}" data-w="{m["w"]}" data-h="{m["h"]}" '
            f'data-title="{e(title)}" data-desc="{e(label)}" aria-label="Play video: {e(title)} ({dur})">'
            f'<img src="{asset(f"assets/video/{stem}-thumb-640.webp")}" srcset="{vthumb_srcset(stem)}" sizes="{sizes}" alt="" width="1152" height="648" loading="lazy" decoding="async">'
            f'<span class="vcard__play" aria-hidden="true">{icon("play", 26)}</span><span class="vcard__dur" aria-hidden="true">{dur}</span></button>'
            f'<figcaption><{heading} class="vcard__t">{e(title)}</{heading}></figcaption></figure>')

def video_grid(keys):
    return f'<div class="vgal">{"".join(video(k) for k in keys)}</div>' if keys else ''

OWNER_CAPTION = f"On the job: {B['owner_name']}, owner, installing new plank flooring."

def eyebrow(text, light=False):
    return f'<p class="eyebrow{" eyebrow--light" if light else ""}"><span aria-hidden="true"></span>{e(text)}<span aria-hidden="true"></span></p>'

def btn(text, href, kind='primary', ic='arrow', attrs=''):
    return f'<a class="btn btn--{kind}" href="{href}" {attrs}>{e(text)}{icon(ic, 18) if ic else ""}</a>'

def tel(cls='', label=None, ev='header'):
    return f'<a class="{cls}" href="tel:{B["phone_e164"]}" data-track="click_to_call" data-where="{ev}">{icon("phone", 18)}<span>{label or B["phone_display"]}</span></a>'

HILLS = ('<svg class="hills" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true" focusable="false">'
         '<path d="M0 70 C 240 20, 520 20, 760 62 S 1180 110, 1440 50 V120 H0z" fill="var(--sage)" opacity=".55"/>'
         '<path d="M0 96 C 300 50, 640 64, 900 92 S 1260 118, 1440 84 V120 H0z" fill="var(--mint)"/></svg>')

def faq_block(items, heading='Questions homeowners ask'):
    qs = ''.join(f'<details class="faq__item"><summary><span>{e(q)}</span><span class="faq__icon" aria-hidden="true"></span></summary><div class="faq__a"><p>{e(a)}</p></div></details>' for q, a in items)
    return f'<section class="section faq" aria-labelledby="faq-h"><div class="wrap wrap--narrow">{eyebrow("FAQ")}<h2 id="faq-h" class="h2 center">{e(heading)}</h2><div class="faq__list">{qs}</div></div></section>'

def faq_schema(items):
    return {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
        {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in items]}

def crumbs(items):
    lis = []
    for i, (name, path) in enumerate(items):
        if path is None:
            lis.append(f'<li aria-current="page">{e(name)}</li>')
        else:
            lis.append(f'<li><a href="{link(path)}">{e(name)}</a></li>')
    return f'<nav class="crumbs" aria-label="Breadcrumb"><ol>{"".join(lis)}</ol></nav>'

def crumb_schema(items):
    out = []
    for i, (name, path) in enumerate(items):
        it = {'@type': 'ListItem', 'position': i + 1, 'name': name}
        p = ctx.path if path is None else path
        if SITE_URL:
            it['item'] = abs_url(p)
        out.append(it)
    return {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': out}

def business_schema():
    s = {
        '@context': 'https://schema.org', '@type': 'HomeAndConstructionBusiness',
        'name': B['brand'], 'legalName': B['legal'], 'telephone': B['phone_e164'], 'email': B['email'],
        'foundingDate': B['founded'], 'founder': {'@type': 'Person', 'name': B['owner_name']},
        'areaServed': [{'@type': 'City', 'name': 'Columbus', 'containedInPlace': {'@type': 'State', 'name': 'Ohio'}},
                       {'@type': 'AdministrativeArea', 'name': 'Franklin County, Ohio'},
                       *[{'@type': 'City', 'name': n, 'containedInPlace': {'@type': 'State', 'name': 'Ohio'}} for n in B['suburbs']]],
        'knowsAbout': [s['name'] for s in SERVICES],
        'slogan': 'Building Better Homes. Bringing Peace of Mind.',
    }
    if SITE_URL:
        s.update({'@id': abs_url('#business'), 'url': abs_url(''), 'logo': abs_url('brand/diamalaye-shield.png'), 'image': abs_url('og-image.jpg')})
    return s

# ------------------------------------------------------------------ layout
def header():
    nav = ''.join(f'<li><a href="{link(p)}"{" aria-current=page" if ctx.path.startswith(p) else ""}>{e(n)}</a></li>' for n, p in NAV)
    ribbon = ''
    if not PROD:
        note = ('Estimate requests are saved only in this browser and are not sent.' if FORM_MODE == 'demo'
                else 'Estimate requests are delivered to the business.')
        ribbon = f'<div class="ribbon" role="note"><strong>Preview build</strong> for client review. {note}</div>'
    return f'''{ribbon}<a class="skip" href="#main">Skip to content</a>
<header class="site-header" data-header>
  <div class="wrap site-header__in">
    <a class="logo" href="{link('')}" aria-label="{e(B['brand'])}, home"><img src="{asset('brand/diamalaye-horizontal.svg')}" alt="{e(B['brand'])}" width="1570" height="500"></a>
    <nav class="nav" aria-label="Main">
      <button class="nav__toggle" type="button" aria-expanded="false" aria-controls="nav-menu" data-nav-toggle>{icon('menu', 24, 'icon i-open')}{icon('close', 24, 'icon i-close')}<span class="sr-only">Menu</span></button>
      <div class="nav__menu" id="nav-menu" data-nav-menu>
        <ul role="list">{nav}</ul>
        <div class="nav__actions">{tel('nav__phone')}{btn('Request an Estimate', link('contact/'), 'primary', None)}</div>
      </div>
    </nav>
  </div>
</header>'''

def footer():
    svc = ''.join(f'<li><a href="{link("services/" + s["slug"] + "/")}">{e(s["name"])}</a></li>' for s in SERVICES)
    nav = ''.join(f'<li><a href="{link(p)}">{e(n)}</a></li>' for n, p in NAV + [('Request an Estimate', 'contact/'), ('Privacy', 'privacy/')])
    cov = ''.join(f'<li>{e(c)}</li>' for c in B['coverage'])
    return f'''<footer class="site-footer">
  {HILLS}
  <div class="site-footer__body"><div class="wrap">
    <div class="footer-grid">
      <div class="footer-brand">
        <img src="{asset('brand/diamalaye-horizontal-reverse.svg')}" alt="{e(B['brand'])}" width="1570" height="500" loading="lazy">
        <p>Building Better Homes. Bringing Peace of Mind.</p>
        <p class="footer-legal">{e(B['brand'])} is operated by {e(B['legal'])}. Serving homeowners since {B['founded']}.</p>
      </div>
      <div><h2 class="footer-h">Contact</h2><ul class="footer-list" role="list">
        <li>{tel('footer-link', ev='footer')}</li>
        <li><a class="footer-link" href="mailto:{B['email']}">{icon('mail', 18)}<span>{B['email']}</span></a></li></ul>
        <h2 class="footer-h">Service area</h2><ul class="footer-list footer-list--plain" role="list">{cov}</ul></div>
      <div><h2 class="footer-h">Services</h2><ul class="footer-list" role="list">{svc}</ul></div>
      <div><h2 class="footer-h">Explore</h2><ul class="footer-list" role="list">{nav}</ul></div>
    </div>
    <div class="footer-bottom">
      <p>&copy; <span data-year>2026</span> {e(B['legal'])}. All rights reserved.</p>
      <p>Website by <a href="https://dalaltechnologies.com/en/" rel="noopener">Dalal Technologies</a></p>
    </div>
  </div></div>
</footer>
<div class="mobile-bar" data-mobile-bar>
  {tel('mobile-bar__call', 'Call', 'mobile_bar')}
  <a class="mobile-bar__cta" href="{link('contact/')}">Request an Estimate</a>
</div>'''

def consent_banner():
    if not GA4_ID:
        return ''
    return ('<div class="consent" data-consent hidden role="region" aria-label="Analytics consent"><p>We use analytics cookies to understand '
            'which pages help homeowners. No personal details from your estimate request are sent to analytics.</p>'
            '<div class="consent__btns"><button type="button" class="btn btn--ghost" data-consent-no>Decline</button>'
            '<button type="button" class="btn btn--primary" data-consent-yes>Accept</button></div></div>')

def page(path, title, desc, body, schema=None, noindex=False, body_cls='', og_image=None, scripts=('site',), preload=''):
    ctx.path = path
    ctx.depth = 0 if path in ('', '404.html') else path.rstrip('/').count('/') + 1
    robots = 'noindex, nofollow' if (noindex or not PROD) else 'index, follow, max-image-preview:large'
    canonical = f'<link rel="canonical" href="{abs_url(path)}">' if SITE_URL and not noindex else ''
    og_url = f'<meta property="og:url" content="{abs_url(path)}">' if SITE_URL else ''
    og_img = og_image or 'og-image.jpg'
    og_img_url = abs_url(og_img) if SITE_URL else asset(og_img)
    schemas = schema if isinstance(schema, list) else ([schema] if schema else [])
    ld = ''.join(f'<script type="application/ld+json">{json.dumps(s, separators=(",", ":"))}</script>' for s in schemas)
    gsc = f'<meta name="google-site-verification" content="{e(GSC)}">' if GSC and PROD else ''
    cfg = {'formMode': FORM_MODE, 'mirror': not PROD, 'env': ENV, 'ga4': GA4_ID, 'home': link(''), 'dash': link('dashboard/')}
    js = ''.join(f'<script src="{asset(f"assets/js/{s}.js")}?v={VER_JS}" defer></script>' for s in scripts)
    doc = f'''<!doctype html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="robots" content="{robots}">
{canonical}{gsc}
<meta name="theme-color" content="#0E4B2F">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{e(B['brand'])}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{og_img_url}">
<meta property="og:locale" content="en_US">
{og_url}
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{asset('favicon.svg')}" type="image/svg+xml">
<link rel="icon" href="{asset('favicon-32.png')}" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="{asset('apple-touch-icon.png')}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500&display=swap">
<link rel="stylesheet" href="{asset('assets/css/site.css')}?v={VER_CSS}">
{preload}
<script>document.documentElement.classList.add('js');window.DHR={json.dumps(cfg)};</script>
{ld}
{js}
</head>
<body class="{body_cls}">
{header()}
<main id="main" tabindex="-1">
{body}
</main>
{footer()}
{consent_banner()}
<dialog class="vbox" data-vbox aria-label="Video player">
  <div class="vbox__inner"><video class="vbox__video" controls playsinline preload="none" data-vbox-video></video>
  <p class="vbox__cap"><strong data-vbox-title></strong> <span data-vbox-desc></span></p></div>
  <button type="button" class="vbox__close" data-vbox-close aria-label="Close video">{icon('close', 26)}</button>
</dialog>
<dialog class="lightbox" data-lightbox-dialog aria-label="Photo viewer">
  <figure><img alt="" data-lb-img><figcaption data-lb-cap></figcaption></figure>
  <button type="button" class="lightbox__btn lightbox__close" data-lb-close aria-label="Close photo viewer">{icon('close', 24)}</button>
  <button type="button" class="lightbox__btn lightbox__prev" data-lb-prev aria-label="Previous photo">{icon('arrow', 24)}</button>
  <button type="button" class="lightbox__btn lightbox__next" data-lb-next aria-label="Next photo">{icon('arrow', 24)}</button>
</dialog>
</body>
</html>'''
    out = DIST / (path if path.endswith('.html') else path + 'index.html')
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(doc, encoding='utf-8')
    if not noindex and path != '404.html':
        pages_built.append(path)

# ------------------------------------------------------------------ sections
def how_it_works(dark=False, heading_id='how-h'):
    steps = ''.join(f'<li class="how__step"><span class="how__n" aria-hidden="true">{i + 1}</span><h3>{e(t)}</h3><p>{e(d)}</p></li>'
                    for i, (t, d) in enumerate(HOW_IT_WORKS))
    cls = ' section--forest' if dark else ''
    return f'''<section class="section section--tight how{cls}" aria-labelledby="{heading_id}"><div class="wrap">
  <div class="section-head">{eyebrow('How it works', dark)}<h2 id="{heading_id}" class="h2">Three simple steps</h2></div>
  <ol class="how__list" role="list">{steps}</ol>
  <p class="how__cta">{btn('Request an Estimate', link('contact/'), 'light' if dark else 'primary')}</p>
</div></section>'''

def trust_band():
    items = ''.join(f'<li><strong>{e(a)}</strong><span>{e(b)}</span></li>' for a, b in TRUST)
    return f'<section class="trust-band" aria-label="Why homeowners choose Diamalaye"><div class="wrap"><ul class="trust" role="list">{items}</ul></div></section>'

def cta_band(heading='Ready to talk about your project?', text='Tell us what you have in mind. Photos help, but a short description is a great start.'):
    return f'''<section class="cta-band" aria-labelledby="cta-h"><div class="wrap cta-band__in">
  <div><h2 id="cta-h" class="h2">{e(heading)}</h2><p>{e(text)}</p></div>
  <div class="cta-band__btns">{btn('Request an Estimate', link('contact/'), 'light')}{tel('btn btn--outline-light', ev='cta_band')}</div>
</div></section>'''

def service_cards(slugs=None, heading_level='h3'):
    items = []
    for s in SERVICES:
        if slugs and s['slug'] not in slugs:
            continue
        items.append(f'''<li class="svc-card"><a href="{link('services/' + s['slug'] + '/')}">
  {img(s['hero'], '(min-width: 1100px) 24vw, (min-width: 700px) 45vw, 92vw', cls='svc-card__img')}
  <span class="svc-card__body"><{heading_level} class="svc-card__h">{e(s['name'])}</{heading_level}><span class="svc-card__t">{e(s['card'])}</span>
  <span class="svc-card__more">Explore {e(s['short'].lower())} {icon('arrow', 16)}</span></span></a></li>''')
    return f'<ul class="svc-grid" role="list">{"".join(items)}</ul>'

def service_groups(group_h='h2', card_h='h3'):
    """All services, grouped (Residential, Construction & Framing, Finishing, Commercial, Specialty)."""
    out = []
    for i, (title, desc, slugs) in enumerate(SERVICE_GROUPS):
        gid = f'svc-g{i + 1}'
        out.append(f'<div class="svc-group" aria-labelledby="{gid}"><div class="svc-group__head"><{group_h} id="{gid}" class="svc-group__h">{e(title)}</{group_h}>'
                   f'<p class="svc-group__p">{e(desc)}</p></div>{service_cards(slugs, card_h)}</div>')
    return ''.join(out)

def project_cards(slugs=None, heading_level='h3'):
    items = []
    ordered = sorted(PROJECTS, key=lambda p: STAGE_RANK.get(P[p['cover']][2], 2)) if not slugs else [PROJECT_BY_SLUG[s] for s in slugs]
    for p in ordered:
        svc = SERVICE_BY_SLUG[p['service']]
        items.append(f'''<li class="proj-card" data-service="{p['service']}"><a href="{link('projects/' + p['slug'] + '/')}">
  {img(p['cover'], '(min-width: 1100px) 31vw, (min-width: 700px) 46vw, 92vw', cls='proj-card__img')}
  <span class="proj-card__body"><span class="proj-card__tag">{e(svc['name'])} · {e(p['status'])}</span>
  <{heading_level} class="proj-card__h">{e(p['name'])}</{heading_level}><span class="proj-card__t">{e(p['summary'])}</span></span></a></li>''')
    return f'<ul class="proj-grid" role="list">{"".join(items)}</ul>'

def before_after(p):
    b, a = p['before_after']
    return f'''<div class="ba" data-ba>
  <div class="ba__pair">
    <figure class="ba__fig"><a href="{full_src(b)}" data-lightbox="ba-{p['slug']}" data-caption="Before: {e(P[b][1])}">{img(b, '(min-width: 900px) 40vw, 46vw', cls='ba__img', focus='50% 60%')}</a><figcaption><span class="ba__label">Before</span></figcaption></figure>
    <figure class="ba__fig"><a href="{full_src(a)}" data-lightbox="ba-{p['slug']}" data-caption="After: {e(P[a][1])}">{img(a, '(min-width: 900px) 40vw, 46vw', cls='ba__img', focus='38% 50%')}</a><figcaption><span class="ba__label ba__label--after">After</span></figcaption></figure>
  </div>
</div>'''

def zip_check(uid):
    zips = ','.join(SERVICE_ZIPS)
    return f'''<form class="zipcheck" data-zipcheck data-zips="{zips}" data-contact="{link('contact/')}" novalidate>
  <label class="zipcheck__label" for="zip-{uid}">Do you serve my area?</label>
  <div class="zipcheck__row"><input id="zip-{uid}" class="zipcheck__input" name="zip" inputmode="numeric" pattern="[0-9]{{5}}" maxlength="5" autocomplete="postal-code" placeholder="Enter your ZIP code">
  <button class="btn btn--primary zipcheck__btn" type="submit">Check</button></div>
  <p class="zipcheck__out" role="status" aria-live="polite"></p>
</form>'''

def sequence(p):
    steps = ''.join(f'''<li class="seq__step"><a href="{full_src(k)}" data-lightbox="seq-{p['slug']}" data-caption="{e(lbl)}: {e(P[k][1])}">{img(k, '(min-width: 1000px) 19vw, (min-width: 600px) 30vw, 70vw', cls='seq__img')}</a>
  <span class="seq__n" aria-hidden="true">{i + 1:02d}</span><span class="seq__lbl">{e(lbl)}</span></li>''' for i, (lbl, k) in enumerate(p['sequence']))
    return f'<ol class="seq" role="list" aria-label="Process documentation photos">{steps}</ol>'

# ------------------------------------------------------------------ pages
def build_home():
    ctx.path = ''; ctx.depth = 0
    kitchen = PROJECT_BY_SLUG['white-kitchen-remodel']
    bo = PROJECT_BY_SLUG['tub-to-shower-bathroom-remodel']
    vals = ''.join(f'<li><h3>{e(t)}</h3><p>{e(d)}</p></li>' for t, d in VALUES)
    cov = ''.join(f'<li>{icon("pin", 18)}<span>{e(c)}</span></li>' for c in B['coverage'])
    body = f'''
<section class="hero hero--photo" aria-labelledby="hero-h">
  <div class="hero__bg">{img('kitchen_finished', '100vw', eager=True, focus='50% 36%')}</div>
  <div class="wrap hero__inner">
    <div class="hero__copy">
      <h1 id="hero-h" class="hero__h1">Residential &amp; Commercial Remodeling in Columbus, Ohio</h1>
      <p class="hero__display">Building Better Homes. <em>Bringing Peace of Mind.</em></p>
      <p class="hero__lead">From framing and interior build-outs to flooring, painting, windows, doors and detailed finishing, Diamalaye Remodeling brings practical craftsmanship to homes and businesses across Greater Columbus. 18+ years of hands-on experience, in business since 2020.</p>
      <div class="hero__ctas">{btn('Request an Estimate', link('contact/'), 'light')}{btn('Explore Our Work', link('projects/'), 'outline-light')}</div>
    </div>
  </div>
  <p class="hero__caption"><span>Completed project:</span> white kitchen remodel<span class="hero__cap-link"> · <a href="{link('projects/white-kitchen-remodel/')}">See the before</a></span></p>
</section>
{trust_band()}

<section class="section section--tight" aria-labelledby="svc-h">
  <div class="wrap">
    <div class="section-head">{eyebrow('What we do')}<h2 id="svc-h" class="h2">Remodeling services for Columbus homes and businesses</h2>
    <p class="section-head__p">One local team from the first stud to the final trim. Every service is shown with photos of our own work.</p></div>
    {service_groups('h3', 'h4')}
    <p class="more-link"><a href="{link('services/')}">All services {icon('arrow', 16)}</a> · <a href="{link('contact/')}">Request an estimate {icon('arrow', 16)}</a></p>
  </div>
</section>

{how_it_works()}

<section class="section section--forest" aria-labelledby="ba-h">
  <div class="wrap ba-section">
    <div class="ba-section__copy">{eyebrow('Before & after', True)}<h2 id="ba-h" class="h2">A kitchen, brought into the light</h2>
      <p>Natural wood cabinets and a dark backsplash gave way to white cabinetry, a center island and dark wood-look flooring. Same home, a completely different room.</p>
      {btn('See the full project', link('projects/white-kitchen-remodel/'), 'light')}</div>
    {before_after(kitchen)}
  </div>
</section>

<section class="section" aria-labelledby="seq-h">
  <div class="wrap">
    <div class="section-head section-head--split"><div>{eyebrow('From demolition to finish')}<h2 id="seq-h" class="h2">The work behind a new bathroom</h2></div>
    <p class="section-head__p">Good remodeling is mostly preparation. This tub alcove was taken down to the studs, then rebuilt step by step: a new shower base, large-format tile, clean grout lines and a sliding glass door.</p></div>
    {sequence(bo)}
    <p class="more-link"><a href="{link('projects/tub-to-shower-bathroom-remodel/')}">View the full bathroom remodel {icon('arrow', 16)}</a></p>
  </div>
</section>

<section class="section section--white" aria-labelledby="proj-h">
  <div class="wrap">
    <div class="section-head section-head--split"><div>{eyebrow('Recent work')}<h2 id="proj-h" class="h2">Real projects, photographed on site</h2></div>
    <p class="section-head__p">No stock photos. Every image on this site shows work by our team, labeled honestly as in progress or finished.</p></div>
    {project_cards(['commercial-dining-hall-plank-flooring', 'multi-room-wood-partition-framing', 'tiled-shower-with-niche'])}
    <p class="more-link"><a href="{link('projects/')}">See all projects {icon('arrow', 16)}</a></p>
  </div>
</section>

<section class="section vsec" aria-labelledby="vid-h">
  <div class="wrap">
    <div class="section-head">{eyebrow('Video walkthroughs')}<h2 id="vid-h" class="h2">Craftsmanship in Motion</h2>
    <p class="section-head__p">Take a closer look at the quality and attention to detail behind our remodeling projects.</p></div>
    <div class="vfeat">
      {video(VIDEO_FEATURED[0], featured=True, heading='h3')}
      <div class="vfeat__info">
        <p class="proj-card__tag">Featured walkthrough · {e(MEDIA_DUR(VIDEO_FEATURED[0]))}</p>
        <p class="vfeat__desc">{e(V[VIDEO_FEATURED[0]][1])}.</p>
        <p class="vfeat__links"><button type="button" class="btn btn--primary" data-play-featured>{icon('play', 16)}Play video</button>
        <a class="text-link" href="{link('projects/' + VIDEO_FEATURED[1] + '/')}">View the project {icon('arrow', 16)}</a></p>
      </div>
    </div>
    {video_grid(VIDEO_GRID)}
  </div>
</section>

<section class="section section--ivory owner" aria-labelledby="owner-h">
  <div class="wrap owner__grid">
    <figure class="owner__fig">{img('owner', '(min-width: 900px) 38vw, 90vw', cls='owner__img')}
      <figcaption>{OWNER_CAPTION}</figcaption></figure>
    <div class="owner__copy">{eyebrow('Meet the owner')}<h2 id="owner-h" class="h2">Meet {e(B['owner_name'])}, the hands behind Diamalaye</h2>
      <p class="owner__lead">{e(B['owner_first'])} founded Diamalaye Construction LLC in 2020, building on 18+ years of hands-on experience in construction and remodeling. Our approach centers on reliability, clear communication, integrity and quality workmanship.</p>
      <ul class="values" role="list">{vals}</ul>
      <p><a class="text-link" href="{link('about/')}">More about Diamalaye {icon('arrow', 16)}</a></p></div>
  </div>
</section>



<section class="section section--mint coverage" aria-labelledby="cov-h">
  <div class="wrap coverage__grid">
    <div>{eyebrow('Service area')}<h2 id="cov-h" class="h2">Serving Greater Columbus</h2>
      <p>We work with homeowners across Columbus and nearby. Check your ZIP code below, or include it in your request and we will let you know.</p>
      {zip_check('home')}
      {btn('Service areas', link('service-areas/'), 'ghost')}</div>
    <div><ul class="coverage__list" role="list">{cov}</ul>
      <ul class="suburbs suburbs--home" role="list" aria-label="Suburbs we serve">{''.join(f'<li>{e(n)}</li>' for n in B['suburbs'])}</ul></div>
  </div>
</section>

{faq_block(HOME_FAQ)}
{cta_band()}'''
    page('', 'Residential & Commercial Remodeling Columbus, OH | Diamalaye',
         'Diamalaye Home Remodeling: residential and commercial remodeling in Columbus, Ohio. Framing, flooring, painting, windows, doors, kitchens, bathrooms and more. Request an estimate.',
         body, schema=[business_schema(), faq_schema(HOME_FAQ)], body_cls='page-home',
         preload=f'<link rel="preload" as="image" imagesrcset="{srcset(P["kitchen_finished"][0])[0]}" imagesizes="100vw" fetchpriority="high">')

def build_services_index():
    ctx.path = 'services/'; ctx.depth = 1
    body = f'''<section class="page-hero"><div class="wrap">{crumbs([('Home', ''), ('Services', None)])}
  {eyebrow('Services')}<h1 class="h1">Remodeling Services in Columbus, Ohio</h1>
  <p class="page-hero__lead">Residential and commercial remodeling across Greater Columbus: kitchens, bathrooms and basements, framing and drywall, flooring, windows and doors, trim and carpentry, concrete steps and more. Every service below is shown with photos of our own work.</p>
  <div class="hero__ctas">{btn('Request an Estimate', link('contact/'))}</div></div></section>
<section class="section section--tight"><div class="wrap">{service_groups('h2', 'h3')}</div></section>
<section class="section section--ivory"><div class="wrap">
  <div class="section-head">{eyebrow('Not sure where to start?')}<h2 class="h2">Many projects combine several services</h2>
  <p class="section-head__p">A basement may need framing, drywall, a ceiling and flooring. A kitchen often pairs cabinetry with flooring and paint. Describe the whole project and we will talk through it together.</p></div>
</div></section>
{cta_band()}'''
    ctx.path = 'services/'; ctx.depth = 1
    page('services/', 'Remodeling Services Columbus, OH | Diamalaye',
         'Residential and commercial remodeling services in Columbus, Ohio: kitchens, bathrooms, basements, framing, drywall, flooring, windows, doors, carpentry, concrete steps and electrical.',
         body, schema=crumb_schema([('Home', ''), ('Services', None)]))

def build_service(s):
    path = f"services/{s['slug']}/"
    ctx.path = path; ctx.depth = 2
    crumb_items = [('Home', ''), ('Services', 'services/'), (s['name'], None)]
    scope = ''.join(f'<li>{icon("check", 18)}<span>{e(x)}</span></li>' for x in s['scope'])
    bens = ''.join(f'<li><h3>{e(t)}</h3><p>{e(d)}</p></li>' for t, d in s['benefits'])
    vid_html = video_grid(s.get('videos', []))
    steps = ''.join(f'<li><span class="process__n" aria-hidden="true">{i + 1:02d}</span><strong>{e(t)}</strong></li>' for i, (t, d) in enumerate(HOW_IT_WORKS))
    related = ''.join(f'<li><a href="{link("services/" + r + "/")}">{e(SERVICE_BY_SLUG[r]["name"])} {icon("arrow", 16)}</a></li>' for r in s['related'])
    body = f'''<section class="svc-hero"><div class="wrap svc-hero__grid">
  <div class="svc-hero__copy">{crumbs(crumb_items)}{eyebrow(s['name'])}<h1 class="h1">{e(s['h1'])}</h1>
    <p class="page-hero__lead">{e(s['lead'])}</p>
    <div class="hero__ctas">{btn('Request an Estimate', link('contact/') + '?service=' + s['slug'])}{tel('btn btn--ghost', ev='service_hero')}</div></div>
  <div class="svc-hero__media">{img(s['hero'], '(min-width: 960px) 42vw, 100vw', eager=True, cls='svc-hero__img', badge=True)}</div>
</div></section>
<section class="section section--tight"><div class="wrap scope">
  <div>{eyebrow('Scope of work')}<h2 class="h2">What we can help with</h2><ul class="checklist" role="list">{scope}</ul></div>
  <ul class="benefits" role="list">{bens}</ul>
</div></section>
<section class="section section--white"><div class="wrap">
  <div class="section-head">{eyebrow('Our work')}<h2 class="h2">{e(s['name'])} photos from our projects</h2>
  <p class="section-head__p">Photos are labeled finished or in progress, so you can see the preparation as well as the result.</p></div>
  {gallery(s['gallery'], 'svc-' + s['slug'])}
  {vid_html}
</div></section>
<section class="section"><div class="wrap">
  <div class="section-head">{eyebrow('Related projects')}<h2 class="h2">See the full projects</h2></div>
  {project_cards(s['projects'])}
</div></section>
<section class="section section--forest section--tight"><div class="wrap mini-process">
  <div>{eyebrow('How it works', True)}<h2 class="h2">Three simple steps</h2></div>
  <ol class="mini-process__list" role="list">{steps}</ol>
</div></section>
<section class="section section--tight local-seo"><div class="wrap local-seo__grid">
  <div>{eyebrow('Service area')}<h2 class="h2">{e(s['short'])} in Columbus, Franklin County and nearby suburbs</h2>
  <p class="section-head__p">{e(SERVICE_LOCAL[s['slug']])}</p>
  <p class="more-link"><a href="{link('service-areas/')}">See all service areas {icon('arrow', 16)}</a> · <a href="{link('contact/')}?service={s['slug']}">Request an estimate {icon('arrow', 16)}</a></p></div>
  <ul class="area-chips" role="list">{''.join(f'<li>{e(n)}</li>' for n in ['Columbus', 'Franklin County'] + B['suburbs'])}</ul>
</div></section>
{faq_block(s['faq'], f"{s['name']}: common questions")}
<section class="section section--tight related"><div class="wrap"><h2 class="h3">Related services</h2><ul class="related__list" role="list">{related}</ul></div></section>
{cta_band(f"Planning {s['short'].lower()} work in Columbus?")}'''
    svc_schema = {'@context': 'https://schema.org', '@type': 'Service', 'name': s['name'], 'serviceType': s['name'],
                  'description': s['desc'], 'provider': {'@type': 'HomeAndConstructionBusiness', 'name': B['brand'], 'telephone': B['phone_e164']},
                  'areaServed': ['Columbus, OH', 'Franklin County, OH'] + [f'{n}, OH' for n in B['suburbs']]}
    if SITE_URL:
        svc_schema['provider']['@id'] = abs_url('#business')
    page(path, s['title'], s['desc'], body, schema=[svc_schema, crumb_schema(crumb_items), faq_schema(s['faq'])])

def project_filter():
    counts = {}
    for p in PROJECTS: counts[p['service']] = counts.get(p['service'], 0) + 1
    chips = [f'<button type="button" class="pf-chip" aria-pressed="true" data-pf="">All <span>{len(PROJECTS)}</span></button>']
    for s in SERVICES:
        if s['slug'] in counts:
            chips.append(f'<button type="button" class="pf-chip" aria-pressed="false" data-pf="{s["slug"]}">{e(s["short"])} <span>{counts[s["slug"]]}</span></button>')
    js = ('<script>(function(){var bs=document.querySelectorAll("[data-pf]");'
          'function go(v){var cs=document.querySelectorAll(".proj-grid .proj-card");bs.forEach(function(b){b.setAttribute("aria-pressed",String(b.getAttribute("data-pf")===v))});'
          'cs.forEach(function(c){c.hidden=!!v&&c.getAttribute("data-service")!==v});}'
          'bs.forEach(function(b){b.addEventListener("click",function(){var v=b.getAttribute("data-pf");go(v);history.replaceState(null,"",v?"#"+v:location.pathname)})});'
          'var h=location.hash.slice(1);if(h&&document.querySelector(\'[data-pf="\'+h+\'"]\'))document.addEventListener("DOMContentLoaded",function(){go(h)});})();</script>')
    return f'<div class="pf" role="group" aria-label="Filter projects by service">{"".join(chips)}</div>' + js

def build_projects_index():
    ctx.path = 'projects/'; ctx.depth = 1
    body = f'''<section class="page-hero"><div class="wrap">{crumbs([('Home', ''), ('Projects', None)])}
  {eyebrow('Projects')}<h1 class="h1">Remodeling Projects</h1>
  <p class="page-hero__lead">Real work by our team: finished rooms, work in progress and the preparation behind them. Every photo is labeled so you know exactly what you are looking at.</p></div></section>
<section class="section section--tight section--white"><div class="wrap">{project_filter()}{project_cards(heading_level='h2')}</div></section>
{cta_band('Have a project like one of these?')}'''
    page('projects/', 'Remodeling Projects | Diamalaye',
         'Photos and walkthrough videos of remodeling projects by Diamalaye: kitchens, bathrooms, basements, media walls, accent walls, flooring and interior renovation.',
         body, schema=crumb_schema([('Home', ''), ('Projects', None)]))

def build_project(p):
    path = f"projects/{p['slug']}/"
    ctx.path = path; ctx.depth = 2
    svc = SERVICE_BY_SLUG[p['service']]
    crumb_items = [('Home', ''), ('Projects', 'projects/'), (p['name'], None)]
    visible = ''.join(f'<li>{icon("check", 18)}<span>{e(x)}</span></li>' for x in p['visible'])
    feature = ''
    if p.get('before_after'):
        feature = f'<section class="section section--forest section--tight"><div class="wrap">{eyebrow("Before & after", True)}<h2 class="h2 center">Before and after</h2>{before_after(p)}</div></section>'
    elif p.get('sequence'):
        feature = f'<section class="section section--tight"><div class="wrap">{eyebrow("Process documentation")}<h2 class="h2 center">Documenting the work</h2>{sequence(p)}</div></section>'
    vid_html = video_grid(p.get('videos', []))
    others = [x['slug'] for x in PROJECTS if x['slug'] != p['slug'] and x['service'] == p['service']][:2]
    others += [x['slug'] for x in PROJECTS if x['slug'] != p['slug'] and x['slug'] not in others][:3 - len(others)]
    body = f'''<section class="svc-hero"><div class="wrap svc-hero__grid">
  <div class="svc-hero__copy">{crumbs(crumb_items)}<p class="proj-card__tag">{e(svc['name'])} · {e(p['status'])}</p><h1 class="h1">{e(p['name'])}</h1>
    <p class="page-hero__lead">{e(p['summary'])}</p>
    <h2 class="h4">What the photos show</h2><ul class="checklist" role="list">{visible}</ul>
    <div class="hero__ctas">{btn('Request an Estimate', link('contact/') + '?service=' + svc['slug'])}{btn(svc['name'], link('services/' + svc['slug'] + '/'), 'ghost')}</div></div>
  <div class="svc-hero__media">{img(p['cover'], '(min-width: 960px) 42vw, 100vw', eager=True, cls='svc-hero__img', badge=True)}</div>
</div></section>
{feature}
<section class="section section--white"><div class="wrap">
  <div class="section-head">{eyebrow('Photos')}<h2 class="h2">Project photos</h2></div>
  {gallery(p['photos'], 'proj-' + p['slug'])}{vid_html}
</div></section>
<section class="section"><div class="wrap"><div class="section-head">{eyebrow('More work')}<h2 class="h2">Other projects</h2></div>{project_cards(others)}</div></section>
{cta_band()}'''
    desc = f"{p['name']} by Diamalaye Home Remodeling, Columbus, Ohio. {p['summary']}"
    page(path, f"{p['name']} | Diamalaye Projects", desc[:158], body, schema=crumb_schema(crumb_items), og_image=f"assets/img/{P[p['cover']][0]}-{MEDIA['images'][P[p['cover']][0]]['widths'][-1]}.webp")

def build_about():
    ctx.path = 'about/'; ctx.depth = 1
    vals = ''.join(f'<li><h3>{e(t)}</h3><p>{e(d)}</p></li>' for t, d in VALUES)
    steps = ''.join(f'<li class="process__step"><span class="process__n" aria-hidden="true">{i + 1:02d}</span><h3>{e(t)}</h3><p>{e(d)}</p></li>' for i, (t, d) in enumerate(PROCESS))
    body = f'''<section class="page-hero"><div class="wrap">{crumbs([('Home', ''), ('About', None)])}
  {eyebrow('About Diamalaye')}<h1 class="h1">A Columbus Remodeler Built on Hands-On Experience</h1>
  <p class="page-hero__lead">18+ years of hands-on experience. Serving homeowners since 2020.</p></div></section>
<section class="section section--tight"><div class="wrap owner__grid">
  <figure class="owner__fig">{img('owner', '(min-width: 900px) 38vw, 90vw', cls='owner__img')}<figcaption>{OWNER_CAPTION}</figcaption></figure>
  <div class="owner__copy prose">
    <h2 class="h2">Our story</h2>
    <p>Diamalaye Construction LLC was established in 2020, building on years of hands-on experience in construction and remodeling. Our approach centers on reliability, clear communication, integrity and quality workmanship.</p>
    <p>{e(B['owner_name'])}, our owner, has spent more than 18 years working with his hands in homes and interiors: framing walls, hanging drywall, fitting cabinetry, laying floors and finishing the details. That experience shapes how we work today. We prepare properly, explain clearly and finish carefully.</p>
    <h2 class="h3">What the name means</h2>
    <p>Diamalaye carries a meaning close to {e(B['owner_first'])}'s heart: <em>peace from the Lord</em>. It is why our promise is about more than a finished room. We want you to feel at peace with the work in your home, from the first conversation to the final walkthrough.</p>
  </div></div></section>
<section class="section section--ivory"><div class="wrap">
  <div class="section-head">{eyebrow('Our values')}<h2 class="h2">What you can expect from us</h2></div>
  <ul class="values values--grid" role="list">{vals}</ul></div></section>
<section class="section"><div class="wrap">
  <div class="section-head">{eyebrow('How we work')}<h2 class="h2">Our remodeling process</h2></div>
  <ol class="process" role="list">{steps}</ol></div></section>
<section class="section section--ivory"><div class="wrap">
  <div class="section-head">{eyebrow('Our work')}<h2 class="h2">See what we have built</h2></div>
  {project_cards(['interior-renovation', 'white-kitchen-remodel', 'custom-tv-media-wall'])}</div></section>
{cta_band()}'''
    page('about/', 'About Diamalaye | Columbus Home Remodeling',
         'Diamalaye Construction LLC, established in 2020, brings 18+ years of hands-on remodeling experience to homeowners in Columbus, Franklin County and nearby suburbs, Ohio.',
         body, schema=crumb_schema([('Home', ''), ('About', None)]))

def build_areas():
    ctx.path = 'service-areas/'; ctx.depth = 1
    body = f'''<section class="page-hero"><div class="wrap">{crumbs([('Home', ''), ('Service Areas', None)])}
  {eyebrow('Service areas')}<h1 class="h1">Home Remodeling Across Columbus and Its Suburbs</h1>
  <p class="page-hero__lead">Diamalaye Home Remodeling works with homeowners in Columbus and nearby communities. Here is where we currently take on projects.</p>
  {zip_check('areas')}</div></section>
<section class="section section--tight"><div class="wrap areas">
  <article class="area"><span class="area__icon">{icon('pin', 22)}</span><h2 class="h3">Columbus, Ohio</h2>
    <p>We take on projects across the east, north and west sides of Columbus: kitchens, bathrooms, basements, flooring, carpentry, framing, painting and interior remodeling.</p>
    <p><a class="text-link" href="{link('services/')}">Services in Columbus {icon('arrow', 16)}</a></p></article>
  <article class="area"><span class="area__icon">{icon('pin', 22)}</span><h2 class="h3">Franklin County</h2>
    <p>Beyond the city itself, we serve homeowners throughout Franklin County. Include your ZIP code when you get in touch so we can confirm.</p>
    <p><a class="text-link" href="{link('contact/')}">Check your address {icon('arrow', 16)}</a></p></article>
  <article class="area"><span class="area__icon">{icon('pin', 22)}</span><h2 class="h3">Nearby suburbs</h2>
    <p>We also take on remodeling, basement, flooring and finishing projects in the suburbs around Columbus:</p>
    <ul class="suburbs" role="list">{''.join(f'<li>{e(n)}</li>' for n in B['suburbs'])}</ul>
    <p><a class="text-link" href="{link('contact/')}">Request an estimate in your suburb {icon('arrow', 16)}</a></p></article>
</div></section>
<section class="section section--ivory"><div class="wrap narrow-center">
  {eyebrow('Nearby?')}<h2 class="h2">Not sure if we cover your area?</h2>
  <p>Send your ZIP code with a short description of your project. If your home is outside the area we serve, we will tell you straight away.</p>
  <div class="hero__ctas center">{btn('Request an Estimate', link('contact/'))}{tel('btn btn--ghost', ev='areas')}</div></div></section>
<section class="section"><div class="wrap"><div class="section-head">{eyebrow('Services')}<h2 class="h2">What we do in Greater Columbus</h2></div>{service_cards()}</div></section>
{cta_band()}'''
    page('service-areas/', 'Service Areas: Columbus, Dublin, Westerville & Suburbs | Diamalaye',
         'Diamalaye Home Remodeling serves Columbus, Franklin County and suburbs including Dublin, Hilliard, Powell, Westerville, Gahanna and Pickerington. Check your ZIP code.',
         body, schema=[business_schema(), crumb_schema([('Home', ''), ('Service Areas', None)])])

def build_contact():
    ctx.path = 'contact/'; ctx.depth = 1
    svc_opts = ''.join(f'<option value="{s["slug"]}">{e(SERVICE_OPTION_LABELS.get(s["slug"], s["name"]))}</option>' for s in SERVICES)
    time_opts = ''.join(f'<option>{e(t)}</option>' for t in TIMEFRAMES)
    bud_opts = ''.join(f'<option>{e(b)}</option>' for b in BUDGETS)
    netlify_attrs = 'data-netlify="true" netlify-honeypot="company_website"' if FORM_MODE == 'netlify' else ''
    demo_note = ('<p class="form-mode" role="note"><strong>Demo mode.</strong> Requests are saved only in this browser so you can see them in the owner dashboard. '
                 'Nothing is emailed or texted.</p>') if FORM_MODE == 'demo' else ''
    body = f'''<section class="page-hero page-hero--compact"><div class="wrap">{crumbs([('Home', ''), ('Request an Estimate', None)])}
  {eyebrow('Request an estimate')}<h1 class="h1">Tell Us About Your Project</h1>
  <p class="page-hero__lead">Three short steps. Photos are optional but help us understand your space before we talk. No account needed.</p></div></section>
<section class="section section--tight"><div class="wrap estimate">
  <div class="estimate__form-wrap">
  {demo_note}
  <form class="est-form" name="estimate" method="POST" action="{link('contact/')}?sent=1" enctype="multipart/form-data" {netlify_attrs} data-estimate-form novalidate>
    <input type="hidden" name="form-name" value="estimate">
    <p class="hp" aria-hidden="true"><label>Leave this field empty <input name="company_website" tabindex="-1" autocomplete="off"></label></p>
    <ol class="steps" aria-label="Form progress" data-steps>
      <li class="is-current"><span>1</span> Project</li><li><span>2</span> Details</li><li><span>3</span> Contact</li></ol>

    <fieldset class="step" data-step="1"><legend class="h3">Your project</legend>
      <div class="field"><div class="field__label"><label for="f-service">Type of project</label><span class="req" aria-hidden="true">required</span></div>
        <select id="f-service" name="service" required><option value="">Choose a service</option>{svc_opts}<option value="other">Something else</option></select></div>
      <div class="field"><div class="field__label"><label for="f-desc">Describe the project</label><span class="req" aria-hidden="true">required</span></div>
        <p class="hint" id="f-desc-hint">What would you like to change? Room sizes or rough measurements help.</p>
        <textarea id="f-desc" name="description" rows="5" required minlength="15" maxlength="2000" aria-describedby="f-desc-hint"></textarea></div>
      <div class="field"><div class="field__label"><label for="f-zip">ZIP code or city</label><span class="req" aria-hidden="true">required</span></div>
        <input id="f-zip" name="location" required maxlength="60" autocomplete="postal-code"></div>
    </fieldset>

    <fieldset class="step" data-step="2"><legend class="h3">A few details <span class="opt">(optional)</span></legend>
      <div class="field-row">
        <div class="field"><label for="f-budget">Budget range</label><select id="f-budget" name="budget"><option value="">Prefer not to say</option>{bud_opts}</select></div>
        <div class="field"><label for="f-time">Desired timeframe</label><select id="f-time" name="timeframe"><option value="">No preference</option>{time_opts}</select></div>
      </div>
      <div class="field"><label for="f-photos">Photos of the space</label>
        <p class="hint" id="f-photos-hint">Up to 5 photos, JPG, PNG, WebP or HEIC, 8 MB in total.</p>
        <input id="f-photos" name="photos" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple aria-describedby="f-photos-hint">
        <ul class="file-list" data-file-list aria-live="polite"></ul>
        <p class="hint">Have a video of the space? Text it to <a href="sms:{B['phone_e164']}" data-track="click_to_text" data-where="estimate_form">{B['phone_display']}</a> after sending your request.</p></div>
    </fieldset>

    <fieldset class="step" data-step="3"><legend class="h3">How can we reach you?</legend>
      <div class="field"><div class="field__label"><label for="f-name">Full name</label><span class="req" aria-hidden="true">required</span></div><input id="f-name" name="name" required maxlength="80" autocomplete="name"></div>
      <div class="field-row">
        <div class="field"><label for="f-phone">Phone</label><input id="f-phone" name="phone" type="tel" maxlength="20" autocomplete="tel" aria-describedby="f-contact-hint"></div>
        <div class="field"><label for="f-email">Email</label><input id="f-email" name="email" type="email" maxlength="120" autocomplete="email" aria-describedby="f-contact-hint"></div>
      </div>
      <p class="hint" id="f-contact-hint">Please give a phone number or an email address, or both.</p>
      <fieldset class="field radios"><legend>Preferred contact method</legend>
        <label><input type="radio" name="preferred_contact" value="Phone call" checked> Phone call</label>
        <label><input type="radio" name="preferred_contact" value="Text message"> Text message</label>
        <label><input type="radio" name="preferred_contact" value="Email"> Email</label></fieldset>
      <div class="field check"><label><input type="checkbox" name="consent" value="yes" required> I agree to be contacted by Diamalaye Home Remodeling about this request.</label> <span class="req" aria-hidden="true">required</span>
        <p class="hint">We use your details only to respond to this request. See our <a href="{link('privacy/')}">privacy notice</a>.</p></div>
    </fieldset>

    <div class="form-error" data-form-error role="alert" hidden></div>
    <div class="form-nav">
      <button type="button" class="btn btn--ghost" data-prev hidden>Back</button>
      <button type="button" class="btn btn--primary" data-next>Continue{icon('arrow', 18)}</button>
      <button type="submit" class="btn btn--primary" data-submit>Send request{icon('arrow', 18)}</button>
    </div>
  </form>
  <div class="form-success" data-form-success hidden tabindex="-1">
    <span class="form-success__icon">{icon('check', 30)}</span>
    <h2 class="h3" data-success-h>Thank you. Your request was received.</h2>
    <p data-success-p>We will contact you using your preferred method.</p>
    <p><a class="text-link" href="{link('projects/')}">Browse our projects while you wait {icon('arrow', 16)}</a></p>
  </div>
  </div>
  <aside class="estimate__aside" aria-label="Other ways to reach us">
    <h2 class="h3">Prefer to talk?</h2>
    <p>Call or text and tell us about your project.</p>
    <p>{tel('aside-link', ev='contact_aside')}</p>
    <p><a class="aside-link" href="mailto:{B['email']}">{icon('mail', 18)}<span>{B['email']}</span></a></p>
    <h3 class="h4">Service area</h3><p>{e(B['coverage_line'])}</p>
    <h3 class="h4">What happens next</h3>
    <ol class="aside-steps">{''.join(f'<li>{e(t)}</li>' for t, d in HOW_IT_WORKS)}</ol>
  </aside>
</div></section>'''
    page('contact/', 'Request an Estimate | Diamalaye Home Remodeling',
         'Request a remodeling estimate from Diamalaye Home Remodeling in Columbus, Ohio. Describe your project, add photos and choose how we contact you.',
         body, schema=crumb_schema([('Home', ''), ('Request an Estimate', None)]))

def build_privacy():
    ctx.path = 'privacy/'; ctx.depth = 1
    body = f'''<section class="page-hero page-hero--compact"><div class="wrap">{crumbs([('Home', ''), ('Privacy', None)])}<h1 class="h1">Privacy Notice</h1></div></section>
<section class="section section--tight"><div class="wrap wrap--narrow prose">
<p><em>Draft for owner review before launch.</em></p>
<h2 class="h3">What we collect</h2><p>When you request an estimate, we collect the details you choose to send: your name, phone number and/or email address, preferred contact method, ZIP code or city, project description, optional budget range and timeframe, and any photos you upload.</p>
<h2 class="h3">How we use it</h2><p>We use these details only to respond to your request, discuss your project and prepare an estimate. We do not sell your information.</p>
<h2 class="h3">Analytics</h2><p>If analytics are enabled on this site, they load only after you accept them. Analytics record page visits and actions such as starting a call or sending a request. They do not receive your name, contact details, project description or photos.</p>
<h2 class="h3">Storage and access</h2><p>Estimate requests are stored with our website provider and are accessible only to the business owner. Photos you upload are kept private and used only to understand your project.</p>
<h2 class="h3">Your choices</h2><p>To ask what we hold about you, or to have your request deleted, contact {e(B['legal'])} at <a href="mailto:{B['email']}">{B['email']}</a> or {B['phone_display']}.</p>
</div></section>'''
    page('privacy/', 'Privacy Notice | Diamalaye Home Remodeling', 'How Diamalaye Home Remodeling handles the information you send with an estimate request.', body)

def build_404():
    ctx.path = '404.html'; ctx.depth = 0; ctx.absolute = LINK_MODE == 'pretty'
    body = f'''<section class="page-hero"><div class="wrap narrow-center">{eyebrow('Page not found')}<h1 class="h1">This page is not here</h1>
<p class="page-hero__lead">The link may be old or mistyped. These pages can help:</p>
<div class="hero__ctas center">{btn('Home', link(''), 'ghost', None)}{btn('Services', link('services/'), 'ghost', None)}{btn('Request an Estimate', link('contact/'))}</div></div></section>'''
    page('404.html', 'Page not found | Diamalaye', 'Page not found.', body, noindex=True)
    ctx.absolute = False

def build_dashboard():
    ctx.path = 'dashboard/'; ctx.depth = 1
    svc_opts = ''.join(f'<option value="{s["slug"]}">{e(s["name"])}</option>' for s in SERVICES)
    if not DEMO_DASHBOARD:
        body = '''<section class="page-hero"><div class="wrap narrow-center"><h1 class="h1">Owner dashboard</h1>
<p class="page-hero__lead">The production dashboard needs server-backed storage, sign-in and notifications. It is not configured on this deployment. See README, “Production dashboard”.</p></div></section>'''
        page('dashboard/', 'Owner Dashboard | Diamalaye', 'Private owner dashboard.', body, noindex=True)
        return
    photo_list = json.dumps([{'key': P[k][0], 'alt': P[k][1], 'stage': P[k][2], 'src': full_src(k)} for k in P if k != 'owner'])
    review_svcs = json.dumps({s['slug']: s['name'] for s in SERVICES})
    body = f'''<div class="dash" data-dashboard>
<div class="dash-gate" data-gate>
  <div class="dash-gate__card">
    <img src="{asset('brand/diamalaye-shield.svg')}" alt="" width="64" height="76">
    <h1 class="h2">Owner dashboard</h1>
    <p class="dash-warn"><strong>Demo preview.</strong> All records here are synthetic examples plus any estimate requests you submit in this browser. Data is stored only in this browser (localStorage), has no sign-in, and is not shared with anyone. Production use requires server-backed storage, owner sign-in and notifications.</p>
    <button type="button" class="btn btn--primary" data-enter>Open demo dashboard{icon('arrow', 18)}</button>
  </div>
</div>
<div class="dash-app" data-app hidden>
  <aside class="dash-side">
    <img class="dash-side__logo" src="{asset('brand/diamalaye-horizontal-reverse.svg')}" alt="Diamalaye Home Remodeling" width="1570" height="500">
    <nav aria-label="Dashboard"><ul role="list" class="dash-tabs">
      <li><button type="button" data-tab="leads" aria-current="true">Leads</button></li>
      <li><button type="button" data-tab="reminders">Reminders</button></li>
      <li><button type="button" data-tab="estimates">Estimates</button></li>
      <li><button type="button" data-tab="photos">Photos</button></li>
      <li><button type="button" data-tab="reviews">Review requests</button></li>
      <li><button type="button" data-tab="metrics">Metrics</button></li>
      <li><button type="button" data-tab="data">Data</button></li>
    </ul></nav>
    <p class="dash-side__demo">DEMO DATA · browser only</p>
  </aside>
  <div class="dash-main">
    <p class="dash-banner" role="note">Demo preview: synthetic records, stored only in this browser. Not a live system.</p>

    <section data-panel="leads" aria-labelledby="leads-h">
      <div class="dash-head"><h1 id="leads-h" class="h2">Lead inbox</h1>
        <div class="dash-tools"><label class="sr-only" for="q">Search leads</label><input id="q" type="search" placeholder="Search name, ZIP, notes" data-search>
        <label class="sr-only" for="fs">Filter by status</label><select id="fs" data-filter-status><option value="">All statuses</option></select>
        <label class="sr-only" for="fsv">Filter by service</label><select id="fsv" data-filter-service><option value="">All services</option>{svc_opts}<option value="other">Something else</option></select></div></div>
      <div class="dash-split"><ul class="lead-list" role="list" data-lead-list></ul><div class="lead-detail" data-lead-detail><p class="muted">Select a lead to see details.</p></div></div>
    </section>

    <section data-panel="reminders" hidden aria-labelledby="rem-h"><div class="dash-head"><h1 id="rem-h" class="h2">Reminders</h1></div><ul class="rem-list" role="list" data-rem-list></ul></section>

    <section data-panel="estimates" hidden aria-labelledby="est-h"><div class="dash-head"><h1 id="est-h" class="h2">Estimate drafts</h1>
      <div class="dash-tools"><label for="est-lead">For lead</label><select id="est-lead" data-est-lead></select><button type="button" class="btn btn--primary btn--sm" data-est-new>New draft</button></div></div>
      <div data-est-editor></div></section>

    <section data-panel="photos" hidden aria-labelledby="ph-h"><div class="dash-head"><h1 id="ph-h" class="h2">Project photos</h1>
      <div class="dash-tools"><label class="btn btn--ghost btn--sm">{icon('camera', 18)} Add photos<input type="file" accept="image/*" multiple data-photo-add class="sr-only"></label></div></div>
      <p class="muted">Mark which photos are approved for the website and add notes for each. New photos you add are kept in this browser only.</p>
      <ul class="photo-grid" role="list" data-photo-grid></ul></section>

    <section data-panel="reviews" hidden aria-labelledby="rv-h"><div class="dash-head"><h1 id="rv-h" class="h2">Review request drafts</h1></div>
      <p class="muted">Ask completed customers for an honest Google review. Never offer incentives or ask only happy customers. Messages open in your phone's text or email app; nothing is sent automatically.</p>
      <div data-review-panel></div></section>

    <section data-panel="metrics" hidden aria-labelledby="mt-h"><div class="dash-head"><h1 id="mt-h" class="h2">Metrics</h1></div><div data-metrics></div></section>

    <section data-panel="data" hidden aria-labelledby="dt-h"><div class="dash-head"><h1 id="dt-h" class="h2">Data controls</h1></div>
      <div class="data-actions">
        <button type="button" class="btn btn--ghost" data-export="json">Export all (JSON)</button>
        <button type="button" class="btn btn--ghost" data-export="csv">Export leads (CSV)</button>
        <button type="button" class="btn btn--ghost" data-reset>Reset demo data</button>
        <button type="button" class="btn btn--danger" data-wipe>Delete all data in this browser</button></div>
      <p class="muted">Deleting a single lead is available in its detail view.</p></section>
  </div>
</div>
</div>
<script>window.DHR_PHOTOS={photo_list};window.DHR_SERVICES={review_svcs};</script>'''
    page('dashboard/', 'Owner Dashboard (demo) | Diamalaye', 'Private owner dashboard.', body, noindex=True, body_cls='page-dash', scripts=('site', 'dashboard'))

# ------------------------------------------------------------------ quotes & invoices (owner tool, phone-first)
def build_billing():
    ctx.path = 'billing/'; ctx.depth = 1
    v = _ver('src/billing.js', 'src/billing.css', 'src/sync.js')
    cfg = {'brand': B['brand'], 'legal': B['legal'], 'phone': B['phone_display'], 'email': B['email'], 'website': 'diamalayeremodeling.com',
           'city': 'Columbus, Ohio', 'owner': B['owner_first'], 'logo': asset('brand/diamalaye-horizontal.svg'), 'logoPng': asset('brand/diamalaye-horizontal-pdf.png')}
    manifest = {'name': 'Diamalaye Quotes & Invoices', 'short_name': 'Quotes', 'start_url': './', 'scope': './', 'display': 'standalone',
                'background_color': '#F9F7EE', 'theme_color': '#0E4B2F',
                'icons': [{'src': '../brand/billing-icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': '../brand/billing-icon-512.png', 'sizes': '512x512', 'type': 'image/png'}]}
    out = DIST / 'billing'
    out.mkdir(parents=True, exist_ok=True)
    (out / 'manifest.webmanifest').write_text(json.dumps(manifest))
    doc = f'''<!doctype html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Quotes &amp; Invoices | Diamalaye</title>
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#0E4B2F">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Quotes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="{asset('brand/billing-icon-192.png')}">
<link rel="icon" href="{asset('favicon.svg')}" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700;800&display=swap">
<link rel="stylesheet" href="{asset('assets/css/billing.css')}?v={v}">
<script>window.DHR_BILLING={json.dumps(cfg)};window.DHR_SHIELD={json.dumps(asset('brand/diamalaye-shield.svg'))};</script>
<script src="{asset('assets/js/vendor/pdf-lib.min.js')}" defer></script>
<script src="{asset('assets/js/sync.js')}?v={v}" defer></script>
<script src="{asset('assets/js/billing.js')}?v={v}" defer></script>
</head>
<body>
<header class="b-top">
  <button type="button" class="b-icon" data-back hidden aria-label="Back">&#8592;</button>
  <img src="{asset('brand/diamalaye-shield.svg')}" alt="" width="29" height="34">
  <h1 data-title>Quotes &amp; Invoices</h1>
  <a class="b-icon" href="#settings" aria-label="Settings">&#9881;</a>
</header>
<main data-view><p>Loading…</p></main>
<noscript><p style="padding:16px">This tool needs JavaScript turned on.</p></noscript>
</body>
</html>'''
    (out / 'index.html').write_text(doc, encoding='utf-8')

def build_books():
    """Owner books: crew hours and pay, expenses, money in, job profit, year-end 1099 list. Synced like billing."""
    ctx.path = 'books/'; ctx.depth = 1
    v = _ver('src/books.js', 'src/books.css', 'src/billing.css', 'src/sync.js')
    manifest = {'name': 'Diamalaye Books', 'short_name': 'Books', 'start_url': './', 'scope': './', 'display': 'standalone',
                'background_color': '#F9F7EE', 'theme_color': '#0E4B2F',
                'icons': [{'src': '../brand/billing-icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': '../brand/billing-icon-512.png', 'sizes': '512x512', 'type': 'image/png'}]}
    out = DIST / 'books'
    out.mkdir(parents=True, exist_ok=True)
    (out / 'manifest.webmanifest').write_text(json.dumps(manifest))
    ic = lambda d: f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{d}</svg>'
    tabs = [('home', '#', 'Home', ic('<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/>')),
            ('log', '#log', 'Log', ic('<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>')),
            ('workers', '#workers', 'Workers', ic('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .6 3.2 2.4 3.5 5.2"/>')),
            ('jobs', '#jobs', 'Jobs', ic('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>')),
            ('reports', '#reports', 'Reports', ic('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'))]
    nav = ''.join(f'<a href="{h}" data-tab="{k}">{svg}<span>{t}</span></a>' for k, h, t, svg in tabs)
    side = ''.join(f'<a href="{h}" data-tab="{k}">{t}</a>' for k, h, t, _ in tabs)
    doc = f'''<!doctype html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Books | Diamalaye</title>
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#0E4B2F">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Books">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="{asset('brand/billing-icon-192.png')}">
<link rel="icon" href="{asset('favicon.svg')}" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700;800&display=swap">
<link rel="stylesheet" href="{asset('assets/css/billing.css')}?v={v}">
<link rel="stylesheet" href="{asset('assets/css/books.css')}?v={v}">
<script>window.DHR_SHIELD={json.dumps(asset('brand/diamalaye-shield.svg'))};</script>
<script src="{asset('assets/js/sync.js')}?v={v}" defer></script>
<script src="{asset('assets/js/books.js')}?v={v}" defer></script>
</head>
<body class="bk">
<header class="b-top">
  <button type="button" class="b-icon" data-back hidden aria-label="Back">&#8592;</button>
  <img src="{asset('brand/diamalaye-shield.svg')}" alt="" width="29" height="34">
  <h1 data-title>Books</h1>
  <a class="b-icon b-icon--txt" href="../billing/">Quotes</a>
  <a class="b-icon" href="#settings" aria-label="Settings">&#9881;</a>
</header>
<nav class="bk-side" aria-label="Sections">{side}</nav>
<main data-view><p>Loading…</p></main>
<nav class="bk-nav" aria-label="Sections">{nav}</nav>
<noscript><p style="padding:16px">This tool needs JavaScript turned on.</p></noscript>
</body>
</html>'''
    (out / 'index.html').write_text(doc, encoding='utf-8')

# ------------------------------------------------------------------ digital business card (show the QR, client scans, contact saved)
def build_card():
    """Digital business card: mirrors the printed card (front + back with all services), plus call/text/save/QR."""
    import sys as _s; _s.path.insert(0, str(ROOT))
    from scripts.qr import qr_svg
    site = 'https://diamalayeremodeling.com'
    card_email = 'hello@diamalayeremodeling.com'
    services = [x['name'] for x in SERVICES if x['slug'] in CARD_SERVICES]
    first, last = B['owner_name'].split(' ', 1)
    note = 'Services: ' + ', '.join(services) + '. Serving Columbus, Franklin County and suburbs, Ohio.'
    vc = '\r\n'.join(['BEGIN:VCARD', 'VERSION:3.0', f'N:{last};{first};;;', f'FN:{B["owner_name"]}', f'ORG:{B["brand"]}', 'TITLE:Owner',
                       f'TEL;TYPE=CELL:{B["phone_e164"]}', f'EMAIL:{card_email}', f'URL:{site}', 'ADR;TYPE=WORK:;;;Columbus;OH;;USA',
                       'NOTE:' + note.replace(',', '\\,'), 'END:VCARD'])
    out = DIST / 'card'
    out.mkdir(parents=True, exist_ok=True)
    (out / 'mamadou-ane.vcf').write_text(vc + '\r\n', encoding='utf-8')
    qr_contact = qr_svg(vc, title='QR code: save Mamadou Ane as a contact')
    qr_site = qr_svg(site, title='QR code: open diamalayeremodeling.com')
    manifest = {'name': 'Mamadou Ane · Diamalaye', 'short_name': 'My card', 'start_url': './', 'scope': './', 'display': 'standalone',
                'background_color': '#0E4B2F', 'theme_color': '#0E4B2F',
                'icons': [{'src': '../brand/billing-icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': '../brand/billing-icon-512.png', 'sizes': '512x512', 'type': 'image/png'}]}
    (out / 'manifest.webmanifest').write_text(json.dumps(manifest))
    tel = B['phone_e164']
    ck = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6" fill="#3E9B45"/><path d="M6 12.5l4 4 8-9" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    svc = ''.join(f'<li>{ck}<span>{e(n)}</span></li>' for n in services)
    ico = {
      'tel': '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
      'mail': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
      'web': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
      'sms': '<path d="M4 5h16v11H8l-4 4z"/>'}
    I = lambda k: f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">{ico[k]}</svg>'
    doc = f'''<!doctype html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(B['owner_name'])} · {e(B['brand'])}</title>
<meta name="description" content="Business card for {e(B['owner_name'])}, owner of {e(B['brand'])}, Columbus, Ohio.">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#0E4B2F">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="My card">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="{asset('brand/billing-icon-192.png')}">
<link rel="icon" href="{asset('favicon.svg')}" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700;800&family=Playfair+Display:wght@700&display=swap">
<style>
*{{box-sizing:border-box}} body{{margin:0;min-height:100vh;background:#E9EEE9;font:16px/1.45 Montserrat,system-ui,-apple-system,sans-serif;color:#10251A;display:flex;justify-content:center;padding:max(16px,env(safe-area-inset-top)) 14px max(22px,env(safe-area-inset-bottom))}}
.c{{width:100%;max-width:440px;display:flex;flex-direction:column;gap:14px}}
.front{{position:relative;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 12px 30px rgba(14,75,47,.18);aspect-ratio:7/4;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:5%}}
.front img{{width:52%;height:auto}}
.front svg.wave{{position:absolute;left:0;right:0;bottom:0;width:100%;height:34%}}
.front a{{position:absolute;bottom:6%;left:0;right:0;display:flex;align-items:center;justify-content:center;gap:8px;color:#fff;text-decoration:none;font-weight:600;font-size:clamp(.85rem,3.8vw,1.05rem)}}
.front a svg{{width:20px;height:20px}}
.back{{background:#0E4B2F;color:#fff;border-radius:18px;padding:22px 20px 18px;box-shadow:0 12px 30px rgba(14,75,47,.25);position:relative;overflow:hidden}}
.back:after{{content:"";position:absolute;right:-60px;top:-60px;width:180px;height:180px;border-radius:50%;border:10px solid #6CBF5A;opacity:.35}}
.back h1{{font-family:'Playfair Display',Georgia,serif;font-size:2rem;line-height:1.1;margin:0}}
.back .role{{letter-spacing:.35em;font-weight:600;font-size:.85rem;margin:6px 0 10px}}
.gold{{width:64px;height:4px;border-radius:4px;background:#E2B33C;margin-bottom:14px}}
.back ul{{list-style:none;margin:0;padding:0;display:grid;gap:4px}}
.back a{{display:flex;align-items:center;gap:12px;color:#fff;text-decoration:none;font-weight:600;min-height:44px;overflow-wrap:anywhere}}
.back a svg{{flex:none;width:22px;height:22px}}
.back a.big{{font-size:1.25rem}}
.svc{{background:#F7F8F3;border-radius:18px;padding:20px;box-shadow:0 12px 30px rgba(14,75,47,.12)}}
.svc h2{{margin:0;font-size:1rem;letter-spacing:.08em;color:#0E4B2F;font-weight:800}}
.svc .gold{{margin:8px 0 14px}}
.svc ul{{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:10px 12px}}
.svc li{{display:flex;align-items:flex-start;gap:8px;font-weight:600;font-size:.92rem;line-height:1.25}}
.svc li svg{{flex:none;width:20px;height:20px;margin-top:1px}}
.svc p{{margin:14px 0 0;font-size:.85rem;color:#4B5852}}
.acts{{display:grid;grid-template-columns:1fr 1fr;gap:10px}}
.btn{{display:flex;align-items:center;justify-content:center;gap:8px;min-height:54px;border-radius:14px;background:#0E4B2F;color:#fff;text-decoration:none;font-weight:700;border:0;font:inherit;font-weight:700;cursor:pointer}}
.btn svg{{width:20px;height:20px}}
.btn--gold{{background:#F2C14E;color:#10251A;grid-column:1/-1;font-size:1.05rem}}
.qr{{background:#fff;border-radius:18px;padding:18px;text-align:center;box-shadow:0 12px 30px rgba(14,75,47,.12)}}
.qr h2{{margin:0 0 10px;font-size:1rem;color:#0E4B2F}}
.tabs{{display:inline-flex;background:#E6ECE7;border-radius:99px;padding:4px;gap:4px;margin-bottom:12px}}
.tabs button{{border:0;border-radius:99px;min-height:40px;padding:6px 16px;font:inherit;font-weight:700;color:#0E4B2F;background:transparent;cursor:pointer}}
.tabs button[aria-pressed="true"]{{background:#0E4B2F;color:#fff}}
.qr .box{{max-width:260px;margin:0 auto}} .qr .box svg{{display:block;width:100%;height:auto}}
.qr p{{margin:10px 0 0;font-size:.9rem;color:#3B5446}}
[hidden]{{display:none!important}}
</style>
</head>
<body>
<main class="c">
  <section class="front" aria-label="{e(B['brand'])}">
    <img src="{asset('brand/diamalaye-stacked.svg')}" alt="{e(B['brand'])}" width="1326" height="930">
    <svg class="wave" viewBox="0 0 700 140" preserveAspectRatio="none" aria-hidden="true"><path d="M0,10 C160,20 250,62 350,62 C460,62 560,22 700,10 L700,140 L0,140Z" fill="#6CBF5A"/><path d="M0,34 C160,40 250,80 350,80 C460,80 560,42 700,30 L700,140 L0,140Z" fill="#0E4B2F"/></svg>
    <a href="{site}">{I('web')}diamalayeremodeling.com</a>
  </section>
  <section class="back" aria-labelledby="nm">
    <h1 id="nm">{e(B['owner_name'])}</h1>
    <p class="role">OWNER</p>
    <div class="gold"></div>
    <ul role="list">
      <li><a class="big" href="tel:{tel}">{I('tel')}{e(B['phone_display'])}</a></li>
      <li><a href="mailto:{card_email}">{I('mail')}{card_email}</a></li>
      <li><a href="{site}">{I('web')}diamalayeremodeling.com</a></li>
    </ul>
  </section>
  <section class="svc" aria-labelledby="sv">
    <h2 id="sv">HOME REMODELING SERVICES</h2>
    <div class="gold"></div>
    <ul role="list">{svc}</ul>
    <p>Serving Columbus, Franklin County and the suburbs.</p>
  </section>
  <div class="acts">
    <a class="btn" href="tel:{tel}">{I('tel')}Call</a>
    <a class="btn" href="sms:{tel}">{I('sms')}Text</a>
    <a class="btn btn--gold" href="mamadou-ane.vcf" download>Save my contact</a>
  </div>
  <section class="qr" aria-labelledby="qh">
    <h2 id="qh">Scan with your phone camera</h2>
    <div class="tabs" role="group" aria-label="What the QR code opens"><button type="button" aria-pressed="true" data-qr="contact">Save contact</button><button type="button" aria-pressed="false" data-qr="site">Website</button></div>
    <div class="box" data-panel="contact">{qr_contact}</div>
    <div class="box" data-panel="site" hidden>{qr_site}</div>
    <p data-hint>Saves my number, email, website and services in your contacts.</p>
  </section>
</main>
<script>
(function(){{var b=document.querySelectorAll('[data-qr]'),h=document.querySelector('[data-hint]');
b.forEach(function(x){{x.addEventListener('click',function(){{var k=x.getAttribute('data-qr');b.forEach(function(y){{y.setAttribute('aria-pressed',String(y===x));}});
document.querySelectorAll('[data-panel]').forEach(function(p){{p.hidden=p.getAttribute('data-panel')!==k;}});
h.textContent=k==='site'?'Opens diamalayeremodeling.com.':'Saves my number, email, website and services in your contacts.';}});}});}})();
</script>
</body>
</html>'''
    (out / 'index.html').write_text(doc, encoding='utf-8')

# ------------------------------------------------------------------ static files
def write_static():
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(ROOT / 'public', DIST)
    (DIST / 'assets/css').mkdir(parents=True, exist_ok=True)
    (DIST / 'assets/js').mkdir(parents=True, exist_ok=True)
    shutil.copy(ROOT / 'src/site.css', DIST / 'assets/css/site.css')
    for js in ['site.js', 'dashboard.js', 'billing.js', 'sync.js', 'books.js']:
        shutil.copy(ROOT / 'src' / js, DIST / 'assets/js' / js)
    shutil.copy(ROOT / 'src/billing.css', DIST / 'assets/css/billing.css')
    shutil.copy(ROOT / 'src/books.css', DIST / 'assets/css/books.css')
    (DIST / 'assets/js/vendor').mkdir(parents=True, exist_ok=True)
    shutil.copy(ROOT / 'src/vendor/pdf-lib.min.js', DIST / 'assets/js/vendor/pdf-lib.min.js')
    # Reverse (light-on-dark) logo ships as its own file from the approved logo package (public/brand/).

def write_seo_files():
    if PROD:
        robots = 'User-agent: *\nAllow: /\nDisallow: /dashboard/\nDisallow: /billing/\nDisallow: /books/\n'
        if SITE_URL:
            robots += f'\nSitemap: {SITE_URL}/sitemap.xml\n'
    else:
        robots = 'User-agent: *\nDisallow: /\n'
    (DIST / 'robots.txt').write_text(robots)
    if SITE_URL:
        urls = ''.join(f'<url><loc>{abs_url(p)}</loc></url>' for p in pages_built if not p.startswith('dashboard'))
        (DIST / 'sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n')
    hdr = ['/*', '  X-Content-Type-Options: nosniff', '  Referrer-Policy: strict-origin-when-cross-origin',
           '  Permissions-Policy: camera=(), microphone=(), geolocation=()', '  X-Frame-Options: SAMEORIGIN']
    if not PROD:
        hdr.append('  X-Robots-Tag: noindex, nofollow')
    hdr += ['/dashboard/*', '  X-Robots-Tag: noindex, nofollow', '  Cache-Control: no-store',
            '/billing/*', '  X-Robots-Tag: noindex, nofollow', '  Cache-Control: no-cache',
            '/books/*', '  X-Robots-Tag: noindex, nofollow', '  Cache-Control: no-cache',
            '/card/*.vcf', '  Content-Type: text/vcard; charset=utf-8',
            '/assets/*', '  Cache-Control: public, max-age=604800']
    (DIST / '_headers').write_text('\n'.join(hdr) + '\n')

def main():
    write_static()
    build_home(); build_services_index()
    for s in SERVICES:
        build_service(s)
    build_projects_index()
    for p in PROJECTS:
        build_project(p)
    build_about(); build_areas(); build_contact(); build_privacy(); build_404(); build_dashboard(); build_billing(); build_books(); build_card()
    write_seo_files()
    print(f'Built {len(pages_built)} indexable pages + 404 + dashboard into {DIST} (env={ENV}, form={FORM_MODE}, links={LINK_MODE}, site_url={SITE_URL or "unset"})')
    if PROD and not SITE_URL:
        print('WARNING: SITE_URL is not set: no canonical URLs or sitemap were generated.')

if __name__ == '__main__':
    main()
