// Service, portfolio and media checks added with the Dec 2026 service expansion.
// Usage: OUT_DIR=dist-demo python3 build.py && (cd dist-demo && python3 -m http.server 8765) & node tests/services.test.js
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/npm-tools/node_modules/playwright'); }
const fs = require('fs'); const path = require('path');
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const DIST = process.env.DIST || path.join(__dirname, '..', 'dist-demo');
const { execSync } = require('child_process');
const content = JSON.parse(execSync(`python3 -c "import json,content;print(json.dumps({'s':[x['slug'] for x in content.SERVICES],'g':content.SERVICE_GROUPS,'d':[x['slug'] for x in content.DRAFT_SERVICES],'p':[x['slug'] for x in content.PROJECTS]}))"`, { cwd: path.join(__dirname, '..') }).toString());
let pass = 0, total = 0; const ok = (n, c, i = '') => { total++; if (c) pass++; console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };

(async () => {
  const b = await pw.chromium.launch();
  const desk = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const mob = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  for (const p of [desk, mob]) await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
  const errors = []; desk.on('pageerror', e => errors.push(String(e))); mob.on('pageerror', e => errors.push(String(e)));

  // Services index: grouped, every service present exactly once, estimate CTA
  await desk.goto(BASE + 'services/');
  const idx = await desk.evaluate(() => ({
    groups: [...document.querySelectorAll('.svc-group__h')].map(h => h.textContent),
    links: [...document.querySelectorAll('.svc-group a[href*="services/"]')].map(a => a.getAttribute('href')),
    cta: !!document.querySelector('a[href*="contact/"]')
  }));
  ok('Services index shows the 5 groups', idx.groups.length === 5, idx.groups.join(' | '));
  const missing = content.s.filter(s => idx.links.filter(l => l.includes(s + '/')).length !== 1);
  ok('Every service appears exactly once on the services index', missing.length === 0, missing.join(','));
  ok('Services index has an estimate CTA', idx.cta);

  // Homepage reaches every service and has the new headline
  await desk.goto(BASE);
  const home = await desk.evaluate(() => ({ h1: document.querySelector('h1').textContent, links: [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')) }));
  ok('Homepage headline', /Residential & Commercial Remodeling in Columbus, Ohio/.test(home.h1), home.h1);
  const homeMissing = content.s.filter(s => !home.links.some(l => l.includes('services/' + s + '/')));
  ok('Every service is linked from the homepage', homeMissing.length === 0, homeMissing.join(','));

  // Each service page: estimate CTA preselects the service; contact select has the option
  await desk.goto(BASE + 'contact/');
  const opts = await desk.$$eval('#f-service option', o => o.map(x => x.value));
  const noOpt = content.s.filter(s => !opts.includes(s));
  ok('Estimate form lists every service', noOpt.length === 0, noOpt.join(','));
  for (const s of ['windows-and-doors', 'concrete-patios-and-steps', 'commercial-remodeling']) {
    await desk.goto(BASE + 'services/' + s + '/');
    const href = await desk.getAttribute('.svc-hero a[href*="contact/"]', 'href');
    await desk.goto(new URL(href, BASE + 'services/' + s + '/').href);
    ok('Estimate CTA preselects ' + s, (await desk.$eval('#f-service', el => el.value)) === s);
  }

  // Draft lift service is not published anywhere
  for (const d of content.d) {
    const r = await desk.goto(BASE + 'services/' + d + '/');
    ok('Draft service not built: ' + d, !r || r.status() === 404);
  }
  const allHtml = []; (function walk(dir) { for (const f of fs.readdirSync(dir)) { const fp = path.join(dir, f); if (fs.statSync(fp).isDirectory()) walk(fp); else if (f.endsWith('.html')) allHtml.push(fp); } })(DIST);
  const leaks = allHtml.filter(f => /lift install/i.test(fs.readFileSync(f, 'utf8')));
  ok('No public page mentions lift installation', leaks.length === 0, leaks.join(','));

  // Projects index: no duplicate cards; every project linked
  await desk.goto(BASE + 'projects/');
  const cards = await desk.$$eval('.proj-grid .proj-card a', a => a.map(x => x.getAttribute('href')));
  ok('No duplicate project cards', new Set(cards).size === cards.length, cards.length + ' cards');
  ok('Every project is on the projects index', content.p.every(p => cards.some(c => c.includes('projects/' + p + '/'))));

  // Every referenced media URL exists in the build (incl. lazy images, video files and thumbnails)
  const refs = new Set(); const dupGal = [];
  for (const f of allHtml) {
    const h = fs.readFileSync(f, 'utf8');
    for (const m of h.matchAll(/(?:src|data-video|href)="([^"]*assets\/(?:img|video)\/[^"?]+)/g)) refs.add(path.resolve(path.dirname(f), m[1]));
    for (const m of h.matchAll(/srcset="([^"]+)"/g)) m[1].split(',').forEach(x => { const u = x.trim().split(' ')[0]; if (u.includes('assets/')) refs.add(path.resolve(path.dirname(f), u.split('?')[0])); });
    for (const g of h.matchAll(/<ul class="gallery[^"]*"[^>]*>([\s\S]*?)<\/ul>/g)) { const hrefs = [...g[1].matchAll(/href="([^"]+)"/g)].map(x => x[1]); if (new Set(hrefs).size !== hrefs.length) dupGal.push(path.relative(DIST, f)); }
  }
  const missingMedia = [...refs].filter(r => !fs.existsSync(r));
  ok('All gallery, thumbnail and video URLs resolve', missingMedia.length === 0, refs.size + ' files; missing ' + missingMedia.slice(0, 5).join(','));
  ok('No duplicate photos inside a gallery', dupGal.length === 0, dupGal.join(','));
  const big = [...refs].filter(r => fs.existsSync(r) && ((r.endsWith('.webp') && fs.statSync(r).size > 600e3) || (r.endsWith('.mp4') && fs.statSync(r).size > 9e6)));
  ok('No oversized images (>600 KB) or videos (>9 MB)', big.length === 0, big.map(x => path.basename(x)).join(','));
  const auto = allHtml.filter(f => /<video[^>]*autoplay/i.test(fs.readFileSync(f, 'utf8')));
  ok('No autoplaying video', auto.length === 0);

  // Layout: no horizontal overflow, no broken images, on new and grouped pages at both sizes
  const pages = ['', 'services/', 'projects/', 'contact/', 'services/windows-and-doors/', 'services/concrete-patios-and-steps/', 'services/commercial-remodeling/',
    'services/framing/', 'services/flooring/', 'projects/commercial-dining-hall-plank-flooring/', 'projects/multi-room-wood-partition-framing/', 'projects/concrete-patio-steps-and-edge/', 'projects/pantry-door-casing/'];
  for (const [p, label] of [[desk, 'desktop'], [mob, 'mobile']]) {
    const bad = [];
    for (const u of pages) {
      await p.goto(BASE + u, { waitUntil: 'load' });
      await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } });
      await p.waitForTimeout(300);
      const r = await p.evaluate(() => ({ ow: document.documentElement.scrollWidth > window.innerWidth + 1,
        broken: [...document.images].filter(i => i.complete && i.currentSrc && i.naturalWidth === 0).map(i => i.currentSrc) }));
      if (r.ow) bad.push(u + ' overflow'); if (r.broken.length) bad.push(u + ' broken ' + r.broken[0]);
    }
    ok(`No overflow or broken images (${label}, ${pages.length} pages)`, bad.length === 0, bad.join('; '));
  }
  await mob.goto(BASE + 'projects/#commercial-remodeling'); await mob.waitForTimeout(300);
  const vis = await mob.$$eval('.proj-card', c => c.filter(x => !x.hidden).length);
  ok('Projects filter shows only commercial projects', vis === 7, vis + ' visible');
  await mob.goto(BASE + 'services/'); await mob.screenshot({ path: '/tmp/svc-mobile.png', fullPage: false });
  await desk.goto(BASE); await desk.locator('#svc-h').scrollIntoViewIfNeeded(); await desk.screenshot({ path: '/tmp/home-svc-desktop.png' });
  ok('No JS errors', errors.length === 0, errors.join(' | '));
  console.log(`\n${pass}/${total} checks passed`); await b.close(); process.exit(pass === total ? 0 : 1);
})();
