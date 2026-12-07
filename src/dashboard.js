/* Diamalaye owner dashboard: DEMO implementation.
   Persistence: this browser only (localStorage + IndexedDB for added photos).
   No sign-in, no server, no notifications. Production needs a real backend (see README). */
(function () {
  'use strict';
  var S = window.DHRStore, $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var K = { leads: 'dhr.leads.v1', seeded: 'dhr.seeded.v1', est: 'dhr.estimates.v1', photos: 'dhr.photos.v1' };
  var STATUSES = ['New', 'Contacted', 'Site visit', 'Estimate sent', 'Accepted', 'Scheduled', 'Completed', 'Lost'];
  var SVC = Object.assign({ other: 'Something else' }, window.DHR_SERVICES || {});
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var money = function (n) { return '$' + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var fmtDate = function (iso) { try { return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); } catch (e) { return iso; } };
  var dayISO = function (offset) { var d = new Date(); d.setDate(d.getDate() + offset); return d.toISOString(); };
  var slug = function (s) { return String(s).replace(/\s+/g, '-'); };
  var toast = function (msg) { $$('.toast').forEach(function (x) { x.remove(); }); var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); };

  /* ---------- synthetic demo records (clearly labeled; 555-01xx numbers and example.com are reserved for fiction) */
  function seedLeads() {
    var mk = function (o) { return Object.assign({ synthetic: true, source: 'Synthetic demo record', photos: [], photoNames: [], notes: [], reminders: [], history: [] }, o); };
    return [
      mk({ id: 'D1', created: dayISO(-1), status: 'New', name: 'Sample Lead: Jordan Avery', phone: '(614) 555-0142', email: 'jordan.sample@example.com', preferred: 'Text message', location: '43214', service: 'kitchen-remodeling', description: 'Demo record. Wants to replace oak cabinets with white shaker style and add a small island. Kitchen is about 12 x 14 ft.', budget: '$15,000 to $30,000', timeframe: 'Within 1 to 3 months', reminders: [{ id: 'r1', due: dayISO(0).slice(0, 10), text: 'Call back about cabinet style', done: false }] }),
      mk({ id: 'D2', created: dayISO(-3), status: 'Contacted', name: 'Sample Lead: Priya Natarajan', phone: '(614) 555-0187', email: '', preferred: 'Phone call', location: 'Powell', service: 'basement-finishing', description: 'Demo record. Unfinished basement, wants a family room and a small bar area. Has some existing framing.', budget: '$30,000 to $60,000', timeframe: 'In 3 to 6 months', notes: [{ at: dayISO(-2), text: 'Spoke for 10 min. Wants a site visit next week.' }], reminders: [{ id: 'r2', due: dayISO(2).slice(0, 10), text: 'Confirm site visit time', done: false }] }),
      mk({ id: 'D3', created: dayISO(-6), status: 'Site visit', name: 'Sample Lead: Marcus Bell', phone: '(614) 555-0119', email: 'marcus.sample@example.com', preferred: 'Email', location: '43229', service: 'bathroom-remodeling', description: 'Demo record. Old tub surround is cracked; wants a new surround and vanity.', budget: '$5,000 to $15,000', timeframe: 'As soon as possible', reminders: [{ id: 'r3', due: dayISO(-1).slice(0, 10), text: 'Send measurements summary', done: false }] }),
      mk({ id: 'D4', created: dayISO(-11), status: 'Estimate sent', name: 'Sample Lead: Elena Ruiz', phone: '(614) 555-0163', email: 'elena.sample@example.com', preferred: 'Email', location: '43204', service: 'media-walls', description: 'Demo record. Living room TV wall with panels and a floating cabinet.', budget: 'Not sure yet', timeframe: 'Within 1 to 3 months' }),
      mk({ id: 'D5', created: dayISO(-20), status: 'Accepted', name: 'Sample Lead: Daniel Okafor', phone: '(614) 555-0175', email: '', preferred: 'Phone call', location: 'Franklin County', service: 'flooring', description: 'Demo record. Wood-look flooring through first floor, about 900 sq ft.', budget: '$5,000 to $15,000', timeframe: 'Within 1 to 3 months' }),
      mk({ id: 'D6', created: dayISO(-34), status: 'Completed', name: 'Sample Lead: Grace Thompson', phone: '(614) 555-0131', email: 'grace.sample@example.com', preferred: 'Text message', location: '43221', service: 'custom-carpentry', description: 'Demo record. Geometric molding accent wall in a dining room.', budget: 'Under $5,000', timeframe: 'As soon as possible' }),
      mk({ id: 'D7', created: dayISO(-40), status: 'Lost', name: 'Sample Lead: Victor Hale', phone: '(614) 555-0108', email: '', preferred: 'Phone call', location: '43085', service: 'interior-remodeling', description: 'Demo record. Wanted a wall removed; decided to postpone.', budget: 'Not sure yet', timeframe: 'Just planning for now' })
    ];
  }
  function ensureSeed() {
    if (S.get(K.seeded)) return;
    var real = S.get(K.leads, []).filter(function (l) { return !l.synthetic; });
    S.set(K.leads, real.concat(seedLeads()));
    S.set(K.est, [{ id: 'E1', leadId: 'D4', title: 'TV media wall (draft)', updated: dayISO(-9), taxRate: 0, notes: 'Demo draft. Prices are placeholders for demonstration only.', items: [
      { desc: 'Plywood backing for TV mount', qty: 1, unit: 'lot', price: 0 }, { desc: 'Marble-look panels, supply and install', qty: 1, unit: 'lot', price: 0 }, { desc: 'Vertical slat details', qty: 1, unit: 'lot', price: 0 }] }]);
    S.set(K.seeded, true);
  }
  var leads = function () { return S.get(K.leads, []); };
  var saveLeads = function (l) { if (!S.set(K.leads, l)) toast('Could not save: browser storage is full or blocked.'); };
  var findLead = function (id) { return leads().filter(function (l) { return l.id === id; })[0]; };
  function updateLead(id, fn) { var all = leads(); all.forEach(function (l) { if (l.id === id) fn(l); }); saveLeads(all); }

  /* ---------- tabs */
  var current = 'leads', selected = null;
  function showTab(t) {
    current = t;
    $$('[data-tab]').forEach(function (b) { if (b.getAttribute('data-tab') === t) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    $$('[data-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== t; });
    ({ leads: renderLeads, reminders: renderReminders, estimates: renderEstimates, photos: renderPhotos, reviews: renderReviews, metrics: renderMetrics, data: function () {} })[t]();
    var h = $('[data-panel="' + t + '"] h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
  }

  /* ---------- leads */
  function renderLeads() {
    var q = ($('[data-search]').value || '').toLowerCase(), fs = $('[data-filter-status]').value, fsv = $('[data-filter-service]').value;
    var list = leads().filter(function (l) {
      if (fs && l.status !== fs) return false;
      if (fsv && l.service !== fsv) return false;
      if (q) { var hay = [l.name, l.location, l.description, l.email, l.phone].concat((l.notes || []).map(function (n) { return n.text; })).join(' ').toLowerCase(); if (hay.indexOf(q) < 0) return false; }
      return true;
    }).sort(function (a, b) { return b.created.localeCompare(a.created); });
    if (!selected && list.length && window.innerWidth > 900) selected = list[0].id;
    var ul = $('[data-lead-list]');
    ul.innerHTML = list.length ? list.map(function (l) {
      return '<li><button type="button" class="lead-item" data-lead="' + esc(l.id) + '"' + (l.id === selected ? ' aria-current="true"' : '') + '>' +
        '<span class="lead-item__top"><strong>' + esc(l.name) + '</strong><span class="pill pill--' + slug(l.status) + '">' + esc(l.status) + '</span></span>' +
        '<small>' + esc(SVC[l.service] || l.service) + ' · ' + esc(l.location) + ' · ' + fmtDate(l.created) + '</small>' +
        (l.synthetic ? '<small><span class="pill pill--demo">DEMO RECORD</span></small>' : '<small><span class="pill">Submitted in this browser</span></small>') + '</button></li>';
    }).join('') : '<li class="muted">No leads match.</li>';
    renderDetail();
  }
  function renderDetail() {
    var box = $('[data-lead-detail]'), l = selected && findLead(selected);
    if (!l) { box.innerHTML = '<p class="muted">Select a lead to see details.</p>'; return; }
    var digits = (l.phone || '').replace(/\D/g, '');
    var opts = STATUSES.map(function (s) { return '<option' + (s === l.status ? ' selected' : '') + '>' + s + '</option>'; }).join('');
    var subject = encodeURIComponent('Your ' + (SVC[l.service] || 'remodeling') + ' project with Diamalaye Home Remodeling');
    var actions = (digits ? '<a class="btn btn--primary btn--sm" href="tel:+1' + digits.slice(-10) + '">Call</a><a class="btn btn--ghost btn--sm" href="sms:+1' + digits.slice(-10) + '">Text</a>' : '') +
      (l.email ? '<a class="btn btn--ghost btn--sm" href="mailto:' + esc(l.email) + '?subject=' + subject + '">Email</a>' : '') +
      '<button type="button" class="btn btn--ghost btn--sm" data-make-est>Start estimate draft</button>';
    var notes = (l.notes || []).slice().reverse().map(function (n) { return '<li><time>' + fmtDate(n.at) + '</time>' + esc(n.text) + '</li>'; }).join('');
    var rems = (l.reminders || []).map(function (r) { return '<li' + (r.done ? ' class="is-done"' : '') + '><time>Due ' + esc(r.due) + '</time>' + esc(r.text) + '</li>'; }).join('');
    var photos = (l.photos || []).map(function (p, i) { return '<img src="' + p + '" alt="Customer photo ' + (i + 1) + '">'; }).join('');
    var hist = (l.history || []).slice().reverse().map(function (h) { return '<li><time>' + fmtDate(h.at) + '</time>' + esc(h.text) + '</li>'; }).join('');
    box.innerHTML =
      (l.synthetic ? '<p><span class="pill pill--demo">DEMO RECORD · synthetic</span></p>' : '<p><span class="pill">Submitted from the estimate form in this browser (demo mode)</span></p>') +
      '<h2 class="h3">' + esc(l.name) + '</h2>' +
      '<div class="inline-form"><div><label for="st">Status</label><select id="st" data-status>' + opts + '</select></div></div>' +
      '<div class="contact-actions">' + actions + '</div>' +
      '<dl class="kv"><dt>Service</dt><dd>' + esc(SVC[l.service] || l.service) + '</dd><dt>Location</dt><dd>' + esc(l.location) + '</dd>' +
      '<dt>Phone</dt><dd>' + esc(l.phone || '—') + '</dd><dt>Email</dt><dd>' + esc(l.email || '—') + '</dd><dt>Prefers</dt><dd>' + esc(l.preferred) + '</dd>' +
      '<dt>Budget</dt><dd>' + esc(l.budget || 'Not given') + '</dd><dt>Timeframe</dt><dd>' + esc(l.timeframe || 'Not given') + '</dd>' +
      '<dt>Received</dt><dd>' + fmtDate(l.created) + '</dd><dt>Description</dt><dd>' + esc(l.description) + '</dd></dl>' +
      (photos ? '<div class="dash-block"><h3>Photos</h3><div class="lead-photos">' + photos + '</div></div>' : (l.photoNames && l.photoNames.length ? '<div class="dash-block"><h3>Photos</h3><p class="muted">' + esc(l.photoNames.join(', ')) + '</p></div>' : '')) +
      '<div class="dash-block"><h3>Notes</h3><form class="inline-form" data-note-form><div><label for="nt" class="sr-only">New note</label><input id="nt" placeholder="Add a note" required maxlength="500"></div><button class="btn btn--primary btn--sm">Add note</button></form><ul class="note-list" role="list">' + (notes || '<li class="muted">No notes yet.</li>') + '</ul></div>' +
      '<div class="dash-block"><h3>Reminders</h3><form class="inline-form" data-rem-form><div><label for="rd">Due date</label><input id="rd" type="date" required></div><div><label for="rt">Reminder</label><input id="rt" required maxlength="200" placeholder="e.g. Follow up on estimate"></div><button class="btn btn--primary btn--sm">Add reminder</button></form><ul class="note-list" role="list">' + (rems || '<li class="muted">No reminders.</li>') + '</ul></div>' +
      (hist ? '<div class="dash-block"><h3>History</h3><ul class="note-list" role="list">' + hist + '</ul></div>' : '') +
      '<div class="dash-block"><button type="button" class="btn btn--danger btn--sm" data-del-lead>Delete this lead</button></div>';
    $('[data-status]', box).addEventListener('change', function (e) {
      var v = e.target.value;
      updateLead(l.id, function (x) { x.history = x.history || []; x.history.push({ at: new Date().toISOString(), text: 'Status: ' + x.status + ' → ' + v }); x.status = v; });
      toast('Status updated'); renderLeads();
    });
    $('[data-note-form]', box).addEventListener('submit', function (e) { e.preventDefault(); var t = $('#nt').value.trim(); if (!t) return; updateLead(l.id, function (x) { x.notes = x.notes || []; x.notes.push({ at: new Date().toISOString(), text: t }); }); renderDetail(); toast('Note added'); });
    $('[data-rem-form]', box).addEventListener('submit', function (e) { e.preventDefault(); var d = $('#rd').value, t = $('#rt').value.trim(); if (!d || !t) return; updateLead(l.id, function (x) { x.reminders = x.reminders || []; x.reminders.push({ id: 'r' + Date.now(), due: d, text: t, done: false }); }); renderDetail(); toast('Reminder added'); });
    $('[data-del-lead]', box).addEventListener('click', function () {
      if (!confirm('Delete ' + l.name + ' and its estimate drafts from this browser? This cannot be undone.')) return;
      saveLeads(leads().filter(function (x) { return x.id !== l.id; }));
      S.set(K.est, S.get(K.est, []).filter(function (x) { return x.leadId !== l.id; }));
      selected = null; renderLeads(); toast('Lead deleted');
    });
    $('[data-make-est]', box).addEventListener('click', function () { newEstimate(l.id); showTab('estimates'); });
  }

  /* ---------- reminders */
  function renderReminders() {
    var today = new Date().toISOString().slice(0, 10), rows = [];
    leads().forEach(function (l) { (l.reminders || []).forEach(function (r) { rows.push({ l: l, r: r }); }); });
    rows.sort(function (a, b) { return (a.r.done - b.r.done) || a.r.due.localeCompare(b.r.due); });
    var ul = $('[data-rem-list]');
    ul.innerHTML = rows.length ? rows.map(function (x) {
      var cls = x.r.done ? 'is-done' : (x.r.due < today ? 'is-overdue' : '');
      return '<li class="' + cls + '"><div><strong>' + esc(x.r.text) + '</strong><br><small>' + esc(x.l.name) + ' · due ' + esc(x.r.due) + (cls === 'is-overdue' ? ' · overdue' : '') + '</small></div>' +
        '<div class="contact-actions"><button type="button" class="btn btn--ghost btn--sm" data-open="' + esc(x.l.id) + '">Open lead</button>' +
        '<button type="button" class="btn btn--primary btn--sm" data-done="' + esc(x.l.id) + '|' + esc(x.r.id) + '">' + (x.r.done ? 'Reopen' : 'Mark done') + '</button></div></li>';
    }).join('') : '<li class="muted">No reminders yet. Add them from a lead.</li>';
  }

  /* ---------- estimates */
  var est = function () { return S.get(K.est, []); };
  var curEst = null;
  function newEstimate(leadId) {
    var l = findLead(leadId), all = est();
    var e = { id: 'E' + Date.now().toString(36), leadId: leadId, title: (SVC[l.service] || 'Project') + ' estimate (draft)', updated: new Date().toISOString(), taxRate: 0, notes: '', items: [{ desc: '', qty: 1, unit: 'ea', price: 0 }] };
    all.unshift(e); S.set(K.est, all); curEst = e.id;
  }
  function totals(e) {
    var sub = e.items.reduce(function (s, i) { return s + (+i.qty || 0) * (+i.price || 0); }, 0), tax = sub * (+e.taxRate || 0) / 100;
    return { sub: sub, tax: tax, total: sub + tax };
  }
  function renderEstimates() {
    var sel = $('[data-est-lead]'), ls = leads();
    sel.innerHTML = ls.map(function (l) { return '<option value="' + esc(l.id) + '">' + esc(l.name) + '</option>'; }).join('');
    var all = est(), box = $('[data-est-editor]');
    if (!curEst && all.length) curEst = all[0].id;
    var e = all.filter(function (x) { return x.id === curEst; })[0];
    var picker = all.length ? '<div class="inline-form" style="margin-bottom:14px"><div><label for="ep">Open draft</label><select id="ep" data-est-pick>' + all.map(function (x) { var l = findLead(x.leadId); return '<option value="' + esc(x.id) + '"' + (x.id === curEst ? ' selected' : '') + '>' + esc(x.title) + ' · ' + esc(l ? l.name : 'deleted lead') + '</option>'; }).join('') + '</select></div></div>' : '';
    if (!e) { box.innerHTML = picker + '<p class="muted">No drafts yet. Choose a lead and select “New draft”.</p>'; bindPick(); return; }
    var l = findLead(e.leadId) || { name: 'Deleted lead', location: '' }, t = totals(e);
    var rows = e.items.map(function (it, i) {
      return '<tr><td data-label="Description"><label class="sr-only" for="d' + i + '">Description</label><input id="d' + i + '" data-f="desc" data-i="' + i + '" value="' + esc(it.desc) + '" placeholder="Work item"></td>' +
        '<td data-label="Qty"><label class="sr-only" for="q' + i + '">Quantity</label><input id="q' + i + '" data-f="qty" data-i="' + i + '" type="number" min="0" step="any" value="' + esc(it.qty) + '"></td>' +
        '<td data-label="Unit"><label class="sr-only" for="u' + i + '">Unit</label><input id="u' + i + '" data-f="unit" data-i="' + i + '" value="' + esc(it.unit) + '"></td>' +
        '<td data-label="Unit price"><label class="sr-only" for="p' + i + '">Unit price</label><input id="p' + i + '" data-f="price" data-i="' + i + '" type="number" min="0" step="0.01" value="' + esc(it.price) + '"></td>' +
        '<td class="num" data-label="Line total">' + money((+it.qty || 0) * (+it.price || 0)) + '</td>' +
        '<td><button type="button" class="btn btn--ghost btn--sm" data-rm="' + i + '" aria-label="Remove line ' + (i + 1) + '">Remove</button></td></tr>';
    }).join('');
    box.innerHTML = picker +
      '<div class="print-only"><p><strong>Diamalaye Home Remodeling</strong> · Diamalaye Construction LLC · (614) 805-3345 · hello@diamalayeremodeling.com</p><p>DRAFT ESTIMATE · not a final price</p></div>' +
      '<div class="inline-form" style="margin-bottom:12px"><div><label for="et">Title</label><input id="et" data-title value="' + esc(e.title) + '"></div><div><label>For</label><p style="margin:10px 0 0"><strong>' + esc(l.name) + '</strong> · ' + esc(l.location) + '</p></div></div>' +
      '<table class="est-table"><thead><tr><th>Description</th><th>Qty</th><th>Unit</th><th class="num">Unit price</th><th class="num">Line total</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="est-actions"><button type="button" class="btn btn--ghost btn--sm" data-add-line>Add line item</button></div>' +
      '<div class="inline-form" style="margin-top:14px"><div style="max-width:200px"><label for="tx">Tax rate (%)</label><input id="tx" data-tax type="number" min="0" step="0.01" value="' + esc(e.taxRate) + '"></div><div><label for="en">Notes / terms</label><textarea id="en" data-notes rows="3">' + esc(e.notes) + '</textarea></div></div>' +
      '<dl class="est-totals"><dt>Subtotal</dt><dd>' + money(t.sub) + '</dd><dt>Tax</dt><dd>' + money(t.tax) + '</dd><dt class="grand">Total</dt><dd class="grand">' + money(t.total) + '</dd></dl>' +
      '<p class="muted">Draft only. Saved in this browser; nothing is sent to the customer. Last saved ' + fmtDate(e.updated) + '.</p>' +
      '<div class="est-actions"><button type="button" class="btn btn--primary btn--sm" data-print>Print or save as PDF</button><button type="button" class="btn btn--danger btn--sm" data-del-est>Delete draft</button></div>';
    bindPick();
    function save(mut, rerender) { var all2 = est(); all2.forEach(function (x) { if (x.id === e.id) { mut(x); x.updated = new Date().toISOString(); } }); S.set(K.est, all2); if (rerender) renderEstimates(); }
    $$('input[data-f]', box).forEach(function (inp) {
      inp.addEventListener('change', function () { var i = +inp.getAttribute('data-i'), f = inp.getAttribute('data-f'); save(function (x) { x.items[i][f] = (f === 'qty' || f === 'price') ? (+inp.value || 0) : inp.value; }, true); var n = document.getElementById(inp.id); if (n) n.focus(); });
    });
    $('[data-title]', box).addEventListener('change', function (ev) { save(function (x) { x.title = ev.target.value; }, true); });
    $('[data-tax]', box).addEventListener('change', function (ev) { save(function (x) { x.taxRate = +ev.target.value || 0; }, true); });
    $('[data-notes]', box).addEventListener('change', function (ev) { save(function (x) { x.notes = ev.target.value; }, false); });
    $('[data-add-line]', box).addEventListener('click', function () { save(function (x) { x.items.push({ desc: '', qty: 1, unit: 'ea', price: 0 }); }, true); var ins = $$('input[data-f="desc"]'); if (ins.length) ins[ins.length - 1].focus(); });
    $$('[data-rm]', box).forEach(function (b) { b.addEventListener('click', function () { save(function (x) { x.items.splice(+b.getAttribute('data-rm'), 1); if (!x.items.length) x.items.push({ desc: '', qty: 1, unit: 'ea', price: 0 }); }, true); }); });
    $('[data-print]', box).addEventListener('click', function () { window.print(); });
    $('[data-del-est]', box).addEventListener('click', function () { if (!confirm('Delete this estimate draft?')) return; S.set(K.est, est().filter(function (x) { return x.id !== e.id; })); curEst = null; renderEstimates(); toast('Draft deleted'); });
  }
  function bindPick() { var p = $('[data-est-pick]'); if (p) p.addEventListener('change', function () { curEst = p.value; renderEstimates(); }); }

  /* ---------- photos (site photos + photos added in this browser via IndexedDB) */
  var DB = null;
  function db() {
    return new Promise(function (res, rej) {
      if (DB) return res(DB);
      if (!window.indexedDB) return rej(new Error('no idb'));
      var r = indexedDB.open('dhr-photos', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('photos', { keyPath: 'id' }); };
      r.onsuccess = function () { DB = r.result; res(DB); }; r.onerror = function () { rej(r.error); };
    });
  }
  function idbAll() { return db().then(function (d) { return new Promise(function (res) { var out = [], q = d.transaction('photos').objectStore('photos').openCursor(); q.onsuccess = function () { var c = q.result; if (c) { out.push(c.value); c.continue(); } else res(out); }; q.onerror = function () { res([]); }; }); }).catch(function () { return []; }); }
  function idbPut(v) { return db().then(function (d) { return new Promise(function (res, rej) { var t = d.transaction('photos', 'readwrite'); t.objectStore('photos').put(v); t.oncomplete = res; t.onerror = function () { rej(t.error); }; }); }); }
  function idbDel(id) { return db().then(function (d) { return new Promise(function (res) { var t = d.transaction('photos', 'readwrite'); t.objectStore('photos').delete(id); t.oncomplete = res; }); }); }
  var urls = [];
  function renderPhotos() {
    var meta = S.get(K.photos, {}), grid = $('[data-photo-grid]');
    urls.forEach(URL.revokeObjectURL); urls = [];
    idbAll().then(function (added) {
      var site = (window.DHR_PHOTOS || []).map(function (p) { return { id: p.key, src: p.src, alt: p.alt, stage: p.stage, onSite: true }; });
      var local = added.map(function (p) { var u = URL.createObjectURL(p.blob); urls.push(u); return { id: p.id, src: u, alt: p.name, stage: 'added in this browser', onSite: false }; });
      grid.innerHTML = local.concat(site).map(function (p) {
        var m = meta[p.id] || { approved: p.onSite, note: '' };
        return '<li><img src="' + esc(p.src) + '" alt="' + esc(p.alt) + '" loading="lazy"><div class="ph-body"><span class="pill">' + esc(p.stage) + '</span>' +
          '<label><input type="checkbox" data-approve="' + esc(p.id) + '"' + (m.approved ? ' checked' : '') + '> Approved for website</label>' +
          '<label class="sr-only" for="pn-' + esc(p.id) + '">Note</label><textarea id="pn-' + esc(p.id) + '" data-pnote="' + esc(p.id) + '" placeholder="Note (location, permission, caption)">' + esc(m.note) + '</textarea>' +
          (p.onSite ? '' : '<button type="button" class="btn btn--ghost btn--sm" data-pdel="' + esc(p.id) + '">Remove</button>') + '</div></li>';
      }).join('');
    });
  }
  function setMeta(id, k, v) { var m = S.get(K.photos, {}); m[id] = m[id] || { approved: false, note: '' }; m[id][k] = v; S.set(K.photos, m); }

  /* ---------- review requests */
  function renderReviews() {
    var done = leads().filter(function (l) { return l.status === 'Completed'; }), box = $('[data-review-panel]');
    if (!done.length) { box.innerHTML = '<p class="muted">Leads marked Completed appear here.</p>'; return; }
    box.innerHTML = done.map(function (l) {
      var first = l.name.replace(/^Sample Lead:\s*/, '').split(' ')[0];
      var msg = 'Hi ' + first + ', thank you for choosing Diamalaye Home Remodeling for your ' + (SVC[l.service] || 'project').toLowerCase() + '. If you have a moment, we would be grateful for an honest review on Google: [Google review link — add after the Business Profile is verified]. Thank you! (614) 805-3345';
      var digits = (l.phone || '').replace(/\D/g, '').slice(-10);
      return '<div class="review-card"><p><strong>' + esc(l.name) + '</strong>' + (l.synthetic ? ' <span class="pill pill--demo">DEMO RECORD</span>' : '') + '</p>' +
        '<label for="rv-' + esc(l.id) + '">Message draft</label><textarea id="rv-' + esc(l.id) + '" data-rv>' + esc(msg) + '</textarea>' +
        '<div class="contact-actions"><button type="button" class="btn btn--ghost btn--sm" data-copy="rv-' + esc(l.id) + '">Copy message</button>' +
        (digits ? '<a class="btn btn--ghost btn--sm" data-sms="' + digits + '" href="sms:+1' + digits + '?&body=' + encodeURIComponent(msg) + '">Open in Messages</a>' : '') +
        (l.email ? '<a class="btn btn--ghost btn--sm" href="mailto:' + esc(l.email) + '?subject=' + encodeURIComponent('Thank you from Diamalaye Home Remodeling') + '&body=' + encodeURIComponent(msg) + '">Open in Email</a>' : '') + '</div></div>';
    }).join('');
  }

  /* ---------- metrics */
  function bars(title, counts, total) {
    return '<div class="bars"><h2 class="h4" style="margin-top:0">' + esc(title) + '</h2>' + Object.keys(counts).map(function (k) {
      var pct = total ? Math.round(counts[k] / total * 100) : 0;
      return '<div class="bar"><span>' + esc(k) + '</span><span class="bar__track" role="img" aria-label="' + esc(k) + ': ' + counts[k] + '"><span class="bar__fill" style="width:' + pct + '%"></span></span><span>' + counts[k] + '</span></div>';
    }).join('') + '</div>';
  }
  function renderMetrics() {
    var ls = leads(), now = Date.now(), d30 = ls.filter(function (l) { return now - new Date(l.created) < 30 * 864e5; }).length;
    var won = ls.filter(function (l) { return ['Accepted', 'Scheduled', 'Completed'].indexOf(l.status) > -1; }).length;
    var decided = ls.filter(function (l) { return ['Accepted', 'Scheduled', 'Completed', 'Lost'].indexOf(l.status) > -1; }).length;
    var open = 0, overdue = 0, today = new Date().toISOString().slice(0, 10);
    ls.forEach(function (l) { (l.reminders || []).forEach(function (r) { if (!r.done) { open++; if (r.due < today) overdue++; } }); });
    var byS = {}; STATUSES.forEach(function (s) { byS[s] = 0; }); ls.forEach(function (l) { byS[l.status] = (byS[l.status] || 0) + 1; });
    var bySv = {}; ls.forEach(function (l) { var n = SVC[l.service] || l.service; bySv[n] = (bySv[n] || 0) + 1; });
    $('[data-metrics]').innerHTML = '<p class="muted">Calculated from the records in this browser, including synthetic demo records.</p><div class="metric-grid">' +
      '<div class="metric"><strong>' + ls.length + '</strong><span>Total leads</span></div>' +
      '<div class="metric"><strong>' + d30 + '</strong><span>New in last 30 days</span></div>' +
      '<div class="metric"><strong>' + (decided ? Math.round(won / decided * 100) : 0) + '%</strong><span>Win rate (of decided leads)</span></div>' +
      '<div class="metric"><strong>' + open + '</strong><span>Open reminders (' + overdue + ' overdue)</span></div></div>' +
      bars('Leads by status', byS, ls.length) + bars('Leads by service', bySv, ls.length);
  }

  /* ---------- data controls */
  function download(name, text, type) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function csv(rows) { return rows.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\n'); }

  /* ---------- init */
  document.addEventListener('DOMContentLoaded', function () {
    var gate = $('[data-gate]'), app = $('[data-app]');
    if (!gate) return;
    function open() { gate.hidden = true; app.hidden = false; ensureSeed(); showTab('leads'); }
    try { if (sessionStorage.getItem('dhr.dash-open')) open(); } catch (e) {}
    $('[data-enter]').addEventListener('click', function () { try { sessionStorage.setItem('dhr.dash-open', '1'); } catch (e) {} open(); });
    $('[data-filter-status]').insertAdjacentHTML('beforeend', STATUSES.map(function (s) { return '<option>' + s + '</option>'; }).join(''));
    $$('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); }); });
    $('[data-search]').addEventListener('input', renderLeads);
    $('[data-filter-status]').addEventListener('change', renderLeads);
    $('[data-filter-service]').addEventListener('change', renderLeads);
    $('[data-lead-list]').addEventListener('click', function (e) { var b = e.target.closest('[data-lead]'); if (!b) return; selected = b.getAttribute('data-lead'); renderLeads(); var d = $('[data-lead-detail] h2'); if (d) { d.setAttribute('tabindex', '-1'); d.focus(); } });
    $('[data-rem-list]').addEventListener('click', function (e) {
      var o = e.target.closest('[data-open]'), d = e.target.closest('[data-done]');
      if (o) { selected = o.getAttribute('data-open'); showTab('leads'); }
      if (d) { var p = d.getAttribute('data-done').split('|'); updateLead(p[0], function (l) { l.reminders.forEach(function (r) { if (r.id === p[1]) r.done = !r.done; }); }); renderReminders(); }
    });
    $('[data-est-new]').addEventListener('click', function () { var id = $('[data-est-lead]').value; if (id) { newEstimate(id); renderEstimates(); toast('Draft created'); } });
    $('[data-photo-grid]').addEventListener('change', function (e) {
      if (e.target.matches('[data-approve]')) setMeta(e.target.getAttribute('data-approve'), 'approved', e.target.checked);
      if (e.target.matches('[data-pnote]')) setMeta(e.target.getAttribute('data-pnote'), 'note', e.target.value);
    });
    $('[data-photo-grid]').addEventListener('click', function (e) { var b = e.target.closest('[data-pdel]'); if (b && confirm('Remove this photo from this browser?')) idbDel(b.getAttribute('data-pdel')).then(renderPhotos); });
    $('[data-photo-add]').addEventListener('change', function (e) {
      var files = Array.prototype.slice.call(e.target.files || []).filter(function (f) { return /^image\//.test(f.type) && f.size < 15 * 1024 * 1024; });
      Promise.all(files.map(function (f) { return idbPut({ id: 'P' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: f.name, blob: f, added: new Date().toISOString() }); }))
        .then(function () { toast(files.length + ' photo(s) added in this browser'); renderPhotos(); })
        .catch(function () { toast('This browser could not store photos.'); });
      e.target.value = '';
    });
    $('[data-review-panel]').addEventListener('click', function (e) {
      var b = e.target.closest('[data-copy]'); if (!b) return;
      var t = document.getElementById(b.getAttribute('data-copy'));
      (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).then(function () { toast('Message copied'); }, function () { t.select(); toast('Select and copy the message'); });
    });
    $('[data-review-panel]').addEventListener('input', function (e) {
      if (!e.target.matches('[data-rv]')) return;
      var card = e.target.closest('.review-card'), body = encodeURIComponent(e.target.value);
      $$('a[href^="sms:"]', card).forEach(function (a) { a.href = 'sms:+1' + a.getAttribute('data-sms') + '?&body=' + body; });
      $$('a[href^="mailto:"]', card).forEach(function (a) { a.href = a.href.replace(/body=.*$/, 'body=' + body); });
    });
    $$('[data-export]').forEach(function (b) {
      b.addEventListener('click', function () {
        var stamp = new Date().toISOString().slice(0, 10);
        if (b.getAttribute('data-export') === 'json') download('diamalaye-dashboard-' + stamp + '.json', JSON.stringify({ exported: new Date().toISOString(), note: 'Demo export. Includes synthetic records.', leads: leads(), estimates: est(), photoMeta: S.get(K.photos, {}) }, null, 2), 'application/json');
        else download('diamalaye-leads-' + stamp + '.csv', csv([['id', 'created', 'synthetic', 'status', 'name', 'phone', 'email', 'preferred', 'location', 'service', 'budget', 'timeframe', 'description']].concat(leads().map(function (l) { return [l.id, l.created, l.synthetic ? 'yes' : 'no', l.status, l.name, l.phone, l.email, l.preferred, l.location, SVC[l.service] || l.service, l.budget, l.timeframe, l.description]; }))), 'text/csv');
      });
    });
    $('[data-reset]').addEventListener('click', function () {
      if (!confirm('Replace all synthetic demo records and drafts with fresh ones? Requests you submitted in this browser are kept.')) return;
      try { localStorage.removeItem(K.seeded); } catch (e) {}
      S.set(K.leads, leads().filter(function (l) { return !l.synthetic; })); S.set(K.est, []);
      ensureSeed(); selected = null; curEst = null; toast('Demo data reset'); showTab('leads');
    });
    $('[data-wipe]').addEventListener('click', function () {
      if (!confirm('Delete ALL dashboard data in this browser, including submitted requests and added photos? This cannot be undone.')) return;
      try { [K.leads, K.est, K.photos, 'dhr.last-submit'].forEach(function (k) { localStorage.removeItem(k); }); localStorage.setItem(K.seeded, 'true'); } catch (e) {}
      if (window.indexedDB) indexedDB.deleteDatabase('dhr-photos'); DB = null;
      selected = null; curEst = null; toast('All data deleted'); showTab('leads');
    });
  });
})();
