/* Diamalaye Quotes & Invoices: phone-first quote and invoice maker.
   Saved on the device first, then synced to every signed-in device through /api (sync.js). PDF is built in the browser with pdf-lib
   and sent through the phone's share sheet (Messages, WhatsApp, Mail...). */
(function () {
  'use strict';
  var KEY = 'dhr.billing.v1';
  var CFG = window.DHR_BILLING || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var num = function (v) { var n = parseFloat(String(v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; };
  var money = function (n) { return (n < 0 ? '-$' : '$') + Math.abs(Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var todayISO = function (add) { var d = new Date(); d.setDate(d.getDate() + (add || 0)); return d.toISOString().slice(0, 10); };
  var fmtDate = function (iso) { if (!iso) return ''; var p = iso.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };
  var uid = function () { return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };

  var DEFAULTS = {
    brand: CFG.brand || 'Diamalaye Home Remodeling', legal: CFG.legal || '', phone: CFG.phone || '', email: CFG.email || '',
    website: CFG.website || '', city: CFG.city || 'Columbus, Ohio', taxRate: 0, validDays: 30, dueDays: 0,
    payment: '', terms: 'This quote is based on the work described above. Any change to the scope, materials or hidden conditions found during the work will be discussed and approved before extra charges are made.',
    invoiceTerms: 'Thank you for your business.', nextQ: 1001, nextI: 1001
  };
  function load() {
    var d; try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
    d = d || { docs: [], settings: {} };
    d.settings = Object.assign({}, DEFAULTS, d.settings || {});
    return d;
  }
  var db = load();
  var editing = null, pendingRemote = false;
  var sync = window.DHRSync ? window.DHRSync.create('billing', {
    key: KEY, lists: ['docs'], maxKeys: ['nextQ', 'nextI'],
    get: function () { return db; },
    set: function (d) { db = d; db.docs = db.docs || []; db.settings = Object.assign({}, DEFAULTS, db.settings || {}); db.docs.sort(function (a, b) { return (b.created || '') > (a.created || '') ? 1 : -1; }); },
    onRemote: function () { var a = document.activeElement; if (a && a.closest && a.closest('[data-view]') && a.matches('input,textarea,select')) { pendingRemote = true; return; } route(); }
  }) : null;
  document.addEventListener('focusout', function () { if (pendingRemote) setTimeout(function () { var a = document.activeElement; if (pendingRemote && !(a && a.matches && a.matches('input,textarea,select'))) { pendingRemote = false; route(); } }, 400); });
  function save() {
    if (editing) { var i = db.docs.map(function (x) { return x.id; }).indexOf(editing.id); if (i > -1 && db.docs[i] !== editing) db.docs[i] = editing; else if (i < 0 && !(db.deleted || {})[editing.id]) db.docs.unshift(editing); }
    var ok = sync ? sync.save() : (function () { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { return false; } })();
    if (!ok) toast('Could not save on this device (storage full or blocked).');
    return ok;
  }
  function toast(msg) { $$('.b-toast').forEach(function (x) { x.remove(); }); var t = document.createElement('div'); t.className = 'b-toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); }

  function totals(doc) {
    var sub = doc.items.reduce(function (s, i) { return s + num(i.qty) * num(i.price); }, 0);
    var disc = Math.min(num(doc.discount), sub);
    var taxable = sub - disc;
    var tax = taxable * num(doc.taxRate) / 100;
    var total = taxable + tax;
    var deposit = doc.depositType === 'pct' ? total * num(doc.deposit) / 100 : num(doc.deposit);
    var paid = num(doc.paid);
    return { sub: sub, disc: disc, tax: tax, total: total, deposit: Math.min(deposit, total), paid: paid, balance: total - paid };
  }
  function nextNumber(type) {
    var s = db.settings, n = type === 'invoice' ? s.nextI : s.nextQ;
    if (type === 'invoice') s.nextI = n + 1; else s.nextQ = n + 1;
    return (type === 'invoice' ? 'INV-' : 'Q-') + n;
  }
  function newDoc(type, from) {
    var s = db.settings;
    var d = {
      id: uid(), type: type, number: nextNumber(type), status: 'Draft', date: todayISO(),
      validUntil: todayISO(s.validDays), due: todayISO(s.dueDays),
      client: { name: '', phone: '', email: '', address: '' }, project: '',
      items: [{ desc: '', qty: 1, unit: 'job', price: '' }], taxRate: s.taxRate, discount: '', deposit: '', depositType: 'pct', paid: '',
      notes: type === 'invoice' ? s.invoiceTerms : s.terms, created: new Date().toISOString(), updated: new Date().toISOString()
    };
    if (from) {
      d.client = Object.assign({}, from.client); d.project = from.project; d.items = from.items.map(function (i) { return Object.assign({}, i); });
      d.taxRate = from.taxRate; d.discount = from.discount; d.fromQuote = from.type === 'quote' ? from.number : from.fromQuote;
      if (type === 'invoice' && from.type === 'quote') { var t = totals(from); d.paid = ''; d.depositNote = t.deposit > 0 ? 'Deposit requested on quote ' + from.number + ': ' + money(t.deposit) : ''; }
    }
    db.docs.unshift(d); save(); return d;
  }
  var find = function (id) { return db.docs.filter(function (d) { return d.id === id; })[0]; };

  /* ---------------- views */
  var view = $('[data-view]');
  function go(hash) { if (location.hash !== hash) location.hash = hash; else route(); }
  window.addEventListener('hashchange', route);
  function route() {
    var h = location.hash.slice(1).split('/');
    if (!pendingRemote) window.scrollTo(0, 0);
    editing = (h[0] === 'edit' || h[0] === 'send') ? find(h[1]) || null : null;
    if (h[0] === 'edit' && find(h[1])) return renderEditor(find(h[1]));
    if (h[0] === 'send' && find(h[1])) return renderSend(find(h[1]));
    if (h[0] === 'settings') return renderSettings();
    renderHome();
  }

  function renderHome() {
    var q = (sessionStorage.getItem('dhr.bq') || '').toLowerCase();
    var docs = db.docs.filter(function (d) { return !q || [d.number, d.client.name, d.project, d.client.phone].join(' ').toLowerCase().indexOf(q) > -1; });
    var owed = db.docs.filter(function (d) { return d.type === 'invoice' && d.status !== 'Paid' && d.status !== 'Draft'; }).reduce(function (s, d) { return s + totals(d).balance; }, 0);
    view.innerHTML =
      '<div class="b-new"><button type="button" class="b-btn b-btn--primary b-btn--big" data-new="quote">+ New quote</button>' +
      '<button type="button" class="b-btn b-btn--gold b-btn--big" data-new="invoice">+ New invoice</button></div>' +
      (owed > 0 ? '<p class="b-owed">Unpaid invoices: <strong>' + money(owed) + '</strong></p>' : '') +
      '<label class="sr-only" for="bq">Search</label><input id="bq" class="b-search" type="search" placeholder="Search client, number, project" value="' + esc(q) + '">' +
      '<ul class="b-list" role="list">' + (docs.length ? docs.map(function (d) {
        var t = totals(d);
        return '<li><a class="b-item" href="#edit/' + d.id + '"><span class="b-item__top"><span class="b-item__no">' + esc(d.number) + '</span><span class="b-chip b-chip--' + d.status.toLowerCase() + '">' + esc(d.status) + '</span></span>' +
          '<span class="b-item__name">' + esc(d.client.name || 'No client name yet') + '</span>' +
          '<span class="b-item__meta">' + esc(d.project || (d.type === 'quote' ? 'Quote' : 'Invoice')) + ' · ' + fmtDate(d.date) + '</span>' +
          '<span class="b-item__total">' + money(d.type === 'invoice' ? t.balance : t.total) + (d.type === 'invoice' ? ' due' : '') + '</span></a></li>';
      }).join('') : '<li class="b-empty">No quotes or invoices yet. Tap <b>New quote</b> to start.</li>') + '</ul>';
    $$('[data-new]').forEach(function (b) { b.addEventListener('click', function () { var d = newDoc(b.getAttribute('data-new')); go('#edit/' + d.id); }); });
    $('#bq').addEventListener('input', function (e) { sessionStorage.setItem('dhr.bq', e.target.value); var pos = e.target.selectionStart; renderHome(); var i = $('#bq'); i.focus(); i.setSelectionRange(pos, pos); });
    setTitle('Quotes & Invoices', false);
  }

  function setTitle(t, back) {
    $('[data-title]').textContent = t;
    $('[data-back]').hidden = !back;
  }

  var UNITS = ['job', 'ea', 'hr', 'day', 'sq ft', 'lin ft', 'room', 'lot'];
  var QUICK = [['Labor', 'hr'], ['Materials', 'lot'], ['Flooring installation', 'sq ft'], ['Drywall', 'sq ft'], ['Painting', 'room'], ['Framing', 'lin ft'], ['Cleanup and disposal', 'job']];

  function itemRow(it, i) {
    return '<li class="b-line" data-line="' + i + '">' +
      '<div class="b-field"><label for="d' + i + '">Description</label><textarea id="d' + i + '" rows="2" data-k="desc" placeholder="What is the work or material?">' + esc(it.desc) + '</textarea></div>' +
      '<div class="b-line__nums"><div class="b-field"><label for="q' + i + '">Qty</label><input id="q' + i + '" inputmode="decimal" data-k="qty" value="' + esc(it.qty) + '"></div>' +
      '<div class="b-field"><label for="u' + i + '">Unit</label><select id="u' + i + '" data-k="unit">' + UNITS.map(function (u) { return '<option' + (u === it.unit ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select></div>' +
      '<div class="b-field"><label for="p' + i + '">Price ($)</label><input id="p' + i + '" inputmode="decimal" data-k="price" value="' + esc(it.price) + '" placeholder="0.00"></div></div>' +
      '<div class="b-line__foot"><span>Amount <strong data-amt>' + money(num(it.qty) * num(it.price)) + '</strong></span><button type="button" class="b-link b-link--danger" data-del-line>Remove</button></div></li>';
  }

  function renderEditor(d) {
    var isQ = d.type === 'quote';
    setTitle((isQ ? 'Quote ' : 'Invoice ') + d.number, true);
    view.innerHTML =
      '<form class="b-form" data-form autocomplete="on">' +
      '<section class="b-card"><h2>Customer</h2>' +
      field('cn', 'Name', 'client.name', d.client.name, 'text', 'name', true) +
      field('cp', 'Phone', 'client.phone', d.client.phone, 'tel', 'tel') +
      field('ce', 'Email', 'client.email', d.client.email, 'email', 'email') +
      '<div class="b-field"><label for="ca">Job address</label><textarea id="ca" rows="2" data-f="client.address" autocomplete="street-address">' + esc(d.client.address) + '</textarea></div></section>' +
      '<section class="b-card"><h2>' + (isQ ? 'Quote' : 'Invoice') + ' details</h2>' +
      field('pj', 'Project', 'project', d.project, 'text', 'off', false, 'e.g. Basement finishing') +
      '<div class="b-row">' + field('dt', 'Date', 'date', d.date, 'date') +
      (isQ ? field('vu', 'Valid until', 'validUntil', d.validUntil, 'date') : field('du', 'Due date', 'due', d.due, 'date')) + '</div>' +
      '<div class="b-row">' + field('no', 'Number', 'number', d.number, 'text') +
      '<div class="b-field"><label for="st">Status</label><select id="st" data-f="status">' + (isQ ? ['Draft', 'Sent', 'Accepted', 'Declined'] : ['Draft', 'Sent', 'Partly paid', 'Paid']).map(function (s) { return '<option' + (s === d.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div></div></section>' +
      '<section class="b-card"><h2>Work and materials</h2><ul class="b-lines" role="list" data-lines>' + d.items.map(itemRow).join('') + '</ul>' +
      '<div class="b-quick"><span>Quick add:</span>' + QUICK.map(function (q, i) { return '<button type="button" class="b-pill" data-quick="' + i + '">' + esc(q[0]) + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="b-btn b-btn--ghost b-btn--full" data-add-line>+ Add a line</button></section>' +
      '<section class="b-card"><h2>Totals</h2>' +
      '<div class="b-row">' + field('dc', 'Discount ($)', 'discount', d.discount, 'decimal') + field('tx', 'Sales tax (%)', 'taxRate', d.taxRate, 'decimal') + '</div>' +
      (isQ ? '<div class="b-row"><div class="b-field"><label for="dp">Deposit to start</label><input id="dp" inputmode="decimal" data-f="deposit" value="' + esc(d.deposit) + '" placeholder="0"></div>' +
        '<div class="b-field"><label for="dpt">Deposit as</label><select id="dpt" data-f="depositType"><option value="pct"' + (d.depositType === 'pct' ? ' selected' : '') + '>% of total</option><option value="usd"' + (d.depositType === 'usd' ? ' selected' : '') + '>$ amount</option></select></div></div>'
        : field('pd', 'Amount already paid ($)', 'paid', d.paid, 'decimal')) +
      '<dl class="b-sum" data-sum></dl></section>' +
      '<section class="b-card"><h2>Notes for the customer</h2><div class="b-field"><label for="nt" class="sr-only">Notes</label><textarea id="nt" rows="5" data-f="notes">' + esc(d.notes) + '</textarea></div>' +
      (d.depositNote ? '<p class="b-muted">' + esc(d.depositNote) + '</p>' : '') + '</section>' +
      '<section class="b-card b-card--plain"><div class="b-actions">' +
      (isQ ? '<button type="button" class="b-btn b-btn--ghost" data-convert>Turn into invoice</button>' : '') +
      '<button type="button" class="b-btn b-btn--ghost" data-dup>Duplicate</button>' +
      '<button type="button" class="b-btn b-btn--danger-ghost" data-del>Delete</button></div></section>' +
      '</form>' +
      '<div class="b-bar"><div class="b-bar__total"><span>' + (isQ ? 'Total' : 'Balance due') + '</span><strong data-bar-total></strong></div>' +
      '<button type="button" class="b-btn b-btn--primary" data-go-send>Review & send</button></div>';
    var form = $('[data-form]');
    function setPath(path, v) { var p = path.split('.'); if (p.length === 2) d[p[0]][p[1]] = v; else d[p[0]] = v; }
    function refresh() {
      var t = totals(d);
      $('[data-sum]').innerHTML = '<div><dt>Subtotal</dt><dd>' + money(t.sub) + '</dd></div>' +
        (t.disc ? '<div><dt>Discount</dt><dd>-' + money(t.disc) + '</dd></div>' : '') +
        (num(d.taxRate) ? '<div><dt>Sales tax (' + num(d.taxRate) + '%)</dt><dd>' + money(t.tax) + '</dd></div>' : '') +
        '<div class="b-sum__total"><dt>Total</dt><dd>' + money(t.total) + '</dd></div>' +
        (isQ && t.deposit ? '<div><dt>Deposit to start</dt><dd>' + money(t.deposit) + '</dd></div>' : '') +
        (!isQ && t.paid ? '<div><dt>Paid</dt><dd>-' + money(t.paid) + '</dd></div><div class="b-sum__total"><dt>Balance due</dt><dd>' + money(t.balance) + '</dd></div>' : '');
      $('[data-bar-total]').textContent = money(isQ ? t.total : t.balance);
      $$('[data-line]').forEach(function (li) { var it = d.items[+li.getAttribute('data-line')]; if (it) $('[data-amt]', li).textContent = money(num(it.qty) * num(it.price)); });
      d.updated = new Date().toISOString(); save();
    }
    form.addEventListener('input', function (e) {
      var el = e.target, f = el.getAttribute('data-f'), k = el.getAttribute('data-k');
      if (f) setPath(f, el.value);
      if (k) { var li = el.closest('[data-line]'); d.items[+li.getAttribute('data-line')][k] = el.value; }
      if (f === 'number') setTitle((isQ ? 'Quote ' : 'Invoice ') + el.value, true);
      refresh();
    });
    function redrawLines() { $('[data-lines]').innerHTML = d.items.map(itemRow).join(''); refresh(); }
    $('[data-lines]').addEventListener('click', function (e) {
      if (!e.target.matches('[data-del-line]')) return;
      var i = +e.target.closest('[data-line]').getAttribute('data-line');
      d.items.splice(i, 1); if (!d.items.length) d.items.push({ desc: '', qty: 1, unit: 'job', price: '' }); redrawLines();
    });
    $('[data-add-line]').addEventListener('click', function () { d.items.push({ desc: '', qty: 1, unit: 'job', price: '' }); redrawLines(); var ta = $$('[data-lines] textarea'); ta[ta.length - 1].focus(); });
    $$('[data-quick]').forEach(function (b) { b.addEventListener('click', function () {
      var q = QUICK[+b.getAttribute('data-quick')], last = d.items[d.items.length - 1];
      var it = { desc: q[0], qty: 1, unit: q[1], price: '' };
      if (last && !last.desc && !num(last.price)) d.items[d.items.length - 1] = it; else d.items.push(it);
      redrawLines(); var p = $$('[data-lines] [data-k=price]'); p[p.length - 1].focus();
    }); });
    $('[data-go-send]').addEventListener('click', function () {
      if (!d.client.name.trim()) { toast('Add the customer name first.'); $('#cn').focus(); return; }
      if (!d.items.some(function (i) { return i.desc.trim(); })) { toast('Add at least one line of work.'); return; }
      go('#send/' + d.id);
    });
    var cv = $('[data-convert]'); if (cv) cv.addEventListener('click', function () { var inv = newDoc('invoice', d); d.status = d.status === 'Draft' || d.status === 'Sent' ? 'Accepted' : d.status; save(); toast('Invoice ' + inv.number + ' created from this quote'); go('#edit/' + inv.id); });
    $('[data-dup]').addEventListener('click', function () { var c = newDoc(d.type, d); c.client = { name: '', phone: '', email: '', address: '' }; save(); toast('Copied as ' + c.number + '. Add the new customer.'); go('#edit/' + c.id); });
    $('[data-del]').addEventListener('click', function () { if (!confirm('Delete ' + d.number + '? It will be removed from all your devices.')) return; editing = null; if (sync) sync.remove(d.id); db.docs = db.docs.filter(function (x) { return x.id !== d.id; }); save(); go('#'); });
    refresh();
  }
  function field(id, label, path, val, type, ac, req, ph) {
    var t = type === 'decimal' ? 'text" inputmode="decimal' : type;
    return '<div class="b-field"><label for="' + id + '">' + label + (req ? '' : '') + '</label><input id="' + id + '" type="' + t + '" data-f="' + path + '" value="' + esc(val) + '"' + (ac ? ' autocomplete="' + ac + '"' : '') + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '></div>';
  }

  /* ---------------- review & send */
  function summaryText(d) {
    var s = db.settings, t = totals(d), isQ = d.type === 'quote';
    var first = (d.client.name || '').split(' ')[0];
    return 'Hi ' + (first || 'there') + ', here is your ' + (isQ ? 'quote ' : 'invoice ') + d.number + (d.project ? ' for ' + d.project : '') + ' from ' + s.brand + '.\n' +
      (isQ ? 'Total: ' + money(t.total) + (t.deposit ? ' (deposit to start: ' + money(t.deposit) + ')' : '') + '\nValid until ' + fmtDate(d.validUntil) + '.'
        : 'Balance due: ' + money(t.balance) + (d.due ? ' by ' + fmtDate(d.due) : '') + '.' + (s.payment ? '\n' + s.payment : '')) +
      '\nQuestions? Call or text ' + s.phone + '.\nThank you,\n' + (CFG.owner || s.brand);
  }
  function renderSend(d) {
    var isQ = d.type === 'quote', t = totals(d), s = db.settings;
    setTitle('Send ' + d.number, true);
    var canFiles = !!(navigator.canShare && window.File && (function () { try { return navigator.canShare({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }); } catch (e) { return false; } })());
    view.innerHTML =
      '<div class="b-paper">' + docHTML(d) + '</div>' +
      '<section class="b-card"><h2>Send it</h2>' +
      '<button type="button" class="b-btn b-btn--primary b-btn--full b-btn--big" data-share>' + (canFiles ? 'Send PDF (text, WhatsApp, email…)' : 'Download PDF') + '</button>' +
      '<div class="b-actions b-actions--2">' +
      (d.client.phone ? '<a class="b-btn b-btn--ghost" href="sms:' + esc(d.client.phone.replace(/[^0-9+]/g, '')) + '?&body=' + encodeURIComponent(summaryText(d)) + '">Text a summary</a>' : '') +
      (d.client.email ? '<a class="b-btn b-btn--ghost" href="mailto:' + esc(d.client.email) + '?subject=' + encodeURIComponent((isQ ? 'Quote ' : 'Invoice ') + d.number + ' from ' + s.brand) + '&body=' + encodeURIComponent(summaryText(d)) + '">Email a summary</a>' : '') +
      (canFiles ? '<button type="button" class="b-btn b-btn--ghost" data-download>Download PDF</button>' : '') +
      '</div><p class="b-muted">' + (canFiles ? 'Send PDF opens your phone\'s share menu. Pick Messages, WhatsApp or Mail and choose the customer.' : 'Save the PDF, then attach it in a text or email.') + ' The summary buttons send the totals as text, without the PDF.</p>' +
      '<label class="b-check"><input type="checkbox" data-mark ' + (d.status !== 'Draft' ? 'checked' : '') + '> Mark as sent</label></section>' +
      '<div class="b-bar"><a class="b-btn b-btn--ghost" href="#edit/' + d.id + '">Edit</a><div class="b-bar__total"><span>' + (isQ ? 'Total' : 'Balance due') + '</span><strong>' + money(isQ ? t.total : t.balance) + '</strong></div></div>';
    function markSent() { if (d.status === 'Draft') { d.status = 'Sent'; save(); var m = $('[data-mark]'); if (m) m.checked = true; } }
    $('[data-mark]').addEventListener('change', function (e) { d.status = e.target.checked ? (d.status === 'Draft' ? 'Sent' : d.status) : 'Draft'; save(); });
    $('[data-share]').addEventListener('click', function () {
      var btn = this; btn.disabled = true; btn.textContent = 'Making the PDF…';
      makePDF(d).then(function (bytes) {
        var name = (isQ ? 'Quote ' : 'Invoice ') + d.number + ' - ' + s.brand + '.pdf';
        var file = new File([bytes], name, { type: 'application/pdf' });
        if (canFiles) {
          return navigator.share({ files: [file], title: name, text: summaryText(d) }).then(markSent).catch(function (e) { if (e && e.name !== 'AbortError') { toast('Sharing failed. Downloading instead.'); download(file); } });
        }
        download(file); markSent();
      }).catch(function (e) { console.error(e); toast('Could not make the PDF. Try again.'); })
        .then(function () { btn.disabled = false; btn.textContent = canFiles ? 'Send PDF (text, WhatsApp, email…)' : 'Download PDF'; });
    });
    var dl = $('[data-download]'); if (dl) dl.addEventListener('click', function () { makePDF(d).then(function (bytes) { download(new File([bytes], (isQ ? 'Quote ' : 'Invoice ') + d.number + '.pdf', { type: 'application/pdf' })); }); });
    $$('a[href^="sms:"],a[href^="mailto:"]').forEach(function (a) { a.addEventListener('click', markSent); });
  }
  function download(file) {
    var url = URL.createObjectURL(file), a = document.createElement('a');
    a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function docHTML(d) {
    var s = db.settings, t = totals(d), isQ = d.type === 'quote';
    var rows = d.items.filter(function (i) { return i.desc.trim() || num(i.price); }).map(function (i) {
      return '<tr><td>' + esc(i.desc).replace(/\n/g, '<br>') + '</td><td class="r">' + esc(i.qty) + ' ' + esc(i.unit) + '</td><td class="r">' + money(num(i.price)) + '</td><td class="r">' + money(num(i.qty) * num(i.price)) + '</td></tr>';
    }).join('');
    return '<div class="doc"><div class="doc__head"><img src="' + CFG.logo + '" alt="' + esc(s.brand) + '"><div class="doc__title"><strong>' + (isQ ? 'QUOTE' : 'INVOICE') + '</strong><span>' + esc(d.number) + '</span></div></div>' +
      '<div class="doc__meta"><div><b>From</b>' + esc(s.brand) + (s.legal ? '<br>' + esc(s.legal) : '') + '<br>' + esc(s.city) + '<br>' + esc(s.phone) + '<br>' + esc(s.email) + '<br>' + esc(s.website) + '</div>' +
      '<div><b>' + (isQ ? 'Prepared for' : 'Bill to') + '</b>' + esc(d.client.name) + (d.client.address ? '<br>' + esc(d.client.address).replace(/\n/g, '<br>') : '') + (d.client.phone ? '<br>' + esc(d.client.phone) : '') + (d.client.email ? '<br>' + esc(d.client.email) : '') + '</div>' +
      '<div><b>Date</b>' + fmtDate(d.date) + '<br><b>' + (isQ ? 'Valid until' : 'Due') + '</b>' + fmtDate(isQ ? d.validUntil : d.due) + (d.project ? '<br><b>Project</b>' + esc(d.project) : '') + '</div></div>' +
      '<table><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Amount</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<dl class="doc__tot"><div><dt>Subtotal</dt><dd>' + money(t.sub) + '</dd></div>' + (t.disc ? '<div><dt>Discount</dt><dd>-' + money(t.disc) + '</dd></div>' : '') +
      (num(d.taxRate) ? '<div><dt>Sales tax (' + num(d.taxRate) + '%)</dt><dd>' + money(t.tax) + '</dd></div>' : '') +
      '<div class="big"><dt>Total</dt><dd>' + money(t.total) + '</dd></div>' +
      (isQ && t.deposit ? '<div><dt>Deposit to start</dt><dd>' + money(t.deposit) + '</dd></div>' : '') +
      (!isQ && t.paid ? '<div><dt>Paid</dt><dd>-' + money(t.paid) + '</dd></div><div class="big"><dt>Balance due</dt><dd>' + money(t.balance) + '</dd></div>' : '') + '</dl>' +
      (d.notes ? '<p class="doc__notes">' + esc(d.notes).replace(/\n/g, '<br>') + '</p>' : '') +
      (!isQ && s.payment ? '<p class="doc__notes"><b>How to pay:</b> ' + esc(s.payment) + '</p>' : '') +
      (isQ ? '<p class="doc__sign">Accepted by: ______________________ &nbsp; Date: __________</p>' : '') + '</div>';
  }

  /* ---------------- PDF (pdf-lib, US Letter) */
  var logoBytes = null;
  function getLogo() { if (logoBytes) return Promise.resolve(logoBytes); return fetch(CFG.logoPng).then(function (r) { return r.arrayBuffer(); }).then(function (b) { logoBytes = b; return b; }); }
  function makePDF(d) {
    var L = window.PDFLib, s = db.settings, t = totals(d), isQ = d.type === 'quote';
    var GREEN = L.rgb(14 / 255, 75 / 255, 47 / 255), INK = L.rgb(0.07, 0.13, 0.1), MUTED = L.rgb(0.3, 0.36, 0.33), LINE = L.rgb(0.85, 0.89, 0.86), SAGE = L.rgb(0.93, 0.95, 0.93);
    return Promise.all([L.PDFDocument.create(), getLogo()]).then(function (r) {
      var pdf = r[0];
      return Promise.all([pdf.embedFont(L.StandardFonts.Helvetica), pdf.embedFont(L.StandardFonts.HelveticaBold), pdf.embedPng(r[1])]).then(function (f) {
        var F = f[0], FB = f[1], logo = f[2];
        var W = 612, H = 792, M = 48, page, y;
        var clean = function (str) { return String(str == null ? '' : str).split('').map(function (c) { try { F.encodeText(c); return c; } catch (e) { return c === '’' || c === '‘' ? "'" : '?'; } }).join(''); };
        var text = function (str, x, yy, size, font, color, opts) { page.drawText(clean(str), Object.assign({ x: x, y: yy, size: size, font: font || F, color: color || INK }, opts || {})); };
        var width = function (str, size, font) { return (font || F).widthOfTextAtSize(clean(str), size); };
        var wrap = function (str, size, maxW, font) {
          var out = []; String(str || '').split('\n').forEach(function (para) {
            var line = ''; para.split(/\s+/).forEach(function (w) { var test = line ? line + ' ' + w : w; if (width(test, size, font) > maxW && line) { out.push(line); line = w; } else line = test; });
            out.push(line);
          }); return out;
        };
        function newPage() { page = pdf.addPage([W, H]); y = H - M; }
        function footer() {
          pdf.getPages().forEach(function (p, i, all) {
            p.drawLine({ start: { x: M, y: 40 }, end: { x: W - M, y: 40 }, thickness: 0.5, color: LINE });
            p.drawText(clean(s.brand + '  ·  ' + s.phone + '  ·  ' + s.website), { x: M, y: 26, size: 8, font: F, color: MUTED });
            var pg = 'Page ' + (i + 1) + ' of ' + all.length; p.drawText(pg, { x: W - M - F.widthOfTextAtSize(pg, 8), y: 26, size: 8, font: F, color: MUTED });
          });
        }
        function need(h) { if (y - h < 60) { newPage(); tableHead(); } }
        var cols = [M, W - M - 250, W - M - 150, W - M - 70];
        function tableHead() {
          page.drawRectangle({ x: M, y: y - 20, width: W - 2 * M, height: 20, color: GREEN });
          text('DESCRIPTION', M + 8, y - 14, 8, FB, L.rgb(1, 1, 1)); text('QTY', cols[1] + 8, y - 14, 8, FB, L.rgb(1, 1, 1));
          var rt = function (str, right) { text(str, right - width(str, 8, FB), y - 14, 8, FB, L.rgb(1, 1, 1)); };
          rt('PRICE', cols[3] - 8); rt('AMOUNT', W - M - 8); y -= 36;
        }
        newPage();
        var lw = 190, lh = lw * logo.height / logo.width;
        page.drawImage(logo, { x: M, y: y - lh, width: lw, height: lh });
        var title = isQ ? 'QUOTE' : 'INVOICE';
        text(title, W - M - width(title, 24, FB), y - 22, 24, FB, GREEN);
        text(d.number, W - M - width(d.number, 11, F), y - 40, 11, F, MUTED);
        y -= Math.max(lh, 48) + 22;
        page.drawLine({ start: { x: M, y: y }, end: { x: W - M, y: y }, thickness: 1, color: LINE }); y -= 18;
        var colW = (W - 2 * M) / 3, top = y;
        function block(x, head, lines) { var yy = top; text(head.toUpperCase(), x, yy, 8, FB, GREEN); yy -= 14; lines.filter(Boolean).forEach(function (ln) { wrap(ln, 9.5, colW - 12).forEach(function (w) { text(w, x, yy, 9.5); yy -= 13; }); }); return yy; }
        var y1 = block(M, 'From', [s.brand, s.legal, s.city, s.phone, s.email, s.website]);
        var y2 = block(M + colW, isQ ? 'Prepared for' : 'Bill to', [d.client.name, d.client.address, d.client.phone, d.client.email]);
        var y3 = block(M + 2 * colW, 'Details', ['Date: ' + fmtDate(d.date), (isQ ? 'Valid until: ' + fmtDate(d.validUntil) : 'Due: ' + fmtDate(d.due)), d.project ? 'Project: ' + d.project : '']);
        y = Math.min(y1, y2, y3) - 14;
        tableHead();
        d.items.filter(function (i) { return i.desc.trim() || num(i.price); }).forEach(function (i, n) {
          var lines = wrap(i.desc, 9.5, cols[1] - M - 16); var h = lines.length * 13 + 10;
          need(h);
          if (n % 2 === 1) page.drawRectangle({ x: M, y: y - h + 9, width: W - 2 * M, height: h, color: SAGE });
          lines.forEach(function (ln, k) { text(ln, M + 8, y - k * 13, 9.5); });
          text(String(i.qty) + ' ' + i.unit, cols[1] + 8, y, 9.5, F, MUTED);
          var p = money(num(i.price)), a = money(num(i.qty) * num(i.price));
          text(p, cols[3] - 8 - width(p, 9.5), y, 9.5, F, MUTED); text(a, W - M - 8 - width(a, 9.5, FB), y, 9.5, FB);
          y -= h;
        });
        y -= 6; need(120);
        var rows = [['Subtotal', money(t.sub)]];
        if (t.disc) rows.push(['Discount', '-' + money(t.disc)]);
        if (num(d.taxRate)) rows.push(['Sales tax (' + num(d.taxRate) + '%)', money(t.tax)]);
        rows.push(['TOTAL', money(t.total), 1]);
        if (isQ && t.deposit) rows.push(['Deposit to start', money(t.deposit)]);
        if (!isQ && t.paid) { rows.push(['Paid', '-' + money(t.paid)]); rows.push(['BALANCE DUE', money(t.balance), 1]); }
        rows.forEach(function (r) {
          var big = r[2], sz = big ? 12 : 10, font = big ? FB : F;
          if (big) { page.drawRectangle({ x: W - M - 230, y: y - 7, width: 230, height: 22, color: GREEN }); }
          text(r[0], W - M - 222, y, sz, font, big ? L.rgb(1, 1, 1) : MUTED);
          text(r[1], W - M - 8 - width(r[1], sz, font), y, sz, font, big ? L.rgb(1, 1, 1) : INK);
          y -= big ? 26 : 18;
        });
        y -= 10;
        function para(head, body) { if (!body) return; var lines = wrap(body, 9.5, W - 2 * M); need(16 + lines.length * 13); text(head.toUpperCase(), M, y, 8, FB, GREEN); y -= 14; lines.forEach(function (ln) { need(13); text(ln, M, y, 9.5, F, INK); y -= 13; }); y -= 10; }
        para('Notes', d.notes);
        if (!isQ) para('How to pay', s.payment);
        if (isQ) { need(50); y -= 16; page.drawLine({ start: { x: M, y: y }, end: { x: M + 230, y: y }, thickness: 0.8, color: MUTED }); page.drawLine({ start: { x: M + 280, y: y }, end: { x: M + 400, y: y }, thickness: 0.8, color: MUTED }); text('Customer signature (accepts this quote)', M, y - 12, 8, F, MUTED); text('Date', M + 280, y - 12, 8, F, MUTED); }
        footer();
        pdf.setTitle(title + ' ' + d.number); pdf.setAuthor(s.brand); pdf.setCreator(s.brand);
        return pdf.save();
      });
    });
  }

  /* ---------------- settings */
  function renderSettings() {
    var s = db.settings;
    setTitle('Settings', true);
    var f = function (id, label, key, type, hint) { return '<div class="b-field"><label for="' + id + '">' + label + '</label>' + (type === 'area' ? '<textarea id="' + id + '" rows="3" data-s="' + key + '">' + esc(s[key]) + '</textarea>' : '<input id="' + id + '" ' + (type === 'num' ? 'inputmode="decimal"' : 'type="text"') + ' data-s="' + key + '" value="' + esc(s[key]) + '">') + (hint ? '<p class="b-hint">' + hint + '</p>' : '') + '</div>'; };
    view.innerHTML = '<form class="b-form" data-settings>' +
      '<section class="b-card"><h2>Your business</h2>' + f('sb', 'Business name', 'brand') + f('sl', 'Legal name', 'legal') + f('sp', 'Phone', 'phone') + f('se', 'Email', 'email') + f('sw', 'Website', 'website') + f('sc', 'City', 'city') + '</section>' +
      '<section class="b-card"><h2>Defaults</h2><div class="b-row">' + f('st', 'Sales tax (%)', 'taxRate', 'num') + f('sv', 'Quotes valid (days)', 'validDays', 'num') + '</div>' +
      f('sd', 'Invoice due in (days, 0 = on receipt)', 'dueDays', 'num') +
      f('spay', 'How customers pay you', 'payment', 'area', 'Shown on invoices, e.g. "Check payable to Diamalaye Construction LLC, or Zelle to …". Leave empty to skip.') +
      f('sq', 'Default note on quotes', 'terms', 'area') + f('si', 'Default note on invoices', 'invoiceTerms', 'area') +
      '<div class="b-row">' + f('nq', 'Next quote number', 'nextQ', 'num') + f('ni', 'Next invoice number', 'nextI', 'num') + '</div></section>' +
      '<section class="b-card"><h2>Backup</h2><p class="b-muted">Quotes and invoices sync to every device where you are signed in. You can still save a backup file now and then.</p>' +
      '<div class="b-actions b-actions--2"><button type="button" class="b-btn b-btn--ghost" data-export>Save backup</button><label class="b-btn b-btn--ghost">Restore backup<input type="file" accept="application/json,.json" class="sr-only" data-import></label></div></section>' +
      '<section class="b-card"><h2>Sync</h2><p class="b-muted">' + (sync && sync.online ? 'Signed in. Changes appear on your phone and computer.' : 'Not syncing. Sign in to see your quotes on every device.') + '</p>' +
      '<div class="b-actions b-actions--2"><a class="b-btn b-btn--ghost" href="../books/">Open Books (pay, expenses, 1099)</a>' + (sync ? '<button type="button" class="b-btn b-btn--ghost" data-signout>' + (sync.online ? 'Sign out' : 'Sign in') + '</button>' : '') + '</div></section></form>';
    var so = $('[data-signout]'); if (so) so.addEventListener('click', function () { sync.signOut(); });
    $('[data-settings]').addEventListener('input', function (e) { var k = e.target.getAttribute('data-s'); if (!k) return; var numKeys = ['taxRate', 'validDays', 'dueDays', 'nextQ', 'nextI']; s[k] = numKeys.indexOf(k) > -1 ? num(e.target.value) : e.target.value; save(); });
    $('[data-export]').addEventListener('click', function () { download(new File([JSON.stringify(db, null, 2)], 'diamalaye-quotes-backup-' + todayISO() + '.json', { type: 'application/json' })); });
    $('[data-import]').addEventListener('change', function (e) {
      var file = e.target.files[0]; if (!file) return;
      file.text().then(function (txt) { var d = JSON.parse(txt); if (!d || !Array.isArray(d.docs)) throw new Error('bad'); if (!confirm('Add this backup (' + d.docs.length + ' documents) to your quotes and invoices?')) return; d.docs.forEach(function (x) { x.updated = new Date().toISOString(); }); db = window.DHRSync ? window.DHRSync.merge(db, d, ['docs'], ['nextQ', 'nextI']) : d; db.settings = Object.assign({}, DEFAULTS, d.settings || {}); save(); toast('Backup restored'); go('#'); })
        .catch(function () { toast('That file is not a Diamalaye backup.'); });
    });
  }

  $('[data-back]').addEventListener('click', function () { var h = location.hash; if (h.indexOf('#send/') === 0) go('#edit/' + h.split('/')[1]); else go('#'); });
  route();
})();
