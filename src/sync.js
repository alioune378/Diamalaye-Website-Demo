/* Diamalaye owner sync: keeps the quotes/invoices and books data the same on every device.
   Data is cached on the device first (works offline), then sent to the site's /api with a signed login.
   Records are merged by id: the newest "updated" wins, deletions are kept as tombstones. */
(function () {
  'use strict';
  var TOKEN = 'dhr.token';
  var API = (window.DHR_API || '/api');

  function token() { try { return localStorage.getItem(TOKEN) || ''; } catch (e) { return ''; } }
  function setToken(t) { try { if (t) localStorage.setItem(TOKEN, t); else localStorage.removeItem(TOKEN); } catch (e) { /* private mode */ } }
  function req(method, path, body, type) {
    var h = { authorization: 'Bearer ' + token() };
    if (body !== undefined) h['content-type'] = type || 'application/json';
    return fetch(API + path, { method: method, headers: h, body: body === undefined ? undefined : (type ? body : JSON.stringify(body)), cache: 'no-store' });
  }

  /* ---------- merge helpers */
  function stamp(r) { return r && (r.updated || r.created) || ''; }
  function mergeList(a, b, deleted) {
    var by = {};
    (a || []).concat(b || []).forEach(function (r) {
      if (!r || !r.id) return;
      var cur = by[r.id];
      if (!cur || stamp(r) > stamp(cur)) by[r.id] = r;
    });
    return Object.keys(by).map(function (k) { return by[k]; }).filter(function (r) { return !deleted[r.id] || stamp(r) > deleted[r.id]; });
  }
  function mergeDeleted(a, b) {
    var out = {}; [a || {}, b || {}].forEach(function (d) { Object.keys(d).forEach(function (k) { if (!out[k] || d[k] > out[k]) out[k] = d[k]; }); });
    // forget tombstones older than a year
    var cut = new Date(Date.now() - 365 * 864e5).toISOString();
    Object.keys(out).forEach(function (k) { if (out[k] < cut) delete out[k]; });
    return out;
  }
  // lists: names of record arrays; maxKeys: settings numbers that must only go up (invoice counters)
  function merge(local, remote, lists, maxKeys) {
    if (!remote) return local;
    if (!local) return remote;
    var out = {};
    out.deleted = mergeDeleted(local.deleted, remote.deleted);
    lists.forEach(function (k) { out[k] = mergeList(local[k], remote[k], out.deleted); });
    var ls = local.settings || {}, rs = remote.settings || {};
    out.settings = Object.assign({}, (ls._u || '') >= (rs._u || '') ? rs : ls, (ls._u || '') >= (rs._u || '') ? ls : rs);
    (maxKeys || []).forEach(function (k) { out.settings[k] = Math.max(+ls[k] || 0, +rs[k] || 0) || ls[k] || rs[k]; });
    Object.keys(local).concat(Object.keys(remote)).forEach(function (k) { if (!(k in out)) out[k] = k in local ? local[k] : remote[k]; });
    return out;
  }

  /* ---------- status pill + sign-in screen */
  var pill;
  function status(state, text) {
    if (!pill) {
      pill = document.createElement('div'); pill.className = 'sync-pill'; pill.setAttribute('role', 'status'); pill.setAttribute('aria-live', 'polite');
      var top = document.querySelector('.b-top'); (top || document.body).appendChild(pill);
    }
    pill.setAttribute('data-state', state); pill.textContent = text;
  }
  function signIn(onDone) {
    var wrap = document.createElement('div');
    wrap.className = 'sync-login';
    wrap.innerHTML = '<form class="sync-login__box"><img src="' + (window.DHR_SHIELD || '') + '" alt="" width="54" height="64">' +
      '<h2>Sign in</h2><p>Use the owner password. You stay signed in on this device.</p>' +
      '<label for="sync-pw">Password</label><input id="sync-pw" type="password" autocomplete="current-password" required>' +
      '<p class="sync-login__err" role="alert"></p><button class="b-btn b-btn--primary b-btn--full b-btn--big" type="submit">Sign in</button>' +
      '<button type="button" class="b-link" data-local>Use without syncing (this device only)</button></form>';
    document.body.appendChild(wrap);
    var input = wrap.querySelector('input'), err = wrap.querySelector('.sync-login__err'), btn = wrap.querySelector('[type=submit]');
    setTimeout(function () { input.focus(); }, 50);
    wrap.querySelector('[data-local]').addEventListener('click', function () { wrap.remove(); onDone(false); });
    wrap.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault(); err.textContent = ''; btn.disabled = true; btn.textContent = 'Signing in…';
      fetch(API + '/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: input.value }) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (x) {
          if (!x.ok) throw new Error(x.j && x.j.error || 'Could not sign in.');
          setToken(x.j.token); wrap.remove(); onDone(true);
        })
        .catch(function (ex) { err.textContent = ex.message === 'Failed to fetch' ? 'No internet connection. Try again.' : ex.message; btn.disabled = false; btn.textContent = 'Sign in'; });
    });
  }

  /* ---------- the sync engine, one per app */
  function create(app, opts) {
    // opts: { key, lists, maxKeys, get(), set(data), onRemote() }
    var verKey = opts.key + '.ver', version = +(localStorage.getItem(verKey) || 0);
    var timer = null, busy = false, again = false, enabled = false, lastSettings = '';

    function cache() {
      var d = opts.get();
      var s = JSON.stringify(d.settings || {}).replace(/"_u":"[^"]*",?/, '');
      if (lastSettings && s !== lastSettings) { d.settings._u = new Date().toISOString(); }
      lastSettings = JSON.stringify(d.settings || {}).replace(/"_u":"[^"]*",?/, '');
      try { localStorage.setItem(opts.key, JSON.stringify(d)); return true; } catch (e) { return false; }
    }
    function push() {
      if (!enabled) return;
      if (busy) { again = true; return; }
      busy = true; status('saving', 'Saving…');
      req('PUT', '/data/' + app, { base: version, data: opts.get() }).then(function (r) {
        if (r.status === 401) { enabled = false; setToken(''); status('off', 'Signed out'); signIn(start); return; }
        if (r.status === 409) return r.json().then(function (cur) { // someone else saved first: merge, then try again
          opts.set(merge(opts.get(), cur.data, opts.lists, opts.maxKeys)); version = cur.version; localStorage.setItem(verKey, version); cache(); again = true; opts.onRemote && opts.onRemote();
        });
        if (!r.ok) throw new Error('save ' + r.status);
        return r.json().then(function (j) { version = j.version; localStorage.setItem(verKey, version); status('ok', 'Saved'); });
      }).catch(function () { status('offline', 'Offline: will sync'); })
        .then(function () { busy = false; if (again) { again = false; setTimeout(push, 300); } });
    }
    function pull(quiet) {
      if (!enabled || busy) return Promise.resolve();
      if (!quiet) status('saving', 'Syncing…');
      return req('GET', '/data/' + app).then(function (r) {
        if (r.status === 401) { enabled = false; setToken(''); status('off', 'Signed out'); signIn(start); return; }
        if (r.status === 404 || r.status === 503) { enabled = false; status('off', 'This device only'); return; }
        if (!r.ok) throw new Error('load ' + r.status);
        return r.json().then(function (cur) {
          if (cur.version === version && cur.data) { status('ok', 'Saved'); return; }
          var before = JSON.stringify(opts.get());
          var merged = merge(opts.get(), cur.data, opts.lists, opts.maxKeys);
          opts.set(merged); version = cur.version; localStorage.setItem(verKey, version); cache();
          if (JSON.stringify(merged) !== before) opts.onRemote && opts.onRemote();
          if (!cur.data || JSON.stringify(merged) !== JSON.stringify(cur.data)) push(); else status('ok', 'Saved');
        });
      }).catch(function () { status('offline', 'Offline: will sync'); });
    }
    function start(signed) {
      if (signed === false) { enabled = false; status('off', 'This device only'); return; }
      enabled = true; pull();
    }
    lastSettings = JSON.stringify(opts.get().settings || {}).replace(/"_u":"[^"]*",?/, '');
    if (location.protocol === 'file:') status('off', 'This device only');
    else if (token()) start(true);
    else signIn(start);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) pull(true); });
    window.addEventListener('online', function () { pull(true); });
    setInterval(function () { if (!document.hidden) pull(true); }, 60000);

    return {
      save: function () { var ok = cache(); if (enabled) { clearTimeout(timer); timer = setTimeout(push, 800); } return ok; },
      remove: function (id) { var d = opts.get(); d.deleted = d.deleted || {}; d.deleted[id] = new Date().toISOString(); },
      signOut: function () { setToken(''); enabled = false; status('off', 'Signed out'); signIn(start); },
      uploadPhoto: function (id, blob) { return req('PUT', '/file/' + id, blob, blob.type || 'image/jpeg').then(function (r) { if (!r.ok) throw new Error('upload ' + r.status); }); },
      photoURL: function (id) { return req('GET', '/file/' + id).then(function (r) { if (!r.ok) throw new Error('photo ' + r.status); return r.blob(); }).then(function (b) { return URL.createObjectURL(b); }); },
      readOther: function (other) { return req('GET', '/data/' + other).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { return j && j.data; }).catch(function () { return null; }); },
      get online() { return enabled; }
    };
  }

  window.DHRSync = { create: create, merge: merge };
})();
