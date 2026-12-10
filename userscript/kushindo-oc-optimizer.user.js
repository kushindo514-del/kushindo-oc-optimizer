// ==UserScript==
// @name         Kushindo OC Optimizer
// @namespace    https://github.com/kushindo514-del/kushindo-oc-optimizer
// @version      0.4.1
// @downloadURL  https://raw.githubusercontent.com/kushindo514-del/kushindo-oc-optimizer/main/userscript/kushindo-oc-optimizer.user.js
// @updateURL    https://raw.githubusercontent.com/kushindo514-del/kushindo-oc-optimizer/main/userscript/kushindo-oc-optimizer.user.js
// @description  Personal Kushindo organised-crime CPR analyzer and squad generator.
// @author       Kushindo
// @match        https://www.torn.com/*
// @connect      www.tornstats.com
// @connect      api.torn.com
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  var VERSION = '0.4.2';
  var API_BASE = 'https://www.tornstats.com/api/v2/';
  var CACHE_KEY = 'koc_cpr_cache_v1';
  var ROSTER_CACHE_KEY = 'koc_torn_faction_roster_v1';
  var TS_ROSTER_CACHE_KEY = 'koc_tornstats_roster_v1';
  var TORN_KEY_KEY = 'koc_torn_api_key_v1';
  var FACTION_ID = '16247';
  var KEY_KEY = 'koc_tornstats_key_v1';
  var NAME_KEY = 'koc_member_names_v1';
  var LEVELS_KEY='koc_levels_v1', DEFAULT_LEVELS=[1,2,3,4,5,6,7,8,9,10];
  var CACHE_TTL = 24 * 60 * 60 * 1000;
  var ROSTER_CACHE_TTL = 24 * 60 * 60 * 1000;
  var ROOT_ID = 'kushindo-oc-optimizer-root';
  var state = { data:null,names:{},rosterMembers:{},scenario:'',squads:[],plan:[],unavailable:[],selectedLevels:gmGet(LEVELS_KEY,DEFAULT_LEVELS),lastSync:null,busy:false,rosterSync:null,rosterWarning:'',rosterDiagnostic:'',coverageResult:null,strategy:'big' };

  function gmGet(key, fallback) { try { var v = GM_getValue(key, fallback); return v === undefined ? fallback : v; } catch (e) { return fallback; } }
  function gmSet(key, value) { try { GM_setValue(key, value); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]); }); }
  function keyValue() { return String(gmGet(KEY_KEY, '') || '').trim(); }
  function memberName(id) { return state.names[id] || ('Member ' + id); }
  function timeText(t) { return t ? new Date(t).toLocaleString() : 'Never'; }

  var styleText = [
    '#' + ROOT_ID + '{position:fixed;right:18px;bottom:54px;z-index:2147483000;width:clamp(300px,38vw,480px);min-width:0;max-width:calc(100vw - 24px);height:72vh;max-height:calc(100vh - 90px);display:none;flex-direction:column;overflow:hidden;background:#100e14;color:#f5f1e7;border:1px solid #8a7138;border-radius:12px;box-shadow:0 4px 18px #0008;font:13px Arial,sans-serif}',
    '#' + ROOT_ID + '.koc-native-window{position:relative!important;inset:auto!important;z-index:auto!important;display:flex;width:100%;min-width:0;max-width:100%;height:72vh;max-height:calc(100vh - 90px);margin:0;padding:0;box-sizing:border-box;flex:1 1 100%;box-shadow:0 4px 18px #0008;transition:none!important;animation:none!important}',
    '#' + ROOT_ID + '.koc-expanded.koc-native-window{height:88vh;max-height:calc(100vh - 32px)}',
    '.koc-window-shell{flex:0 0 clamp(300px,38vw,480px);min-width:0;max-width:calc(100vw - 24px);height:72vh;max-height:calc(100vh - 90px);display:flex;position:relative;box-sizing:border-box;margin:0;padding:0}',
    '.koc-window-shell #' + ROOT_ID + '{width:100%;height:100%;min-width:0;max-width:none;max-height:none}',
    '#' + ROOT_ID + ' *{box-sizing:border-box}',
    '#' + ROOT_ID + ',#' + ROOT_ID + ' *{color:#fff!important}',
    '#' + ROOT_ID + ' .brand,#' + ROOT_ID + ' .sub,#' + ROOT_ID + ' .stat b,#' + ROOT_ID + ' .pct,#' + ROOT_ID + ' .squadhead strong,#' + ROOT_ID + ' th,#' + ROOT_ID + ' .icon-btn,#' + ROOT_ID + ' .panel > strong{color:#d7b45a!important}',
    '#' + ROOT_ID + ' .muted{color:#fff!important}',
    '#' + ROOT_ID + ' button.gold{color:#17111d!important}',
    '#' + ROOT_ID + ' .head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;background:#21192a;border-bottom:1px solid #8a7138;flex:none}',
    '#' + ROOT_ID + ' .brand{font-size:15px;font-weight:800;letter-spacing:.3px;color:#d7b45a}',
    '#' + ROOT_ID + ' .sub{font-size:10px;color:#b58bd1;letter-spacing:1px;margin-top:3px}',
    '#' + ROOT_ID + ' .head-actions{display:flex;align-items:center;gap:6px;flex:none}',
    '#' + ROOT_ID + ' .icon-btn{flex:none;width:28px;height:28px;padding:0;border:1px solid #8a7138;border-radius:6px;background:#33283d;color:#d7b45a;font:18px/24px Arial;cursor:pointer}',
    '#' + ROOT_ID + ' .icon-btn:hover{background:#59451d;border-color:#ffe39a;box-shadow:0 0 12px #d7b45a99}',
    '#' + ROOT_ID + ' .close{flex:none;width:28px;height:28px;padding:0;border:1px solid #d7b45a;border-radius:6px;background:#33283d;color:#fff;font:700 21px/24px Arial;cursor:pointer}',
    '#' + ROOT_ID + ' .close:hover{background:#59451d;border-color:#ffe39a;box-shadow:0 0 12px #d7b45a99}',
    '#' + ROOT_ID + ' .body{padding:13px;overflow:auto;min-height:0;flex:1;max-height:48vh;transition:max-height 160ms ease}',
    '#' + ROOT_ID + ' .koc-tabs{padding-bottom:9px;border-bottom:1px solid #51452b;margin-bottom:12px}',
    '#' + ROOT_ID + ' .koc-tabs button{flex:1}',
    '#' + ROOT_ID + ' .koc-tab-pane{display:none}',
    '#' + ROOT_ID + ' .koc-tab-pane.active{display:block}',
    '#' + ROOT_ID + ' .coverage-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:9px 0}',
    '#' + ROOT_ID + ' .coverage-stat{background:#1a1620;border:1px solid #51452b;border-radius:7px;padding:10px}',
    '#' + ROOT_ID + ' .coverage-stat b{display:block;color:#d7b45a;font-size:20px}',
    '#' + ROOT_ID + ' .coverage-stat span{font-size:10px;color:#d6cbdc}',
    '#' + ROOT_ID + ' .coverage-list{max-height:230px;overflow:auto;margin-top:6px}',
    '#' + ROOT_ID + ' .coverage-member{display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid #51452b}',
    '#' + ROOT_ID + '.koc-expanded .body{max-height:86vh}',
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
    '#' + ROOT_ID + ' .level-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin:8px 0}',
    '#' + ROOT_ID + ' .level-option{display:flex;align-items:center;gap:5px;margin:0;padding:6px 4px;border:1px solid #51452b;border-radius:5px;background:#21192a;color:#f5f1e7;font-size:12px}',
    '#' + ROOT_ID + ' .level-option input{width:auto;margin:0;accent-color:#b58bd1}',
    '#' + ROOT_ID + ' .missing{color:#e4a4a4;font-size:11px}',
    '#' + ROOT_ID + ' .coverage-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:9px 0}',
    '#' + ROOT_ID + ' .coverage-stat{background:#1a1620;border:1px solid #51452b;border-radius:7px;padding:9px}',
    '#' + ROOT_ID + ' .coverage-stat b{display:block;color:#d7b45a;font-size:20px}',
    '#' + ROOT_ID + ' .coverage-stat span{font-size:10px;color:#d6cbdc}',
    '#' + ROOT_ID + ' .coverage-list{max-height:180px;overflow:auto;margin-top:6px}',
    '#' + ROOT_ID + ' .coverage-member{padding:6px 0;border-bottom:1px solid #51452b;display:flex;justify-content:space-between;gap:8px}',
    '#' + ROOT_ID + ' .coverage-member:last-child{border-bottom:0}',
    '#koc-launcher{display:inline-flex;position:relative;align-items:center;justify-content:center;width:38px;min-width:38px;height:38px;margin:0 3px;padding:0;border:1px solid #d7b45a;border-radius:5px;background:linear-gradient(145deg,#30203c,#17121e);color:#fff;font:bold 11px Arial,sans-serif;line-height:1;cursor:pointer;vertical-align:middle;box-shadow:0 2px 7px #0006}',
    '#koc-launcher:hover{border-color:#f2d27a;background:linear-gradient(145deg,#59451d,#2b2111);color:#fff;box-shadow:0 0 0 2px #d7b45a99,0 0 18px #d7b45acc}',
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

  function tornApiKey() { return String(gmGet(TORN_KEY_KEY, '') || '').trim(); }

  // Same authoritative Torn faction lookup used by Kushindo Strike System.
  function fetchRoster(force) {
    var key = tornApiKey();
    if (!key) return Promise.reject(new Error('Torn API key is missing. Use Set Torn API Key first. The key needs faction/basic access.'));
    var cached = gmGet(ROSTER_CACHE_KEY, null);
    if (!force && cached && cached.members && Object.keys(cached.members).length && Date.now() - cached.fetchedAt < ROSTER_CACHE_TTL) {
      state.names = cached.names || {};
      state.rosterMembers = cached.members;
      state.rosterSync = cached.fetchedAt;
      state.rosterWarning = '';
      return Promise.resolve(cached);
    }
    return new Promise(function (resolve, reject) {
      GM_xmlhttpRequest({
        method: 'GET',
        url: 'https://api.torn.com/faction/' + FACTION_ID + '?selections=basic&key=' + encodeURIComponent(key),
        timeout: 25000,
        headers: { Accept: 'application/json' },
        onload: function (response) {
          var json;
          try { json = JSON.parse(response.responseText || '{}'); }
          catch (e) { reject(new Error('Torn API returned invalid faction roster JSON.')); return; }
          if (response.status < 200 || response.status >= 300 || json.error) {
            reject(new Error('Torn faction roster failed: ' + (json && json.error ? json.error.error : 'HTTP ' + response.status)));
            return;
          }
          if (!json.members || typeof json.members !== 'object' || Array.isArray(json.members)) {
            reject(new Error('Torn API did not return a faction members object. Check that the API key has faction/basic access.'));
            return;
          }
          var names = {}, members = {};
          Object.keys(json.members).forEach(function (id) {
            var item = json.members[id] || {};
            names[String(id)] = String(item.name || ('Member ' + id));
            members[String(id)] = { name: names[String(id)], position: String(item.position || '') };
          });
          if (!Object.keys(members).length) {
            reject(new Error('Torn API returned an empty faction roster. Plan generation is blocked to prevent former members from being selected.'));
            return;
          }
          var data = { names: names, members: members, fetchedAt: Date.now(), source: 'torn-api', factionId: FACTION_ID };
          gmSet(ROSTER_CACHE_KEY, data);
          state.names = names;
          state.rosterMembers = members;
          state.rosterSync = data.fetchedAt;
          state.rosterWarning = '';
          state.rosterDiagnostic = '';
          resolve(data);
        },
        onerror: function () { reject(new Error('Could not connect to api.torn.com.')); },
        ontimeout: function () { reject(new Error('Torn faction roster request timed out.')); }
      });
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


  var CRIME_ROWS=[["Stage Fright",4,25200000,"Sniper:85,Muscle #1:75,Lookout:70,Enforcer:70,Muscle #3:70,Muscle #2:70"],["Clinical Precision",8,122565000,"Cat Burglar:60,Imitator:75,Cleaner:65,Assassin:60"],["Window of Opportunity",7,0,"Looter #1:70,Engineer:70,Looter #2:75,Muscle #1:75,Muscle #2:70"],["Leave No Trace",6,13474000,"Imitator:80,Techie:75,Negotiator:80"],["Dish It Out",6,0,"Saboteur #1:70,Muscle:75,Assassin:80,Engineer:70,Saboteur #2:70"],["No Reserve",5,0,"Techie:80,Car Thief:80,Engineer:80"],["Guardian Angels",5,8883000,"Enforcer:75,Engineer:80,Hustler:85"],["Market Forces",3,8575000,"Enforcer:75,Lookout:70,Muscle:75,Negotiator:75,Arsonist:70"],["Gaslight the Way",3,0,"Looter #1:70,Imitator #1:70,Looter #2:70,Looter #3:70,Imitator #2:75,Imitator #3:85"],["Smoke and Wing Mirrors",3,0,"Imitator:70,Hustler #1:70,Hustler #2:70,Car Thief:85"],["Cleared for Takeoff",7,0,"Techie:70,Pickpocket:70,Lookout:70,Assassin:70,Imitator:75,Interrogator:75"],["Best of the Lot",2,0,"Car Thief:70,Imitator:70,Picklock:75,Muscle:85"],["Mob Mentality",1,1500000,"Looter #1:80,Looter #2:75,Looter #3:70,Looter #4:75"],["First Aid and Abet",1,0,"Decoy:80,Picklock:75,Pickpocket:85"],["Pet Project",1,806000,"Picklock:80,Muscle:80,Kidnapper:80"],["Blast from the Past",7,202382000,"Muscle:80,Engineer:75,Bomber:70,Hacker:70,Picklock #1:70,Picklock #2:70"],["Bidding War",6,133980000,"Bomber #1:70,Bomber #2:70,Driver:70,Robber #1:70,Robber #2:75,Robber #3:80"],["Honey Trap",5,25671000,"Muscle #1:80,Muscle #2:85,Enforcer:75"],["Counter Offer",5,24000000,"Robber:80,Engineer:75,Picklock:70,Looter:70,Hacker:70"],["Snow Blind",4,10565000,"Hustler:85,Imitator:80,Muscle #1:70,Muscle #2:70"],["Disorderly Conduct",2,0,"Looter:85,Arsonist:80,Vandal:80,Muscle:75"],["Cash Me If You Can",2,1601000,"Lookout:70,Thief #1:85,Thief #2:75"],["Plucking the Lotus Petal",4,8976000,"Robber #1:70,Robber #2:75,Hustler:70,Muscle:85"],["Break the Bank",8,395980000,"Thief #1:60,Robber:60,Muscle #1:60,Muscle #2:60,Muscle #3:70"],["Ship Happens",8,230000000,"Engineer:70,Hustler:75,Interrogator:85,Spy:80"],["Sneaky Git Grab",6,38757000,"Pickpocket:85,Techie:70,Imitator:70,Hacker:70"],["Thou Shalt Not Steal",2,0,"Picklock:85,Thief:70,Pickpocket:80"]];
  var CRIMES=CRIME_ROWS.map(function(row){return {name:row[0],level:row[1],value:row[2],slots:row[3].split(',').map(function(pair){var i=pair.lastIndexOf(':');return [pair.slice(0,i),Number(pair.slice(i+1))];})};});
  function normName(x){return String(x||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');}
  function scenarioKeyFor(name){var n=normName(name);return scenariosList().find(function(k){return normName(k)===n;})||null;}
  function cprFor(member,slot){var role=slot[0].replace(/\\s+#\\d+$/,'').trim(),rates=member.rates||{};if(Number.isFinite(rates[role]))return rates[role];var k=Object.keys(rates).find(function(x){return normName(x)===normName(role);});return k?rates[k]:null;}
  function assignThresholdSlots(slots,members){var n=slots.length,m=members.length,INF=1e6;if(m<n)return null;var cost=slots.map(function(sl){return members.map(function(mem){var x=cprFor(mem,sl);return x!==null&&x>=sl[1]?x-sl[1]:INF;});}),u=Array(n+1).fill(0),v=Array(m+1).fill(0),p=Array(m+1).fill(0),way=Array(m+1).fill(0);
    for(var i=1;i<=n;i++){p[0]=i;var j0=0,minv=Array(m+1).fill(INF),used=Array(m+1).fill(false);do{used[j0]=true;var i0=p[j0],delta=INF,j1=0;for(var j=1;j<=m;j++){if(used[j])continue;var cur=cost[i0-1][j-1]-u[i0]-v[j];if(cur<minv[j]){minv[j]=cur;way[j]=j0;}if(minv[j]<delta){delta=minv[j];j1=j;}}if(delta>=INF/2)return null;for(var k=0;k<=m;k++){if(used[k]){u[p[k]]+=delta;v[k]-=delta;}else minv[k]-=delta;}j0=j1;}while(p[j0]!==0);do{var prev=way[j0];p[j0]=p[prev];j0=prev;}while(j0!==0);}
    var out=[];for(var col=1;col<=m;col++)if(p[col]){var sl=slots[p[col]-1],mem=members[col-1],x=cprFor(mem,sl);if(x===null||x<sl[1])return null;out.push({role:sl[0],minimum:sl[1],id:mem.id,cpr:x});}return out.length===n?out:null;
  }
  // Fill scenario slots from the official OC 2.0 roster. Personal CPR settings override the 60% baseline.
  var FULL_ROLE_CATALOG = {
    'First Aid and Abet':'Decoy,Picklock,Pickpocket',
    'Mob Mentality':'Looter #1,Looter #2,Looter #3,Looter #4',
    'Pet Project':'Picklock,Muscle,Kidnapper',
    'Disorderly Conduct':'Vandal,Arsonist,Muscle,Looter',
    'Thou Shalt Not Steal':'Picklock,Pickpocket,Thief',
    'Cash Me If You Can':'Thief #1,Thief #2,Lookout',
    'Best of the Lot':'Picklock,Car Thief,Muscle,Imitator',
    'Smoke and Wing Mirrors':'Car Thief,Imitator,Hustler #1,Hustler #2',
    'Market Forces':'Enforcer,Negotiator,Lookout,Arsonist,Muscle',
    'Gaslight the Way':'Imitator #1,Imitator #2,Imitator #3,Looter #1,Looter #2,Looter #3',
    'Earn Your Stripes':'Picklock,Muscle,Cat Burglar,Hunter',
    'Snow Blind':'Hustler,Imitator,Muscle #1,Muscle #2',
    'Plucking the Lotus Petal':'Muscle,Hustler,Robber #1,Robber #2',
    'Stage Fright':'Enforcer,Muscle #1,Muscle #2,Muscle #3,Lookout,Sniper',
    'Guardian Angels':'Enforcer,Hustler,Engineer',
    'Honey Trap':'Muscle #1,Muscle #2,Enforcer',
    'Counter Offer':'Robber,Looter,Hacker,Picklock,Engineer',
    'No Reserve':'Car Thief,Techie,Engineer',
    'Bidding War':'Bomber #1,Bomber #2,Robber #1,Robber #2,Robber #3,Driver',
    'Leave No Trace':'Techie,Negotiator,Imitator',
    'Dish It Out':'Assassin,Muscle,Saboteur #1,Saboteur #2,Engineer',
    'Sneaky Git Grab':'Imitator,Pickpocket,Hacker,Techie',
    'Blast from the Past':'Hacker,Picklock #1,Picklock #2,Engineer,Bomber,Muscle',
    'Window of Opportunity':'Engineer,Looter #1,Looter #2,Muscle #1,Muscle #2',
    'Cleared for Takeoff':'Imitator,Techie,Pickpocket,Lookout,Assassin,Interrogator',
    'Break the Bank':'Robber,Muscle #1,Muscle #2,Muscle #3,Thief #1,Thief #2',
    'Ship Happens':'Engineer,Assassin,Hustler,Spy,Interrogator',
    'Clinical Precision':'Assassin,Cat Burglar,Cleaner,Imitator',
    'Stacking the Deck':'Cat Burglar,Driver,Hacker,Imitator',
    'Lock Stock':'Assassin,Smuggler,Hacker,Muscle #1,Muscle #2',
    'Manifest Cruelty':'Hacker,Interrogator,Reviver,Cat Burglar',
    'Ace in the Hole':'Imitator,Muscle #1,Muscle #2,Hacker,Driver',
    'Gone Fission':'Hijacker,Engineer,Pickpocket,Imitator,Bomber',
    'Hostile Takeover':'Hacker,Engineer,Cat Burglar,Kidnapper,Negotiator,Muscle',
    'Crane Reaction':'Sniper,Lookout,Engineer,Bomber,Muscle #1,Muscle #2'
  };
  function thresholdFor(crime,slot,index){
    var original=crime.slots||[], exact=original.find(function(x){return normName(x[0])===normName(slot);});
    if(exact)return exact[1];
    var base=slot.replace(/\\s+#\\d+$/,'');
    var same=original.filter(function(x){return normName(x[0].replace(/\\s+#\\d+$/,''))===normName(base);});
    if(same.length){var n=Number((slot.match(/#(\\d+)/)||[])[1]||1);if(same[n-1])return same[n-1][1];return same[0][1];}
    return 60;
  }
  Object.keys(FULL_ROLE_CATALOG).forEach(function(name){
    var crime=CRIMES.find(function(c){return normName(c.name)===normName(name);});
    if(!crime){crime={name:name,level:({ 'Earn Your Stripes':4,'Stacking the Deck':8,'Lock Stock':8,'Manifest Cruelty':8,'Ace in the Hole':9,'Gone Fission':9,'Hostile Takeover':9,'Crane Reaction':10})[name],value:({ 'Ace in the Hole':579919000,'Hostile Takeover':872025000})[name]||0,slots:[]};CRIMES.push(crime);}
    crime.slots=FULL_ROLE_CATALOG[name].split(',').map(function(slot,index){return [slot,thresholdFor(crime,slot,index)];});
  });

  function generatePlan(strategy){
    if(!state.data)throw Error('Load CPR data first.');
    if(!state.rosterSync||Date.now()-state.rosterSync>ROSTER_CACHE_TTL)throw Error('Faction roster is older than 24 hours. Press Refresh CPR to sync the current faction roster before building a plan.');
    var activeIds=Object.keys(state.rosterMembers||{});
    if(!activeIds.length)throw Error('The current faction roster is not available. Refresh the roster before building a plan; no CPR members were scanned.');
    strategy=strategy==='count'?'count':'big';state.strategy=strategy;
    var crimes=CRIMES.filter(function(c){return state.selectedLevels.indexOf(c.level)>=0;}).map(function(c){return Object.assign({},c,{scenarioKey:scenarioKeyFor(c.name)});});
    function priorityRank(crime){
      if(crime.level===8&&crime.name==='Break the Bank')return 0;
      if(crime.level===7&&crime.name==='Blast from the Past')return 0;
      return 1;
    }
    if(strategy==='big')crimes.sort(function(a,b){return b.level-a.level||priorityRank(a)-priorityRank(b)||(b.value||0)-(a.value||0)||b.slots.length-a.slots.length||a.name.localeCompare(b.name);});
    else crimes.sort(function(a,b){return a.level-b.level||priorityRank(a)-priorityRank(b)||a.slots.length-b.slots.length||(b.value||0)-(a.value||0)||a.name.localeCompare(b.name);});
    var pool=activeIds.filter(function(id){return !!state.data.members[id];}).map(function(id){return {id:id,rates:{}};}),plan=[],unavailable=[];
    crimes.forEach(function(c){
      if(!c.scenarioKey){unavailable.push({crime:c,reason:'No matching scenario CPR data.'});return;}
      var ms=pool.map(function(m){return {id:m.id,rates:state.data.members[m.id][c.scenarioKey]||{}};}),line=assignThresholdSlots(c.slots,ms);
      if(!line){var miss=c.slots.map(function(sl){var n=ms.filter(function(m){var x=cprFor(m,sl);return x!==null&&x>=sl[1];}).length;return n===0?sl[0]+' (min '+sl[1]+'%, none qualified)':null;}).filter(Boolean);unavailable.push({crime:c,reason:miss.length?miss.join(', '):'Not enough unique eligible members to fill every role.'});return;}
      var used={};line.forEach(function(x){used[x.id]=1;});
      plan.push({crime:c,assignment:line,average:line.reduce(function(a,x){return a+x.cpr;},0)/line.length,headroom:line.reduce(function(a,x){return a+(x.cpr-x.minimum);},0)});
      pool=pool.filter(function(m){return !used[m.id];});
    });
    state.plan=plan;state.unavailable=unavailable;return {plan:plan,unavailable:unavailable,strategy:strategy};
  }
  function rewardText(v){return v>0?'~$'+v.toLocaleString('en-US'):'Value not listed';}
  function exportCompletedSquads(){
    if(!state.plan.length){alert('Build a plan with completed squads first.');return;}
    function csv(value){return '"'+String(value==null?'':value).replace(/"/g,'""')+'"';}
    var rows=[['Crime name','Role','Player name','Player ID','CPR rate']];
    state.plan.forEach(function(squad){
      squad.assignment.forEach(function(member){
        rows.push([squad.crime.name,member.role,memberName(member.id),member.id,member.cpr+'%']);
      });
    });
    var content='\\uFEFF'+rows.map(function(row){return row.map(csv).join(',');}).join('\\r\\n');
    var blob=new Blob([content],{type:'text/csv;charset=utf-8;'});
    var url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download='kushindo-completed-oc-squads-'+new Date().toISOString().slice(0,10)+'.csv';
    document.body.appendChild(link);link.click();link.remove();
    setTimeout(function(){URL.revokeObjectURL(url);},1000);
  }
  function renderResults(){
    var t=document.getElementById('koc-results'),button=document.getElementById('koc-export-squads');
    if(!t)return;
    if(button)button.disabled=!state.plan.length;
    if(!state.plan.length){t.innerHTML='<div class="status warn">No completed squads yet. Select levels, then build a Big-Crime Plan or Maximum Squads plan.</div>';return;}
    var strategyLabel=state.strategy==='count'?'MAXIMUM SQUADS · SMALLER CREWS FIRST':'BIG-CRIME PRIORITY · HIGHER LEVELS FIRST';
    t.innerHTML='<div class="status ok">'+strategyLabel+' · '+state.plan.length+' completed squads</div>'+state.plan.map(function(x,i){
      var rows=x.assignment.map(function(a){
        return '<tr><td>'+esc(a.role)+' <span class="muted small">(min '+a.minimum+'%)</span></td><td>'+esc(memberName(a.id))+' <span class="muted small">['+esc(a.id)+']</span></td><td class="pct">'+a.cpr+'%</td></tr>';
      }).join('');
      return '<div class="squad"><div class="squadhead"><strong>#'+(i+1)+' · '+esc(x.crime.name)+' <span class="muted">Lv '+x.crime.level+'</span></strong><span class="small">'+rewardText(x.crime.value)+' · +'+x.headroom.toFixed(0)+'% CPR surplus</span></div><div class="squadbody"><table><thead><tr><th>Role</th><th>Member</th><th style="text-align:right">CPR</th></tr></thead><tbody>'+rows+'</tbody></table></div></div>';
    }).join('');
  }
  function renderResultsLegacy() {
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

  function renderOverview(){if(!state.data)return;var box=document.getElementById('koc-levels');if(box){box.innerHTML=DEFAULT_LEVELS.map(function(n){return '<label class="level-option"><input type="checkbox" data-level="'+n+'"'+(state.selectedLevels.indexOf(n)>=0?' checked':'')+'>Lv '+n+'</label>';}).join('');box.querySelectorAll('input').forEach(function(el){el.addEventListener('change',function(){var n=Number(el.getAttribute('data-level'));state.selectedLevels=el.checked?state.selectedLevels.concat([n]):state.selectedLevels.filter(function(x){return x!==n;});state.selectedLevels.sort(function(a,b){return a-b;});gmSet(LEVELS_KEY,state.selectedLevels);state.plan=[];state.unavailable=[];renderResults();});});}var stats=document.getElementById('koc-stats');if(stats)stats.innerHTML='<div class="stat"><b>'+Object.keys(state.data.members).filter(function(id){return !!(state.rosterMembers&&state.rosterMembers[id]);}).length+'</b><span class="muted">Faction members with CPR</span></div><div class="stat"><b>'+CRIMES.filter(function(c){return state.selectedLevels.indexOf(c.level)>=0;}).length+'</b><span class="muted">Selected OC types</span></div><div class="stat"><b>'+state.selectedLevels.length+'/10</b><span class="muted">Levels active</span></div>';var sync=document.getElementById('koc-sync');if(sync)sync.textContent='Last CPR sync: '+timeText(state.lastSync)+' · roster names: '+timeText(state.rosterSync)+' · local cache: 24 hours';}
    function renderAll() { renderOverview(); renderNames(); renderResults(); }


  // TornStats coverage checker integrated into the optimizer; reuses its API key and roster cache.
  function factionPageMembers() {
    return Object.keys(state.rosterMembers || {}).map(function (id) {
      var member = state.rosterMembers[id] || {};
      return { id: String(id), name: member.name || state.names[id] || ('Member ' + id) };
    });
  }

  function fetchCoverageRoster(force) {
    var cached = gmGet(TS_ROSTER_CACHE_KEY, null);
    if (!force && cached && cached.members && Object.keys(cached.members).length && Date.now() - cached.fetchedAt < ROSTER_CACHE_TTL) {
      return Promise.resolve({ data:cached, cached:true });
    }
    var key = keyValue();
    if (!key) return Promise.reject(new Error('Add your TornStats API key in Settings first.'));
    function request(version) {
      return new Promise(function (resolve, reject) {
        GM_xmlhttpRequest({
          method:'GET',
          url:'https://www.tornstats.com/api/' + version + '/' + encodeURIComponent(key) + '/faction/roster',
          timeout:25000,
          headers:{Accept:'application/json'},
          onload:function (response) {
            var json;
            try { json = JSON.parse(response.responseText || '{}'); } catch (e) { reject(new Error('TornStats returned invalid roster JSON.')); return; }
            if (response.status < 200 || response.status >= 300 || json.status !== true || !json.members || typeof json.members !== 'object') {
              reject(new Error((json && json.message) || ('TornStats roster HTTP ' + response.status)));
              return;
            }
            var names = namesFromPayload(json.members);
            if (!Object.keys(names).length) names = namesFromPayload(json);
            var members = {};
            Object.keys(json.members).forEach(function (id) {
              var item = json.members[id] || {};
              members[String(id)] = {
                name:names[String(id)] || (typeof item === 'string' ? item : ''),
                verified:item.verified === 1 || item.verified === '1' || item.verified === true
              };
            });
            if (!Object.keys(members).length) { reject(new Error('TornStats returned an empty faction roster.')); return; }
            resolve({names:names,members:members,fetchedAt:Date.now(),apiVersion:version});
          },
          onerror:function () { reject(new Error('Could not connect to TornStats roster.')); },
          ontimeout:function () { reject(new Error('TornStats roster request timed out.')); }
        });
      });
    }
    return request('v2').catch(function () { return request('v1'); }).then(function (data) {
      gmSet(TS_ROSTER_CACHE_KEY,data);
      state.names = Object.assign({},state.names,data.names || {});
      state.rosterMembers = data.members;
      state.rosterSync = data.fetchedAt;
      return {data:data,cached:false};
    });
  }

  function exportCoverageList(type) {
    var result = state.coverageResult;
    if (!result || !result[type]) return;
    var labels = { missing:'Not on TornStats', unverified:'On TornStats, not verified', verified:'Verified' };
    var items = result[type];
    if (!items.length) { alert('There are no members in this list to export.'); return; }
    function csv(value) { return '"' + String(value == null ? '' : value).replace(/"/g, '""') + '"'; }
    var rows = [['Faction status','Player name','Torn ID']];
    items.forEach(function (member) { rows.push([labels[type], member.name, member.id]); });
    var content = '\\uFEFF' + rows.map(function (row) { return row.map(csv).join(','); }).join('\\r\\n');
    var blob = new Blob([content], { type:'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'kushindo-tornstats-' + type + '-' + new Date().toISOString().slice(0,10) + '.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function renderCoverage(result) {
    state.coverageResult = result;
    var target = document.getElementById('koc-coverage-results');
    if (!target) return;
    function list(items) {
      return items.length ? items.map(function (m) {
        return '<div class="coverage-member"><span>' + esc(m.name) + '</span><span class="muted small">[' + esc(m.id) + ']</span></div>';
      }).join('') : '<div class="muted small">None</div>';
    }
    target.innerHTML =
      '<div class="coverage-grid">' +
        '<div class="coverage-stat"><b>' + result.verified.length + '</b><span>Verified</span></div>' +
        '<div class="coverage-stat"><b>' + result.unverified.length + '</b><span>Unverified</span></div>' +
        '<div class="coverage-stat"><b>' + result.missing.length + '</b><span>Not found</span></div>' +
      '</div>' +
      '<div class="panel"><strong style="color:#d7b45a">EXPORT MEMBER LISTS</strong><div class="row" style="margin-top:9px;gap:6px">' +
        '<button class="gold" data-koc-export="missing"' + (result.missing.length ? '' : ' disabled') + ' style="flex:1;min-width:0;padding:10px 5px">Export Not Found (' + result.missing.length + ')</button>' +
        '<button data-koc-export="unverified"' + (result.unverified.length ? '' : ' disabled') + ' style="flex:1;min-width:0;padding:10px 5px">Export Unverified (' + result.unverified.length + ')</button>' +
        '<button data-koc-export="verified"' + (result.verified.length ? '' : ' disabled') + ' style="flex:1;min-width:0;padding:10px 5px">Export Verified (' + result.verified.length + ')</button>' +
      '</div></div>' +
      '<div class="panel"><strong>Not on TornStats (' + result.missing.length + ')</strong><div class="coverage-list">' + list(result.missing) + '</div></div>' +
      '<div class="panel"><strong>On TornStats, not verified (' + result.unverified.length + ')</strong><div class="coverage-list">' + list(result.unverified) + '</div></div>' +
      '<div class="panel"><strong>Verified (' + result.verified.length + ')</strong><div class="coverage-list">' + list(result.verified) + '</div></div>';
  }

  function runCoverageScan(force) {
    var scan = document.getElementById('koc-coverage-scan');
    var refresh = document.getElementById('koc-coverage-refresh');
    var output = document.getElementById('koc-coverage-status');
    if (state.coverageBusy) return;
    state.coverageBusy = true;
    if (scan) scan.disabled = true;
    if (refresh) refresh.disabled = true;
    if (output) { output.className='status'; output.textContent='Loading the current faction roster from Torn…'; }

    fetchRoster(!!force).then(function () {
      var faction = factionPageMembers();
      if (!faction.length) throw new Error('Torn returned no current faction members. Coverage scan stopped.');
      if (output) { output.className='status'; output.textContent='Comparing ' + faction.length + ' current faction members with TornStats…'; }
      return fetchCoverageRoster(!!force).then(function (response) {
        var roster = response.data.members || {}, missing=[],unverified=[],verified=[];
        faction.forEach(function (member) {
          var record = roster[member.id];
          if (!record) missing.push(member);
          else if (!record.verified) unverified.push(member);
          else verified.push(member);
        });
        renderCoverage({missing:missing,unverified:unverified,verified:verified});
        if (output) {
          output.className='status ok';
          output.textContent='Compared ' + faction.length + ' current faction members. Official Torn roster synced: ' + timeText(state.rosterSync) + '. TornStats roster: ' + (response.cached ? 'cached' : 'freshly retrieved') + '.';
        }
      });
    }).catch(function (error) {
      if (output) { output.className='status err'; output.textContent=error.message; }
    }).finally(function () {
      state.coverageBusy = false;
      if (scan) scan.disabled = false;
      if (refresh) refresh.disabled = false;
    });
  }

  function populateRoleScanner() {
    var crimeSelect=document.getElementById('koc-role-crime');
    var roleSelect=document.getElementById('koc-role-name');
    if(!crimeSelect||!roleSelect)return;
    var previous=crimeSelect.value;
    crimeSelect.innerHTML=CRIMES.slice().sort(function(a,b){return a.level-b.level||a.name.localeCompare(b.name);}).map(function(c){return '<option value="'+esc(c.name)+'">L'+c.level+' · '+esc(c.name)+'</option>';}).join('');
    if(previous&&CRIMES.some(function(c){return c.name===previous;}))crimeSelect.value=previous;
    populateRoleOptions();
  }

  function populateRoleOptions() {
    var crimeSelect=document.getElementById('koc-role-crime');
    var roleSelect=document.getElementById('koc-role-name');
    if(!crimeSelect||!roleSelect)return;
    var crime=CRIMES.find(function(c){return c.name===crimeSelect.value;});
    var previous=roleSelect.value;
    var roles=crime?(crime.slots||[]).map(function(slot){return slot[0];}):[];
    roleSelect.innerHTML=roles.map(function(role){return '<option value="'+esc(role)+'">'+esc(role)+'</option>';}).join('');
    if(previous&&roles.indexOf(previous)>=0)roleSelect.value=previous;
  }

  function renderRoleResults(rows,crimeName,roleName) {
    var target=document.getElementById('koc-role-results');
    if(!target)return;
    var available=rows.filter(function(x){return x.cpr!==null;});
    var missing=rows.length-available.length;
    var html='<div class="coverage-grid"><div class="coverage-stat"><b>'+rows.length+'</b><span>Faction members scanned</span></div><div class="coverage-stat"><b>'+available.length+'</b><span>Have role CPR</span></div><div class="coverage-stat"><b>'+missing+'</b><span>No matching CPR</span></div></div>';
    if(!available.length){target.innerHTML=html+'<div class="status warn">No matching role CPR was found for this crime. Check the selected crime/role and refresh TornStats data.</div>';return;}
    html+='<div class="muted small">Ranked highest CPR first · '+esc(crimeName)+' / '+esc(roleName)+'</div><table><thead><tr><th>#</th><th>Player</th><th>CPR</th><th></th></tr></thead><tbody>';
    available.forEach(function(m,i){html+='<tr><td>'+(i+1)+'</td><td><a href="https://www.torn.com/profiles.php?XID='+encodeURIComponent(m.id)+'" target="_blank" rel="noopener" style="color:#91caff!important">'+esc(m.name)+'</a><div class="muted small">ID '+esc(m.id)+'</div></td><td class="pct">'+m.cpr.toFixed(2)+'%</td><td><button data-koc-role-pick="'+esc(m.id)+'" style="padding:6px 8px">Select</button></td></tr>';});
    rows.filter(function(x){return x.cpr===null;}).forEach(function(m){html+='<tr><td>—</td><td>'+esc(m.name)+'<div class="muted small">ID '+esc(m.id)+'</div></td><td colspan="2" class="missing">No matching CPR data</td></tr>';});
    html+='</tbody></table>';
    target.innerHTML=html;
  }

  function runRoleScan(force) {
    var scan=document.getElementById('koc-role-scan'),refresh=document.getElementById('koc-role-refresh');
    var output=document.getElementById('koc-role-status');
    var crimeName=document.getElementById('koc-role-crime').value;
    var roleName=document.getElementById('koc-role-name').value;
    var crime=CRIMES.find(function(c){return c.name===crimeName;});
    if(state.roleScanBusy)return;
    if(!crime||!roleName){if(output){output.className='status err';output.textContent='Choose a crime and role first.';}return;}
    state.roleScanBusy=true;
    if(scan)scan.disabled=true;if(refresh)refresh.disabled=true;
    if(output){output.className='status';output.textContent=force?'Refreshing faction roster and CPR…':'Loading cached/current faction roster and CPR…';}
    state.roleScanPromise=fetchCpr(!!force).then(function(){
      return fetchRoster(!!force);
    }).then(function(){
      var scenario=scenarioKeyFor(crime.name);
      if(!scenario)throw new Error('TornStats has no CPR scenario matching "'+crime.name+'". No probability will be estimated.');
      var ids=Object.keys(state.rosterMembers||{});
      if(!ids.length)throw new Error('Current faction roster is unavailable. Scan stopped.');
      var rows=ids.map(function(id){
        var memberData=state.data.members[id];
        var rates=memberData&&memberData[scenario]?memberData[scenario]:{};
        var cpr=cprFor({rates:rates},[roleName,0]);
        return {id:id,name:(state.rosterMembers[id]&&state.rosterMembers[id].name)||state.names[id]||('Member '+id),cpr:Number.isFinite(cpr)?cpr:null};
      });
      rows.sort(function(a,b){if(a.cpr===null&&b.cpr!==null)return 1;if(a.cpr!==null&&b.cpr===null)return -1;if(a.cpr===null&&b.cpr===null)return a.name.localeCompare(b.name);return b.cpr-a.cpr||a.name.localeCompare(b.name);});
      renderRoleResults(rows,crime.name,roleName);
      var ranked=rows.filter(function(x){return x.cpr!==null;});
      if(output){output.className='status '+(ranked.length?'ok':'warn');output.textContent='Scanned '+rows.length+' current faction members. '+ranked.length+' have CPR for this exact role; '+(rows.length-ranked.length)+' have no matching CPR data. CPR source: TornStats. Roster synced: '+timeText(state.rosterSync)+'.';}
      var selected=document.getElementById('koc-role-selected');
      if(selected)selected.textContent='No candidate selected. Use Select beside a player to mark your preferred fit.';
    }).catch(function(error){if(output){output.className='status err';output.textContent=error.message;}});
    state.roleScanPromise.then(function(){state.roleScanBusy=false;if(scan)scan.disabled=false;if(refresh)refresh.disabled=false;},function(){state.roleScanBusy=false;if(scan)scan.disabled=false;if(refresh)refresh.disabled=false;});
  }

  function settings() {
    var key = prompt('Enter the TornStats API key associated with your TornStats account. It is stored locally in your userscript manager and sent only to www.tornstats.com.');
    if (key === null) return;
    key = key.trim();
    if (!key) { alert('No key entered.'); return; }
    gmSet(KEY_KEY, key);
    status('Key saved locally. Press Refresh CPR to retrieve faction data.', 'ok');
  }

  function setTornApiKey() {
    var key = prompt('Enter a Torn API key with faction/basic access. It is stored locally in your userscript manager and sent only to api.torn.com.');
    if (key === null) return;
    key = key.trim();
    if (!key) { alert('No key entered.'); return; }
    gmSet(TORN_KEY_KEY, key);
    gmSet(ROSTER_CACHE_KEY, null);
    state.rosterMembers = {};
    state.rosterSync = null;
    status('Torn API key saved locally. Press Refresh CPR to sync the official faction roster.', 'ok');
  }

  function buildPanel() {
    if (document.getElementById(ROOT_ID)) return;
    var style = document.createElement('style'); style.textContent = styleText; document.head.appendChild(style);
    var root = document.createElement('div'); root.id = ROOT_ID;
    root.innerHTML =
      '<div class="head"><div><div class="brand">KUSHINDO OC OPTIMIZER</div><div class="sub">EMPTY HEART. CLEAR MIND. BOUNDLESS SPIRIT.</div></div><div class="head-actions"><button class="icon-btn" id="koc-expand" title="Expand window" aria-label="Expand window" aria-expanded="false">⤢</button><button class="icon-btn" id="koc-settings" title="Settings" aria-label="Settings">⚙</button><button class="close" id="koc-close" title="Close window" aria-label="Close window">×</button></div></div>' +
      '<div class="body"><div class="row koc-tabs"><button class="gold" data-koc-tab="dashboard">Dashboard</button><button data-koc-tab="role-scanner">Role Scanner</button><button data-koc-tab="coverage">TornStats Coverage</button></div><div id="koc-tab-dashboard" class="koc-tab-pane active"><div class="row"><button class="gold" id="koc-generate-big">BUILD BIG-CRIME PLAN</button><button id="koc-generate-count">MAXIMUM SQUADS</button><button id="koc-refresh">Refresh CPR</button><button id="koc-torn-key">Set Torn API Key</button></div>' +
      '<div id="koc-status" class="status warn">Add your TornStats API key using the gear icon, then refresh CPR.</div><div class="row" id="koc-stats"></div>' +
      '<div class="panel"><strong style="color:#d7b45a">OC difficulty levels</strong><div class="muted small">Select levels to include. All 10 are active by default.</div><div id="koc-levels" class="level-grid"></div><div class="row"><button id="koc-select-all">Select all</button><button id="koc-clear-all">Clear all</button></div><div id="koc-sync" class="muted small" style="margin-top:8px">No CPR data loaded</div></div>' +
      '<div class="panel"><strong style="color:#d7b45a">OC allocation plan</strong><div class="muted small" style="margin:5px 0">Minimum-fit matching uses the lowest eligible CPR surplus for each role, saving stronger specialists where possible. Big-Crime Plan prioritizes higher OC levels; Maximum Squads prioritizes smaller crews to fit more completed crimes. Personal minimums remain hard limits. Each member is assigned once.</div><div class="row"><button class="gold" id="koc-export-squads" disabled>Export Completed Squads (CSV)</button></div><div id="koc-results" class="muted">Load CPR and build the plan.</div></div>' +
      '</div><div id="koc-tab-role-scanner" class="koc-tab-pane"><div class="panel"><strong style="color:#d7b45a">FACTION-WIDE ROLE SCANNER</strong><div class="muted small" style="margin:5px 0">Choose any crime and role to rank every current faction member by their TornStats CPR for that exact position. Members without matching CPR remain visible at the bottom.</div><label for="koc-role-crime">Crime</label><select id="koc-role-crime"></select><label for="koc-role-name">Role</label><select id="koc-role-name"></select><div class="row"><button class="gold" id="koc-role-scan">Scan all faction CPR</button><button id="koc-role-refresh">Force refresh &amp; scan</button></div><div id="koc-role-status" class="status warn">Load CPR data, then choose a crime and role.</div><div id="koc-role-selected" class="panel muted">No candidate selected.</div><div id="koc-role-results"></div></div></div><div id="koc-tab-coverage" class="koc-tab-pane">' +
      '<div class="panel"><strong style="color:#d7b45a">TornStats member coverage</strong><div class="muted small" style="margin:5px 0">Check which current Torn faction members are on TornStats and verified. The member list comes directly from the official Torn faction API.</div><div class="row"><button class="gold" id="koc-coverage-scan">Scan faction</button><button id="koc-coverage-refresh">Refresh roster</button></div><div id="koc-coverage-status" class="status warn">Open the faction Members roster page, then scan.</div><div id="koc-coverage-results"></div></div>' +
      '</div>' +
      '<div class="footer">Version ' + VERSION + ' · Official Torn faction roster + TornStats CPR · Roster cache: 24 hours · CPR cache: 24 hours</div></div>';
    document.body.appendChild(root);

    function applyKocResponsiveSize() {
      var width = Math.max(320, Math.min(680, Math.floor(window.innerWidth * 0.46), window.innerWidth - 24));
      var height = Math.max(320, Math.min(1000, Math.floor(window.innerHeight * (root.classList.contains('koc-expanded') ? 0.88 : 0.72)), window.innerHeight - 32));
      root.style.setProperty('width', width + 'px', 'important');
      root.style.setProperty('max-width', 'calc(100vw - 24px)', 'important');
      root.style.setProperty('height', height + 'px', 'important');
      root.style.setProperty('max-height', 'calc(100vh - 24px)', 'important');
    }
    window.addEventListener('resize', applyKocResponsiveSize);
    applyKocResponsiveSize();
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
      var opening = getComputedStyle(root).display === 'none';
      root.style.display = opening ? 'flex' : 'none';
      if (opening) launcher.classList.add('active'); else launcher.classList.remove('active');
      applyKocResponsiveSize();
    });
    root.querySelector('#koc-close').addEventListener('click', function () {
      root.style.display='none';
      launcher.classList.remove('active');
    });
    root.querySelector('#koc-expand').addEventListener('click', function () {
      var expanded = root.classList.toggle('koc-expanded');
      var button = root.querySelector('#koc-expand');
      button.textContent = expanded ? '⤡' : '⤢';
      button.title = expanded ? 'Collapse window' : 'Expand window';
      button.setAttribute('aria-label', button.title);
      button.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      applyKocResponsiveSize();
    });
    root.querySelector('#koc-settings').addEventListener('click', settings);
    root.querySelector('#koc-torn-key').addEventListener('click', setTornApiKey);
    root.querySelectorAll('[data-koc-tab]').forEach(function (button) {
      button.addEventListener('click', function () {
        var tab = button.getAttribute('data-koc-tab');
        root.querySelectorAll('.koc-tab-pane').forEach(function (pane) { pane.classList.toggle('active', pane.id === 'koc-tab-' + tab); });
        root.querySelectorAll('[data-koc-tab]').forEach(function (item) { item.classList.toggle('gold', item === button); });
      });
    });
    populateRoleScanner();
    root.querySelector('#koc-role-crime').addEventListener('change',populateRoleOptions);
    root.querySelector('#koc-role-scan').addEventListener('click',function(){runRoleScan(false);});
    root.querySelector('#koc-role-refresh').addEventListener('click',function(){runRoleScan(true);});
    root.querySelector('#koc-role-results').addEventListener('click',function(event){
      var button=event.target.closest('[data-koc-role-pick]');
      if(!button)return;
      var id=button.getAttribute('data-koc-role-pick');
      var row=(state.rosterMembers||{})[id]||{};
      var crime=document.getElementById('koc-role-crime').value;
      var role=document.getElementById('koc-role-name').value;
      var text='Selected candidate: '+(row.name||state.names[id]||('Member '+id))+' (ID '+id+') · '+crime+' · '+role+'. This is a manual selection only; no OC assignment was made.';
      var selected=document.getElementById('koc-role-selected');
      if(selected)selected.textContent=text;
    });
    root.querySelector('#koc-coverage-results').addEventListener('click', function (event) { var button = event.target.closest('[data-koc-export]'); if (button) exportCoverageList(button.getAttribute('data-koc-export')); });
    root.querySelector('#koc-export-squads').addEventListener('click', exportCompletedSquads);
    root.querySelector('#koc-coverage-scan').addEventListener('click', function () { runCoverageScan(false); });
    root.querySelector('#koc-coverage-refresh').addEventListener('click', function () { runCoverageScan(true); });
    root.querySelector('#koc-select-all').addEventListener('click',function(){state.selectedLevels=DEFAULT_LEVELS.slice();gmSet(LEVELS_KEY,state.selectedLevels);state.plan=[];state.unavailable=[];renderOverview();renderResults();});
    root.querySelector('#koc-clear-all').addEventListener('click',function(){state.selectedLevels=[];gmSet(LEVELS_KEY,state.selectedLevels);state.plan=[];state.unavailable=[];renderOverview();renderResults();});
    function buildPlan(strategy){
      try{var result=generatePlan(strategy);renderResults();var label=strategy==='count'?'Maximum Squads':'Big-Crime Priority';var assigned=result.plan.reduce(function(n,x){return n+x.assignment.length;},0);status(label+' plan built: '+result.plan.length+' completed crime squad(s), '+assigned+' member assignments. Minimum-fit matching used; no member is double-assigned and no CPR minimum was relaxed.',result.plan.length?'ok':'warn');}
      catch(e){status(e.message,'err');}
    }
    root.querySelector('#koc-generate-big').addEventListener('click',function(){buildPlan('big');});
    root.querySelector('#koc-generate-count').addEventListener('click',function(){buildPlan('count');});
    root.querySelector('#koc-refresh').addEventListener('click', function () {
      if (state.busy) return;
      state.busy = true; var button = root.querySelector('#koc-refresh'); button.disabled = true;
      status('Requesting faction CPR from TornStats…', '');
      fetchCpr(true).then(function (data) {
        state.squads = []; state.plan=[]; state.unavailable=[]; renderAll();
        renderResults();
        var matchedNames = Object.keys(data.members).filter(function (id) { return !!state.names[id]; }).length;
        status('CPR refreshed: ' + Object.keys(data.members).length + ' members received. Names matched to CPR members: ' + matchedNames + '.' + (state.rosterWarning ? ' Roster lookup issue: ' + state.rosterWarning : '') + (state.rosterDiagnostic ? ' Diagnostic: ' + state.rosterDiagnostic : ''), state.rosterWarning && !matchedNames ? 'warn' : 'ok');
      }).catch(function (e) { status(e.message, 'err'); }).finally(function () { state.busy = false; button.disabled = false; });
    });

    var rosterCached = gmGet(ROSTER_CACHE_KEY, null);
    if (rosterCached && rosterCached.members && Object.keys(rosterCached.members).length && Date.now() - rosterCached.fetchedAt < ROSTER_CACHE_TTL) {
      state.names = rosterCached.names || {};
      state.rosterMembers = rosterCached.members;
      state.rosterSync = rosterCached.fetchedAt;
    }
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