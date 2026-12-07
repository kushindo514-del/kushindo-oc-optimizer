// ==UserScript==
// @name         Kushindo OC Optimizer
// @namespace    https://github.com/kushindo514-del/kushindo-oc-optimizer
// @version      0.1.7
// @description  Personal Kushindo organised-crime CPR analyzer and squad generator.
// @author       Kushindo
// @match        https://www.torn.com/*
// @connect      www.tornstats.com
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  var VERSION = '0.1.7';
  var API_BASE = 'https://www.tornstats.com/api/v2/';
  var CACHE_KEY = 'koc_cpr_cache_v1';
  var ROSTER_CACHE_KEY = 'koc_roster_cache_v1';
  var KEY_KEY = 'koc_tornstats_key_v1';
  var NAME_KEY = 'koc_member_names_v1';
  var CACHE_TTL = 24 * 60 * 60 * 1000;
  var ROOT_ID = 'kushindo-oc-optimizer-root';
  var state = { data: null, names: {}, scenario: '', squads: [], lastSync: null, busy: false, rosterSync: null, rosterWarning: '', rosterDiagnostic: '' };

  function gmGet(key, fallback) { try { var v = GM_getValue(key, fallback); return v === undefined ? fallback : v; } catch (e) { return fallback; } }
  function gmSet(key, value) { try { GM_setValue(key, value); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]); }); }
  function keyValue() { return String(gmGet(KEY_KEY, '') || '').trim(); }
  function memberName(id) { return state.names[id] || ('Member ' + id); }
  function timeText(t) { return t ? new Date(t).toLocaleString() : 'Never'; }

  var styleText = [
    '#' + ROOT_ID + '{position:fixed;right:18px;bottom:54px;z-index:2147483000;width:370px;max-width:calc(100vw - 36px);height:min(620px,72vh);display:none;flex-direction:column;overflow:hidden;background:#100e14;color:#f5f1e7;border:1px solid #8a7138;border-radius:12px;box-shadow:0 8px 32px #000b;font:13px Arial,sans-serif}',
    '#' + ROOT_ID + ' *{box-sizing:border-box}',
    '#' + ROOT_ID + ' .head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;background:#21192a;border-bottom:1px solid #8a7138;flex:none}',
    '#' + ROOT_ID + ' .brand{font-size:15px;font-weight:800;letter-spacing:.3px;color:#d7b45a}',
    '#' + ROOT_ID + ' .sub{font-size:10px;color:#b58bd1;letter-spacing:1px;margin-top:3px}',
    '#' + ROOT_ID + ' .head-actions{display:flex;align-items:center;gap:6px;flex:none}',
    '#' + ROOT_ID + ' .icon-btn{flex:none;width:28px;height:28px;padding:0;border:1px solid #8a7138;border-radius:6px;background:#33283d;color:#d7b45a;font:18px/24px Arial;cursor:pointer}',
    '#' + ROOT_ID + ' .icon-btn:hover{background:#59451d;border-color:#ffe39a;box-shadow:0 0 12px #d7b45a99}',
    '#' + ROOT_ID + ' .close{flex:none;width:28px;height:28px;padding:0;border:1px solid #d7b45a;border-radius:6px;background:#33283d;color:#fff;font:700 21px/24px Arial;cursor:pointer}',
    '#' + ROOT_ID + ' .close:hover{background:#59451d;border-color:#ffe39a;box-shadow:0 0 12px #d7b45a99}',
    '#' + ROOT_ID + ' .body{padding:13px;overflow:auto;min-height:0;flex:1}',
    '#' + ROOT_ID + ' button,#' + ROOT_ID + ' select,#' + ROOT_ID + ' input{font:13px Arial,sans-serif}',
    '#' + ROOT_ID + ' button{border:0;border-radius:6px;padding:9px 11px;background:#33283d;color:#fff8e8;font-weight:700;cursor:pointer}',
    '#' + ROOT_ID + ' button:not(:disabled):hover{filter:brightness(1.12);box-shadow:0 0 0 1px #f2d27a88}',
    '#' + ROOT_ID + ' button.gold{background:#d7b45a;color:#17111d}',
    '#' + ROOT_ID + ' button:disabled{opacity:.5;cursor:wait}',
    '#' + ROOT_ID + ' input,#' + ROOT_ID + ' select{width:100%;padding:9px;margin:5px 0 10px;border:1px solid #66552f;border-radius:6px;background:#1b1720;color:#fff}',
    '#' + ROOT_ID + ' label{display:block;color:#d7c79b;font-size:11px;font-weight:700;margin-top:5px}',
    '#' + ROOT_ID + ' .panel{background:#1a1620;border:1px solid #51452b;border-radius:7px;padding:9px;margin:7px 0}',
    '#' + ROOT_ID + ' .row{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin-bottom:8px}',
    '#' + ROOT_ID + ' .stat{background:#1a1620;border:1px solid #51452b;border-radius:7px;padding:9px;min-width:calc(50% - 5px);flex:1}',
    '#' + ROOT_ID + ' .stat b{font-size:18px;color:#d7b45a;display:block}',
    '#' + ROOT_ID + ' .muted{color:#e0d9c9;font-size:11px}',
    '#' + ROOT_ID + ' .status{padding:8px;border-radius:6px;background:#241e2a;margin:8px 0;color:#d7cadd;white-space:pre-wrap;overflow-wrap:anywhere}',
    '#' + ROOT_ID + ' .ok{border-left:3px solid #62bd83}',
    '#' + ROOT_ID + ' .warn{border-left:3px solid #d7b45a}',
    '#' + ROOT_ID + ' .err{border-left:3px solid #d96c6c}',
    '#' + ROOT_ID + ' table{width:100%;border-collapse:collapse;margin-top:7px;font-size:12px}',
    '#' + ROOT_ID + ' th,#' + ROOT_ID + ' td{padding:7px 6px;border-bottom:1px solid #51452b;text-align:left}',
    '#' + ROOT_ID + ' th{color:#d7c79b;font-size:10px;text-transform:uppercase}',
    '#' + ROOT_ID + ' .pct{font-weight:800;color:#d7b45a;text-align:right}',
    '#' + ROOT_ID + ' .squad{border:1px solid #51452b;border-radius:7px;margin:8px 0;overflow:hidden;background:#1a1620}',
    '#' + ROOT_ID + ' .squadhead{padding:9px;background:#21192a;display:flex;justify-content:space-between;gap:8px}',
    '#' + ROOT_ID + ' .squadbody{padding:4px 8px}',
    '#' + ROOT_ID + ' .small{font-size:11px}',
    '#' + ROOT_ID + ' .footer{color:#a99eaf;font-size:10px;padding-top:9px}',
    '#koc-launcher{display:inline-flex;position:relative;align-items:center;justify-content:center;width:38px;min-width:38px;height:38px;margin:0 3px;padding:0;border:1px solid #d7b45a;border-radius:5px;background:linear-gradient(145deg,#30203c,#17121e);color:#d7b45a;font:bold 11px Arial,sans-serif;line-height:1;cursor:pointer;vertical-align:middle;box-shadow:0 2px 7px #0006}',
    '#koc-launcher:hover{border-color:#f2d27a;background:linear-gradient(145deg,#59451d,#2b2111);color:#ffe39a;box-shadow:0 0 0 2px #d7b45a99,0 0 18px #d7b45acc}',
    '#koc-launcher.koc-floating-launcher{position:fixed;right:12px;bottom:8px;z-index:2147482999}'
  ].join('');

  function status(message, kind) {
    var node = document.getElementById('koc-status');
    if (node) { node.className = 'status ' + (kind || ''); node.textContent = message; }
  }

  function namesFromPayload(payload) {
    var names = {};
    function pickName(obj) {
      if (!obj || typeof obj !== 'object') return '';
      var direct = obj.name || obj.player_name || obj.username || obj.playerName;
      if (typeof direct === 'string' && direct.trim()) return direct.trim();
      var nested = obj.player || obj.user || obj.member;
      if (nested && typeof nested === 'object') {
        var value = nested.name || nested.player_name || nested.username;
        if (typeof value === 'string' && value.trim()) return value.trim();
      }
      return '';
    }
    function walk(node, key) {
      if (!node || typeof node !== 'object') return;
      if (/^\d+$/.test(String(key || ''))) {
        var found = typeof node === 'string' ? node.trim() : pickName(node);
        if (found) names[String(key)] = found;
      }
      if (Array.isArray(node)) {
        node.forEach(function (item) {
          if (item && typeof item === 'object') {
            var id = item.id || item.user_id || item.player_id || item.torn_id;
            var found = pickName(item);
            if (id && found) names[String(id)] = found;
          }
          walk(item, '');
        });
      } else {
        Object.keys(node).forEach(function (childKey) { walk(node[childKey], childKey); });
      }
    }
    walk(payload, '');
    return names;
  }

  function normalize(json) {
    if (!json || json.status !== true || !json.members || typeof json.members !== 'object') throw new Error((json && json.message) || 'Unexpected TornStats CPR response.');
    var members = {}, names = namesFromPayload(json.members);
    Object.keys(json.members).forEach(function (id) {
      var source = json.members[id] || {}, scenarios = {};
      Object.keys(source).forEach(function (scenario) {
        var rawRoles = source[scenario] || {}, roles = {};
        Object.keys(rawRoles).forEach(function (role) {
          var n = Number(rawRoles[role]);
          if (Number.isFinite(n) && n >= 0 && n <= 100) roles[role] = n;
        });
        if (Object.keys(roles).length) scenarios[scenario] = roles;
      });
      if (Object.keys(scenarios).length) members[id] = scenarios;
    });
    if (!Object.keys(members).length) throw new Error('No usable member CPR data was returned.');
    return { members: members, names: names, fetchedAt: Date.now() };
  }

  function fetchRoster(force) {
    var key = keyValue();
    if (!key) return Promise.reject(new Error('TornStats API key is missing.'));
    var cached = gmGet(ROSTER_CACHE_KEY, null);
    if (!force && cached && cached.names && Object.keys(cached.names).length && Date.now() - cached.fetchedAt < CACHE_TTL) {
      state.names = cached.names;
      state.rosterSync = cached.fetchedAt;
      state.rosterWarning = '';
      return Promise.resolve(cached);
    }

    function requestRoster(version) {
      return new Promise(function (resolve, reject) {
        GM_xmlhttpRequest({
          method: 'GET',
          url: 'https://www.tornstats.com/api/' + version + '/' + encodeURIComponent(key) + '/faction/roster',
          timeout: 25000,
          headers: { Accept: 'application/json' },
          onload: function (response) {
            var json;
            try { json = JSON.parse(response.responseText || '{}'); } catch (e) { reject(new Error('TornStats roster (' + version + ') returned invalid JSON.')); return; }
            if (response.status < 200 || response.status >= 300 || json.status !== true || !json.members || typeof json.members !== 'object') {
              reject(new Error((json && json.message) || ('TornStats roster (' + version + ') HTTP ' + response.status)));
              return;
            }
            var names = namesFromPayload(json.members);
            // Some TornStats responses wrap roster data one level deeper or return IDs with string values.
            if (!Object.keys(names).length) names = namesFromPayload(json);
            if (!Object.keys(names).length) {
              var firstId = Object.keys(json.members)[0];
              var firstMember = firstId ? json.members[firstId] : null;
              var shape = firstMember && typeof firstMember === 'object' ? Object.keys(firstMember).join(', ') : typeof firstMember;
              state.rosterDiagnostic = 'Roster ' + version + ' response: ' + Object.keys(json.members).length + ' member entries; first ID ' + (firstId || 'none') + '; first entry type ' + (firstMember === null ? 'null' : typeof firstMember) + '; fields: ' + (shape || 'none') + '; top-level fields: ' + Object.keys(json).join(', ');
              reject(new Error('TornStats roster (' + version + ') returned no recognized names. ' + state.rosterDiagnostic));
              return;
            }
            resolve({ names: names, fetchedAt: Date.now(), apiVersion: version });
          },
          onerror: function () { reject(new Error('Could not connect to TornStats roster (' + version + ').')); },
          ontimeout: function () { reject(new Error('TornStats roster (' + version + ') request timed out.')); }
        });
      });
    }

    return requestRoster('v2').catch(function (v2Error) {
      return requestRoster('v1').catch(function (v1Error) {
        throw new Error('Roster lookup failed on v2 and v1. v2: ' + v2Error.message + ' v1: ' + v1Error.message);
      });
    }).then(function (data) {
      gmSet(ROSTER_CACHE_KEY, data);
      state.names = data.names;
      state.rosterSync = data.fetchedAt;
      state.rosterWarning = '';
      state.rosterDiagnostic = '';
      return data;
    });
  }

  function fetchCpr(force) {
    var key = keyValue();
    if (!key) return Promise.reject(new Error('Open Settings and enter your TornStats API key first.'));
    var cached = gmGet(CACHE_KEY, null);
    if (!force && cached && cached.members && Date.now() - cached.fetchedAt < CACHE_TTL) {
      state.data = cached; state.lastSync = cached.fetchedAt;
      return fetchRoster(false).catch(function (e) { state.rosterWarning = e.message; return null; }).then(function () { return cached; });
    }
    return new Promise(function (resolve, reject) {
      GM_xmlhttpRequest({
        method: 'GET',
        url: API_BASE + encodeURIComponent(key) + '/faction/cpr',
        timeout: 25000,
        headers: { Accept: 'application/json' },
        onload: function (response) {
          var json;
          try { json = JSON.parse(response.responseText || '{}'); } catch (e) { reject(new Error('TornStats returned invalid JSON.')); return; }
          if (response.status < 200 || response.status >= 300) { reject(new Error(json.message || ('TornStats HTTP ' + response.status))); return; }
          try {
            var data = normalize(json);
            gmSet(CACHE_KEY, data);
            state.data = data; state.lastSync = data.fetchedAt;
            if (data.names && Object.keys(data.names).length) {
              state.names = Object.assign({}, state.names, data.names);
              gmSet(ROSTER_CACHE_KEY, { names: state.names, fetchedAt: Date.now(), source: 'cpr-response' });
            }
            fetchRoster(force).catch(function (e) { state.rosterWarning = e.message; }).then(function () { resolve(data); });
          } catch (e) { reject(e); }
        },
        onerror: function () { reject(new Error('Could not connect to TornStats.')); },
        ontimeout: function () { reject(new Error('TornStats request timed out.')); }
      });
    });
  }

  function scenariosList() {
    var names = {};
    Object.keys(state.data.members).forEach(function (id) {
      Object.keys(state.data.members[id]).forEach(function (name) { names[name] = true; });
    });
    return Object.keys(names).sort();
  }

  function rolesFor(scenario) {
    var names = {};
    Object.keys(state.data.members).forEach(function (id) {
      Object.keys(state.data.members[id][scenario] || {}).forEach(function (role) { names[role] = true; });
    });
    return Object.keys(names).sort();
  }

  function candidates(scenario, roles) {
    return Object.keys(state.data.members).map(function (id) {
      var rates = state.data.members[id][scenario] || {};
      var count = roles.filter(function (role) { return Number.isFinite(rates[role]); }).length;
      return { id: id, rates: rates, count: count };
    }).filter(function (member) { return member.count > 0; });
  }

  // Rectangular Hungarian assignment: maximum total CPR for one complete role set.
  function assign(roles, members) {
    var n = roles.length, m = members.length;
    if (!n || m < n) return null;
    var INF = 1000000;
    var cost = roles.map(function (role) {
      return members.map(function (member) { return Number.isFinite(member.rates[role]) ? 100 - member.rates[role] : INF; });
    });
    var u = Array(n + 1).fill(0), v = Array(m + 1).fill(0), p = Array(m + 1).fill(0), way = Array(m + 1).fill(0);
    for (var i = 1; i <= n; i++) {
      p[0] = i;
      var j0 = 0, minv = Array(m + 1).fill(INF), used = Array(m + 1).fill(false);
      do {
        used[j0] = true;
        var i0 = p[j0], delta = INF, j1 = 0;
        for (var j = 1; j <= m; j++) {
          if (used[j]) continue;
          var cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
          if (minv[j] < delta) { delta = minv[j]; j1 = j; }
        }
        if (delta >= INF / 2) return null;
        for (var k = 0; k <= m; k++) {
          if (used[k]) { u[p[k]] += delta; v[k] -= delta; } else minv[k] -= delta;
        }
        j0 = j1;
      } while (p[j0] !== 0);
      do { var prev = way[j0]; p[j0] = p[prev]; j0 = prev; } while (j0 !== 0);
    }
    var result = [];
    for (var col = 1; col <= m; col++) {
      if (p[col] > 0) {
        var roleName = roles[p[col] - 1], member = members[col - 1];
        if (!Number.isFinite(member.rates[roleName])) return null;
        result.push({ role: roleName, id: member.id, cpr: member.rates[roleName] });
      }
    }
    return result.length === n ? result : null;
  }

  function generate() {
    if (!state.data) throw new Error('Load CPR data first.');
    var scenario = state.scenario, roles = rolesFor(scenario);
    if (!roles.length) throw new Error('No role data found for this scenario.');
    var pool = candidates(scenario, roles), squads = [];
    while (pool.length >= roles.length) {
      var lineup = assign(roles, pool);
      if (!lineup) break;
      var used = {};
      var total = 0;
      lineup.forEach(function (item) { used[item.id] = true; total += item.cpr; });
      var weakest = lineup.reduce(function (a, b) { return b.cpr < a.cpr ? b : a; }, lineup[0]);
      squads.push({ number: squads.length + 1, assignment: lineup, average: total / lineup.length, weakest: weakest });
      pool = pool.filter(function (member) { return !used[member.id]; });
    }
    state.squads = squads;
    return { squads: squads, roles: roles, unused: pool.length };
  }

  function renderResults() {
    var target = document.getElementById('koc-results');
    if (!target) return;
    if (!state.squads.length) { target.innerHTML = '<div class="status warn">No complete squad could be generated from the available CPR for this scenario.</div>'; return; }
    target.innerHTML = state.squads.map(function (squad) {
      var rows = squad.assignment.map(function (item) {
        return '<tr><td>' + esc(item.role) + '</td><td>' + esc(memberName(item.id)) + ' <span class="muted small">[' + esc(item.id) + ']</span></td><td class="pct">' + item.cpr + '%</td></tr>';
      }).join('');
      return '<div class="squad"><div class="squadhead"><strong>Squad ' + squad.number + '</strong><span class="small">Average role CPR: <b style="color:#d7b45a">' + squad.average.toFixed(1) + '%</b> · Weakest: ' + squad.weakest.cpr + '%</span></div><div class="squadbody"><table><thead><tr><th>Role</th><th>Member</th><th style="text-align:right">CPR</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
    }).join('');
  }

  function renderNames() { /* Names are loaded automatically from the TornStats faction roster. */ }

  function renderOverview() {
    if (!state.data) return;
    var scenarios = scenariosList();
    if (!scenarios.includes(state.scenario)) state.scenario = scenarios[0] || '';
    var roles = rolesFor(state.scenario), count = candidates(state.scenario, roles).length;
    var stats = document.getElementById('koc-stats');
    if (stats) stats.innerHTML = '<div class="stat"><b>' + Object.keys(state.data.members).length + '</b><span class="muted">Members with CPR</span></div><div class="stat"><b>' + scenarios.length + '</b><span class="muted">Scenarios</span></div><div class="stat"><b>' + roles.length + '</b><span class="muted">Roles in scenario</span></div><div class="stat"><b>' + count + '</b><span class="muted">Members with scenario data</span></div>';
    var select = document.getElementById('koc-scenario');
    if (select) select.innerHTML = scenarios.map(function (name) { return '<option value="' + esc(name) + '">' + esc(name) + '</option>'; }).join('');
    if (select) select.value = state.scenario;
    var sync = document.getElementById('koc-sync');
    if (sync) sync.textContent = 'Last CPR sync: ' + timeText(state.lastSync) + ' · roster names: ' + timeText(state.rosterSync) + ' · local cache: 24 hours';
  }

  function renderAll() { renderOverview(); renderNames(); renderResults(); }

  function settings() {
    var key = prompt('Enter the TornStats API key associated with your TornStats account. It is stored locally in your userscript manager and sent only to www.tornstats.com.');
    if (key === null) return;
    key = key.trim();
    if (!key) { alert('No key entered.'); return; }
    gmSet(KEY_KEY, key);
    status('Key saved locally. Press Refresh CPR to retrieve faction data.', 'ok');
  }

  function buildPanel() {
    if (document.getElementById(ROOT_ID)) return;
    var style = document.createElement('style'); style.textContent = styleText; document.head.appendChild(style);
    var root = document.createElement('div'); root.id = ROOT_ID;
    root.innerHTML =
      '<div class="head"><div><div class="brand">KUSHINDO OC OPTIMIZER</div><div class="sub">EMPTY HEART. CLEAR MIND. BOUNDLESS SPIRIT.</div></div><div class="head-actions"><button class="icon-btn" id="koc-settings" title="Settings" aria-label="Settings">⚙</button><button class="close" id="koc-close" title="Close window" aria-label="Close window">×</button></div></div>' +
      '<div class="body"><div class="row"><button class="gold" id="koc-generate">GENERATE BEST SQUADS</button><button id="koc-refresh">Refresh CPR</button></div>' +
      '<div id="koc-status" class="status warn">Add your TornStats API key using the gear icon, then refresh CPR.</div><div class="row" id="koc-stats"></div>' +
      '<div class="panel"><label for="koc-scenario">Organised crime scenario</label><select id="koc-scenario"><option>Load CPR first</option></select><div id="koc-sync" class="muted small" style="margin-top:8px">No CPR data loaded</div></div>' +
      '<div class="panel"><strong style="color:#d7b45a">Generated squads</strong><div class="muted small" style="margin:5px 0">CPR-based role assignments. Success predictions and checkpoint outcomes are not yet calculated.</div><div id="koc-results" class="muted">Load CPR and press Generate Best Squads.</div></div>' +
      '<div class="footer">Version ' + VERSION + ' · TornStats CPR only · No Torn API requests · CPR cache: 24 hours</div></div>';
    document.body.appendChild(root);

    var launcher = document.createElement('button');
    launcher.id = 'koc-launcher';
    launcher.textContent = 'OC';
    launcher.title = 'Kushindo OC Optimizer';
    var nativeAnchor = document.getElementById('people_panel_button') || document.getElementById('notes_settings_button');
    if (nativeAnchor && nativeAnchor.parentElement) {
      launcher.className = nativeAnchor.className;
      launcher.style.cssText = 'display:inline-flex;position:relative;align-items:center;justify-content:center;width:38px;min-width:38px;height:38px;margin:0 3px;padding:0;border:1px solid #d7b45a;border-radius:5px;background:linear-gradient(145deg,#30203c,#17121e);color:#d7b45a;font:bold 11px Arial,sans-serif;cursor:pointer;vertical-align:middle;box-shadow:0 2px 7px #0006';
      nativeAnchor.parentElement.insertBefore(launcher, nativeAnchor.nextSibling);
    } else {
      launcher.className = 'koc-floating-launcher';
      document.body.appendChild(launcher);
      var dockObserver = new MutationObserver(function () {
        var anchor = document.getElementById('people_panel_button') || document.getElementById('notes_settings_button');
        if (anchor && anchor.parentElement) {
          launcher.className = anchor.className;
          launcher.style.cssText = 'display:inline-flex;position:relative;align-items:center;justify-content:center;width:38px;min-width:38px;height:38px;margin:0 3px;padding:0;border:1px solid #d7b45a;border-radius:5px;background:linear-gradient(145deg,#30203c,#17121e);color:#d7b45a;font:bold 11px Arial,sans-serif;cursor:pointer;vertical-align:middle;box-shadow:0 2px 7px #0006';
          anchor.parentElement.insertBefore(launcher, anchor.nextSibling);
          dockObserver.disconnect();
        }
      });
      dockObserver.observe(document.body, { childList:true, subtree:true });
      setTimeout(function () { dockObserver.disconnect(); }, 10000);
    }

    launcher.addEventListener('click', function () {
      var opening = root.style.display !== 'flex';
      root.style.display = opening ? 'flex' : 'none';
      if (opening) launcher.classList.add('active');
      else launcher.classList.remove('active');
    });
    root.querySelector('#koc-close').addEventListener('click', function () {
      root.style.display = 'none';
      launcher.classList.remove('active');
    });
    root.querySelector('#koc-settings').addEventListener('click', settings);
    root.querySelector('#koc-scenario').addEventListener('change', function (event) { state.scenario = event.target.value; state.squads = []; renderOverview(); renderResults(); });
    root.querySelector('#koc-generate').addEventListener('click', function () {
      try {
        var result = generate(); renderResults();
        status('Generated ' + result.squads.length + ' complete squad(s) for ' + state.scenario + '. These are CPR-based role assignments, not validated OC success predictions.', result.squads.length ? 'ok' : 'warn');
      } catch (e) { status(e.message, 'err'); }
    });
    root.querySelector('#koc-refresh').addEventListener('click', function () {
      if (state.busy) return;
      state.busy = true; var button = root.querySelector('#koc-refresh'); button.disabled = true;
      status('Requesting faction CPR from TornStats…', '');
      fetchCpr(true).then(function (data) {
        state.squads = []; renderAll();
        renderResults();
        var matchedNames = Object.keys(data.members).filter(function (id) { return !!state.names[id]; }).length;
        status('CPR refreshed: ' + Object.keys(data.members).length + ' members received. Names matched to CPR members: ' + matchedNames + '.' + (state.rosterWarning ? ' Roster lookup issue: ' + state.rosterWarning : '') + (state.rosterDiagnostic ? ' Diagnostic: ' + state.rosterDiagnostic : ''), state.rosterWarning && !matchedNames ? 'warn' : 'ok');
      }).catch(function (e) { status(e.message, 'err'); }).finally(function () { state.busy = false; button.disabled = false; });
    });

    var rosterCached = gmGet(ROSTER_CACHE_KEY, null);
    if (rosterCached && rosterCached.names) { state.names = rosterCached.names; state.rosterSync = rosterCached.fetchedAt; }
    var cached = gmGet(CACHE_KEY, null);
    if (cached && cached.members) {
      state.data = cached; state.lastSync = cached.fetchedAt; renderAll();
      var age = Date.now() - cached.fetchedAt;
      status('Loaded cached CPR for ' + Object.keys(cached.members).length + ' members. ' + Object.keys(state.names).length + ' roster names cached.' + (state.rosterWarning ? ' Roster lookup: ' + state.rosterWarning : '') + ' ' + (age < CACHE_TTL ? 'No CPR request was made.' : 'CPR cache is older than 24 hours; refresh when ready.'), state.rosterWarning || age >= CACHE_TTL ? 'warn' : 'ok');
    }
  }

  function init() { if (document.body && !document.getElementById(ROOT_ID)) buildPanel(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true }); else init();
})();