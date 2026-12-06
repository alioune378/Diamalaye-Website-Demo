/* Diamalaye Books: crew hours and pay, expenses with receipt photos, money in, job profit and year-end 1099 totals.
   Same sync as Quotes & Invoices (sync.js): saved on the device first, then on every signed-in device. */
(function () {
  'use strict';
  var KEY = 'dhr.books.v1';
  var CFG = window.DHR_BOOKS || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var num = function (v) { var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; };
  var money = function (n) { n = Math.round((n || 0) * 100) / 100; return (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var hrs = function (n) { return (Math.round(n * 100) / 100).toLocaleString('en-US') + ' h'; };
  var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
  var today = function () { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var fmtDate = function (iso) { if (!iso) return ''; var p = iso.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };
  var uid = function () { return 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  var nowISO = function () { return new Date().toISOString(); };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var KINDS = {
    hours: { label: 'Hours worked', short: 'Hours', btn: '+ Hours' },
    pay: { label: 'Paid a worker', short: 'Pay', btn: '+ Pay worker' },
    expense: { label: 'Expense', short: 'Expense', btn: '+ Expense' },
    income: { label: 'Money in', short: 'Money in', btn: '+ Money in' }
  };
  var CATS = ['Materials', 'Tools & equipment', 'Fuel', 'Vehicle repairs', 'Dumpster & disposal', 'Permits & fees', 'Insurance', 'Subcontractor (company)', 'Equipment rental', 'Phone & internet', 'Advertising', 'Meals', 'Office & software', 'Other'];
  var PAY_METHODS = ['Cash', 'Zelle', 'Check', 'Cash App', 'Venmo', 'Bank transfer', 'Card', 'Other'];

  var DEFAULTS = { threshold: 2000, year: new Date().getFullYear() };
  function load() {
    var d; try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
    return norm(d || {});
  }
  function norm(d) {
    d.workers = d.workers || []; d.jobs = d.jobs || []; d.entries = d.entries || []; d.deleted = d.deleted || {};
    d.settings = Object.assign({}, DEFAULTS, d.settings || {});
    return d;
  }
  var db = load();
  var pendingRemote = false;
  var sync = window.DHRSync ? window.DHRSync.create('books', {
    key: KEY, lists: ['workers', 'jobs', 'entries'],
    get: function () { return db; },
    set: function (d) { db = norm(d); },
    onRemote: function () { var a = document.activeElement; if (a && a.matches && a.matches('input,textarea,select')) { pendingRemote = true; return; } route(true); }
  }) : null;
  document.addEventListener('focusout', function () { if (pendingRemote) setTimeout(function () { var a = document.activeElement; if (pendingRemote && !(a && a.matches && a.matches('input,textarea,select'))) { pendingRemote = false; route(true); } }, 400); });
  function save() { var ok = sync ? sync.save() : (function () { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { return false; } })(); if (!ok) toast('Could not save on this device.'); return ok; }
  function toast(msg) { $$('.b-toast').forEach(function (x) { x.remove(); }); var t = document.createElement('div'); t.className = 'b-toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); }

  var byId = function (list, id) { return list.filter(function (x) { return x.id === id; })[0]; };
  var worker = function (id) { return byId(db.workers, id); };
  var job = function (id) { return byId(db.jobs, id); };
  var inYear = function (e, y) { return (e.date || '').slice(0, 4) === String(y); };
  var sortEntries = function (list) { return list.slice().sort(function (a, b) { return (b.date + b.created) > (a.date + a.created) ? 1 : -1; }); };
  function threshold(y) { return y <= 2025 ? 600 : num(db.settings.threshold) || 2000; }

  /* ---------------- numbers */
  function sums(entries) {
    var s = { income: 0, expense: 0, pay: 0, hours: 0, earned: 0 };
    entries.forEach(function (e) {
      if (e.kind === 'income') s.income += num(e.amount);
      else if (e.kind === 'expense') s.expense += num(e.amount);
      else if (e.kind === 'pay') s.pay += num(e.amount);
      else if (e.kind === 'hours') { s.hours += num(e.hours); s.earned += num(e.amount); }
    });
    s.profit = s.income - s.expense - s.pay;
    return s;
  }
  function workerTotals(w, y) {
    var all = db.entries.filter(function (e) { return e.workerId === w.id; });
    var t = sums(all), ty = sums(all.filter(function (e) { return inYear(e, y); }));
    return { owed: Math.max(0, t.earned - t.pay), paidYear: ty.pay, hoursYear: ty.hours, earnedYear: ty.earned, all: all };
  }

  /* ---------------- shell */
  var view = $('[data-view]');
  window.addEventListener('hashchange', function () { route(); });
  function go(h) { if (location.hash !== h) location.hash = h; else route(); }
  function setTitle(t, back) {
    $('[data-title]').textContent = t;
    var b = $('[data-back]'); b.hidden = !back; b.onclick = function () { history.length > 1 ? history.back() : go('#'); };
    $$('[data-tab]').forEach(function (a) { a.setAttribute('aria-current', String(a.getAttribute('data-tab') === (location.hash.slice(1).split('/')[0] || 'home'))); });
  }
  function route(keepScroll) {
    var h = location.hash.slice(1).split('/');
    if (!keepScroll) window.scrollTo(0, 0);
    switch (h[0]) {
      case 'log': return renderLog();
      case 'workers': return renderWorkers();
      case 'worker': return renderWorker(h[1]);
      case 'jobs': return renderJobs();
      case 'job': return renderJob(h[1]);
      case 'reports': return renderReports();
      case 'add': return renderEntry(null, h[1], h[2], h[3]);
      case 'entry': return byId(db.entries, h[1]) ? renderEntry(byId(db.entries, h[1])) : go('#log');
      case 'settings': return renderSettings();
      default: return renderHome();
    }
  }
  function yearPicker() {
    var ys = {}; ys[new Date().getFullYear()] = 1; db.entries.forEach(function (e) { if (e.date) ys[e.date.slice(0, 4)] = 1; });
    var y = db.settings.year;
    return '<label class="bk-year"><span class="sr-only">Year</span><select data-year>' + Object.keys(ys).sort().reverse().map(function (k) { return '<option' + (+k === +y ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></label>';
  }
  function bindYear() { var s = $('[data-year]'); if (s) s.addEventListener('change', function () { db.settings.year = +s.value; save(); route(true); }); }
  function quick(extra) {
    return '<div class="bk-quick">' + Object.keys(KINDS).map(function (k) { return '<a class="b-btn ' + (k === 'income' ? 'b-btn--gold' : k === 'expense' ? 'b-btn--ghost' : 'b-btn--primary') + '" href="#add/' + k + (extra || '') + '">' + KINDS[k].btn + '</a>'; }).join('') + '</div>';
  }
  function entryRow(e) {
    var w = worker(e.workerId), j = job(e.jobId), title, sub = [];
    if (e.kind === 'hours') { title = (w ? w.name : 'Worker') + ': ' + hrs(num(e.hours)); sub.push(money(num(e.rate)) + (e.unit === 'day' ? '/day' : '/h')); }
    else if (e.kind === 'pay') { title = 'Paid ' + (w ? w.name : 'worker'); if (e.method) sub.push(e.method); }
    else if (e.kind === 'expense') { title = e.vendor || e.category || 'Expense'; if (e.vendor && e.category) sub.push(e.category); if (e.receipt) sub.push('receipt'); }
    else { title = e.client || 'Money in'; if (e.method) sub.push(e.method); if (e.ref) sub.push(e.ref); }
    if (j) sub.push(j.name);
    var sign = e.kind === 'income' ? '' : e.kind === 'hours' ? '' : '-';
    return '<li><a class="bk-row bk-row--' + e.kind + '" href="#entry/' + e.id + '"><span class="bk-row__tag">' + KINDS[e.kind].short + '</span>' +
      '<span class="bk-row__main"><b>' + esc(title) + '</b><small>' + fmtDate(e.date) + (sub.length ? ' · ' + esc(sub.join(' · ')) : '') + '</small></span>' +
      '<span class="bk-row__amt">' + (e.kind === 'hours' ? money(num(e.amount)) + '<small>earned</small>' : sign + money(num(e.amount))) + '</span></a></li>';
  }
  function list(entries, empty) { return '<ul class="bk-list" role="list">' + (entries.length ? entries.map(entryRow).join('') : '<li class="b-empty">' + empty + '</li>') + '</ul>'; }
  function stat(label, val, cls) { return '<div class="bk-stat ' + (cls || '') + '"><span>' + label + '</span><strong>' + val + '</strong></div>'; }

  /* ---------------- home */
  function renderHome() {
    var y = db.settings.year, ent = db.entries.filter(function (e) { return inYear(e, y); }), s = sums(ent);
    var mo = today().slice(0, 7), sm = sums(db.entries.filter(function (e) { return (e.date || '').slice(0, 7) === mo; }));
    var owed = db.workers.map(function (w) { return { w: w, t: workerTotals(w, y) }; }).filter(function (x) { return x.t.owed > 0.004; });
    view.innerHTML =
      quick() +
      '<section class="b-card"><div class="bk-head"><h2>Year ' + y + '</h2>' + yearPicker() + '</div><div class="bk-stats">' +
      stat('Money in', money(s.income)) + stat('Expenses', money(s.expense)) + stat('Paid to workers', money(s.pay)) + stat('Profit', money(s.profit), s.profit < 0 ? 'is-neg' : 'is-pos') + '</div>' +
      '<p class="b-muted bk-month">This month: ' + money(sm.income) + ' in · ' + money(sm.expense + sm.pay) + ' out · ' + money(sm.profit) + ' profit</p></section>' +
      (owed.length ? '<section class="b-card"><h2>Owed to workers</h2><ul class="bk-list" role="list">' + owed.map(function (x) {
        return '<li><a class="bk-row" href="#add/pay/' + x.w.id + '"><span class="bk-row__main"><b>' + esc(x.w.name) + '</b><small>Hours logged but not paid yet</small></span><span class="bk-row__amt">' + money(x.t.owed) + '<small>tap to pay</small></span></a></li>';
      }).join('') + '</ul></section>' : '') +
      '<section class="b-card"><div class="bk-head"><h2>Latest</h2><a class="b-link" href="#log">See all</a></div>' + list(sortEntries(db.entries).slice(0, 6), 'Nothing logged yet. Start with <b>+ Hours</b> or <b>+ Expense</b>.') + '</section>';
    bindYear(); setTitle('Books', false);
  }

  /* ---------------- log */
  function renderLog() {
    var f = sessionStorage.getItem('bk.f') || 'all', m = sessionStorage.getItem('bk.m') || '', q = (sessionStorage.getItem('bk.q') || '').toLowerCase();
    var months = {}; db.entries.forEach(function (e) { if (e.date) months[e.date.slice(0, 7)] = 1; });
    var ent = sortEntries(db.entries).filter(function (e) {
      if (f !== 'all' && e.kind !== f) return false;
      if (m && (e.date || '').slice(0, 7) !== m) return false;
      if (q) { var w = worker(e.workerId), j = job(e.jobId); if ([e.vendor, e.client, e.category, e.note, e.ref, w && w.name, j && j.name].join(' ').toLowerCase().indexOf(q) < 0) return false; }
      return true;
    });
    var s = sums(ent);
    view.innerHTML = quick() +
      '<div class="bk-filters"><div class="bk-seg" role="group" aria-label="Show">' + ['all'].concat(Object.keys(KINDS)).map(function (k) { return '<button type="button" data-f="' + k + '" aria-pressed="' + (f === k) + '">' + (k === 'all' ? 'All' : KINDS[k].short) + '</button>'; }).join('') + '</div>' +
      '<div class="b-row"><label class="sr-only" for="lm">Month</label><select id="lm" class="b-search" data-m><option value="">All months</option>' + Object.keys(months).sort().reverse().map(function (k) { var p = k.split('-'); return '<option value="' + k + '"' + (k === m ? ' selected' : '') + '>' + MONTHS[+p[1] - 1] + ' ' + p[0] + '</option>'; }).join('') + '</select>' +
      '<label class="sr-only" for="lq">Search</label><input id="lq" class="b-search" type="search" placeholder="Search name, store, job" value="' + esc(q) + '"></div></div>' +
      '<p class="b-muted">' + ent.length + ' entries' + (f === 'hours' ? ' · ' + hrs(s.hours) : '') + (f === 'all' ? ' · in ' + money(s.income) + ' · out ' + money(s.expense + s.pay) : ' · ' + money(f === 'income' ? s.income : f === 'expense' ? s.expense : f === 'pay' ? s.pay : s.earned)) + '</p>' +
      list(ent, 'No entries match.');
    $$('[data-f]').forEach(function (b) { b.addEventListener('click', function () { sessionStorage.setItem('bk.f', b.getAttribute('data-f')); renderLog(); }); });
    $('[data-m]').addEventListener('change', function (e) { sessionStorage.setItem('bk.m', e.target.value); renderLog(); });
    $('#lq').addEventListener('input', function (e) { sessionStorage.setItem('bk.q', e.target.value); var p = e.target.selectionStart; renderLog(); var i = $('#lq'); i.focus(); i.setSelectionRange(p, p); });
    setTitle('Log', false);
  }

  /* ---------------- entry form */
  function opt(list, val, label, empty) { return (empty ? '<option value="">' + empty + '</option>' : '') + list.map(function (x) { var v = typeof x === 'string' ? x : x.id, t = typeof x === 'string' ? x : x[label]; return '<option value="' + esc(v) + '"' + (v === val ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join(''); }
  function fld(id, label, inner, hint) { return '<div class="b-field"><label for="' + id + '">' + label + '</label>' + inner + (hint ? '<p class="b-hint">' + hint + '</p>' : '') + '</div>'; }
  function inp(id, k, v, type, extra) { return '<input id="' + id + '" data-k="' + k + '" type="' + (type || 'text') + '" value="' + esc(v == null ? '' : v) + '"' + (extra || '') + '>'; }

  function renderEntry(e, kind, a1, a2) {
    var isNew = !e;
    if (isNew) {
      e = { id: uid(), kind: KINDS[kind] ? kind : 'expense', date: today(), created: nowISO() };
      if (e.kind === 'hours' || e.kind === 'pay') { e.workerId = a1 && worker(a1) ? a1 : (db.workers.filter(function (w) { return w.active !== false; })[0] || {}).id || ''; }
      if (a1 && job(a1)) e.jobId = a1; if (a2 && job(a2)) e.jobId = a2;
      if (e.kind === 'hours') { var w0 = worker(e.workerId); e.hours = ''; e.rate = w0 ? w0.rate : ''; e.unit = w0 && w0.payBy === 'day' ? 'day' : 'hour'; }
      if (e.kind === 'pay') { var w1 = worker(e.workerId); e.amount = w1 ? (Math.round(workerTotals(w1, db.settings.year).owed * 100) / 100 || '') : ''; e.method = 'Cash'; }
      if (e.kind === 'expense') { e.category = 'Materials'; e.method = 'Card'; }
      if (e.kind === 'income') { e.method = 'Zelle'; var jj = job(e.jobId); if (jj) e.client = jj.client || ''; }
    }
    var k = e.kind, activeWorkers = db.workers.filter(function (w) { return w.active !== false || w.id === e.workerId; }), openJobs = db.jobs.filter(function (j) { return j.status !== 'Done' || j.id === e.jobId; });
    var noWorkers = (k === 'hours' || k === 'pay') && !activeWorkers.length;
    var html = '<form class="bk-form" data-form novalidate><section class="b-card"><h2>' + KINDS[k].label + '</h2>';
    if (noWorkers) html += '<p class="b-owed">Add a worker first. <a class="b-link" href="#worker/new">Add worker</a></p>';
    html += fld('fd', 'Date', inp('fd', 'date', e.date, 'date', ' required'));
    if (k === 'hours' || k === 'pay') html += fld('fw', 'Worker', '<select id="fw" data-k="workerId">' + opt(activeWorkers, e.workerId, 'name') + '</select>', '<a class="b-link" href="#worker/new">+ New worker</a>');
    if (k === 'hours') {
      html += '<div class="b-row">' + fld('fh', e.unit === 'day' ? 'Days' : 'Hours', inp('fh', 'hours', e.hours, 'text', ' inputmode="decimal" placeholder="' + (e.unit === 'day' ? '1' : '8') + '" required')) +
        fld('fr', 'Rate ($ per ' + (e.unit === 'day' ? 'day' : 'hour') + ')', inp('fr', 'rate', e.rate, 'text', ' inputmode="decimal"')) + '</div>' +
        '<p class="bk-calc">Earned: <b data-calc>' + money(num(e.hours) * num(e.rate)) + '</b></p>';
    } else {
      html += fld('fa', 'Amount ($)', inp('fa', 'amount', e.amount, 'text', ' inputmode="decimal" placeholder="0.00" required'), k === 'pay' && worker(e.workerId) ? 'Owed right now: ' + money(workerTotals(worker(e.workerId), db.settings.year).owed) : '');
    }
    if (k === 'expense') html += '<div class="b-row">' + fld('fc', 'Category', '<select id="fc" data-k="category">' + opt(CATS, e.category) + '</select>') + fld('fv', 'Store or vendor', inp('fv', 'vendor', e.vendor, 'text', ' placeholder="Home Depot" list="vendors"')) + '</div>' +
      '<datalist id="vendors">' + uniq(db.entries.map(function (x) { return x.vendor; })).map(function (v) { return '<option value="' + esc(v) + '">'; }).join('') + '</datalist>';
    if (k === 'income') html += fld('fcl', 'Client', inp('fcl', 'client', e.client, 'text', ' list="clients" placeholder="Customer name"')) + '<datalist id="clients">' + uniq(db.jobs.map(function (j) { return j.client; }).concat(db.entries.map(function (x) { return x.client; }))).map(function (v) { return '<option value="' + esc(v) + '">'; }).join('') + '</datalist>' +
      '<div data-invoices></div>';
    if (k !== 'hours') html += fld('fm', k === 'income' ? 'How they paid' : 'Paid with', '<select id="fm" data-k="method">' + opt(PAY_METHODS, e.method) + '</select>');
    html += fld('fj', 'Job (optional)', '<select id="fj" data-k="jobId">' + opt(openJobs, e.jobId || '', 'name', 'No job') + '</select>', '<a class="b-link" href="#job/new">+ New job</a>');
    if (k === 'expense') html += '<div class="b-field"><span class="bk-lbl">Receipt photo</span><div class="bk-receipt" data-receipt>' + (e.receipt ? '<button type="button" class="b-btn b-btn--ghost" data-view-receipt>View receipt</button>' : '') +
      '<label class="b-btn b-btn--ghost">' + (e.receipt ? 'Replace photo' : 'Take or add photo') + '<input type="file" accept="image/*" capture="environment" class="sr-only" data-photo></label></div></div>';
    html += fld('fn', 'Note', '<textarea id="fn" data-k="note" rows="2">' + esc(e.note || '') + '</textarea>');
    html += '</section><div class="b-actions"><button type="submit" class="b-btn b-btn--primary b-btn--big">Save</button>' + (isNew ? '' : '<button type="button" class="b-btn b-btn--danger-ghost" data-del>Delete</button>') + '</div></form>';
    view.innerHTML = html;
    setTitle(isNew ? KINDS[k].label : 'Edit ' + KINDS[k].short.toLowerCase(), true);

    var form = $('[data-form]');
    var draft = Object.assign({}, e);
    form.addEventListener('input', function (ev) {
      var key = ev.target.getAttribute('data-k'); if (!key) return;
      draft[key] = ev.target.value;
      if (key === 'workerId' && k === 'hours') { var w = worker(draft.workerId); if (w) { draft.rate = w.rate; draft.unit = w.payBy === 'day' ? 'day' : 'hour'; $('#fr').value = w.rate || ''; } }
      if (key === 'workerId' && k === 'pay') { var w2 = worker(draft.workerId); if (w2 && !num(draft.amount)) { $('#fa').value = draft.amount = Math.round(workerTotals(w2, db.settings.year).owed * 100) / 100 || ''; } }
      if (key === 'jobId' && k === 'income' && !draft.client) { var j = job(draft.jobId); if (j && j.client) $('#fcl').value = draft.client = j.client; }
      var c = $('[data-calc]'); if (c) c.textContent = money(num(draft.hours) * num(draft.rate));
    });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!draft.date) return toast('Pick a date.');
      if ((k === 'hours' || k === 'pay') && !worker(draft.workerId)) return toast('Pick a worker.');
      if (k === 'hours' && !num(draft.hours)) return toast('Enter the hours.');
      if (k !== 'hours' && !num(draft.amount)) return toast('Enter the amount.');
      if (k === 'hours') { draft.hours = num(draft.hours); draft.rate = num(draft.rate); draft.amount = Math.round(draft.hours * draft.rate * 100) / 100; }
      else draft.amount = Math.round(num(draft.amount) * 100) / 100;
      draft.updated = nowISO();
      var i = db.entries.map(function (x) { return x.id; }).indexOf(draft.id);
      if (i > -1) db.entries[i] = draft; else db.entries.push(draft);
      save(); toast('Saved'); history.length > 1 && !isNew ? history.back() : go('#');
    });
    var del = $('[data-del]'); if (del) del.addEventListener('click', function () {
      if (!confirm('Delete this ' + KINDS[k].short.toLowerCase() + ' entry?')) return;
      if (sync) sync.remove(e.id); db.entries = db.entries.filter(function (x) { return x.id !== e.id; }); save(); toast('Deleted'); go('#log');
    });
    var ph = $('[data-photo]'); if (ph) ph.addEventListener('change', function () {
      var f = ph.files && ph.files[0]; if (!f) return;
      var box = $('[data-receipt]'); box.insertAdjacentHTML('beforeend', '<span class="b-muted" data-up>Uploading…</span>');
      shrink(f).then(function (blob) {
        var pid = uid();
        if (!sync || !sync.online) throw new Error('offline');
        return sync.uploadPhoto(pid, blob).then(function () { draft.receipt = pid; $('[data-up]').textContent = 'Receipt added. Tap Save.'; });
      }).catch(function () { var u = $('[data-up]'); if (u) u.textContent = 'Could not upload. Sign in and check the internet, then try again.'; });
    });
    var vr = $('[data-view-receipt]'); if (vr) vr.addEventListener('click', function () { showReceipt(e.receipt); });
    if (k === 'income' && sync && sync.online) sync.readOther('billing').then(function (b) {
      var inv = ((b && b.docs) || []).filter(function (d) { return d.type === 'invoice' && d.status !== 'Draft'; });
      if (!inv.length || !$('[data-invoices]')) return;
      $('[data-invoices]').innerHTML = fld('fi', 'From invoice (optional)', '<select id="fi"><option value="">None</option>' + inv.map(function (d) { return '<option value="' + esc(d.id) + '"' + (draft.ref === d.number ? ' selected' : '') + '>' + esc(d.number + ' · ' + (d.client && d.client.name || '')) + '</option>'; }).join('') + '</select>');
      $('#fi').addEventListener('change', function (ev) {
        var d = inv.filter(function (x) { return x.id === ev.target.value; })[0]; if (!d) { draft.ref = ''; return; }
        draft.ref = d.number; if (!draft.client) $('#fcl').value = draft.client = (d.client && d.client.name) || '';
        if (!num(draft.amount)) { var tot = d.items.reduce(function (s, i) { return s + num(i.qty) * num(i.price); }, 0); tot = (tot - Math.min(num(d.discount), tot)) * (1 + num(d.taxRate) / 100) - num(d.paid); if (tot > 0) $('#fa').value = draft.amount = Math.round(tot * 100) / 100; }
      });
    });
  }
  function uniq(a) { var s = {}; return a.filter(function (x) { x = (x || '').trim(); if (!x || s[x.toLowerCase()]) return false; s[x.toLowerCase()] = 1; return true; }).sort(); }
  function shrink(file) {
    return new Promise(function (ok, bad) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1600, sc = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); c.toBlob(function (b) { b ? ok(b) : bad(new Error('photo')); }, 'image/jpeg', 0.72);
      };
      img.onerror = function () { bad(new Error('photo')); }; img.src = url;
    });
  }
  function showReceipt(id) {
    if (!sync) return;
    var o = document.createElement('div'); o.className = 'bk-viewer'; o.innerHTML = '<button type="button" class="b-btn b-btn--gold">Close</button><p>Loading…</p>'; document.body.appendChild(o);
    o.querySelector('button').addEventListener('click', function () { o.remove(); });
    sync.photoURL(id).then(function (u) { o.querySelector('p').outerHTML = '<img src="' + u + '" alt="Receipt">'; }).catch(function () { o.querySelector('p').textContent = 'Could not load the photo. Check the internet.'; });
  }

  /* ---------------- workers */
  function renderWorkers() {
    var y = db.settings.year, th = threshold(y);
    var ws = db.workers.slice().sort(function (a, b) { return (a.active === false) - (b.active === false) || a.name.localeCompare(b.name); });
    view.innerHTML = '<div class="bk-head"><a class="b-btn b-btn--primary" href="#worker/new">+ Add worker</a>' + yearPicker() + '</div>' +
      '<ul class="bk-cards" role="list">' + (ws.length ? ws.map(function (w) {
        var t = workerTotals(w, y), need = w.type !== 'w2' && t.paidYear >= th;
        return '<li><a class="bk-card' + (w.active === false ? ' is-off' : '') + '" href="#worker/' + w.id + '"><span class="bk-card__top"><b>' + esc(w.name) + '</b>' + (need ? '<span class="b-chip b-chip--partly">1099 needed</span>' : '') + '</span>' +
          '<span class="b-muted">' + (w.rate ? money(num(w.rate)) + '/' + (w.payBy === 'day' ? 'day' : 'hour') : 'No rate set') + (w.type === 'w2' ? ' · W-2 employee' : ' · 1099 contractor') + (w.active === false ? ' · inactive' : '') + '</span>' +
          '<span class="bk-mini"><span>' + y + ' paid<b>' + money(t.paidYear) + '</b></span><span>' + y + ' hours<b>' + hrs(t.hoursYear) + '</b></span><span>Owed now<b' + (t.owed > 0 ? ' class="is-owed"' : '') + '>' + money(t.owed) + '</b></span></span></a></li>';
      }).join('') : '<li class="b-empty">No workers yet. Tap <b>+ Add worker</b>.</li>') + '</ul>';
    bindYear(); setTitle('Workers', false);
  }
  function renderWorker(id) {
    var isNew = id === 'new', w = isNew ? { id: uid(), name: '', phone: '', email: '', address: '', type: '1099', payBy: 'hour', rate: '', w9: false, active: true, created: nowISO() } : worker(id);
    if (!w) return go('#workers');
    var y = db.settings.year, t = isNew ? null : workerTotals(w, y), th = threshold(y);
    view.innerHTML = '<form class="bk-form" data-form><section class="b-card"><h2>' + (isNew ? 'New worker' : 'Worker details') + '</h2>' +
      fld('wn', 'Full name (as on their W-9)', inp('wn', 'name', w.name, 'text', ' required autocomplete="off"')) +
      '<div class="b-row">' + fld('wp', 'Phone', inp('wp', 'phone', w.phone, 'tel')) + fld('we', 'Email', inp('we', 'email', w.email, 'email')) + '</div>' +
      fld('wa', 'Mailing address (for the 1099)', inp('wa', 'address', w.address)) +
      '<div class="b-row">' + fld('wt', 'Type', '<select id="wt" data-k="type"><option value="1099"' + (w.type !== 'w2' ? ' selected' : '') + '>1099 contractor</option><option value="w2"' + (w.type === 'w2' ? ' selected' : '') + '>W-2 employee</option></select>') +
      fld('wb', 'Paid by', '<select id="wb" data-k="payBy"><option value="hour"' + (w.payBy !== 'day' ? ' selected' : '') + '>Hour</option><option value="day"' + (w.payBy === 'day' ? ' selected' : '') + '>Day</option></select>') + '</div>' +
      fld('wr', 'Rate ($)', inp('wr', 'rate', w.rate, 'text', ' inputmode="decimal" placeholder="25"')) +
      '<label class="b-check"><input type="checkbox" data-k="w9"' + (w.w9 ? ' checked' : '') + '> W-9 form received</label>' +
      '<p class="b-hint">Keep the signed W-9 somewhere safe. Do not type Social Security numbers here.</p>' +
      '<label class="b-check"><input type="checkbox" data-k="active"' + (w.active !== false ? ' checked' : '') + '> Still working with us</label>' +
      fld('wno', 'Notes', '<textarea id="wno" data-k="notes" rows="2">' + esc(w.notes || '') + '</textarea>') +
      '</section><div class="b-actions"><button class="b-btn b-btn--primary b-btn--big" type="submit">Save worker</button>' + (isNew ? '' : '<button type="button" class="b-btn b-btn--danger-ghost" data-del>Delete</button>') + '</div></form>' +
      (isNew ? '' : '<section class="b-card bk-gap"><div class="bk-head"><h2>' + esc(w.name) + ' in ' + y + '</h2>' + yearPicker() + '</div><div class="bk-stats">' +
        stat('Paid', money(t.paidYear)) + stat('Hours', hrs(t.hoursYear)) + stat('Earned', money(t.earnedYear)) + stat('Owed now', money(t.owed), t.owed > 0 ? 'is-neg' : '') + '</div>' +
        (w.type !== 'w2' ? '<p class="b-muted">' + (t.paidYear >= th ? '<b>Needs a 1099-NEC for ' + y + '</b> (paid ' + money(t.paidYear) + ', the limit is ' + money(th) + ').' : 'No 1099 needed for ' + y + ' unless total pay reaches ' + money(th) + '.') + (w.w9 ? '' : ' W-9 not received yet.') + '</p>' : '') +
        '<div class="b-actions b-actions--2"><a class="b-btn b-btn--primary" href="#add/hours/' + w.id + '">+ Hours</a><a class="b-btn b-btn--gold" href="#add/pay/' + w.id + '">+ Pay</a></div></section>' +
        '<section class="b-card"><h2>History</h2>' + list(sortEntries(t.all), 'No hours or pay yet.') + '</section>');
    setTitle(isNew ? 'New worker' : w.name, true); bindYear();
    var form = $('[data-form]'), draft = Object.assign({}, w);
    form.addEventListener('input', function (e) { var k = e.target.getAttribute('data-k'); if (k) draft[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; });
    form.addEventListener('change', function (e) { var k = e.target.getAttribute('data-k'); if (k && e.target.type === 'checkbox') draft[k] = e.target.checked; });
    form.addEventListener('submit', function (e) {
      e.preventDefault(); if (!String(draft.name).trim()) return toast('Enter the name.');
      draft.name = draft.name.trim(); draft.rate = num(draft.rate) || ''; draft.updated = nowISO();
      var i = db.workers.map(function (x) { return x.id; }).indexOf(draft.id); if (i > -1) db.workers[i] = draft; else db.workers.push(draft);
      save(); toast('Worker saved'); if (isNew) history.length > 1 ? history.back() : go('#workers'); else route(true);
    });
    var del = $('[data-del]'); if (del) del.addEventListener('click', function () {
      var n = db.entries.filter(function (x) { return x.workerId === w.id; }).length;
      if (n) { alert('This worker has ' + n + ' entries, so they are kept for your records. Untick "Still working with us" instead.'); return; }
      if (!confirm('Delete ' + w.name + '?')) return; if (sync) sync.remove(w.id); db.workers = db.workers.filter(function (x) { return x.id !== w.id; }); save(); go('#workers');
    });
  }

  /* ---------------- jobs */
  function jobTotals(j) { var t = sums(db.entries.filter(function (e) { return e.jobId === j.id; })); t.labor = t.pay; return t; }
  function renderJobs() {
    var js = db.jobs.slice().sort(function (a, b) { return (a.status === 'Done') - (b.status === 'Done') || (b.created || '').localeCompare(a.created || ''); });
    view.innerHTML = '<div class="bk-head"><a class="b-btn b-btn--primary" href="#job/new">+ Add job</a></div><ul class="bk-cards" role="list">' + (js.length ? js.map(function (j) {
      var t = jobTotals(j);
      return '<li><a class="bk-card' + (j.status === 'Done' ? ' is-off' : '') + '" href="#job/' + j.id + '"><span class="bk-card__top"><b>' + esc(j.name) + '</b><span class="b-chip' + (j.status === 'Done' ? ' b-chip--paid' : ' b-chip--sent') + '">' + esc(j.status || 'Active') + '</span></span>' +
        '<span class="b-muted">' + esc([j.client, j.address].filter(Boolean).join(' · ') || 'No client yet') + '</span>' +
        '<span class="bk-mini"><span>Money in<b>' + money(t.income) + '</b></span><span>Costs<b>' + money(t.expense + t.pay) + '</b></span><span>Profit<b class="' + (t.profit < 0 ? 'is-owed' : '') + '">' + money(t.profit) + '</b></span></span></a></li>';
    }).join('') : '<li class="b-empty">No jobs yet. Add one to see profit per job.</li>') + '</ul>';
    setTitle('Jobs', false);
  }
  function renderJob(id) {
    var isNew = id === 'new', j = isNew ? { id: uid(), name: '', client: '', address: '', status: 'Active', created: nowISO() } : job(id);
    if (!j) return go('#jobs');
    var t = isNew ? null : jobTotals(j);
    view.innerHTML = '<form class="bk-form" data-form><section class="b-card"><h2>' + (isNew ? 'New job' : 'Job details') + '</h2>' +
      fld('jn', 'Job name', inp('jn', 'name', j.name, 'text', ' required placeholder="Smith kitchen remodel"')) +
      '<div class="b-row">' + fld('jc', 'Client', inp('jc', 'client', j.client)) + fld('js', 'Status', '<select id="js" data-k="status">' + opt(['Active', 'Done'], j.status || 'Active') + '</select>') + '</div>' +
      fld('ja', 'Address', inp('ja', 'address', j.address)) + fld('jno', 'Notes', '<textarea id="jno" data-k="notes" rows="2">' + esc(j.notes || '') + '</textarea>') +
      '</section><div class="b-actions"><button class="b-btn b-btn--primary b-btn--big" type="submit">Save job</button>' + (isNew ? '' : '<button type="button" class="b-btn b-btn--danger-ghost" data-del>Delete</button>') + '</div></form>' +
      (isNew ? '' : '<section class="b-card bk-gap"><h2>Job numbers</h2><div class="bk-stats">' + stat('Money in', money(t.income)) + stat('Materials & costs', money(t.expense)) + stat('Labor paid', money(t.pay)) + stat('Profit', money(t.profit), t.profit < 0 ? 'is-neg' : 'is-pos') + '</div>' +
        '<p class="b-muted">Hours logged on this job: ' + hrs(t.hours) + ' (' + money(t.earned) + ' earned by the crew)</p>' + quick('//' + j.id) + '</section>' +
        '<section class="b-card"><h2>Entries</h2>' + list(sortEntries(db.entries.filter(function (e) { return e.jobId === j.id; })), 'Nothing logged on this job yet.') + '</section>');
    setTitle(isNew ? 'New job' : j.name, true);
    var form = $('[data-form]'), draft = Object.assign({}, j);
    form.addEventListener('input', function (e) { var k = e.target.getAttribute('data-k'); if (k) draft[k] = e.target.value; });
    form.addEventListener('submit', function (e) {
      e.preventDefault(); if (!String(draft.name).trim()) return toast('Enter a job name.');
      draft.name = draft.name.trim(); draft.updated = nowISO();
      var i = db.jobs.map(function (x) { return x.id; }).indexOf(draft.id); if (i > -1) db.jobs[i] = draft; else db.jobs.push(draft);
      save(); toast('Job saved'); if (isNew) history.length > 1 ? history.back() : go('#jobs'); else route(true);
    });
    var del = $('[data-del]'); if (del) del.addEventListener('click', function () {
      var n = db.entries.filter(function (x) { return x.jobId === j.id; }).length;
      if (n) { alert('This job has ' + n + ' entries, so it is kept. Set its status to Done instead.'); return; }
      if (!confirm('Delete this job?')) return; if (sync) sync.remove(j.id); db.jobs = db.jobs.filter(function (x) { return x.id !== j.id; }); save(); go('#jobs');
    });
  }

  /* ---------------- reports */
  function renderReports() {
    var y = db.settings.year, th = threshold(y), ent = db.entries.filter(function (e) { return inYear(e, y); }), s = sums(ent);
    var rows = MONTHS.map(function (m, i) { var t = sums(ent.filter(function (e) { return e.date.slice(5, 7) === pad(i + 1); })); return { m: m, t: t }; }).filter(function (r) { return r.t.income || r.t.expense || r.t.pay; });
    var cats = {}; ent.filter(function (e) { return e.kind === 'expense'; }).forEach(function (e) { cats[e.category || 'Other'] = (cats[e.category || 'Other'] || 0) + num(e.amount); });
    var catList = Object.keys(cats).sort(function (a, b) { return cats[b] - cats[a]; });
    var nec = db.workers.map(function (w) { return { w: w, t: workerTotals(w, y) }; }).filter(function (x) { return x.t.paidYear > 0; }).sort(function (a, b) { return b.t.paidYear - a.t.paidYear; });
    view.innerHTML = '<div class="bk-head"><h2 class="bk-h">Reports</h2>' + yearPicker() + '</div>' +
      '<section class="b-card"><h2>Profit and loss ' + y + '</h2><div class="bk-table"><table><thead><tr><th>Month</th><th>Money in</th><th>Expenses</th><th>Workers</th><th>Profit</th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (r) { return '<tr><td>' + r.m + '</td><td>' + money(r.t.income) + '</td><td>' + money(r.t.expense) + '</td><td>' + money(r.t.pay) + '</td><td class="' + (r.t.profit < 0 ? 'is-owed' : '') + '">' + money(r.t.profit) + '</td></tr>'; }).join('') : '<tr><td colspan="5">Nothing logged for ' + y + '.</td></tr>') +
      '</tbody><tfoot><tr><td>Total</td><td>' + money(s.income) + '</td><td>' + money(s.expense) + '</td><td>' + money(s.pay) + '</td><td>' + money(s.profit) + '</td></tr></tfoot></table></div></section>' +
      '<section class="b-card"><h2>Expenses by category</h2>' + (catList.length ? '<ul class="bk-bars" role="list">' + catList.map(function (c) { return '<li><span>' + esc(c) + '</span><span class="bk-bar"><i style="width:' + Math.max(2, Math.round(cats[c] / cats[catList[0]] * 100)) + '%"></i></span><b>' + money(cats[c]) + '</b></li>'; }).join('') + '</ul>' : '<p class="b-muted">No expenses for ' + y + '.</p>') + '</section>' +
      '<section class="b-card"><h2>1099-NEC for ' + y + '</h2><p class="b-muted">Contractors paid ' + money(th) + ' or more in ' + y + ' need a 1099-NEC, due to them and the IRS by January 31 or the next business day.' + (y <= 2025 ? ' The limit was $600 for 2025.' : '') + ' Check with your accountant.</p>' +
      '<div class="bk-table"><table><thead><tr><th>Worker</th><th>Paid in ' + y + '</th><th>W-9</th><th>1099</th></tr></thead><tbody>' +
      (nec.length ? nec.map(function (x) { var c = x.w.type === 'w2'; return '<tr><td><a class="b-link" href="#worker/' + x.w.id + '">' + esc(x.w.name) + '</a></td><td>' + money(x.t.paidYear) + '</td><td>' + (x.w.w9 ? 'Yes' : '<b class="is-owed">Missing</b>') + '</td><td>' + (c ? 'W-2' : x.t.paidYear >= th ? '<b>Needed</b>' : 'Not needed') + '</td></tr>'; }).join('') : '<tr><td colspan="4">No worker payments in ' + y + '.</td></tr>') +
      '</tbody></table></div><div class="b-actions b-actions--2"><button type="button" class="b-btn b-btn--primary" data-csv="1099">Download 1099 list</button><button type="button" class="b-btn b-btn--ghost" data-csv="all">Download all ' + y + ' entries</button><button type="button" class="b-btn b-btn--ghost" data-print>Print</button></div>' +
      '<p class="b-hint">The downloads open in Excel or Google Sheets. Send them to your accountant.</p></section>';
    bindYear(); setTitle('Reports', false);
    $$('[data-csv]').forEach(function (b) { b.addEventListener('click', function () { b.getAttribute('data-csv') === '1099' ? csv1099(y, nec, th) : csvAll(y, ent); }); });
    $('[data-print]').addEventListener('click', function () { window.print(); });
  }
  function csvCell(v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function download(name, rows) {
    var blob = new Blob(['﻿' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n')], { type: 'text/csv' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function csv1099(y, nec, th) {
    download('Diamalaye 1099 list ' + y + '.csv', [['Name', 'Address', 'Phone', 'Email', 'Type', 'Paid in ' + y, 'W-9 received', '1099-NEC needed']].concat(nec.map(function (x) {
      return [x.w.name, x.w.address, x.w.phone, x.w.email, x.w.type === 'w2' ? 'W-2 employee' : '1099 contractor', x.t.paidYear.toFixed(2), x.w.w9 ? 'Yes' : 'No', x.w.type !== 'w2' && x.t.paidYear >= th ? 'Yes' : 'No'];
    })));
  }
  function csvAll(y, ent) {
    download('Diamalaye books ' + y + '.csv', [['Date', 'Type', 'Worker', 'Job', 'Client', 'Vendor', 'Category', 'Hours', 'Rate', 'Amount', 'Method', 'Invoice', 'Note']].concat(sortEntries(ent).reverse().map(function (e) {
      var w = worker(e.workerId), j = job(e.jobId);
      return [e.date, KINDS[e.kind].label, w ? w.name : '', j ? j.name : '', e.client || '', e.vendor || '', e.category || '', e.kind === 'hours' ? e.hours : '', e.kind === 'hours' ? e.rate : '', num(e.amount).toFixed(2), e.method || '', e.ref || '', e.note || ''];
    })));
  }

  /* ---------------- settings */
  function renderSettings() {
    view.innerHTML = '<section class="b-card"><h2>Sync</h2><p class="b-muted">' + (sync && sync.online ? 'Signed in. Everything you log shows on your phone and computer.' : 'Not syncing right now. Sign in to see your books on every device.') + '</p>' +
      (sync ? '<button type="button" class="b-btn b-btn--ghost" data-signout>' + (sync.online ? 'Sign out of this device' : 'Sign in') + '</button>' : '') + '</section>' +
      '<section class="b-card"><h2>1099 limit</h2><div class="b-field"><label for="th">Report contractors paid at least ($)</label><input id="th" inputmode="decimal" value="' + esc(db.settings.threshold) + '"><p class="b-hint">$2,000 for 2026. The IRS adjusts it for inflation from 2027.</p></div></section>' +
      '<section class="b-card"><h2>Backup</h2><button type="button" class="b-btn b-btn--ghost" data-export>Save a backup file</button></section>';
    setTitle('Settings', true);
    var so = $('[data-signout]'); if (so) so.addEventListener('click', function () { sync.signOut(); });
    $('#th').addEventListener('input', function (e) { db.settings.threshold = num(e.target.value) || 2000; save(); });
    $('[data-export]').addEventListener('click', function () {
      var blob = new Blob([JSON.stringify(db)], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'Diamalaye books backup ' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove();
    });
  }

  route();
})();
