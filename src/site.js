/* Diamalaye Home Remodeling: site behaviour (no dependencies). */
(function () {
  'use strict';
  var CFG = window.DHR || {};
  var LEADS_KEY = 'dhr.leads.v1';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  window.DHRStore = store;

  /* ---------------- analytics (consent-aware, no personal data) */
  var CONSENT_KEY = 'dhr.analytics-consent';
  function loadGA() {
    if (!CFG.ga4 || window.gtag) return;
    var s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(CFG.ga4);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', CFG.ga4, { anonymize_ip: true });
  }
  function track(name, params) {
    if (window.gtag && store.get(CONSENT_KEY) === 'yes') window.gtag('event', name, params || {});
  }
  window.DHRTrack = track;
  function initConsent() {
    var box = $('[data-consent]');
    if (!box || !CFG.ga4) return;
    var c = store.get(CONSENT_KEY);
    if (c === 'yes') { loadGA(); return; }
    if (c === 'no') return;
    box.hidden = false;
    $('[data-consent-yes]', box).addEventListener('click', function () { store.set(CONSENT_KEY, 'yes'); box.hidden = true; loadGA(); });
    $('[data-consent-no]', box).addEventListener('click', function () { store.set(CONSENT_KEY, 'no'); box.hidden = true; });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-track]');
    if (a) track(a.getAttribute('data-track'), { location: a.getAttribute('data-where') || '' });
  });

  /* ---------------- header + mobile nav */
  function initNav() {
    var header = $('[data-header]'), toggle = $('[data-nav-toggle]'), menu = $('[data-nav-menu]');
    if (header) {
      var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
      window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    }
    if (!toggle || !menu) return;
    function close(focus) {
      toggle.setAttribute('aria-expanded', 'false'); menu.classList.remove('is-open'); document.body.style.overflow = '';
      if (focus) toggle.focus();
    }
    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-expanded') === 'true';
      if (!open && header) document.documentElement.style.setProperty('--hdr', Math.round(header.getBoundingClientRect().bottom) + 'px');
      toggle.setAttribute('aria-expanded', String(!open)); menu.classList.toggle('is-open', !open);
      document.body.style.overflow = open ? '' : 'hidden';
      if (!open) { var first = $('a', menu); if (first) first.focus(); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('is-open')) close(true); });
    window.addEventListener('resize', function () { if (window.innerWidth > 1080) close(false); });
  }

  /* ---------------- mobile action bar: hide over the footer */
  function initMobileBar() {
    var bar = $('[data-mobile-bar]'), foot = $('.site-footer__body');
    if (!bar || !foot || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (en) { bar.classList.toggle('is-hidden', en[0].isIntersecting); }, { threshold: 0.15 }).observe(foot);
  }

  /* ---------------- lightbox */
  function initLightbox() {
    var dlg = $('[data-lightbox-dialog]');
    if (!dlg || typeof dlg.showModal !== 'function') return;
    var img = $('[data-lb-img]', dlg), cap = $('[data-lb-cap]', dlg), items = [], idx = 0, opener = null;
    function show(i) {
      idx = (i + items.length) % items.length;
      var a = items[idx];
      img.src = a.getAttribute('href'); img.alt = a.getAttribute('data-caption') || '';
      cap.textContent = (a.getAttribute('data-caption') || '') + (items.length > 1 ? '  (' + (idx + 1) + ' of ' + items.length + ')' : '');
      $('[data-lb-prev]', dlg).hidden = $('[data-lb-next]', dlg).hidden = items.length < 2;
    }
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-lightbox]');
      if (!a || e.metaKey || e.ctrlKey) return;
      e.preventDefault(); opener = a;
      items = $$('a[data-lightbox="' + a.getAttribute('data-lightbox') + '"]');
      show(items.indexOf(a)); dlg.showModal();
    });
    $('[data-lb-close]', dlg).addEventListener('click', function () { dlg.close(); });
    $('[data-lb-prev]', dlg).addEventListener('click', function () { show(idx - 1); });
    $('[data-lb-next]', dlg).addEventListener('click', function () { show(idx + 1); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.tagName === 'FIGURE') dlg.close(); });
    dlg.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') show(idx - 1);
      if (e.key === 'ArrowRight') show(idx + 1);
    });
    dlg.addEventListener('close', function () { img.removeAttribute('src'); if (opener) opener.focus(); });
  }

  /* ---------------- video lightbox: files load only when opened, playback stops on close */
  function initVideo() {
    var dlg = $('[data-vbox]');
    if (!dlg) return;
    var v = $('[data-vbox-video]', dlg), opener = null;
    var canDialog = typeof dlg.showModal === 'function';
    function open(b) {
      var src = b.getAttribute('data-video');
      if (!canDialog) { window.location.href = src; return; }
      opener = b;
      $('[data-vbox-title]', dlg).textContent = b.getAttribute('data-title') || '';
      $('[data-vbox-desc]', dlg).textContent = (b.getAttribute('data-desc') || '') + ' · No sound';
      v.setAttribute('width', b.getAttribute('data-w')); v.setAttribute('height', b.getAttribute('data-h'));
      v.removeAttribute('poster');
      v.src = src; v.muted = true;
      dlg.showModal(); document.body.style.overflow = 'hidden';
      var p = v.play(); if (p && p.catch) p.catch(function () {}); // started by the visitor's tap
      track('video_play', { video: src.split('/').pop().split('?')[0] });
    }
    function stop() { try { v.pause(); } catch (e) {} v.removeAttribute('src'); v.load(); }
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-video]');
      if (b) { e.preventDefault(); open(b); return; }
      if (e.target.closest && e.target.closest('[data-play-featured]')) { var f = $('.vcard--featured [data-video]'); if (f) open(f); }
    });
    $('[data-vbox-close]', dlg).addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.classList.contains('vbox__inner')) dlg.close(); });
    dlg.addEventListener('close', function () { stop(); document.body.style.overflow = ''; if (opener) opener.focus(); });
  }

  /* ---------------- estimate form */
  var MAX_FILES = 5, MAX_TOTAL = 8 * 1024 * 1024, COOLDOWN_MS = 60 * 1000;
  var OK_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

  function initZipCheck() {
    document.querySelectorAll('[data-zipcheck]').forEach(function (form) {
      var zips = (form.getAttribute('data-zips') || '').split(',');
      var input = form.querySelector('input'), out = form.querySelector('.zipcheck__out');
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var z = (input.value || '').replace(/\D/g, '').slice(0, 5);
        var url = form.getAttribute('data-contact') + '?zip=' + encodeURIComponent(z);
        out.className = 'zipcheck__out';
        if (z.length !== 5) { out.textContent = 'Please enter a 5-digit ZIP code.'; out.classList.add('is-warn'); input.focus(); return; }
        out.textContent = '';
        var msg = document.createElement('span'), a = document.createElement('a');
        a.href = url;
        if (zips.indexOf(z) !== -1) {
          msg.textContent = 'Yes, ' + z + ' is in our usual service area. ';
          a.textContent = 'Request an estimate'; out.classList.add('is-yes');
        } else {
          msg.textContent = 'We may still be able to help in ' + z + '. ';
          a.textContent = 'Send your project and we will confirm'; out.classList.add('is-maybe');
        }
        out.appendChild(msg); out.appendChild(a);
        track('zip_check', { in_area: zips.indexOf(z) !== -1 });
      });
    });
    // Prefill the estimate form's location from ?zip=
    var f = document.getElementById('f-zip');
    if (f && !f.value) { var m = /[?&]zip=(\d{5})/.exec(location.search); if (m) f.value = m[1]; }
  }

  function initForm() {
    var form = $('[data-estimate-form]');
    if (!form) return;
    var steps = $$('[data-step]', form), cur = 0;
    var nav = $('.form-nav', form), prev = $('[data-prev]', form), next = $('[data-next]', form), submit = $('[data-submit]', form);
    var err = $('[data-form-error]', form), stepper = $$('[data-steps] li', form);
    var fileInput = $('#f-photos', form), fileList = $('[data-file-list]', form);

    var q = new URLSearchParams(location.search);
    if (q.get('service')) { var sel = $('#f-service', form); if ($('option[value="' + q.get('service') + '"]', sel)) sel.value = q.get('service'); }

    function go(i) {
      cur = i;
      steps.forEach(function (s, n) { s.classList.toggle('is-active', n === i); });
      stepper.forEach(function (li, n) { li.classList.toggle('is-current', n === i); li.classList.toggle('is-done', n < i); if (n === i) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
      prev.hidden = i === 0;
      nav.classList.toggle('is-last', i === steps.length - 1);
      hideErr();
    }
    function hideErr() { err.hidden = true; err.textContent = ''; }
    function showErr(msg) { err.textContent = msg; err.hidden = false; }
    function fieldError(input, msg) {
      var box = input.closest('.field') || input.parentNode;
      var id = (input.id || input.name) + '-err', old = document.getElementById(id);
      if (old) old.remove();
      if (!msg) { input.removeAttribute('aria-invalid'); return true; }
      input.setAttribute('aria-invalid', 'true');
      var p = document.createElement('p'); p.className = 'field-error'; p.id = id; p.textContent = msg;
      box.appendChild(p);
      var d = (input.getAttribute('aria-describedby') || '').split(' ').filter(function (x) { return x && x !== id; });
      d.push(id); input.setAttribute('aria-describedby', d.join(' '));
      return false;
    }
    function validateStep(i) {
      var ok = true, first = null;
      function check(el, msg) { var r = fieldError(el, msg); if (!r) { ok = false; first = first || el; } }
      if (i === 0) {
        var svc = form.service, desc = form.description, loc = form.location;
        check(svc, svc.value ? '' : 'Please choose the type of project.');
        var dl = desc.value.trim().length;
        check(desc, dl < 15 ? 'Please describe the project in a sentence or two (at least 15 characters).' : '');
        check(loc, loc.value.trim().length < 3 ? 'Please enter your ZIP code or city.' : '');
      }
      if (i === 1) {
        var f = validateFiles();
        check(fileInput, f);
      }
      if (i === 2) {
        var name = form.name, phone = form.phone, email = form.email;
        check(name, name.value.trim().length < 2 ? 'Please enter your name.' : '');
        var ph = phone.value.replace(/\D/g, ''), em = email.value.trim();
        var phOk = !ph || (ph.length >= 10 && ph.length <= 11), emOk = !em || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em);
        if (!ph && !em) { check(phone, 'Please give a phone number or an email address.'); fieldError(email, ''); }
        else { check(phone, phOk ? '' : 'Please enter a 10-digit phone number.'); check(email, emOk ? '' : 'Please enter a valid email address.'); }
        var pref = (form.querySelector('input[name="preferred_contact"]:checked') || {}).value;
        if (ok && pref === 'Email' && !em) check(email, 'You chose email as your preferred contact. Please add an email address.');
        if (ok && (pref === 'Phone call' || pref === 'Text message') && !ph) check(phone, 'You chose ' + pref.toLowerCase() + '. Please add a phone number.');
        var consent = form.consent;
        check(consent, consent.checked ? '' : 'Please agree to be contacted about this request.');
      }
      if (!ok) { showErr('Please fix the highlighted fields.'); if (first) first.focus(); }
      return ok;
    }
    function validateFiles() {
      var files = Array.prototype.slice.call(fileInput.files || []);
      fileList.innerHTML = '';
      files.forEach(function (f) { var li = document.createElement('li'); li.textContent = f.name + ' (' + Math.round(f.size / 1024) + ' KB)'; fileList.appendChild(li); });
      if (files.length > MAX_FILES) return 'Please choose up to ' + MAX_FILES + ' photos.';
      var total = files.reduce(function (s, f) { return s + f.size; }, 0);
      if (total > MAX_TOTAL) return 'Photos must be 8 MB or less in total.';
      for (var i = 0; i < files.length; i++) {
        var t = (files[i].type || '').toLowerCase(), n = files[i].name.toLowerCase();
        if (OK_TYPES.indexOf(t) < 0 && !/\.(jpe?g|png|webp|heic|heif)$/.test(n)) return files[i].name + ' is not a supported photo type.';
      }
      return '';
    }
    fileInput.addEventListener('change', function () { fieldError(fileInput, validateFiles()); });
    form.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid')) fieldError(e.target, ''); });

    document.documentElement.classList.add('js');
    go(0);
    next.addEventListener('click', function () { if (validateStep(cur)) { go(cur + 1); var l = $('legend', steps[cur]); if (l) { l.setAttribute('tabindex', '-1'); l.focus(); } } });
    prev.addEventListener('click', function () { go(cur - 1); });
    // Enter in a text input should advance, not submit early
    form.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.tagName === 'INPUT' && cur < steps.length - 1) { e.preventDefault(); next.click(); }
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      for (var i = 0; i < steps.length; i++) { if (!validateStep(i)) { go(i); validateStep(i); return; } }
      if (form.company_website && form.company_website.value) { return; } // honeypot: silently drop bots
      var last = store.get('dhr.last-submit', 0);
      if (Date.now() - last < COOLDOWN_MS) { showErr('A request was just sent from this browser. Please wait a minute before sending another, or call (614) 805-3345.'); return; }
      submit.disabled = true; submit.firstChild.textContent = 'Sending…';
      var done = function (ok, msg) {
        submit.disabled = false; submit.firstChild.textContent = 'Send request';
        if (!ok) { showErr(msg); return; }
        store.set('dhr.last-submit', Date.now());
        track('estimate_submit', { service: form.service.value, mode: CFG.formMode });
        form.hidden = true;
        var s = $('[data-form-success]');
        if (CFG.formMode === 'demo') {
          $('[data-success-h]', s).textContent = 'Saved in demo mode.';
          $('[data-success-p]', s).innerHTML = 'This preview did not send your request to anyone. It was saved only in this browser, so you can open it in the <a href="' + CFG.home + 'dashboard/' + (location.pathname.indexOf('index.html') > -1 ? 'index.html' : '') + '">owner dashboard demo</a>.';
        }
        s.hidden = false; s.focus();
        var note = $('.form-mode'); if (note) note.hidden = true;
      };
      if (CFG.formMode === 'netlify') {
        // Preview builds also keep a browser copy so the demo dashboard can show the request.
        submitNetlify(form, function (ok, msg) { if (ok && CFG.mirror) saveLocal(form, 'Website estimate form (delivered via Netlify Forms)', function () { done(true); }); else done(ok, msg); });
      } else submitDemo(form, done);
    });
  }

  function submitNetlify(form, done) {
    var fd = new FormData(form);
    fetch(form.getAttribute('action').split('?')[0] || '/', { method: 'POST', body: fd })
      .then(function (r) { done(r.ok, 'We could not send your request (error ' + r.status + '). Please try again, or call (614) 805-3345.'); })
      .catch(function () { done(false, 'We could not reach the server. Check your connection and try again, or call (614) 805-3345.'); });
  }

  function thumb(file) {
    return new Promise(function (res) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return res(null);
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var s = Math.min(1, 320 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        res(c.toDataURL('image/jpeg', 0.7));
      };
      im.onerror = function () { res(null); }; im.src = url;
    });
  }
  function submitDemo(form, done) { saveLocal(form, 'Website estimate form', function (ok, msg) { if (ok) setTimeout(function () { done(true); }, 350); else done(false, msg); }); }
  function saveLocal(form, source, cb) {
    var files = Array.prototype.slice.call(form.photos.files || []);
    Promise.all(files.map(thumb)).then(function (thumbs) {
      var v = function (n) { return (form[n] && form[n].value || '').trim(); };
      var lead = {
        id: 'L' + Date.now().toString(36), created: new Date().toISOString(), source: source,
        synthetic: false, status: 'New', name: v('name'), phone: v('phone'), email: v('email'),
        preferred: (form.querySelector('input[name="preferred_contact"]:checked') || {}).value || '',
        location: v('location'), service: v('service'), description: v('description'), budget: v('budget'), timeframe: v('timeframe'),
        photos: thumbs.filter(Boolean), photoNames: files.map(function (f) { return f.name; }), notes: [], reminders: [], history: [{ at: new Date().toISOString(), text: CFG.formMode === 'demo' ? 'Request received (demo mode)' : 'Request delivered via Netlify Forms; browser copy kept for the demo dashboard' }]
      };
      var leads = store.get(LEADS_KEY, []);
      leads.unshift(lead);
      // Only claim success if the record was actually persisted
      if (!store.set(LEADS_KEY, leads) || !store.get(LEADS_KEY, []).some(function (l) { return l.id === lead.id; })) {
        lead.photos = []; leads[0] = lead;
        if (!store.set(LEADS_KEY, leads)) return cb(false, 'This browser could not save the request (storage is full or blocked). Nothing was sent.');
      }
      cb(true);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initNav(); initMobileBar(); initLightbox(); initVideo(); initZipCheck(); initForm(); initConsent();
    $$('[data-year]').forEach(function (y) { y.textContent = new Date().getFullYear(); });
  });
})();
