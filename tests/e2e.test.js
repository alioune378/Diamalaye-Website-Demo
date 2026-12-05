// End-to-end checks. Usage: python3 build.py && (cd dist && python3 -m http.server 8765) & node tests/e2e.test.js
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/npm-tools/node_modules/playwright'); }
const { chromium } = pw;
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const results = []; const ok = (name, pass, info = '') => { results.push({ name, pass, info }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (info ? ' — ' + info : '')); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', e => errors.push(String(e)));
  p.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|fonts\.g/.test(m.text())) errors.push(m.text()); });
  const badResp = []; p.on('response', r => { if (r.status() >= 400 && r.url().startsWith(BASE)) badResp.push(r.status() + ' ' + r.url()); });

  // ---- crawl
  const seen = new Set(), queue = [''], titles = {}, descs = {}, issues = [];
  while (queue.length) {
    const path = queue.shift(); if (seen.has(path)) continue; seen.add(path);
    const r = await p.goto(BASE + path, { waitUntil: 'domcontentloaded' });
    if (!r || r.status() !== 200) { issues.push('status ' + (r && r.status()) + ' ' + path); continue; }
    const info = await p.evaluate(() => ({
      title: document.title, desc: (document.querySelector('meta[name=description]') || {}).content,
      h1: document.querySelectorAll('h1').length,
      noAlt: [...document.images].filter(i => !i.hasAttribute('alt')).map(i => i.src),
      noDims: [...document.querySelectorAll('main img')].filter(i => !i.getAttribute('width') || !i.getAttribute('height')).map(i => i.src),
      links: [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')),
      abs: [...document.querySelectorAll('a[href]')].map(a => a.href),
      ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => { try { JSON.parse(s.textContent); return true; } catch (e) { return false; } }),
      headingSkips: (() => { let last = 0, bad = []; document.querySelectorAll('main h1, main h2, main h3, main h4').forEach(h => { const n = +h.tagName[1]; if (last && n > last + 1) bad.push(h.tagName + ':' + h.textContent.slice(0, 30)); last = n; }); return bad; })(),
      robots: (document.querySelector('meta[name=robots]') || {}).content
    }));
    titles[info.title] = (titles[info.title] || []).concat(path); descs[info.desc] = (descs[info.desc] || []).concat(path);
    if (info.h1 !== 1) issues.push(`h1 count ${info.h1} on /${path}`);
    if (info.noAlt.length) issues.push('img without alt on /' + path);
    if (info.noDims.length) issues.push('img without dims on /' + path + ' ' + info.noDims.length);
    if (info.ld.includes(false)) issues.push('bad JSON-LD on /' + path);
    if (info.headingSkips.length) issues.push('heading skip on /' + path + ': ' + info.headingSkips.join(', '));
    for (const u of info.abs) { if (u.startsWith(BASE) && !/\.(webp|jpg|png|svg|mp4)$/.test(u.split('?')[0].split('#')[0])) { const rel = u.slice(BASE.length).split('#')[0].split('?')[0]; if (!seen.has(rel) && !queue.includes(rel)) queue.push(rel); } }
  }
  // check linked media exists
  ok('Crawled pages', seen.size >= 27, seen.size + ' pages');
  ok('All pages return 200 with one h1, alt text, dimensions, valid JSON-LD, no heading skips', issues.length === 0, issues.join(' | '));
  const dupT = Object.entries(titles).filter(([t, ps]) => ps.length > 1), dupD = Object.entries(descs).filter(([t, ps]) => ps.length > 1);
  ok('Unique titles and meta descriptions', !dupT.length && !dupD.length, JSON.stringify(dupT.concat(dupD)));

  // ---- keyboard: skip link + mobile menu
  const m = await b.newPage({ viewport: { width: 390, height: 844 } });
  await m.goto(BASE, { waitUntil: 'domcontentloaded' });
  await m.keyboard.press('Tab');
  ok('Skip link is first focus stop', await m.evaluate(() => document.activeElement.classList.contains('skip')));
  await m.click('[data-nav-toggle]');
  ok('Mobile menu opens with aria-expanded', await m.evaluate(() => document.querySelector('[data-nav-toggle]').getAttribute('aria-expanded') === 'true' && getComputedStyle(document.querySelector('[data-nav-menu]')).display !== 'none'));
  await m.keyboard.press('Escape');
  ok('Escape closes mobile menu and returns focus', await m.evaluate(() => document.querySelector('[data-nav-toggle]').getAttribute('aria-expanded') === 'false' && document.activeElement.matches('[data-nav-toggle]')));
  ok('Mobile sticky call/estimate bar visible', await m.evaluate(() => getComputedStyle(document.querySelector('[data-mobile-bar]')).display === 'grid'));
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  ok('No horizontal overflow on 390px home', !overflow);

  // ---- lightbox + video
  await p.goto(BASE + 'projects/custom-tv-media-wall/', { waitUntil: 'networkidle' });
  await p.locator('.gallery a[data-lightbox]').first().click();
  ok('Lightbox opens', await p.evaluate(() => document.querySelector('[data-lightbox-dialog]').open));
  await p.keyboard.press('ArrowRight');
  const cap = await p.textContent('[data-lb-cap]');
  ok('Lightbox next works', /2 of 4/.test(cap), cap);
  await p.keyboard.press('Escape');
  ok('Lightbox closes with Escape', !(await p.evaluate(() => document.querySelector('[data-lightbox-dialog]').open)));
  await p.goto(BASE + 'projects/interior-renovation/', { waitUntil: 'networkidle' });
  ok('Video files are not loaded before a click', (await p.evaluate(() => [...document.querySelectorAll('video')].every(v => !v.getAttribute('src')))));
  await p.locator('.vcard__btn').first().click(); await p.waitForTimeout(600);
  const vid = await p.evaluate(() => { const d = document.querySelector('[data-vbox]'), v = d.querySelector('video'), r = v.getBoundingClientRect(); return { open: d.open, controls: v.controls, ratio: r.width / r.height, nat: v.videoWidth / v.videoHeight }; });
  ok('Video opens in a lightbox with controls and its original aspect ratio', vid.open && vid.controls && Math.abs(vid.ratio - vid.nat) < 0.02, JSON.stringify(vid));
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ok('Closing the lightbox stops and unloads the video', await p.evaluate(() => !document.querySelector('[data-vbox]').open && !document.querySelector('[data-vbox] video').getAttribute('src')));

  // ---- estimate form
  await p.goto(BASE + 'contact/?service=flooring', { waitUntil: 'networkidle' });
  ok('Service preselected from URL', (await p.inputValue('#f-service')) === 'flooring');
  await p.selectOption('#f-service', '');
  await p.click('[data-next]');
  const errs1 = await p.locator('.field-error').count();
  ok('Step 1 blocks empty submission with field errors', errs1 === 3 && await p.isVisible('[data-form-error]'), errs1 + ' errors');
  await p.selectOption('#f-service', 'basement-finishing');
  await p.fill('#f-desc', 'Test request from automated check: finish basement family room.');
  await p.fill('#f-zip', '43214');
  await p.click('[data-next]');
  ok('Advances to step 2', await p.isVisible('#f-budget'));
  await p.selectOption('#f-budget', { index: 3 });
  await p.click('[data-next]');
  await p.fill('#f-name', 'Automated Test');
  await p.check('input[value="Email"]');
  await p.click('[data-submit]');
  ok('Step 3 requires email when email preferred, and consent', await p.locator('.field-error').count() >= 2);
  await p.fill('#f-email', 'not-an-email');
  await p.click('[data-submit]');
  ok('Invalid email rejected', await p.locator('#f-email[aria-invalid="true"]').count() === 1);
  await p.fill('#f-email', 'test@example.com');
  await p.check('input[name=consent]');
  await p.click('[data-submit]');
  await p.waitForSelector('[data-form-success]:not([hidden])', { timeout: 4000 });
  ok('Demo submission shows explicit demo success', /demo mode/i.test(await p.textContent('[data-form-success]')));
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('dhr.leads.v1') || '[]'));
  ok('Submission persisted locally before success shown', stored.some(l => l.name === 'Automated Test' && !l.synthetic));
  // rate limit
  await p.goto(BASE + 'contact/', { waitUntil: 'networkidle' });
  await p.selectOption('#f-service', 'flooring'); await p.fill('#f-desc', 'Second request should be rate limited.'); await p.fill('#f-zip', 'Powell');
  await p.click('[data-next]'); await p.click('[data-next]');
  await p.fill('#f-name', 'Second'); await p.fill('#f-phone', '6145550100'); await p.check('input[name=consent]'); await p.click('[data-submit]');
  ok('Repeat submission within 60s is rate-limited', /wait a minute/.test(await p.textContent('[data-form-error]')));

  // ---- dashboard
  await p.goto(BASE + 'dashboard/', { waitUntil: 'networkidle' });
  ok('Dashboard gate shows demo limitations', /stored only in this browser/i.test(await p.textContent('[data-gate]')));
  await p.click('[data-enter]');
  const n = await p.locator('[data-lead-list] .lead-item').count();
  ok('Lead inbox shows submitted + 7 synthetic leads', n === 8, n + ' leads');
  await p.fill('[data-search]', 'Automated'); 
  ok('Search filters leads', await p.locator('[data-lead-list] .lead-item').count() === 1);
  await p.click('[data-lead-list] .lead-item');
  await p.selectOption('[data-status]', 'Contacted');
  await p.fill('#nt', 'Called, left voicemail.'); await p.click('[data-note-form] button');
  await p.fill('#rd', '2026-12-20'); await p.fill('#rt', 'Follow up'); await p.click('[data-rem-form] button');
  const lead = await p.evaluate(() => JSON.parse(localStorage.getItem('dhr.leads.v1')).find(l => l.name === 'Automated Test'));
  ok('Status, note and reminder saved', lead.status === 'Contacted' && lead.notes.length === 1 && lead.reminders.length === 1);
  ok('Contact actions present (email)', await p.locator('.contact-actions a[href^="mailto:"]').count() >= 1);
  await p.fill('[data-search]', ''); await p.selectOption('[data-filter-status]', 'Completed');
  ok('Status filter works', await p.locator('[data-lead-list] .lead-item').count() === 1);
  await p.selectOption('[data-filter-status]', '');
  await p.click('[data-tab="reminders"]');
  ok('Reminders list includes overdue flag', await p.locator('.rem-list li.is-overdue').count() >= 1);
  await p.click('[data-tab="estimates"]');
  await p.click('[data-est-new]');
  await p.fill('#d0', 'Framing and drywall'); await p.press('#d0', 'Tab');
  await p.fill('#q0', '2'); await p.press('#q0', 'Tab');
  await p.fill('#p0', '1250'); await p.press('#p0', 'Tab');
  await p.click('[data-add-line]');
  await p.fill('#d1', 'Flooring'); await p.press('#d1', 'Tab'); await p.fill('#p1', '500.5'); await p.press('#p1', 'Tab');
  await p.fill('#tx', '7.5'); await p.press('#tx', 'Tab');
  const total = await p.textContent('.est-totals dd.grand');
  ok('Estimate line items and totals compute', total === '$3,225.54', total);
  await p.click('[data-tab="photos"]'); await p.waitForTimeout(300);
  const ph = await p.locator('[data-photo-grid] li').count();
  ok('Photo manager lists site photos', ph >= 30, ph + ' photos');
  await p.setInputFiles('[data-photo-add]', '' + require('path').resolve(__dirname, '../public/og-image.jpg') + '');
  await p.waitForTimeout(500);
  ok('Photo upload stored in browser', await p.locator('[data-photo-grid] li').count() === ph + 1);
  await p.click('[data-tab="reviews"]');
  ok('Review request drafts for completed leads', await p.locator('.review-card').count() === 1 && /honest review/.test(await p.inputValue('[data-rv]')));
  await p.click('[data-tab="metrics"]');
  ok('Metrics render', /Total leads/.test(await p.textContent('[data-metrics]')) && (await p.textContent('.metric strong')) === '8');
  await p.click('[data-tab="data"]');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-export="csv"]')]);
  ok('CSV export downloads', /\.csv$/.test(dl.suggestedFilename()));
  await p.click('[data-tab="leads"]'); await p.click('[data-lead-list] .lead-item >> nth=0');
  p.once('dialog', d => d.accept()); await p.click('[data-del-lead]');
  ok('Delete lead works', await p.locator('[data-lead-list] .lead-item').count() === 7);
  const m2 = await b.newPage({ viewport: { width: 390, height: 844 } });
  await m2.goto(BASE + 'dashboard/', { waitUntil: 'networkidle' }); await m2.click('[data-enter]');
  ok('Dashboard has no horizontal overflow on mobile', !(await m2.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
  await m2.screenshot({ path: require('path').join(__dirname, 'dash-m.png') });
  await p.screenshot({ path: require('path').join(__dirname, 'dash-d.png') });

  ok('No JS errors', errors.length === 0, errors.join(' | '));
  ok('No broken local requests', badResp.length === 0, badResp.slice(0, 5).join(' | '));
  const fails = results.filter(r => !r.pass).length;
  console.log(`\n${results.length - fails}/${results.length} checks passed`);
  require('fs').writeFileSync(require('path').join(__dirname, 'results.json'), JSON.stringify(results, null, 1));
  await b.close();
})();
