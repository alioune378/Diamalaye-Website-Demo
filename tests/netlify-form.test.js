// Verifies the production (Netlify Forms) submission path with the network mocked:
// success is shown only for a 2xx response, and a failure keeps the form with an error.
// Usage: FORM_MODE=netlify SITE_ENV=staging OUT_DIR=dist-netlify python3 build.py && (cd dist-netlify && python3 -m http.server 8766) & node tests/netlify-form.test.js
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/npm-tools/node_modules/playwright'); }
const BASE = process.env.BASE_URL || 'http://localhost:8766/';
const path = require('path');
(async () => {
  const b = await pw.chromium.launch(); let pass = 0, total = 0;
  const ok = (n, c, i = '') => { total++; if (c) pass++; console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
  async function fill(p) {
    await p.goto(BASE + 'contact/', { waitUntil: 'networkidle' });
    await p.selectOption('#f-service', 'bathroom-remodeling'); await p.fill('#f-desc', 'Netlify mode test: replace tub with walk-in shower.'); await p.fill('#f-zip', '43214');
    await p.click('[data-next]');
    await p.setInputFiles('#f-photos', [path.resolve(__dirname, '../public/assets/img/kitchen/kitchen-remodel-before-480.webp')]);
    await p.click('[data-next]');
    await p.fill('#f-name', 'Netlify Test'); await p.fill('#f-phone', '(614) 555-0100'); await p.check('input[name=consent]');
  }
  for (const [status, expectOk] of [[500, false], [200, true]]) {
    const ctx = await b.newContext(); const p = await ctx.newPage(); let posted = null;
    await p.route('**/contact/', r => { if (r.request().method() === 'POST') { posted = r.request(); return r.fulfill({ status, body: 'ok' }); } return r.continue(); });
    await fill(p); await p.click('[data-submit]'); await p.waitForTimeout(800);
    const body = posted ? posted.postDataBuffer().toString('latin1') : '';
    if (status === 200) {
      ok('POST is multipart with form-name, fields and the photo', /form-name/.test(body) && /estimate/.test(body) && /Netlify Test/.test(body) && /kitchen-remodel-before-480\.webp/.test(body) && /bathroom-remodeling/.test(body));
      ok('Success shown only after 200', await p.isVisible('[data-form-success]') && /received/i.test(await p.textContent('[data-form-success]')));
      ok('Honeypot field sent empty', /name="company_website"\r\n\r\n\r\n/.test(body));
    } else {
      ok('Server error keeps the form and shows an error with phone fallback', !(await p.isVisible('[data-form-success]')) && /614\) 805-3345/.test(await p.textContent('[data-form-error]')));
    }
    await ctx.close();
  }
  console.log(`\n${pass}/${total} checks passed`); await b.close();
})();
