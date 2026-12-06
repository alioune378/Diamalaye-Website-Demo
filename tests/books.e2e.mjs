// End-to-end: two devices (phone + computer) syncing Books and Quotes through the local dev server.
import { createRequire } from 'node:module';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
import assert from 'node:assert/strict';
const B = 'http://localhost:8899';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const pcCtx = await browser.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true });
const errors = [];
const page = async (ctx) => { const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.on('dialog', (d) => d.accept()); return p; };
const phone = await page(phoneCtx), pc = await page(pcCtx);
async function signIn(p, path) {
  await p.goto(B + path); await p.fill('#sync-pw', 'wrong'); await p.click('.sync-login [type=submit]');
  await p.waitForSelector('.sync-login__err:has-text("Wrong password")');
  await p.fill('#sync-pw', 'test-pass'); await p.click('.sync-login [type=submit]');
  await p.waitForSelector('.sync-login', { state: 'detached' }); await p.waitForSelector('.sync-pill[data-state="ok"]');
}
const shot = (p, n) => p.screenshot({ path: 'tests/' + n + '.png', fullPage: true });

await signIn(phone, '/books/');
// worker
await phone.click('.bk-nav a[href="#workers"]'); await phone.click('text=+ Add worker');
await phone.fill('#wn', 'Ousmane Diallo'); await phone.fill('#wp', '(614) 555-0101'); await phone.fill('#wr', '25');
await phone.click('text=Save worker'); await phone.waitForSelector('.bk-card:has-text("Ousmane Diallo")');
// hours
await phone.goto(B + '/books/#add/hours'); await phone.fill('#fh', '8'); await phone.waitForSelector('[data-calc]:has-text("$200.00")');
await phone.click('button:has-text("Save")'); await phone.waitForSelector('text=Owed to workers'); await phone.waitForSelector('.bk-row__amt:has-text("$200.00")');
await shot(phone, 'bk-phone-home-owed');
// pay (prefilled with what is owed)
await phone.click('a:has-text("tap to pay")'); assert.equal(await phone.inputValue('#fa'), '200');
await phone.click('button:has-text("Save")'); await phone.waitForSelector('text=Latest');
assert.equal(await phone.locator('text=Owed to workers').count(), 0);
// job + expense + income
await phone.goto(B + '/books/#job/new'); await phone.fill('#jn', 'Smith kitchen remodel'); await phone.fill('#jc', 'John Smith'); await phone.click('text=Save job');
await phone.goto(B + '/books/#jobs'); await phone.click('.bk-card:has-text("Smith kitchen")');
await phone.click('.bk-quick a:has-text("+ Expense")'); await phone.fill('#fa', '350'); await phone.fill('#fv', 'Home Depot');
assert.ok((await phone.inputValue('#fj')).length > 3);
await phone.click('button:has-text("Save")');
await phone.goto(B + '/books/#jobs'); await phone.click('.bk-card:has-text("Smith kitchen")');
await phone.click('.bk-quick a:has-text("+ Money in")'); assert.equal(await phone.inputValue('#fcl'), 'John Smith');
await phone.fill('#fa', '1,500'); await phone.click('button:has-text("Save")');
await phone.waitForTimeout(1500); await phone.waitForSelector('.sync-pill[data-state="ok"]');
await phone.goto(B + '/books/#jobs'); await phone.click('.bk-card:has-text("Smith kitchen")'); await shot(phone, 'bk-phone-job');

// computer sees everything
await signIn(pc, '/books/');
await pc.waitForSelector('.bk-stat:has-text("Profit") >> text=$950.00');
await shot(pc, 'bk-pc-home');
await pc.click('.bk-side a:has-text("Reports")'); await pc.waitForSelector('td:has-text("Ousmane Diallo")');
assert.ok(await pc.locator('tr:has-text("Ousmane Diallo") >> text=Missing').count());
const [dl] = await Promise.all([pc.waitForEvent('download'), pc.click('text=Download 1099 list')]);
const csv = await (await dl.createReadStream()).toArray(); const txt = Buffer.concat(csv).toString();
assert.match(txt, /Ousmane Diallo/); assert.match(txt, /200\.00/);
await shot(pc, 'bk-pc-reports');

// both add an expense at the same time: nothing is lost
await pc.goto(B + '/books/#add/expense'); await pc.fill('#fa', '40'); await pc.fill('#fv', 'Shell gas'); await pc.selectOption('#fc', 'Fuel');
await phone.goto(B + '/books/#add/expense'); await phone.fill('#fa', '75'); await phone.fill('#fv', 'Lowes');
await Promise.all([pc.click('button:has-text("Save")'), phone.click('button:has-text("Save")')]);
await pc.waitForTimeout(2500);
await phone.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await pc.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
await pc.waitForTimeout(1500);
for (const p of [pc, phone]) { await p.goto(B + '/books/#log'); await p.waitForSelector('.sync-pill[data-state="ok"]'); await p.waitForTimeout(800);
  assert.ok(await p.locator('.bk-row:has-text("Shell gas")').count(), 'gas on both'); assert.ok(await p.locator('.bk-row:has-text("Lowes")').count(), 'lowes on both'); }

// quotes sync: computer makes a quote, phone sees it
await pc.goto(B + '/billing/'); await pc.waitForSelector('.sync-pill[data-state="ok"]');
await pc.click('[data-new="quote"]'); await pc.waitForSelector('[data-f="client.name"], #cn, input[autocomplete="name"]');
const nameSel = (await pc.locator('[data-f="client.name"]').count()) ? '[data-f="client.name"]' : 'input[autocomplete="name"]';
await pc.fill(nameSel, 'Mary Johnson'); await pc.waitForTimeout(1500); await pc.waitForSelector('.sync-pill[data-state="ok"]');
await phone.goto(B + '/billing/'); await phone.waitForSelector('.b-item:has-text("Mary Johnson")');
await shot(phone, 'bk-phone-billing');
// delete on phone, gone on computer
await phone.click('.b-item:has-text("Mary Johnson")'); await phone.click('[data-del]'); await phone.waitForTimeout(1500);
await pc.goto(B + '/billing/'); await pc.waitForTimeout(1200); assert.equal(await pc.locator('.b-item:has-text("Mary Johnson")').count(), 0);

// receipt photo upload
await phone.goto(B + '/books/#add/expense'); await phone.fill('#fa', '12');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
await phone.setInputFiles('[data-photo]', { name: 'r.png', mimeType: 'image/png', buffer: png });
await phone.waitForSelector('text=Receipt added'); await phone.click('button:has-text("Save")');
await phone.goto(B + '/books/#log'); await phone.click('.bk-row:has-text("receipt")'); await phone.click('[data-view-receipt]'); await phone.waitForSelector('.bk-viewer img');

console.log(errors.length ? 'PAGE ERRORS: ' + errors.join(' | ') : 'no page errors');
console.log('books e2e: all checks passed');
await browser.close();
