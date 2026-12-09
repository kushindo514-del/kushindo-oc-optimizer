// ==UserScript==
// @name         Kushindo TornStats Coverage Checker
// @namespace    https://github.com/kushindo514-del/kushindo-oc-optimizer
// @version      1.0.0
// @description  Compares the visible Torn faction roster with the TornStats faction roster.
// @author       Kushindo
// @match        https://www.torn.com/factions.php*
// @connect      www.tornstats.com
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  var KEY_KEY = 'koc_ts_coverage_api_key_v1';
  var CACHE_KEY = 'koc_ts_coverage_roster_v1';
  var CACHE_TTL = 24 * 60 * 60 * 1000;
  var PANEL_ID = 'koc-ts-coverage-panel';
  var LAUNCHER_ID = 'koc-ts-coverage-launcher';
  var state = { busy: false, result: null };

  function get(key, fallback) {
    try { var value = GM_getValue(key, fallback); return value === undefined ? fallback : value; }
    catch (e) { return fallback; }
  }
  function set(key, value) { try { GM_setValue(key, value); } catch (e) {} }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c];
    });
  }
  function apiKey() { return String(get(KEY_KEY, '') || '').trim(); }
  function extractId(href) {
    try {
      var url = new URL(href, location.origin);
      var id = url.searchParams.get('XID');
      return id && /^\d+$/.test(id) ? id : null;
    } catch (e) { return null; }
  }

  // Read the member links from the faction page itself. No Torn API request is made.
  function readFactionPage() {
    var links = Array.prototype.slice.call(document.querySelectorAll('a[href*="profiles.php?XID="]'));
    var members = {};
    links.forEach(function (link) {
      var id = extractId(link.href);
      var name = (link.textContent || '').replace(/\s+/g, ' ').trim();
      if (!id || !name || name.length > 40) return;
      if (/^(profile|view profile|message|attack)$/i.test(name)) return;
      // Prefer the most useful visible member-name link if the same ID appears more than once.
      if (!members[id] || name.length > members[id].name.length) members[id] = { id: id, name: name };
    });
    return Object.keys(members).map(function (id) { return members[id]; });
  }

  function fetchTornStatsRoster(force) {
    var cached = get(CACHE_KEY, null);
    if (!force && cached && cached.members && cached.fetchedAt && Date.now() - cached.fetchedAt < CACHE_TTL) {
      return Promise.resolve({ data: cached, cached: true });
    }
    var key = apiKey();
    if (!key) return Promise.reject(new Error('Add your TornStats API key first.'));
    return new Promise(function (resolve, reject) {
      GM_xmlhttpRequest({
        method: 'GET',
        url: 'https://www.tornstats.com/api/v2/' + encodeURIComponent(key) + '/faction/roster',
        timeout: 25000,
        headers: { Accept: 'application/json' },
        onload: function (response) {
          var json;
          try { json = JSON.parse(response.responseText || '{}'); }
          catch (e) { reject(new Error('TornStats returned invalid JSON.')); return; }
          if (response.status < 200 || response.status >= 300 || json.status !== true || !json.members || typeof json.members !== 'object') {
            reject(new Error((json && json.message) || ('TornStats HTTP ' + response.status)));
            return;
          }
          var members = {};
          Object.keys(json.members).forEach(function (id) {
            var item = json.members[id] || {};
            members[String(id)] = {
              name: String(item.name || ('Player ' + id)),
              verified: item.verified === 1 || item.verified === '1' || item.verified === true
            };
          });
          var data = { members: members, fetchedAt: Date.now() };
          set(CACHE_KEY, data);
          resolve({ data: data, cached: false });
        },
        onerror: function () { reject(new Error('Could not connect to TornStats.')); },
        ontimeout: function () { reject(new Error('TornStats request timed out.')); }
      });
    });
  }

  function compare(force) {
    var factionMembers = readFactionPage();
    if (!factionMembers.length) {
      return Promise.reject(new Error('No faction member links were detected. Open the faction Members roster page and try again.'));
    }
    return fetchTornStatsRoster(force).then(function (response) {
      var ts = response.data.members;
      var missing = [], unverified = [], registered = [];
      factionMembers.forEach(function (member) {
        var record = ts[member.id];
        if (!record) missing.push(member);
        else if (!record.verified) unverified.push(member);
        else registered.push(member);
      });
      state.result = {
        total: factionMembers.length,
        registered: registered,
        missing: missing,
        unverified: unverified,
        fetchedAt: response.data.fetchedAt,
        cached: response.cached
      };
      return state.result;
    });
  }

  var style = document.createElement('style');
  style.textContent =
    '#' + PANEL_ID + '{position:fixed;right:16px;bottom:58px;z-index:2147483000;width:min(440px,calc(100vw - 24px));max-height:78vh;display:none;flex-direction:column;overflow:hidden;background:#100e14;color:#fff;border:1px solid #8a7138;border-radius:12px;box-shadow:0 5px 22px #0009;font:13px Arial,sans-serif}' +
    '#' + PANEL_ID + ' *{box-sizing:border-box;color:inherit}' +
    '#' + PANEL_ID + ' .head{padding:13px 15px;background:#21192a;border-bottom:1px solid #8a7138;display:flex;justify-content:space-between;align-items:center;gap:10px}' +
    '#' + PANEL_ID + ' .brand{color:#d7b45a;font-weight:800;font-size:15px}' +
    '#' + PANEL_ID + ' .sub{color:#b58bd1;font-size:10px;letter-spacing:1px;margin-top:3px}' +
    '#' + PANEL_ID + ' .body{padding:13px;overflow:auto}' +
    '#' + PANEL_ID + ' .row{display:flex;gap:7px;flex-wrap:wrap;margin:8px 0}' +
    '#' + PANEL_ID + ' button{border:1px solid #66552f;border-radius:6px;padding:9px 11px;background:#33283d;color:#fff;font-weight:700;cursor:pointer}' +
    '#' + PANEL_ID + ' button.gold{background:#d7b45a;color:#17111d;border-color:#d7b45a}' +
    '#' + PANEL_ID + ' button:disabled{opacity:.55;cursor:wait}' +
    '#' + PANEL_ID + ' .status{padding:9px;border-radius:6px;background:#241e2a;margin:8px 0;white-space:pre-wrap;overflow-wrap:anywhere}' +
    '#' + PANEL_ID + ' .ok{border-left:3px solid #62bd83}' +
    '#' + PANEL_ID + ' .warn{border-left:3px solid #d7b45a}' +
    '#' + PANEL_ID + ' .err{border-left:3px solid #d96c6c}' +
    '#' + PANEL_ID + ' .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}' +
    '#' + PANEL_ID + ' .stat{background:#1a1620;border:1px solid #51452b;border-radius:7px;padding:9px}' +
    '#' + PANEL_ID + ' .stat b{display:block;color:#d7b45a;font-size:20px}' +
    '#' + PANEL_ID + ' .stat span{font-size:10px;color:#d6cbdc}' +
    '#' + PANEL_ID + ' .section{border:1px solid #51452b;border-radius:7px;padding:9px;margin:9px 0;background:#1a1620}' +
    '#' + PANEL_ID + ' .section strong{color:#d7b45a}' +
    '#' + PANEL_ID + ' .member{padding:6px 0;border-bottom:1px solid #51452b;display:flex;justify-content:space-between;gap:8px}' +
    '#' + PANEL_ID + ' .member:last-child{border-bottom:0}' +
    '#' + PANEL_ID + ' .id{font-size:10px;color:#b9aabd;white-space:nowrap}' +
    '#' + PANEL_ID + ' .muted{font-size:11px;color:#c7bdcc}' +
    '#' + LAUNCHER_ID + '{position:fixed;right:14px;bottom:10px;z-index:2147482999;border:1px solid #d7b45a;border-radius:8px;background:#21192a;color:#d7b45a;padding:10px 13px;font:bold 12px Arial;cursor:pointer;box-shadow:0 2px 9px #0008}';
  document.head.appendChild(style);

  var launcher = document.createElement('button');
  launcher.id = LAUNCHER_ID;
  launcher.textContent = 'TS CHECK';
  launcher.title = 'Kushindo TornStats Coverage Checker';
  document.body.appendChild(launcher);

  var panel = document.createElement('div');
  panel.id = PANEL_ID;
  panel.innerHTML =
    '<div class="head"><div><div class="brand">KUSHINDO TORNSTATS CHECKER</div><div class="sub">FACTION COVERAGE</div></div><button id="koc-ts-close" aria-label="Close">×</button></div>' +
    '<div class="body"><div class="muted">Compare the faction Members page against the TornStats faction roster. No Torn API calls are made.</div>' +
    '<div class="row"><button class="gold" id="koc-ts-scan">SCAN FACTION</button><button id="koc-ts-refresh">Refresh TornStats data</button><button id="koc-ts-key">API KEY</button></div>' +
    '<div id="koc-ts-status" class="status warn">Open the faction Members roster, then run a scan.</div>' +
    '<div id="koc-ts-results"></div><div class="muted">TornStats roster cached for 24 hours. A normal scan uses cached data; Refresh makes one TornStats request.</div></div>';
  document.body.appendChild(panel);

  function showStatus(message, kind) {
    var node = document.getElementById('koc-ts-status');
    node.className = 'status ' + (kind || '');
    node.textContent = message;
  }
  function render(result) {
    var out = document.getElementById('koc-ts-results');
    var list = function (items) {
      return items.length ? items.map(function (m) {
        return '<div class="member"><span>' + esc(m.name) + '</span><span class="id">[' + esc(m.id) + ']</span></div>';
      }).join('') : '<div class="muted">None</div>';
    };
    out.innerHTML =
      '<div class="stats">' +
        '<div class="stat"><b>' + result.registered.length + '</b><span>Verified</span></div>' +
        '<div class="stat"><b>' + result.unverified.length + '</b><span>Unverified</span></div>' +
        '<div class="stat"><b>' + result.missing.length + '</b><span>Not found</span></div>' +
      '</div>' +
      '<div class="section"><strong>Not on TornStats (' + result.missing.length + ')</strong>' + list(result.missing) + '</div>' +
      '<div class="section"><strong>On TornStats, not verified (' + result.unverified.length + ')</strong>' + list(result.unverified) + '</div>' +
      '<div class="section"><strong>Verified (' + result.registered.length + ')</strong>' + list(result.registered) + '</div>';
  }

  function runScan(force) {
    if (state.busy) return;
    state.busy = true;
    var scan = document.getElementById('koc-ts-scan');
    var refresh = document.getElementById('koc-ts-refresh');
    scan.disabled = true;
    refresh.disabled = true;
    showStatus('Reading faction roster and checking TornStats…', '');
    compare(force).then(function (result) {
      render(result);
      showStatus('Checked ' + result.total + ' faction members. TornStats data: ' + (result.cached ? '24-hour cache' : 'fresh') + '. Last TornStats sync: ' + new Date(result.fetchedAt).toLocaleString() + '.', 'ok');
    }).catch(function (error) {
      showStatus(error.message, 'err');
    }).finally(function () {
      state.busy = false;
      scan.disabled = false;
      refresh.disabled = false;
    });
  }

  launcher.addEventListener('click', function () {
    panel.style.display = panel.style.display === 'flex' ? 'none' : 'flex';
  });
  panel.querySelector('#koc-ts-close').addEventListener('click', function () { panel.style.display = 'none'; });
  panel.querySelector('#koc-ts-scan').addEventListener('click', function () { runScan(false); });
  panel.querySelector('#koc-ts-refresh').addEventListener('click', function () { runScan(true); });
  panel.querySelector('#koc-ts-key').addEventListener('click', function () {
    var value = prompt('Enter your TornStats API key. It is stored locally in Tampermonkey and sent only to www.tornstats.com.', apiKey());
    if (value === null) return;
    value = value.trim();
    if (!value) { alert('No API key entered.'); return; }
    set(KEY_KEY, value);
    showStatus('TornStats API key saved locally. Run a scan.', 'ok');
  });

  // Keep the launcher out of the way when the faction page uses a native floating footer.
  if (get(CACHE_KEY, null)) {
    var cached = get(CACHE_KEY, null);
    showStatus('TornStats roster cache available from ' + new Date(cached.fetchedAt).toLocaleString() + '.', 'ok');
  }
})();