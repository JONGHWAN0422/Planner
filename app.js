/* 목표 플래너 — 앱 로직 (모든 기기 자동 동기화) */
  'use strict';
  var UI_KEY = 'grit-planner-ui';
  var LV = ['year','month','week','day'];
  var LVN = {year:'연간', month:'월간', week:'주간', day:'일간'};
  var LVS = {year:'연', month:'월', week:'주', day:'일'};
  var REPN = {year:'매년', month:'매월', week:'매주', day:'매일'};
  var PREVN = {year:'작년', month:'지난달', week:'지난주', day:'어제'};
  var UNIT = {year:'년', month:'개월', week:'주', day:'일'};
  var PARENT = {month:'year', week:'month', day:'week'};
  var CHILD = {year:'month', month:'week', week:'day'};
  var PAL = ['#5b7b9a','#6f9580','#b08a5e','#8a7aa3','#5f9196','#b07878','#7d8f5c','#7f858d'];
  var WD = ['일','월','화','수','목','금','토'];
  var WD_ORDER = [1,2,3,4,5,6,0];
  var ALL_DAYS = [0,1,2,3,4,5,6];
  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  /* ---------- helpers ---------- */
  function $(id){ return document.getElementById(id); }
  function el(tag, cls, text){ var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function clean(s){ return String(s || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim(); }
  function isEnter(e){ return e.key === 'Enter' && !e.isComposing && e.keyCode !== 229; }

  /* ---------- dates & period keys ---------- */
  function today(){ var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  function ymd(d){ return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s){ var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +(p[2] || 1)); }
  function addDays(d, n){ return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function daysIn(y, m){ return new Date(y, m + 1, 0).getDate(); }
  function monday(d){ return addDays(d, -((d.getDay() + 6) % 7)); }
  function sameDay(a, b){ return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }

  function keyOf(level, d){
    if (level === 'year') return 'y:' + d.getFullYear();
    if (level === 'month') return 'm:' + d.getFullYear() + '-' + pad(d.getMonth() + 1);
    if (level === 'week') return 'w:' + ymd(monday(d));
    return 'd:' + ymd(d);
  }
  function levelOf(k){ return {y:'year', m:'month', w:'week', d:'day'}[k.charAt(0)]; }
  function startOf(k){
    var v = k.slice(2);
    if (k.charAt(0) === 'y') return new Date(+v, 0, 1);
    return parseYmd(v);
  }
  function shiftKey(k, n){
    var s = startOf(k), L = levelOf(k);
    if (L === 'year') return keyOf(L, new Date(s.getFullYear() + n, 0, 1));
    if (L === 'month') return keyOf(L, new Date(s.getFullYear(), s.getMonth() + n, 1));
    if (L === 'week') return keyOf(L, addDays(s, 7 * n));
    return keyOf(L, addDays(s, n));
  }
  function shiftDate(d, level, n){
    var y = d.getFullYear(), m = d.getMonth(), t;
    if (level === 'year'){ t = new Date(y + n, m, 1); }
    else if (level === 'month'){ t = new Date(y, m + n, 1); }
    else if (level === 'week'){ return addDays(d, 7 * n); }
    else { return addDays(d, n); }
    return new Date(t.getFullYear(), t.getMonth(), Math.min(d.getDate(), daysIn(t.getFullYear(), t.getMonth())));
  }
  // week belongs to the month containing its Thursday
  function containKey(k){
    var L = levelOf(k);
    if (L === 'year') return null;
    if (L === 'month') return 'y:' + k.slice(2, 6);
    if (L === 'week') return keyOf('month', addDays(startOf(k), 3));
    return keyOf('week', startOf(k));
  }
  function subKeys(k){
    var L = levelOf(k), s = startOf(k), out = [], i;
    if (L === 'year'){ for (i = 0; i < 12; i++) out.push(keyOf('month', new Date(s.getFullYear(), i, 1))); }
    else if (L === 'month'){
      var w = monday(s);
      for (i = 0; i < 7; i++){
        var th = addDays(w, 3);
        if (th.getFullYear() === s.getFullYear() && th.getMonth() === s.getMonth()) out.push(keyOf('week', w));
        else if (out.length) break;
        w = addDays(w, 7);
      }
    } else if (L === 'week'){ for (i = 0; i < 7; i++) out.push(keyOf('day', addDays(s, i))); }
    return out;
  }
  function weekInfo(k){
    var s = startOf(k), th = addDays(s, 3), e = addDays(s, 6);
    return {
      name: (th.getMonth() + 1) + '월 ' + Math.ceil(th.getDate() / 7) + '주차',
      range: (s.getMonth() + 1) + '.' + s.getDate() + ' – ' + (e.getMonth() + 1) + '.' + e.getDate()
    };
  }
  function label(k){
    var s = startOf(k);
    switch (levelOf(k)){
      case 'year': return s.getFullYear() + '년';
      case 'month': return s.getFullYear() + '년 ' + (s.getMonth() + 1) + '월';
      case 'week': var w = weekInfo(k); return w.name + ' (' + w.range + ')';
      default: return (s.getMonth() + 1) + '월 ' + s.getDate() + '일 (' + WD[s.getDay()] + ')';
    }
  }
  function shortLabel(k){
    var s = startOf(k);
    switch (levelOf(k)){
      case 'year': return String(s.getFullYear());
      case 'month': return (s.getMonth() + 1) + '월';
      default: return (s.getMonth() + 1) + '/' + s.getDate();
    }
  }
  function fmtDate(d){ return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' (' + WD[d.getDay()] + ')'; }

  /* ---------- data ---------- */
  var DEFAULT_CATS = [
    { id:'c-project', name:'프로젝트', color:'#e8590c' }, { id:'c-study', name:'공부', color:'#f08c00' },
    { id:'c-exam', name:'시험', color:'#d6336c' }, { id:'c-deadline', name:'서류마감', color:'#5c7cfa' },
    { id:'c-meet', name:'약속', color:'#1098ad' }, { id:'c-health', name:'건강', color:'#12b886' },
    { id:'c-exercise', name:'운동', color:'#2f9e44' }, { id:'c-personal', name:'개인', color:'#868e96' }
  ];
  var SWATCHES = ['#e8590c','#f08c00','#fab005','#2f9e44','#12b886','#1098ad','#1c7ed6','#5c7cfa','#7950f2','#d6336c','#e03131','#868e96'];
  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/, TIME_RE = /^\d{2}:\d{2}$/;
  function isHexColor(c){ return /^#[0-9a-fA-F]{6}$/.test(c || ''); }
  function normCats(arr){
    if (!Array.isArray(arr)) return DEFAULT_CATS.map(function(c){ return { id:c.id, name:c.name, color:c.color }; });
    return arr.filter(Boolean).map(function(c){ return { id:String(c.id || uid()), name:String(c.name || ''), color:isHexColor(c.color) ? c.color.toLowerCase() : '#868e96' }; });
  }
  function trueKeys(o){ var r = {}; if (o && typeof o === 'object') Object.keys(o).forEach(function(k){ if (o[k] && DATE_RE.test(k)) r[k] = true; }); return r; }
  function normEvent(e){
    if (!e || !DATE_RE.test(e.start || '')) return null;
    var o = { id:String(e.id || uid()), ts:(typeof e.ts === 'number' ? e.ts : 0), kind:(e.kind === 'task' ? 'task' : 'event'),
              title:String(e.title || ''), start:e.start, end:(DATE_RE.test(e.end || '') && e.end > e.start) ? e.end : null,
              time:TIME_RE.test(e.time || '') ? e.time : '', endTime:TIME_RE.test(e.endTime || '') ? e.endTime : '',
              catId:String(e.catId || ''), color:isHexColor(e.color) ? e.color.toLowerCase() : '',
              repeat:null, until:null, dday:!!e.dday, areaId:String(e.areaId || ''), memo:String(e.memo || ''),
              done:!!e.done, checks:{}, skip:{} };
    if (!o.time) o.endTime = '';
    if (o.kind === 'task') o.endTime = '';
    var f = e.repeat && e.repeat.freq;
    if (!o.end && (f === 'daily' || f === 'weekly' || f === 'monthly' || f === 'yearly')){
      o.repeat = { freq:f };
      if (f === 'weekly'){
        var ds = (Array.isArray(e.repeat.days) ? e.repeat.days : []).filter(function(n){ return n >= 0 && n <= 6; });
        o.repeat.days = ds.length ? ds : [parseYmd(o.start).getDay()];
      }
      o.until = (DATE_RE.test(e.until || '') && e.until >= o.start) ? e.until : null;
      o.checks = trueKeys(e.checks); o.skip = trueKeys(e.skip);
      o.done = false; o.dday = false;
    }
    return o;
  }
  function blank(){ return { v:2, core:'', areas:[], items:[], cats:normCats(null), events:[] }; }

  function fromV1(d){
    var s = blank();
    s.core = clean(d && d.core);
    var arr = (d && Array.isArray(d.areas)) ? d.areas : [];
    arr.forEach(function(n){
      n = clean(n);
      if (n) s.areas.push({ id:uid(), name:n, c:s.areas.length % PAL.length });
    });
    return s;
  }

  function normItem(it){
    if (!it || LV.indexOf(it.level) < 0 || typeof it.period !== 'string' || levelOf(it.period) !== it.level) return null;
    var o = { id:String(it.id || uid()), ts:(typeof it.ts === 'number' ? it.ts : 0), areaId:String(it.areaId || ''), level:it.level, period:it.period,
              text:String(it.text || ''), done:!!it.done, parentId:it.parentId ? String(it.parentId) : null,
              repeat:null, end:null, checks:{} };
    if (it.repeat){
      o.repeat = {};
      if (o.level === 'day'){
        var ds = Array.isArray(it.repeat.days) ? it.repeat.days.filter(function(n){ return n >= 0 && n <= 6; }) : [];
        o.repeat.days = ds.length ? ds : ALL_DAYS.slice();
      }
      o.end = (typeof it.end === 'string' && levelOf(it.end) === o.level) ? it.end : null;
      if (it.checks && typeof it.checks === 'object'){
        Object.keys(it.checks).forEach(function(k){ if (it.checks[k]) o.checks[k] = true; });
      }
      o.done = false;
    }
    return o;
  }

  function normalize(d){
    if (!d || typeof d !== 'object') return blank();
    if (d.v !== 2) return fromV1(d);
    var s = blank();
    s.core = String(d.core || '');
    s.areas = (Array.isArray(d.areas) ? d.areas : []).filter(Boolean).map(function(a, i){
      return { id:String(a.id || uid()), name:String(a.name || ''), c:(typeof a.c === 'number' ? a.c : i) % PAL.length };
    });
    var ids = {};
    s.areas.forEach(function(a){ ids[a.id] = true; });
    s.items = (Array.isArray(d.items) ? d.items : []).map(normItem).filter(function(x){ return x && ids[x.areaId]; });
    if (Array.isArray(d.cats)) s.cats = normCats(d.cats);
    s.events = (Array.isArray(d.events) ? d.events : []).map(normEvent).filter(Boolean);
    return s;
  }

  /* ---------- state & cloud sync ---------- */
  var state = blank();
  var ui = { tab:'plan', filter:'all', mLevel:'day', trendLevel:'week', showStruct:false };
  try { var u = JSON.parse(localStorage.getItem(UI_KEY) || '{}'); for (var p in ui) if (u[p]) ui[p] = u[p]; } catch (e) {}
  var anchor = today();
  var addRep = {};
  var lastArea = null;
  var pendingFocus = null;

  var backend = null;      // auth + database adapter (Firebase, or mock for testing)
  var live = null;         // active subscription for the signed-in user
  var synced = { meta:null, items:new Map(), events:new Map() };   // last state known to be in the cloud
  var flushTimer = null;
  var pendingWrites = 0;
  var writeError = false;
  var online = navigator.onLine;
  var pendingRender = false;

  function setStatus(msg, err){ var s = $('status'); s.textContent = msg; s.classList.toggle('err', !!err); }
  function refreshStatus(){
    if (!online) setStatus('오프라인 · 연결되면 자동 동기화', true);
    else if (writeError) setStatus('동기화 실패 · 잠시 후 다시 시도', true);
    else if (flushTimer || pendingWrites > 0) setStatus('저장 중…');
    else setStatus('모든 기기에 동기화됨');
  }
  window.addEventListener('online', function(){ online = true; refreshStatus(); });
  window.addEventListener('offline', function(){ online = false; refreshStatus(); });

  function metaOf(s){
    return { core:String(s.core || ''), areas:s.areas.map(function(a){ return { id:a.id, name:a.name, c:a.c }; }), cats:normCats(s.cats) };
  }

  // Every edit calls save(); changes are batched and only the pieces that changed are written.
  function save(now){
    clearTimeout(flushTimer);
    flushTimer = setTimeout(flush, now ? 0 : 400);
    refreshStatus();
  }
  function flush(){
    flushTimer = null;
    if (!live){ refreshStatus(); return; }
    var mj = JSON.stringify(metaOf(state));
    if (mj !== synced.meta){ synced.meta = mj; track(live.setMeta(JSON.parse(mj))); }
    var cur = new Map();
    state.items.forEach(function(it){ cur.set(it.id, JSON.stringify(it)); });
    cur.forEach(function(j, id){
      if (synced.items.get(id) !== j){ synced.items.set(id, j); track(live.setItem(id, JSON.parse(j))); }
    });
    Array.from(synced.items.keys()).forEach(function(id){
      if (!cur.has(id)){ synced.items.delete(id); track(live.deleteItem(id)); }
    });
    var curE = new Map();
    state.events.forEach(function(e){ curE.set(e.id, JSON.stringify(e)); });
    curE.forEach(function(j, id){
      if (synced.events.get(id) !== j){ synced.events.set(id, j); track(live.setEvent(id, JSON.parse(j))); }
    });
    Array.from(synced.events.keys()).forEach(function(id){
      if (!curE.has(id)){ synced.events.delete(id); track(live.deleteEvent(id)); }
    });
    refreshStatus();
  }
  function track(p){
    pendingWrites++;
    Promise.resolve(p).then(function(){
      pendingWrites--; writeError = false; refreshStatus();
    }, function(err){
      pendingWrites--; writeError = true; refreshStatus();
      console.error('sync write failed', err);
    });
  }
  window.addEventListener('pagehide', function(){ if (flushTimer){ clearTimeout(flushTimer); flush(); } });
  document.addEventListener('visibilitychange', function(){
    if (document.visibilityState === 'hidden' && flushTimer){ clearTimeout(flushTimer); flush(); }
    if (document.visibilityState === 'visible' && live && !sameDay(anchor, today()) && !isEditing()){
      anchor = today(); render();   // app left open overnight: jump to the new day
    }
  });

  // Changes coming from other devices
  function applyRemoteMeta(data){
    var m = {
      core:String((data && data.core) || ''),
      areas:((data && Array.isArray(data.areas)) ? data.areas : []).filter(Boolean).map(function(a, i){
        return { id:String(a.id || uid()), name:String(a.name || ''), c:(typeof a.c === 'number' ? a.c : i) % PAL.length };
      }),
      cats:normCats(data && data.cats)
    };
    var j = JSON.stringify(m);
    if (j === synced.meta) return false;
    synced.meta = j;
    state.core = m.core;
    state.areas = m.areas;
    state.cats = m.cats;
    return true;
  }
  function applyRemoteEvents(changes){
    var touched = false;
    changes.forEach(function(ch){
      if (ch.type === 'removed'){
        synced.events.delete(ch.id);
        var n = state.events.length;
        state.events = state.events.filter(function(x){ return x.id !== ch.id; });
        if (state.events.length !== n) touched = true;
        return;
      }
      var e = normEvent(Object.assign({}, ch.data, { id:ch.id }));
      if (!e) return;
      var j = JSON.stringify(e);
      if (synced.events.get(ch.id) === j) return;
      synced.events.set(ch.id, j);
      var idx = -1;
      for (var i = 0; i < state.events.length; i++) if (state.events[i].id === ch.id){ idx = i; break; }
      if (idx >= 0) state.events[idx] = e; else state.events.push(e);
      touched = true;
    });
    if (touched) state.events.sort(function(a, b){ return (a.ts || 0) - (b.ts || 0); });
    return touched;
  }
  function applyRemoteItems(changes){
    var touched = false;
    changes.forEach(function(ch){
      if (ch.type === 'removed'){
        synced.items.delete(ch.id);
        var n = state.items.length;
        state.items = state.items.filter(function(x){ return x.id !== ch.id; });
        if (state.items.length !== n){
          touched = true;
          state.items.forEach(function(c){ if (c.parentId === ch.id) c.parentId = null; });
        }
        return;
      }
      var data = Object.assign({}, ch.data, { id:ch.id });
      var it = normItem(data);
      if (!it) return;
      var j = JSON.stringify(it);
      if (synced.items.get(ch.id) === j) return;
      synced.items.set(ch.id, j);
      var idx = -1;
      for (var i = 0; i < state.items.length; i++) if (state.items[i].id === ch.id){ idx = i; break; }
      if (idx >= 0) state.items[idx] = it; else state.items.push(it);
      touched = true;
    });
    if (touched) state.items.sort(function(a, b){ return (a.ts || 0) - (b.ts || 0); });
    return touched;
  }

  function isEditing(){
    var a = document.activeElement;
    if (!a || a === document.body) return false;
    if ($('authView').contains(a)) return false;
    // an empty "add" box that merely has focus is not real typing
    if (a.tagName === 'INPUT' && a.closest('.add') && !a.value) return false;
    return a.isContentEditable || a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT';
  }
  // Never redraw under the user's cursor: wait until they finish typing or close the dialog.
  function scheduleRender(){
    if (!$('app').hidden && (!$('overlay').hidden || isEditing())){ pendingRender = true; return; }
    var a = document.activeElement;
    var col = a && a.tagName === 'INPUT' && a.closest('.add') ? a.closest('.col') : null;
    render();
    if (col){   // keep the cursor in the same quick-add box after a remote refresh
      var inp = document.querySelector('.col[data-level="' + col.dataset.level + '"] .add input');
      if (inp) inp.focus();
    }
  }
  if (new URLSearchParams(location.search).has('mock')){
    window.__planner = { state:function(){ return state; }, pending:function(){ return pendingRender; }, synced:function(){ return synced; } };
  }
  document.addEventListener('focusout', function(){
    setTimeout(function(){
      if (pendingRender && !isEditing() && $('overlay').hidden) render();
    }, 60);
  });

  function saveUi(){ try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch (e) {} }

  var toastTimer = null;
  function toast(msg){
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function(){ t.classList.remove('show'); }, 2800);
  }

  /* ---------- model queries ---------- */
  function areaById(id){ for (var i = 0; i < state.areas.length; i++) if (state.areas[i].id === id) return state.areas[i]; return null; }
  function areaIndex(id){ for (var i = 0; i < state.areas.length; i++) if (state.areas[i].id === id) return i; return 999; }
  function areaName(a){ return (a && clean(a.name)) || '이름 없는 영역'; }
  function itemById(id){ for (var i = 0; i < state.items.length; i++) if (state.items[i].id === id) return state.items[i]; return null; }

  function occurs(it, k){
    if (levelOf(k) !== it.level) return false;
    if (!it.repeat) return it.period === k;
    if (k < it.period) return false;
    if (it.end && k > it.end) return false;
    if (it.level === 'day' && it.repeat.days) return it.repeat.days.indexOf(startOf(k).getDay()) >= 0;
    return true;
  }
  function isDone(it, k){ return it.repeat ? !!it.checks[k] : !!it.done; }
  function setDone(it, k, v){
    if (it.repeat){ if (v) it.checks[k] = true; else delete it.checks[k]; }
    else it.done = v;
  }
  function itemsAt(k, areaId){
    var list = state.items.filter(function(it){
      return (!areaId || areaId === 'all' || it.areaId === areaId) && occurs(it, k);
    });
    if (!areaId || areaId === 'all'){
      list = list.map(function(it, i){ return [it, i]; })
        .sort(function(a, b){ return (areaIndex(a[0].areaId) - areaIndex(b[0].areaId)) || (a[1] - b[1]); })
        .map(function(x){ return x[0]; });
    }
    return list;
  }
  function statsAt(k, areaId){
    var t = 0, d = 0;
    state.items.forEach(function(it){
      if (areaId && it.areaId !== areaId) return;
      if (occurs(it, k) && clean(it.text)){ t++; if (isDone(it, k)) d++; }
    });
    return { t:t, d:d, r:t ? d / t : null };
  }
  function kidStats(p, k){
    var kids = state.items.filter(function(c){ return c.parentId === p.id; });
    if (!kids.length) return null;
    var subs = subKeys(k), t = 0, d = 0;
    kids.forEach(function(c){ subs.forEach(function(sk){ if (occurs(c, sk)){ t++; if (isDone(c, sk)) d++; } }); });
    return { t:t, d:d };
  }
  function repText(it){
    if (!it.repeat) return '';
    if (it.level !== 'day') return REPN[it.level];
    var ds = WD_ORDER.filter(function(n){ return it.repeat.days.indexOf(n) >= 0; });
    if (ds.length === 7) return '매일';
    if (ds.join() === '1,2,3,4,5') return '평일';
    if (ds.join() === '6,0') return '주말';
    return ds.map(function(n){ return WD[n]; }).join('·');
  }
  function pct(r){ return r == null ? '—' : Math.round(r * 100) + '%'; }

  function addItem(areaId, level, k, text, rep){
    var it = { id:uid(), ts:Date.now(), areaId:areaId, level:level, period:k, text:text, done:false, parentId:null, repeat:null, end:null, checks:{} };
    if (rep) it.repeat = level === 'day' ? { days:ALL_DAYS.slice() } : {};
    state.items.push(it);
    save();
    return it;
  }
  function hardDelete(it){
    state.items = state.items.filter(function(x){ return x !== it; });
    state.items.forEach(function(c){ if (c.parentId === it.id) c.parentId = null; });
    save();
  }
  function stopRepeat(it, k){
    var prev = shiftKey(k, -1);
    if (prev < it.period){ hardDelete(it); return; }
    it.end = prev;
    Object.keys(it.checks).forEach(function(ck){ if (ck >= k) delete it.checks[ck]; });
    save();
  }

  /* ---------- structure ---------- */
  function syncAreaLabels(a){
    document.querySelectorAll('[data-area-name="' + a.id + '"]').forEach(function(n){ n.textContent = areaName(a); });
  }
  function renderStructure(){
    var core = $('coreText');
    if (document.activeElement !== core) core.textContent = state.core;
    var box = $('areaChips');
    box.innerHTML = '';
    $('areaCount').textContent = state.areas.length ? '· ' + state.areas.length + '개' : '';
    state.areas.forEach(function(a){
      var chip = el('div', 'achip');
      var dot = el('span', 'dot'); dot.style.background = PAL[a.c];
      var nm = el('span', 'nm', a.name);
      nm.contentEditable = 'true'; nm.spellcheck = false; nm.dataset.areaEdit = a.id;
      nm.setAttribute('role', 'textbox'); nm.setAttribute('aria-label', '핵심 영역 이름');
      nm.addEventListener('input', function(){ a.name = clean(nm.textContent); syncAreaLabels(a); save(); });
      nm.addEventListener('keydown', function(e){ if (isEnter(e) || e.key === 'Escape'){ e.preventDefault(); nm.blur(); } });
      nm.addEventListener('paste', plainPaste);
      nm.addEventListener('blur', function(){ if (nm.textContent !== a.name) nm.textContent = a.name; });
      var x = el('button', 'x', '×'); x.type = 'button'; x.setAttribute('aria-label', '영역 삭제');
      x.addEventListener('click', function(){ deleteArea(a); });
      chip.appendChild(dot); chip.appendChild(nm); chip.appendChild(x);
      box.appendChild(chip);
    });
    var add = el('button', 'add-area', '+ 영역 추가'); add.type = 'button';
    add.addEventListener('click', function(){
      var used = state.areas.map(function(a){ return a.c; });
      var c = 0; for (var i = 0; i < PAL.length; i++){ if (used.indexOf(i) < 0){ c = i; break; } c = state.areas.length % PAL.length; }
      var a = { id:uid(), name:'', c:c };
      state.areas.push(a); save(); render();
      var n = document.querySelector('[data-area-edit="' + a.id + '"]'); if (n) n.focus();
    });
    box.appendChild(add);
  }
  function deleteArea(a){
    var n = state.items.filter(function(it){ return it.areaId === a.id; }).length;
    var msg = '‘' + areaName(a) + '’ 영역을 삭제할까요?' + (n ? '\n이 영역의 목표 ' + n + '개와 체크 기록도 함께 삭제됩니다.' : '');
    if (!confirm(msg)) return;
    state.areas = state.areas.filter(function(x){ return x !== a; });
    state.items = state.items.filter(function(it){ return it.areaId !== a.id; });
    if (ui.filter === a.id) ui.filter = 'all';
    save(); render();
  }
  function plainPaste(e){
    e.preventDefault();
    var t = (e.clipboardData || window.clipboardData).getData('text').replace(/\s+/g, ' ');
    document.execCommand('insertText', false, t);
  }

  /* ---------- top bar ---------- */
  function renderBar(){
    if (['plan', 'cal', 'dash'].indexOf(ui.tab) < 0) ui.tab = 'plan';
    [['tabPlan', 'plan', 'planView'], ['tabCal', 'cal', 'calView'], ['tabDash', 'dash', 'dashView']].forEach(function(t){
      $(t[0]).classList.toggle('on', ui.tab === t[1]);
      $(t[0]).setAttribute('aria-selected', ui.tab === t[1]);
      $(t[2]).hidden = ui.tab !== t[1];
    });
    $('planBar').hidden = ui.tab === 'cal';
    $('dateLabel').textContent = (ui.tab === 'dash' ? '기준일 ' : '') + fmtDate(anchor);
    $('dateInput').value = ymd(anchor);
    $('dToday').disabled = sameDay(anchor, today());

    var fc = $('filterChips');
    fc.innerHTML = '';
    fc.hidden = ui.tab !== 'plan';
    if (ui.filter !== 'all' && !areaById(ui.filter)) ui.filter = 'all';
    var mk = function(id, name, color){
      var b = el('button', 'fchip' + (ui.filter === id ? ' on' : '')); b.type = 'button';
      if (color){ var d = el('span', 'dot'); d.style.background = color; b.appendChild(d); }
      var s = el('span', null, name); if (id !== 'all') s.dataset.areaName = id;
      b.appendChild(s);
      b.addEventListener('click', function(){ ui.filter = id; render(); });
      fc.appendChild(b);
    };
    mk('all', '전체 영역');
    state.areas.forEach(function(a){ mk(a.id, areaName(a), PAL[a.c]); });
  }

  /* ---------- plan view ---------- */
  function renderPlan(){
    renderDday($('ddayPlan'));
    var seg = $('lvSeg');
    seg.innerHTML = '';
    LV.forEach(function(level){
      var s = statsAt(keyOf(level, anchor), ui.filter === 'all' ? null : ui.filter);
      var b = el('button', ui.mLevel === level ? 'on' : null); b.type = 'button';
      b.appendChild(document.createTextNode(LVN[level]));
      b.appendChild(el('small', null, s.t ? pct(s.r) : '—'));
      b.addEventListener('click', function(){ ui.mLevel = level; render(); });
      seg.appendChild(b);
    });

    var cols = $('cols');
    cols.innerHTML = '';
    LV.forEach(function(level){ cols.appendChild(buildCol(level)); });

    if (pendingFocus){
      var inp = cols.querySelector('.col[data-level="' + pendingFocus + '"] .add input');
      if (inp) inp.focus();
      pendingFocus = null;
    }
  }

  function buildCol(level){
    var k = keyOf(level, anchor);
    var areaId = ui.filter === 'all' ? null : ui.filter;
    var list = itemsAt(k, ui.filter);
    var st = statsAt(k, areaId);

    var col = el('section', 'col' + (ui.mLevel === level ? ' show' : ''));
    col.dataset.level = level;

    var head = el('div', 'col-head');
    var top = el('div', 'ch-top');
    top.appendChild(el('div', 'lv', LVN[level] + ' 목표'));
    var rate = el('div', 'rate', st.t ? pct(st.r) : '');
    if (st.t) rate.appendChild(el('small', null, st.d + '/' + st.t));
    top.appendChild(rate);
    head.appendChild(top);

    var per = el('div', 'ch-period');
    var pv = el('button', 'mini', '‹'); pv.type = 'button'; pv.setAttribute('aria-label', '이전 ' + LVS[level]);
    pv.addEventListener('click', function(){ anchor = shiftDate(anchor, level, -1); render(); });
    var nx = el('button', 'mini', '›'); nx.type = 'button'; nx.setAttribute('aria-label', '다음 ' + LVS[level]);
    nx.addEventListener('click', function(){ anchor = shiftDate(anchor, level, 1); render(); });
    var pl = el('div', 'pl');
    if (level === 'week'){ var wi = weekInfo(k); var b = el('b', null, wi.name); pl.appendChild(b); pl.appendChild(document.createTextNode(' · ' + wi.range)); }
    else pl.appendChild(el('b', null, label(k)));
    per.appendChild(pv); per.appendChild(pl); per.appendChild(nx);
    head.appendChild(per);

    var tr = el('div', 'track'); var bar = el('div', 'bar'); bar.style.width = (st.r ? Math.round(st.r * 100) : 0) + '%';
    tr.appendChild(bar); head.appendChild(tr);
    col.appendChild(head);

    var body = el('div', 'list');
    if (!list.length) body.appendChild(el('div', 'empty-msg', '이 기간의 ' + LVN[level] + ' 목표가 없습니다'));
    list.forEach(function(it){ body.appendChild(buildItem(it, k)); });
    col.appendChild(body);

    col.appendChild(buildAdd(level, k));
    return col;
  }

  function buildItem(it, k){
    var done = isDone(it, k);
    var row = el('div', 'item' + (done ? ' done' : ''));

    var ck = el('button', 'ck'); ck.type = 'button'; ck.innerHTML = CHECK;
    ck.setAttribute('aria-label', done ? '완료 취소' : '완료 표시');
    ck.setAttribute('aria-pressed', done);
    ck.addEventListener('click', function(){
      if (!clean(it.text)){ row.classList.remove('nudge'); void row.offsetWidth; row.classList.add('nudge'); tx.focus(); return; }
      setDone(it, k, !isDone(it, k)); save(); render();
    });

    var body = el('div', 'body');
    var tx = el('div', 'it-text', it.text);
    tx.contentEditable = 'true'; tx.spellcheck = false; tx.dataset.ph = '내용을 입력하세요';
    tx.setAttribute('role', 'textbox'); tx.setAttribute('aria-label', LVN[it.level] + ' 목표');
    tx.addEventListener('input', function(){ it.text = clean(tx.textContent); save(); });
    tx.addEventListener('keydown', function(e){ if (isEnter(e) || e.key === 'Escape'){ e.preventDefault(); tx.blur(); } });
    tx.addEventListener('paste', plainPaste);
    tx.addEventListener('blur', function(){
      if (!clean(it.text) && !Object.keys(it.checks).length){ hardDelete(it); render(); return; }
      if (tx.textContent !== it.text) tx.textContent = it.text;
    });
    body.appendChild(tx);

    var tags = el('div', 'tags');
    if (ui.filter === 'all'){
      var a = areaById(it.areaId);
      var t1 = el('span', 'tag'); var d = el('span', 'dot'); d.style.background = PAL[a ? a.c : 7];
      var n = el('span', null, areaName(a)); n.dataset.areaName = it.areaId;
      t1.appendChild(d); t1.appendChild(n); tags.appendChild(t1);
    }
    if (it.repeat) tags.appendChild(el('span', 'tag rep', '↻ ' + repText(it)));
    if (it.parentId){
      var p = itemById(it.parentId);
      if (p){ var t2 = el('span', 'tag'); t2.appendChild(el('span', null, '↳ ' + (clean(p.text) || '(내용 없음)'))); t2.title = '상위 ' + LVN[p.level] + ' 목표'; tags.appendChild(t2); }
    }
    var ks = kidStats(it, k);
    if (ks) tags.appendChild(el('span', 'tag kid', '하위 ' + ks.d + '/' + ks.t));
    body.appendChild(tags);

    var more = el('button', 'more', '⋯'); more.type = 'button'; more.setAttribute('aria-label', '상세 설정');
    more.addEventListener('click', function(){ openItem(it.id, k); });

    row.appendChild(ck); row.appendChild(body); row.appendChild(more);
    return row;
  }

  function buildAdd(level, k){
    var add = el('div', 'add');
    if (!state.areas.length){ add.appendChild(el('div', 'add-hint', '위에서 핵심 영역을 먼저 추가하세요')); return add; }
    var sel = null;
    if (ui.filter === 'all'){
      sel = el('select'); sel.setAttribute('aria-label', '영역 선택');
      state.areas.forEach(function(a){ var o = el('option', null, areaName(a)); o.value = a.id; sel.appendChild(o); });
      sel.value = (lastArea && areaById(lastArea)) ? lastArea : state.areas[0].id;
      sel.addEventListener('change', function(){ lastArea = sel.value; });
      add.appendChild(sel);
    }
    var inp = el('input'); inp.type = 'text'; inp.placeholder = '+ ' + LVN[level] + ' 목표 추가';
    inp.setAttribute('aria-label', LVN[level] + ' 목표 추가');
    var rb = el('button', 'rep-btn' + (addRep[level] ? ' on' : ''), '↻'); rb.type = 'button';
    rb.title = REPN[level] + ' 반복으로 추가'; rb.setAttribute('aria-label', rb.title); rb.setAttribute('aria-pressed', !!addRep[level]);
    rb.addEventListener('click', function(){ addRep[level] = !addRep[level]; rb.classList.toggle('on', addRep[level]); rb.setAttribute('aria-pressed', addRep[level]); inp.focus(); });
    var ab = el('button', 'add-btn', '+'); ab.type = 'button'; ab.setAttribute('aria-label', '추가');
    var commit = function(){
      var v = clean(inp.value); if (!v){ inp.focus(); return; }
      var areaId = sel ? sel.value : ui.filter;
      addItem(areaId, level, k, v, !!addRep[level]);
      pendingFocus = level; render();
    };
    inp.addEventListener('keydown', function(e){ if (isEnter(e)){ e.preventDefault(); commit(); } });
    ab.addEventListener('click', commit);
    add.appendChild(inp); add.appendChild(rb); add.appendChild(ab);
    return add;
  }

  /* ---------- modal ---------- */
  var onModalClose = null;
  function openModal(build, onClose){
    onModalClose = onClose || null;
    build();
    $('overlay').hidden = false;
    document.body.classList.add('noscroll');
  }
  function closeModal(){
    if ($('overlay').hidden) return;
    $('overlay').hidden = true;
    document.body.classList.remove('noscroll');
    var f = onModalClose; onModalClose = null;
    if (f) f();
    render();
  }
  $('overlay').addEventListener('mousedown', function(e){ if (e.target === e.currentTarget) closeModal(); });
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && !$('overlay').hidden) closeModal(); });

  function field(labelText, node){
    var f = el('div', 'field'); var l = el('div', 'flabel', labelText);
    f.appendChild(l); if (node) f.appendChild(node); return f;
  }

  function openItem(id, k){
    var build = function(){
      var it = itemById(id);
      var m = $('modal');
      m.innerHTML = '';
      if (!it){ closeModal(); return; }

      var head = el('div', 'm-head');
      var hl = el('div');
      hl.appendChild(el('div', 'm-title', LVN[it.level] + ' 목표'));
      hl.appendChild(el('div', 'm-per', it.repeat
        ? '↻ ' + repText(it) + ' 반복 · ' + label(it.period) + '부터' + (it.end ? ' ' + label(it.end) + '까지' : '')
        : label(it.period)));
      var x = el('button', 'm-x', '×'); x.type = 'button'; x.setAttribute('aria-label', '닫기');
      x.addEventListener('click', closeModal);
      head.appendChild(hl); head.appendChild(x);
      m.appendChild(head);

      var ta = el('textarea'); ta.rows = 2; ta.value = it.text; ta.placeholder = '목표 내용';
      ta.addEventListener('input', function(){ it.text = clean(ta.value); save(); });
      ta.addEventListener('keydown', function(e){ if (isEnter(e) && !e.shiftKey){ e.preventDefault(); ta.blur(); } });
      m.appendChild(field('내용', ta));

      var sel = el('select');
      state.areas.forEach(function(a){ var o = el('option', null, areaName(a)); o.value = a.id; sel.appendChild(o); });
      sel.value = it.areaId;
      sel.addEventListener('change', function(){
        it.areaId = sel.value; it.parentId = null;
        state.items.forEach(function(c){ if (c.parentId === it.id) c.parentId = null; });
        save(); build();
      });
      m.appendChild(field('핵심 영역', sel));

      // repeat
      var rw = el('div');
      var srow = el('div', 'switch-row');
      var st = el('div');
      st.appendChild(el('div', 's-t', REPN[it.level] + ' 반복'));
      st.appendChild(el('div', 's-d', it.repeat ? '기간마다 따로 체크하고 연속 기록을 셉니다' : '한 번만 하는 목표입니다'));
      var sw = el('button', 'switch' + (it.repeat ? ' on' : '')); sw.type = 'button';
      sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', !!it.repeat); sw.setAttribute('aria-label', '반복');
      sw.addEventListener('click', function(){
        if (!it.repeat){
          it.repeat = it.level === 'day' ? { days:ALL_DAYS.slice() } : {};
          it.checks = {}; if (it.done) it.checks[it.period] = true; it.done = false; it.end = null;
        } else {
          var hist = Object.keys(it.checks).length;
          if (hist > 1 && !confirm('반복을 끄면 ' + label(k) + '의 단일 목표로 바뀌고, 다른 기간의 체크 기록 ' + hist + '개는 사라집니다. 계속할까요?')) return;
          var wasDone = !!it.checks[k];
          it.repeat = null; it.period = k; it.done = wasDone; it.checks = {}; it.end = null;
        }
        save(); build();
      });
      srow.appendChild(st); srow.appendChild(sw);
      rw.appendChild(srow);
      if (it.repeat && it.level === 'day'){
        var wds = el('div', 'wdays');
        WD_ORDER.forEach(function(n){
          var on = it.repeat.days.indexOf(n) >= 0;
          var b = el('button', 'wday' + (on ? ' on' : ''), WD[n]); b.type = 'button'; b.setAttribute('aria-pressed', on);
          b.addEventListener('click', function(){
            var ds = it.repeat.days, i = ds.indexOf(n);
            if (i >= 0){ if (ds.length === 1) return; ds.splice(i, 1); } else ds.push(n);
            save(); build();
          });
          wds.appendChild(b);
        });
        rw.appendChild(wds);
        var pr = el('div', 'presets');
        [['매일', ALL_DAYS], ['평일', [1,2,3,4,5]], ['주말', [0,6]]].forEach(function(p){
          var b = el('button', null, p[0]); b.type = 'button';
          b.addEventListener('click', function(){ it.repeat.days = p[1].slice(); save(); build(); });
          pr.appendChild(b);
        });
        rw.appendChild(pr);
      }
      m.appendChild(field('반복', rw));

      // parent link
      if (it.level !== 'year'){
        var pl = PARENT[it.level];
        var ctx = it.repeat ? it.period : k;
        var pk = containKey(ctx);
        var cands = state.items.filter(function(p){ return p.level === pl && p.areaId === it.areaId && occurs(p, pk) && p.id !== it.id; });
        var cur = it.parentId ? itemById(it.parentId) : null;
        if (cur && cands.indexOf(cur) < 0) cands.unshift(cur);
        var ps = el('select');
        var o0 = el('option', null, '연결 안 함'); o0.value = ''; ps.appendChild(o0);
        cands.forEach(function(p){ var o = el('option', null, (clean(p.text) || '(내용 없음)') + (p.repeat ? ' ↻' : '')); o.value = p.id; ps.appendChild(o); });
        ps.value = it.parentId || '';
        ps.addEventListener('change', function(){ it.parentId = ps.value || null; save(); });
        var pf = field('상위 ' + LVN[pl] + ' 목표 (선택)', ps);
        pf.appendChild(el('div', 'hint', cands.length
          ? '연결하면 상위 목표에 하위 진행률이 함께 표시됩니다. (' + label(pk) + ' · 같은 영역)'
          : label(pk) + '에 같은 영역의 ' + LVN[pl] + ' 목표가 없어 연결할 대상이 없습니다.'));
        m.appendChild(pf);
      }

      var foot = el('div', 'm-foot');
      var left = el('div', 'l');
      if (it.repeat){
        var b1 = el('button', 'btn danger', '이 기간부터 반복 중지'); b1.type = 'button';
        b1.addEventListener('click', function(){
          if (!confirm(label(k) + '부터 반복을 멈출까요? 지난 체크 기록은 그대로 남습니다.')) return;
          stopRepeat(it, k); closeModal();
        });
        var b2 = el('button', 'btn danger', '기록까지 삭제'); b2.type = 'button';
        b2.addEventListener('click', function(){
          if (!confirm('이 반복 목표와 모든 체크 기록을 삭제할까요?')) return;
          hardDelete(it); closeModal();
        });
        left.appendChild(b1); left.appendChild(b2);
      } else {
        var b3 = el('button', 'btn danger', '삭제'); b3.type = 'button';
        b3.addEventListener('click', function(){ hardDelete(it); closeModal(); });
        left.appendChild(b3);
      }
      var ok = el('button', 'btn primary', '완료'); ok.type = 'button';
      ok.addEventListener('click', closeModal);
      foot.appendChild(left); foot.appendChild(ok);
      m.appendChild(foot);
    };
    openModal(build, function(){
      var it = itemById(id);
      if (it && !clean(it.text) && !Object.keys(it.checks).length) hardDelete(it);
    });
  }

  function openReset(){
    openModal(function(){
      var m = $('modal'); m.innerHTML = '';
      var head = el('div', 'm-head');
      var hl = el('div'); hl.appendChild(el('div', 'm-title', '초기화')); hl.appendChild(el('div', 'm-per', '되돌릴 수 없습니다. 필요하면 먼저 ‘백업’을 받아두세요.'));
      var x = el('button', 'm-x', '×'); x.type = 'button'; x.addEventListener('click', closeModal);
      head.appendChild(hl); head.appendChild(x); m.appendChild(head);

      var c1 = el('button', 'choice'); c1.type = 'button';
      c1.appendChild(el('b', null, '목표·체크 기록만 비우기'));
      c1.appendChild(el('span', null, '최종 목적과 핵심 영역은 그대로 유지합니다.'));
      c1.addEventListener('click', function(){ state.items = []; save(true); toast('목표와 기록을 비웠습니다'); closeModal(); });
      var c2 = el('button', 'choice danger'); c2.type = 'button';
      c2.appendChild(el('b', null, '전부 초기화'));
      c2.appendChild(el('span', null, '최종 목적, 핵심 영역, 모든 목표와 기록을 삭제합니다.'));
      c2.addEventListener('click', function(){
        if (!confirm('정말 전부 삭제할까요?')) return;
        state = blank(); ui.filter = 'all'; save(true); toast('전부 초기화했습니다'); closeModal();
      });
      m.appendChild(c1); m.appendChild(c2);
    });
  }

  /* ---------- dashboard ---------- */
  function heat(r){
    if (r == null) return { bg:'#f3f3f0', fg:'#b0b4b8' };
    var a = 0.1 + 0.75 * r;
    return { bg:'rgba(90,138,112,' + a.toFixed(3) + ')', fg: r >= 0.55 ? '#fff' : '#2f4d3c' };
  }

  function renderDash(){
    // KPI
    var kp = $('kpis'); kp.innerHTML = '';
    LV.forEach(function(level){
      var k = keyOf(level, anchor), s = statsAt(k), p = statsAt(shiftKey(k, -1));
      var c = el('button', 'kpi'); c.type = 'button'; c.title = '계획 탭에서 보기';
      var top = el('div', 'k-top');
      top.appendChild(el('span', 'k-lv', LVN[level]));
      top.appendChild(el('span', 'k-per', level === 'week' ? weekInfo(k).name : label(k)));
      c.appendChild(top);
      var big = el('div', 'k-big');
      if (s.r == null) big.textContent = '—';
      else { big.textContent = Math.round(s.r * 100); big.appendChild(el('small', null, '%')); }
      c.appendChild(big);
      var sub = el('div', 'k-sub');
      sub.appendChild(el('span', null, s.t ? '완료 ' + s.d + ' / ' + s.t : '목표 없음'));
      if (s.r != null && p.r != null){
        var diff = Math.round((s.r - p.r) * 100);
        sub.appendChild(el('span', 'delta ' + (diff > 0 ? 'up' : diff < 0 ? 'down' : ''), PREVN[level] + ' ' + (diff > 0 ? '▲' : diff < 0 ? '▼' : '±') + Math.abs(diff) + '%p'));
      }
      c.appendChild(sub);
      var tr = el('div', 'track'); var b = el('div', 'bar'); b.style.width = (s.r ? Math.round(s.r * 100) : 0) + '%'; tr.appendChild(b); c.appendChild(tr);
      c.addEventListener('click', function(){ ui.tab = 'plan'; ui.mLevel = level; render(); window.scrollTo({ top:0, behavior:'smooth' }); });
      kp.appendChild(c);
    });

    // Matrix
    var mx = $('matrix'); mx.innerHTML = '';
    if (!state.areas.length){ mx.appendChild(el('div', 'empty-card', '핵심 영역을 추가하면 영역별 달성률이 표시됩니다.')); }
    else {
      var tbl = el('table', 'matrix'); var thead = el('thead'); var hr = el('tr');
      hr.appendChild(el('th', null, '영역'));
      LV.forEach(function(level){ hr.appendChild(el('th', null, LVS[level])); });
      thead.appendChild(hr); tbl.appendChild(thead);
      var tb = el('tbody');
      var row = function(name, color, areaId, cls){
        var tr = el('tr', cls || null);
        var nm = el('td', 'nm');
        if (color){ var d = el('span', 'dot'); d.style.background = color; nm.appendChild(d); }
        nm.appendChild(document.createTextNode(name)); nm.title = name;
        tr.appendChild(nm);
        LV.forEach(function(level){
          var s = statsAt(keyOf(level, anchor), areaId), h = heat(s.r);
          var td = el('td', null, pct(s.r));
          td.style.background = h.bg; td.style.color = h.fg;
          if (s.t) td.appendChild(el('small', null, s.d + '/' + s.t));
          td.title = name + ' · ' + LVN[level] + ' ' + (s.t ? s.d + '/' + s.t : '목표 없음');
          tr.appendChild(td);
        });
        tb.appendChild(tr);
      };
      state.areas.forEach(function(a){ row(areaName(a), PAL[a.c], a.id); });
      row('전체', null, null, 'total');
      tbl.appendChild(tb); mx.appendChild(tbl);
      mx.appendChild(el('p', 'note', '기준일이 속한 연·월·주·일 기간의 달성률입니다. (완료 / 작성한 목표)'));
    }

    // Trend
    var ts = $('trendSeg'); ts.innerHTML = '';
    LV.slice().reverse().forEach(function(level){
      var b = el('button', ui.trendLevel === level ? 'on' : null, LVS[level]); b.type = 'button';
      b.addEventListener('click', function(){ ui.trendLevel = level; render(); });
      ts.appendChild(b);
    });
    var N = { day:14, week:12, month:12, year:5 }[ui.trendLevel];
    var curK = keyOf(ui.trendLevel, anchor), keys = [];
    for (var i = N - 1; i >= 0; i--) keys.push(shiftKey(curK, -i));
    var data = keys.map(function(k){ return statsAt(k); });
    var vals = data.filter(function(s){ return s.r != null; }).map(function(s){ return s.r; });
    var tw = $('trend'); tw.innerHTML = '';
    var sum = el('div', 'tsum');
    var avg = vals.length ? vals.reduce(function(a, b){ return a + b; }, 0) / vals.length : null;
    var s1 = el('span', null, '평균 '); s1.appendChild(el('b', null, pct(avg)));
    var s2 = el('span', null, '최고 '); s2.appendChild(el('b', null, vals.length ? pct(Math.max.apply(null, vals)) : '—'));
    var s3 = el('span', null, '기록 '); s3.appendChild(el('b', null, vals.length + '/' + N));
    sum.appendChild(s1); sum.appendChild(s2); sum.appendChild(s3);
    tw.appendChild(sum);
    var chart = el('div', 'trend'), labs = el('div', 'tlabels');
    data.forEach(function(s, i){
      var cur = i === data.length - 1;
      var col = el('div', 'tb' + (cur ? ' cur' : '') + (s.r == null ? ' nil' : ''));
      col.title = label(keys[i]) + ' · ' + (s.t ? s.d + '/' + s.t + ' (' + pct(s.r) + ')' : '목표 없음');
      col.appendChild(el('div', 'v', s.r == null ? '' : Math.round(s.r * 100)));
      var bb = el('div', 'b'); bb.style.height = s.r == null ? '2px' : Math.max(2, Math.round(s.r * 100)) + '%';
      col.appendChild(bb); chart.appendChild(col);
      var showLab = N <= 12 || i % 2 === (data.length - 1) % 2;
      labs.appendChild(el('div', 'tl', showLab ? shortLabel(keys[i]) : ''));
    });
    tw.appendChild(chart); tw.appendChild(labs);

    // Calendar
    var cal = $('cal'); cal.innerHTML = '';
    var mStart = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    $('calTitle').textContent = (anchor.getMonth() + 1) + '월 일간 달력';
    var grid = el('div', 'cal');
    WD_ORDER.forEach(function(n){ grid.appendChild(el('div', 'wd', WD[n])); });
    var lead = (mStart.getDay() + 6) % 7;
    for (var j = 0; j < lead; j++) grid.appendChild(el('div', 'cd blank'));
    var tdy = today();
    for (var dd = 1; dd <= daysIn(mStart.getFullYear(), mStart.getMonth()); dd++){
      (function(date){
        var s = statsAt(keyOf('day', date)), h = heat(s.r);
        var c = el('button', 'cd' + (sameDay(date, tdy) ? ' today' : sameDay(date, anchor) ? ' sel' : '')); c.type = 'button';
        c.style.background = s.t ? h.bg : '#f3f3f0';
        c.style.color = s.t ? h.fg : '#4b5157';
        c.appendChild(document.createTextNode(date.getDate()));
        if (s.t) c.appendChild(el('small', null, Math.round(s.r * 100) + '%'));
        c.title = label(keyOf('day', date)) + ' · ' + (s.t ? s.d + '/' + s.t : '목표 없음');
        c.addEventListener('click', function(){ anchor = date; ui.tab = 'plan'; ui.mLevel = 'day'; render(); window.scrollTo({ top:0, behavior:'smooth' }); });
        grid.appendChild(c);
      })(new Date(mStart.getFullYear(), mStart.getMonth(), dd));
    }
    cal.appendChild(grid);
    var lg = el('div', 'legend'); lg.appendChild(document.createTextNode('0%'));
    [0, .33, .66, 1].forEach(function(r){ var i2 = el('i'); i2.style.background = heat(r).bg; lg.appendChild(i2); });
    lg.appendChild(document.createTextNode('100%'));
    cal.appendChild(lg);

    // Habits
    var hb = $('habits'); hb.innerHTML = '';
    var reps = state.items.filter(function(it){
      if (!it.repeat || !clean(it.text)) return false;
      var ck = keyOf(it.level, anchor);
      return it.period <= ck && (!it.end || it.end >= ck);
    }).sort(function(a, b){ return LV.indexOf(b.level) - LV.indexOf(a.level) || areaIndex(a.areaId) - areaIndex(b.areaId); });
    if (!reps.length){
      hb.appendChild(el('div', 'empty-card', '반복 목표가 없습니다. 계획 탭에서 ↻ 버튼을 켜고 추가해 보세요.'));
    }
    reps.forEach(function(it){
      var ck = keyOf(it.level, anchor);
      var streak = 0, k = ck, guard = 0;
      while (k >= it.period && guard++ < 800){
        if (occurs(it, k)){
          if (isDone(it, k)) streak++;
          else if (k !== ck) break;
        }
        k = shiftKey(k, -1);
      }
      var win = { day:30, week:12, month:12, year:5 }[it.level], t = 0, d = 0;
      k = ck;
      for (var i3 = 0; i3 < win && k >= it.period; i3++){ if (occurs(it, k)){ t++; if (isDone(it, k)) d++; } k = shiftKey(k, -1); }
      var a = areaById(it.areaId);
      var row = el('div', 'habit');
      var nm = el('div', 'h-name'); var dot = el('span', 'dot'); dot.style.background = PAL[a ? a.c : 7];
      nm.appendChild(dot); nm.appendChild(el('span', null, clean(it.text)));
      row.appendChild(nm);
      row.appendChild(el('div', 'h-streak', streak ? '연속 ' + streak + UNIT[it.level] : '연속 기록 없음'));
      var meta = el('div', 'h-meta');
      meta.appendChild(el('span', null, '↻ ' + repText(it) + ' · ' + areaName(a)));
      var tr = el('div', 'track'); var bar = el('div', 'bar'); bar.style.width = (t ? Math.round(d / t * 100) : 0) + '%'; tr.appendChild(bar);
      meta.appendChild(tr);
      meta.appendChild(el('span', null, '최근 ' + win + UNIT[it.level] + ' ' + (t ? Math.round(d / t * 100) + '%' : '—')));
      row.appendChild(meta);
      hb.appendChild(row);
    });
  }

  /* =================================================================
     캘린더: 일정(시간·약속)과 할 일(체크)을 월간 달력으로 관리
     ================================================================= */
  var REPEAT_NAMES = { daily:'매일', weekly:'매주', monthly:'매월', yearly:'매년' };
  // 관공서 공휴일 (대체공휴일·선거일 포함). 출처: 우주항공청 월력요항 기반 공휴일 정리
  var HOLIDAYS = {
    '2026-01-01':'새해 첫날','2026-02-16':'설날 연휴','2026-02-17':'설날','2026-02-18':'설날 연휴',
    '2026-03-01':'삼일절','2026-03-02':'대체공휴일','2026-05-01':'노동절','2026-05-05':'어린이날',
    '2026-05-24':'부처님오신날','2026-05-25':'대체공휴일','2026-06-03':'지방선거','2026-06-06':'현충일',
    '2026-07-17':'제헌절','2026-08-15':'광복절','2026-08-17':'대체공휴일','2026-09-24':'추석 연휴',
    '2026-09-25':'추석','2026-09-26':'추석 연휴','2026-10-03':'개천절','2026-10-05':'대체공휴일',
    '2026-10-09':'한글날','2026-12-25':'크리스마스',
    '2027-01-01':'새해 첫날','2027-02-06':'설날 연휴','2027-02-07':'설날','2027-02-08':'설날 연휴',
    '2027-02-09':'대체공휴일','2027-03-01':'삼일절','2027-05-01':'노동절','2027-05-03':'대체공휴일',
    '2027-05-05':'어린이날','2027-05-13':'부처님오신날','2027-06-06':'현충일','2027-07-17':'제헌절',
    '2027-07-19':'대체공휴일','2027-08-15':'광복절','2027-08-16':'대체공휴일','2027-09-14':'추석 연휴',
    '2027-09-15':'추석','2027-09-16':'추석 연휴','2027-10-03':'개천절','2027-10-04':'대체공휴일',
    '2027-10-09':'한글날','2027-10-11':'대체공휴일','2027-12-25':'크리스마스','2027-12-27':'대체공휴일'
  };
  var lastCatId = null;

  function catById(id){ for (var i = 0; i < state.cats.length; i++) if (state.cats[i].id === id) return state.cats[i]; return null; }
  function eventById(id){ for (var i = 0; i < state.events.length; i++) if (state.events[i].id === id) return state.events[i]; return null; }
  function evColor(e){ if (e.color) return e.color; var c = catById(e.catId); return c ? c.color : '#868e96'; }
  function evDone(e, ds){ return e.repeat ? !!e.checks[ds] : !!e.done; }
  function setEvDone(e, ds, v){
    if (e.repeat){ if (v) e.checks[ds] = true; else delete e.checks[ds]; }
    else e.done = v;
  }
  function occursOn(e, ds){
    if (!e.repeat) return ds >= e.start && ds <= (e.end || e.start);
    if (ds < e.start || (e.until && ds > e.until) || e.skip[ds]) return false;
    var d = parseYmd(ds), s = parseYmd(e.start);
    switch (e.repeat.freq){
      case 'daily': return true;
      case 'weekly': return e.repeat.days.indexOf(d.getDay()) >= 0;
      case 'monthly': return d.getDate() === s.getDate();
      case 'yearly': return d.getDate() === s.getDate() && d.getMonth() === s.getMonth();
    }
    return false;
  }
  function evSort(a, b){
    var am = a.end ? 0 : 1, bm = b.end ? 0 : 1;
    if (am !== bm) return am - bm;
    var at = a.time || '', bt = b.time || '';
    if (at !== bt) return at < bt ? -1 : 1;
    return (a.ts || 0) - (b.ts || 0);
  }
  function eventsOn(ds, kind){
    return state.events.filter(function(e){ return (!kind || e.kind === kind) && occursOn(e, ds); }).sort(evSort);
  }
  function timeText(e){
    if (!e.time) return '';
    if (e.kind === 'task') return e.time + '까지';
    return e.endTime ? e.time + '~' + e.endTime : e.time;
  }
  function repeatText(e){
    if (!e.repeat) return '';
    if (e.repeat.freq === 'weekly'){
      var ds = WD_ORDER.filter(function(n){ return e.repeat.days.indexOf(n) >= 0; });
      if (ds.length === 7) return '매일';
      if (ds.join() === '1,2,3,4,5') return '평일';
      return '매주 ' + ds.map(function(n){ return WD[n]; }).join('·');
    }
    return REPEAT_NAMES[e.repeat.freq];
  }
  function mdText(ds){ var d = parseYmd(ds); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ')'; }
  function ddayOf(ds){
    var n = Math.round((parseYmd(ds) - today()) / 86400000);
    return n === 0 ? 'D-DAY' : (n > 0 ? 'D-' + n : 'D+' + (-n));
  }

  /* ---------- D-day 띠 ---------- */
  function renderDday(box){
    box.innerHTML = '';
    var t = ymd(today());
    var list = state.events.filter(function(e){ return e.dday && !e.repeat && (e.end || e.start) >= t && !evDone(e, e.start); })
      .sort(function(a, b){ return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; }).slice(0, 6);
    box.hidden = !list.length;
    list.forEach(function(e){
      var c = el('button', 'dchip'); c.type = 'button';
      var dot = el('span', 'dot'); dot.style.background = evColor(e); c.appendChild(dot);
      c.appendChild(el('span', 'dname', e.title || '(제목 없음)'));
      var dd = ddayOf(e.start);
      c.appendChild(el('b', dd === 'D-DAY' ? 'dnum today' : 'dnum', e.start <= t ? '진행 중' : dd));
      c.title = mdText(e.start);
      c.addEventListener('click', function(){ anchor = parseYmd(e.start); ui.tab = 'cal'; render(); });
      box.appendChild(c);
    });
  }

  /* ---------- 월간 달력 ---------- */
  function renderCal(){
    renderDday($('ddayCal'));
    var y = anchor.getFullYear(), m = anchor.getMonth();
    $('calMonth').textContent = y + '.' + pad(m + 1);
    $('calToday').disabled = sameDay(anchor, today());

    var head = $('calHead'); head.innerHTML = '';
    WD_ORDER.forEach(function(n){ head.appendChild(el('div', 'cwd' + (n === 0 ? ' sun' : n === 6 ? ' sat' : ''), WD[n])); });

    var grid = $('calGrid'); grid.innerHTML = '';
    var first = new Date(y, m, 1);
    var start = monday(first);
    var last = new Date(y, m, daysIn(y, m));
    var weeks = Math.ceil((Math.round((last - start) / 86400000) + 1) / 7);
    var mobile = window.matchMedia('(max-width: 640px)').matches;
    var maxLanes = mobile ? 3 : 4;
    var tStr = ymd(today()), aStr = ymd(anchor);

    for (var w = 0; w < weeks; w++){
      var days = [];
      for (var i = 0; i < 7; i++) days.push(ymd(addDays(start, w * 7 + i)));
      var wk = el('div', 'cweek');
      // 칸(배경·날짜·공휴일)
      days.forEach(function(ds, i){
        var d = parseYmd(ds);
        var hol = HOLIDAYS[ds];
        var cls = 'cday';
        if (d.getMonth() !== m) cls += ' out';
        if (ds === tStr) cls += ' today';
        if (ds === aStr) cls += ' sel';
        if (hol || d.getDay() === 0) cls += ' red'; else if (d.getDay() === 6) cls += ' blue';
        var c = el('div', cls);
        c.style.gridColumn = (i + 1) + '';
        var top = el('div', 'ctop');
        top.appendChild(el('span', 'cnum', String(d.getDate())));
        if (hol) top.appendChild(el('span', 'chol', hol));
        c.appendChild(top);
        c.addEventListener('click', function(){ anchor = d; render(); });
        c.addEventListener('dblclick', function(){ anchor = d; openEvent(null, ds, 'event'); });
        wk.appendChild(c);
      });

      // 막대: 기간 일정은 이어서, 나머지는 하루 칸에
      var segs = [];
      state.events.forEach(function(e){
        if (!e.repeat && e.end){
          if (e.end < days[0] || e.start > days[6]) return;
          var s = Math.max(0, days.indexOf(e.start < days[0] ? days[0] : e.start));
          var en = e.end > days[6] ? 6 : days.indexOf(e.end);
          segs.push({ e:e, s:s, n:en - s + 1, ds:days[s], cl:e.start < days[0], cr:e.end > days[6] });
        } else {
          days.forEach(function(ds, i){ if (occursOn(e, ds)) segs.push({ e:e, s:i, n:1, ds:ds }); });
        }
      });
      segs.sort(function(a, b){ return (a.s - b.s) || (b.n - a.n) || evSort(a.e, b.e); });
      var lanes = [], hidden = [0,0,0,0,0,0,0];
      segs.forEach(function(sg){
        var lane = -1;
        for (var L = 0; L < lanes.length; L++){
          var free = true;
          for (var k = sg.s; k < sg.s + sg.n; k++) if (lanes[L][k]){ free = false; break; }
          if (free){ lane = L; break; }
        }
        if (lane < 0){ lanes.push([0,0,0,0,0,0,0]); lane = lanes.length - 1; }
        for (var k2 = sg.s; k2 < sg.s + sg.n; k2++) lanes[lane][k2] = 1;
        if (lane >= maxLanes){ for (var k3 = sg.s; k3 < sg.s + sg.n; k3++) hidden[k3]++; return; }
        var e = sg.e, done = e.kind === 'task' && evDone(e, sg.ds), col = evColor(e);
        var b = el('button', 'cbar ' + (e.kind === 'task' ? 'task' : 'ev') + (done ? ' done' : '') + (sg.cl ? ' cl' : '') + (sg.cr ? ' cr' : ''));
        b.type = 'button';
        b.style.gridColumn = (sg.s + 1) + ' / span ' + sg.n;
        b.style.gridRow = (lane + 2) + '';
        if (e.kind === 'task'){ b.style.borderColor = col; b.style.color = col; b.style.background = col + '14'; }
        else b.style.background = col;
        var label = (e.kind === 'task' ? (done ? '✓' : '☐') + (mobile ? '' : ' ') : '') + (e.time && sg.n === 1 && !mobile ? e.time + ' ' : '') + (e.title || '(제목 없음)');
        b.textContent = label;
        b.title = label + (e.end ? ' · ' + mdText(e.start) + ' ~ ' + mdText(e.end) : '');
        b.addEventListener('click', function(ev){ ev.stopPropagation(); anchor = parseYmd(sg.ds); openEvent(e.id, sg.ds); });
        wk.appendChild(b);
      });
      hidden.forEach(function(n, i){
        if (!n) return;
        var more = el('div', 'cmore', '+' + n);
        more.style.gridColumn = (i + 1) + '';
        more.style.gridRow = (maxLanes + 2) + '';
        wk.appendChild(more);
      });
      wk.style.gridTemplateRows = (mobile ? '26px ' : '30px ') + 'repeat(' + (maxLanes + 1) + ', ' + (mobile ? '15px' : '21px') + ') 1fr';
      grid.appendChild(wk);
    }
    renderDayPanel();
  }

  /* ---------- 선택한 날의 일정 · 할 일 ---------- */
  function renderDayPanel(){
    var p = $('calSide'); p.innerHTML = '';
    var ds = ymd(anchor);
    var head = el('div', 'cs-head');
    head.appendChild(el('div', 'cs-date', mdText(ds)));
    if (HOLIDAYS[ds]) head.appendChild(el('div', 'cs-hol', HOLIDAYS[ds]));
    p.appendChild(head);

    var sec = function(title, kind){
      var box = el('div', 'cs-sec');
      var h = el('div', 'cs-title'); h.appendChild(el('span', null, title));
      var add = el('button', 'cs-add', '+ 추가'); add.type = 'button';
      add.addEventListener('click', function(){ openEvent(null, ds, kind); });
      h.appendChild(add); box.appendChild(h);
      var list = eventsOn(ds, kind);
      if (!list.length) box.appendChild(el('div', 'cs-empty', kind === 'task' ? '할 일이 없습니다' : '일정이 없습니다'));
      list.forEach(function(e){
        var done = kind === 'task' && evDone(e, ds);
        var row = el('div', 'cs-row' + (done ? ' done' : ''));
        if (kind === 'task'){
          var ck = el('button', 'ck'); ck.type = 'button'; ck.innerHTML = CHECK;
          ck.style.borderColor = done ? '' : evColor(e);
          ck.setAttribute('aria-label', done ? '완료 취소' : '완료 표시');
          ck.addEventListener('click', function(){ setEvDone(e, ds, !evDone(e, ds)); save(); render(); });
          row.appendChild(ck);
        } else {
          var bar = el('span', 'cs-bar'); bar.style.background = evColor(e); row.appendChild(bar);
        }
        var body = el('button', 'cs-body'); body.type = 'button';
        body.appendChild(el('span', 'cs-name', e.title || '(제목 없음)'));
        var meta = [];
        if (e.end) meta.push(mdText(e.start).replace(/ \(.\)/, '') + ' ~ ' + mdText(e.end).replace(/ \(.\)/, ''));
        if (timeText(e)) meta.push(timeText(e)); else if (kind === 'event' && !e.end) meta.push('종일');
        var c = catById(e.catId); if (c) meta.push(c.name);
        if (e.repeat) meta.push('↻ ' + repeatText(e));
        if (e.dday && !e.repeat) meta.push(ddayOf(e.start));
        body.appendChild(el('span', 'cs-meta', meta.join(' · ')));
        body.addEventListener('click', function(){ openEvent(e.id, ds); });
        row.appendChild(body);
        box.appendChild(row);
      });
      p.appendChild(box);
    };
    sec('일정', 'event');
    sec('할 일', 'task');

    var st = statsAt(keyOf('day', anchor));
    var g = el('button', 'cs-goal'); g.type = 'button';
    g.appendChild(el('span', null, '이날의 목표'));
    g.appendChild(el('b', null, st.t ? st.d + '/' + st.t + ' 달성 →' : '계획 탭에서 적기 →'));
    g.addEventListener('click', function(){ ui.tab = 'plan'; ui.mLevel = 'day'; render(); window.scrollTo({ top:0, behavior:'smooth' }); });
    p.appendChild(g);
  }

  /* ---------- 일정 / 할 일 편집 ---------- */
  function openEvent(id, ds, kind){
    var orig = id ? eventById(id) : null;
    if (id && !orig) return;
    var d = orig ? JSON.parse(JSON.stringify(orig)) : {
      id:null, kind:kind || 'event', title:'', start:ds, end:null, time:'', endTime:'',
      catId:(lastCatId && catById(lastCatId)) ? lastCatId : (state.cats[0] ? state.cats[0].id : ''),
      color:'', repeat:null, until:null, dday:false, areaId:'', memo:'', done:false, checks:{}, skip:{}
    };
    var multi = !!d.end, allDay = !d.time, delMode = false;
    var titleInput = null;

    var build = function(){
      var m = $('modal'); m.innerHTML = '';
      var head = el('div', 'm-head');
      var hl = el('div');
      hl.appendChild(el('div', 'm-title', orig ? (d.kind === 'task' ? '할 일 수정' : '일정 수정') : (d.kind === 'task' ? '새 할 일' : '새 일정')));
      if (orig && orig.repeat) hl.appendChild(el('div', 'm-per', '↻ ' + repeatText(orig) + ' 반복 · ' + mdText(ds) + '에서 열었습니다'));
      var x = el('button', 'm-x', '×'); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.addEventListener('click', closeModal);
      head.appendChild(hl); head.appendChild(x); m.appendChild(head);

      // 종류
      var kseg = el('div', 'seg kseg');
      [['event', '일정', '약속·시간이 있는 일'], ['task', '할 일', '체크해서 끝내는 일']].forEach(function(k){
        var b = el('button', d.kind === k[0] ? 'on' : null); b.type = 'button';
        b.appendChild(el('span', null, k[1])); b.appendChild(el('small', null, k[2]));
        b.addEventListener('click', function(){ d.kind = k[0]; build(); });
        kseg.appendChild(b);
      });
      m.appendChild(kseg);

      // 제목
      var ti = el('input', 'tinput'); ti.type = 'text'; ti.value = d.title; ti.placeholder = d.kind === 'task' ? '예: 자소서 최종 검토' : '예: 스터디카페, OPIc 시험';
      ti.addEventListener('input', function(){ d.title = ti.value; });
      ti.addEventListener('keydown', function(e){ if (isEnter(e)){ e.preventDefault(); commit(); } });
      titleInput = ti;
      m.appendChild(field('제목', ti));

      // 날짜
      var dw = el('div', 'row2');
      var sIn = el('input'); sIn.type = 'date'; sIn.value = d.start;
      sIn.addEventListener('change', function(){ if (DATE_RE.test(sIn.value)){ d.start = sIn.value; if (multi && (!d.end || d.end <= d.start)) d.end = ymd(addDays(parseYmd(d.start), 1)); if (d.until && d.until < d.start) d.until = null; build(); } });
      dw.appendChild(sIn);
      if (multi){
        dw.appendChild(el('span', 'sep', '~'));
        var eIn = el('input'); eIn.type = 'date'; eIn.value = d.end || ''; eIn.min = d.start;
        eIn.addEventListener('change', function(){ d.end = (DATE_RE.test(eIn.value) && eIn.value > d.start) ? eIn.value : null; });
        dw.appendChild(eIn);
      }
      var df = field('날짜', dw);
      if (!d.repeat){
        var mt = el('label', 'chk'); var mc = el('input'); mc.type = 'checkbox'; mc.checked = multi;
        mc.addEventListener('change', function(){ multi = mc.checked; if (multi && !d.end) d.end = ymd(addDays(parseYmd(d.start), 1)); if (!multi) d.end = null; build(); });
        mt.appendChild(mc); mt.appendChild(document.createTextNode(' 여러 날 (기간)'));
        df.appendChild(mt);
      }
      m.appendChild(df);

      // 시간
      var tw = el('div', 'row2');
      var ad = el('label', 'chk'); var ac = el('input'); ac.type = 'checkbox'; ac.checked = allDay;
      ac.addEventListener('change', function(){ allDay = ac.checked; if (allDay){ d.time = ''; d.endTime = ''; } else if (!d.time){ d.time = '09:00'; if (d.kind === 'event') d.endTime = '10:00'; } build(); });
      ad.appendChild(ac); ad.appendChild(document.createTextNode(d.kind === 'task' ? ' 시간 없음' : ' 종일'));
      tw.appendChild(ad);
      if (!allDay){
        var t1 = el('input'); t1.type = 'time'; t1.value = d.time;
        t1.addEventListener('change', function(){ d.time = TIME_RE.test(t1.value) ? t1.value : ''; });
        tw.appendChild(t1);
        if (d.kind === 'event'){
          tw.appendChild(el('span', 'sep', '~'));
          var t2 = el('input'); t2.type = 'time'; t2.value = d.endTime;
          t2.addEventListener('change', function(){ d.endTime = TIME_RE.test(t2.value) ? t2.value : ''; });
          tw.appendChild(t2);
        }
      }
      m.appendChild(field(d.kind === 'task' ? '마감 시간' : '시간', tw));

      // 분류
      var cw = el('div', 'catpick');
      state.cats.forEach(function(c){
        var b = el('button', 'catchip' + (d.catId === c.id ? ' on' : '')); b.type = 'button';
        var dot = el('span', 'dot'); dot.style.background = c.color; b.appendChild(dot);
        b.appendChild(document.createTextNode(c.name || '이름 없음'));
        if (d.catId === c.id){ b.style.borderColor = c.color; b.style.background = c.color + '1a'; }
        b.addEventListener('click', function(){ d.catId = c.id; build(); });
        cw.appendChild(b);
      });
      var nb = el('button', 'catchip add', '+ 새 분류'); nb.type = 'button';
      nb.addEventListener('click', function(){
        var name = prompt('새 분류 이름 (예: 면접, 여행)');
        if (!name || !clean(name)) return;
        var used = state.cats.map(function(c){ return c.color; });
        var col = SWATCHES.filter(function(s){ return used.indexOf(s) < 0; })[0] || SWATCHES[state.cats.length % SWATCHES.length];
        var c = { id:uid(), name:clean(name), color:col };
        state.cats.push(c); save(); d.catId = c.id; build();
      });
      cw.appendChild(nb);
      m.appendChild(field('분류', cw));

      // 색
      var sw = el('div', 'swatches');
      var auto = el('button', 'sw auto' + (!d.color ? ' on' : ''), '분류색'); auto.type = 'button';
      auto.addEventListener('click', function(){ d.color = ''; build(); });
      sw.appendChild(auto);
      SWATCHES.forEach(function(s){
        var b = el('button', 'sw' + (d.color === s ? ' on' : '')); b.type = 'button'; b.style.background = s; b.setAttribute('aria-label', s);
        b.addEventListener('click', function(){ d.color = s; build(); });
        sw.appendChild(b);
      });
      var cp = el('label', 'sw custom' + (d.color && SWATCHES.indexOf(d.color) < 0 ? ' on' : ''));
      cp.title = '직접 고르기';
      if (d.color && SWATCHES.indexOf(d.color) < 0) cp.style.background = d.color;
      var ci = el('input'); ci.type = 'color'; ci.value = d.color || evColor(d);
      ci.addEventListener('input', function(){ d.color = ci.value; cp.style.background = ci.value; });
      ci.addEventListener('change', function(){ build(); });
      cp.appendChild(ci); sw.appendChild(cp);
      m.appendChild(field('색 (이 일정만)', sw));

      // 반복
      if (!multi){
        var rw = el('div');
        var rs = el('select');
        [['', '반복 안 함'], ['daily', '매일'], ['weekly', '매주 (요일 선택)'], ['monthly', '매월 (같은 날짜)'], ['yearly', '매년']].forEach(function(o){
          var op = el('option', null, o[1]); op.value = o[0]; rs.appendChild(op);
        });
        rs.value = d.repeat ? d.repeat.freq : '';
        rs.addEventListener('change', function(){
          if (!rs.value){ d.repeat = null; d.until = null; }
          else { d.repeat = { freq:rs.value }; if (rs.value === 'weekly') d.repeat.days = [parseYmd(d.start).getDay()]; d.dday = false; }
          build();
        });
        rw.appendChild(rs);
        if (d.repeat && d.repeat.freq === 'weekly'){
          var wds = el('div', 'wdays');
          WD_ORDER.forEach(function(n){
            var on = d.repeat.days.indexOf(n) >= 0;
            var b = el('button', 'wday' + (on ? ' on' : ''), WD[n]); b.type = 'button';
            b.addEventListener('click', function(){
              var arr = d.repeat.days, i = arr.indexOf(n);
              if (i >= 0){ if (arr.length > 1) arr.splice(i, 1); } else arr.push(n);
              build();
            });
            wds.appendChild(b);
          });
          rw.appendChild(wds);
        }
        if (d.repeat){
          var uw = el('div', 'row2 until');
          uw.appendChild(el('span', 'sep', '종료일'));
          var ui2 = el('input'); ui2.type = 'date'; ui2.value = d.until || ''; ui2.min = d.start;
          ui2.addEventListener('change', function(){ d.until = DATE_RE.test(ui2.value) && ui2.value >= d.start ? ui2.value : null; });
          uw.appendChild(ui2);
          uw.appendChild(el('span', 'hint', '비우면 계속 반복'));
          rw.appendChild(uw);
        }
        m.appendChild(field('반복', rw));
      }

      // D-day, 완료
      if (!d.repeat){
        var dr = el('div', 'switch-row');
        var dt = el('div'); dt.appendChild(el('div', 's-t', 'D-day 표시')); dt.appendChild(el('div', 's-d', '계획·캘린더 탭 위에 남은 날짜를 띄웁니다'));
        var dsw = el('button', 'switch' + (d.dday ? ' on' : '')); dsw.type = 'button'; dsw.setAttribute('role', 'switch'); dsw.setAttribute('aria-checked', !!d.dday); dsw.setAttribute('aria-label', 'D-day 표시');
        dsw.addEventListener('click', function(){ d.dday = !d.dday; build(); });
        dr.appendChild(dt); dr.appendChild(dsw);
        m.appendChild(field('중요 일정', dr));
      }
      if (d.kind === 'task' && orig){
        var dn = el('label', 'chk big'); var dc = el('input'); dc.type = 'checkbox';
        dc.checked = d.repeat ? !!d.checks[ds] : !!d.done;
        dc.addEventListener('change', function(){ if (d.repeat){ if (dc.checked) d.checks[ds] = true; else delete d.checks[ds]; } else d.done = dc.checked; });
        dn.appendChild(dc); dn.appendChild(document.createTextNode(' 완료' + (d.repeat ? ' (' + mdText(ds) + ')' : '')));
        m.appendChild(dn);
      }

      // 핵심 영역 연결
      if (state.areas.length){
        var as = el('select');
        var o0 = el('option', null, '연결 안 함'); o0.value = ''; as.appendChild(o0);
        state.areas.forEach(function(a){ var o = el('option', null, areaName(a)); o.value = a.id; as.appendChild(o); });
        as.value = areaById(d.areaId) ? d.areaId : '';
        as.addEventListener('change', function(){ d.areaId = as.value; });
        m.appendChild(field('핵심 영역 연결 (선택)', as));
      }

      // 메모
      var ta = el('textarea'); ta.rows = 2; ta.value = d.memo; ta.placeholder = '장소, 준비물, 수험번호 등';
      ta.addEventListener('input', function(){ d.memo = ta.value; });
      m.appendChild(field('메모', ta));

      // 하단 버튼
      var foot = el('div', 'm-foot');
      var left = el('div', 'l');
      if (orig && !delMode){
        var del = el('button', 'btn danger', '삭제'); del.type = 'button';
        del.addEventListener('click', function(){
          if (!orig.repeat){ if (confirm('이 ' + (orig.kind === 'task' ? '할 일' : '일정') + '을 삭제할까요?')){ removeEvent(orig); closeModal(); } }
          else { delMode = true; build(); }
        });
        left.appendChild(del);
      }
      if (orig && delMode){
        var b1 = el('button', 'btn danger', '이 날만'); b1.type = 'button';
        b1.addEventListener('click', function(){ orig.skip[ds] = true; delete orig.checks[ds]; save(); closeModal(); });
        var b2 = el('button', 'btn danger', '이 날부터 중지'); b2.type = 'button';
        b2.addEventListener('click', function(){
          var prev = ymd(addDays(parseYmd(ds), -1));
          if (prev < orig.start) removeEvent(orig); else { orig.until = prev; save(); }
          closeModal();
        });
        var b3 = el('button', 'btn danger', '전체 삭제'); b3.type = 'button';
        b3.addEventListener('click', function(){ removeEvent(orig); closeModal(); });
        left.appendChild(b1); left.appendChild(b2); left.appendChild(b3);
      }
      var ok = el('button', 'btn primary', '저장'); ok.type = 'button';
      ok.addEventListener('click', commit);
      foot.appendChild(left); foot.appendChild(ok);
      m.appendChild(foot);
    };

    var commit = function(){
      d.title = clean(d.title);
      if (!d.title){ titleInput.focus(); titleInput.classList.remove('nudge'); void titleInput.offsetWidth; titleInput.classList.add('nudge'); return; }
      if (!multi) d.end = null;
      if (allDay){ d.time = ''; d.endTime = ''; }
      if (d.kind === 'task') d.endTime = '';
      if (d.repeat){ d.dday = false; d.end = null; }
      if (!d.repeat){ d.until = null; d.skip = {}; d.checks = {}; }
      lastCatId = d.catId;
      if (orig){
        var keep = { id:orig.id, ts:orig.ts };
        var n = normEvent(Object.assign({}, d, keep));
        var idx = state.events.indexOf(orig);
        if (n && idx >= 0) state.events[idx] = n;
      } else {
        var n2 = normEvent(Object.assign({}, d, { id:uid(), ts:Date.now() }));
        if (n2) state.events.push(n2);
      }
      anchor = parseYmd(d.start <= ds && (d.end || d.start) >= ds ? ds : d.start);
      save(); closeModal();
      toast(orig ? '저장했습니다' : (d.kind === 'task' ? '할 일을 추가했습니다' : '일정을 추가했습니다'));
    };

    openModal(build);
    if (!orig) setTimeout(function(){ if (titleInput) titleInput.focus(); }, 30);
  }
  function removeEvent(e){
    state.events = state.events.filter(function(x){ return x !== e; });
    save();
  }

  /* ---------- 분류 관리 ---------- */
  function openCats(){
    openModal(function build(){
      var m = $('modal'); m.innerHTML = '';
      var head = el('div', 'm-head');
      var hl = el('div'); hl.appendChild(el('div', 'm-title', '분류 관리'));
      hl.appendChild(el('div', 'm-per', '이름과 색을 자유롭게 바꿀 수 있습니다'));
      var x = el('button', 'm-x', '×'); x.type = 'button'; x.addEventListener('click', closeModal);
      head.appendChild(hl); head.appendChild(x); m.appendChild(head);
      state.cats.forEach(function(c){
        var row = el('div', 'catrow');
        var cl = el('label', 'sw custom on'); cl.style.background = c.color; cl.title = '색 바꾸기';
        var ci = el('input'); ci.type = 'color'; ci.value = c.color;
        ci.addEventListener('input', function(){ c.color = ci.value; cl.style.background = ci.value; save(); });
        cl.appendChild(ci); row.appendChild(cl);
        var ni = el('input', 'tinput'); ni.type = 'text'; ni.value = c.name; ni.placeholder = '분류 이름';
        ni.addEventListener('input', function(){ c.name = clean(ni.value); save(); });
        row.appendChild(ni);
        var n = state.events.filter(function(e){ return e.catId === c.id; }).length;
        row.appendChild(el('span', 'catcount', n + '개'));
        var del = el('button', 'm-x', '×'); del.type = 'button'; del.setAttribute('aria-label', '분류 삭제');
        del.addEventListener('click', function(){
          if (n && !confirm('‘' + (c.name || '이름 없음') + '’ 분류를 지울까요? 이 분류의 일정 ' + n + '개는 분류 없음(회색)이 됩니다.')) return;
          state.cats = state.cats.filter(function(x){ return x !== c; });
          state.events.forEach(function(e){ if (e.catId === c.id) e.catId = ''; });
          save(); build();
        });
        row.appendChild(del);
        m.appendChild(row);
      });
      var add = el('button', 'add-area', '+ 분류 추가'); add.type = 'button';
      add.addEventListener('click', function(){
        var used = state.cats.map(function(c){ return c.color; });
        var col = SWATCHES.filter(function(s){ return used.indexOf(s) < 0; })[0] || SWATCHES[state.cats.length % SWATCHES.length];
        state.cats.push({ id:uid(), name:'', color:col }); save(); build();
        var ins = $('modal').querySelectorAll('.catrow .tinput'); if (ins.length) ins[ins.length - 1].focus();
      });
      m.appendChild(add);
      var foot = el('div', 'm-foot'); foot.appendChild(el('div'));
      var ok = el('button', 'btn primary', '완료'); ok.type = 'button'; ok.addEventListener('click', closeModal);
      foot.appendChild(ok); m.appendChild(foot);
    });
  }

  $('calPrev').addEventListener('click', function(){ anchor = shiftDate(anchor, 'month', -1); render(); });
  $('calNext').addEventListener('click', function(){ anchor = shiftDate(anchor, 'month', 1); render(); });
  $('calToday').addEventListener('click', function(){ anchor = today(); render(); });
  $('calAdd').addEventListener('click', function(){ openEvent(null, ymd(anchor), 'event'); });
  $('calCats').addEventListener('click', openCats);
  var calW = window.matchMedia('(max-width: 640px)');
  var onCalW = function(){ if (ui.tab === 'cal' && !$('app').hidden) scheduleRender(); };
  if (calW.addEventListener) calW.addEventListener('change', onCalW); else if (calW.addListener) calW.addListener(onCalW);

  /* ---------- render ---------- */
  function render(){
    pendingRender = false;
    renderStructure();
    renderBar();
    if (ui.tab === 'plan') renderPlan(); else if (ui.tab === 'cal') renderCal(); else renderDash();
    saveUi();
  }

  /* ---------- events ---------- */
  var core = $('coreText');
  core.addEventListener('input', function(){ if (core.innerHTML === '<br>') core.innerHTML = ''; state.core = clean(core.textContent); save(); });
  core.addEventListener('keydown', function(e){ if (isEnter(e) || e.key === 'Escape'){ e.preventDefault(); core.blur(); } });
  core.addEventListener('paste', plainPaste);
  core.addEventListener('blur', function(){ if (core.textContent !== state.core) core.textContent = state.core; });

  $('tabPlan').addEventListener('click', function(){ ui.tab = 'plan'; render(); });
  $('tabDash').addEventListener('click', function(){ ui.tab = 'dash'; render(); });
  $('tabCal').addEventListener('click', function(){ ui.tab = 'cal'; render(); });
  $('dPrev').addEventListener('click', function(){ anchor = addDays(anchor, -1); render(); });
  $('dNext').addEventListener('click', function(){ anchor = addDays(anchor, 1); render(); });
  $('dToday').addEventListener('click', function(){ anchor = today(); render(); });
  $('dateBtn').addEventListener('click', function(){
    var i = $('dateInput');
    try { if (i.showPicker){ i.showPicker(); return; } } catch (e) {}
    var v = prompt('날짜를 입력하세요 (YYYY-MM-DD)', ymd(anchor));
    if (v && /^\d{4}-\d{2}-\d{2}$/.test(v)){ anchor = parseYmd(v); render(); }
  });
  $('dateInput').addEventListener('change', function(e){ if (e.target.value){ anchor = parseYmd(e.target.value); render(); } });

  function exportBackup(){
    var d = new Date();
    var stamp = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
    var blob = new Blob([JSON.stringify({ v:2, core:state.core, areas:state.areas, items:state.items, cats:state.cats, events:state.events }, null, 2)], { type:'application/json' });
    var url = URL.createObjectURL(blob);
    var a = el('a'); a.href = url; a.download = 'grit-planner-backup-' + stamp + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  }
  $('fileInput').addEventListener('change', function(e){
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function(){
      try {
        var raw = JSON.parse(reader.result);
        if (raw && raw.type === 'planner-events'){
          // 일정 파일: 지금 내용은 그대로 두고 일정만 추가 (같은 일정은 한 번만)
          (Array.isArray(raw.cats) ? normCats(raw.cats) : []).forEach(function(c){ if (!catById(c.id)) state.cats.push(c); });
          var have = {}; state.events.forEach(function(e){ have[e.id] = true; });
          var added = 0, base0 = Date.now();
          (Array.isArray(raw.events) ? raw.events : []).map(normEvent).forEach(function(e){
            if (!e || have[e.id]) return;
            if (!e.ts) e.ts = base0 + added;
            state.events.push(e); added++;
          });
          save(true); closeModal(); ui.tab = 'cal'; render();
          toast(added ? '일정 ' + added + '개를 추가했습니다' : '이미 모두 들어 있는 일정입니다');
          return;
        }
        var data = normalize(raw);
        var isOld = raw && raw.v !== 2;
        var hasNow = state.areas.length || state.items.length || state.events.length || state.core;
        if (hasNow && !data.core && !data.areas.length && !data.items.length && !data.events.length){
          alert('이 파일에는 불러올 내용이 없습니다. 지금 데이터는 그대로 둡니다.');
          return;
        }
        if (!confirm(isOld
          ? '이전 만다라트 백업입니다. 최종 목적과 핵심 영역 ' + data.areas.length + '개를 불러오고, 현재 내용은 덮어씁니다. 계속할까요?'
          : '백업 파일로 현재 내용을 덮어쓸까요?')) return;
        var base = Date.now();
        data.items.forEach(function(it, i){ if (!it.ts) it.ts = base + i; });
        data.events.forEach(function(e, i){ if (!e.ts) e.ts = base + i; });
        if (!Array.isArray(raw.cats)) data.cats = state.cats;
        if (raw.v !== 2) data.events = state.events;   // 예전 만다라트 백업엔 일정이 없으니 지금 일정 유지
        state = data; ui.filter = 'all'; save(true); closeModal(); render(); toast('불러오기 완료 · 모든 기기에 동기화됩니다');
      } catch (err) {
        alert('불러오기에 실패했습니다. 올바른 백업 파일(.json)인지 확인해주세요.');
      }
    };
    reader.readAsText(f);
    e.target.value = '';
  });

  /* ---------- settings / help ---------- */
  var installPrompt = null;
  window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); installPrompt = e; });
  window.addEventListener('appinstalled', function(){ installPrompt = null; toast('앱으로 설치했습니다'); });
  var isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

  function section(m, title){ var h = el('div', 'set-sec', title); m.appendChild(h); }
  function choiceBtn(m, title, desc, onClick, cls){
    var c = el('button', 'choice' + (cls ? ' ' + cls : '')); c.type = 'button';
    c.appendChild(el('b', null, title)); if (desc) c.appendChild(el('span', null, desc));
    c.addEventListener('click', onClick); m.appendChild(c); return c;
  }
  function steps(m, title, list){
    var box = el('details', 'howto');
    box.appendChild(el('summary', null, title));
    var ol = el('ol');
    list.forEach(function(t){ ol.appendChild(el('li', null, t)); });
    box.appendChild(ol); m.appendChild(box);
  }
  function openSettings(){
    openModal(function(){
      var m = $('modal'); m.innerHTML = '';
      var head = el('div', 'm-head');
      var hl = el('div'); hl.appendChild(el('div', 'm-title', '설정'));
      hl.appendChild(el('div', 'm-per', live && live.email ? live.email + ' 로 로그인됨' : ''));
      var x = el('button', 'm-x', '×'); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.addEventListener('click', closeModal);
      head.appendChild(hl); head.appendChild(x); m.appendChild(head);

      section(m, '앱 설치');
      if (isStandalone) m.appendChild(el('p', 'set-note', '지금 앱으로 실행 중입니다.'));
      else if (installPrompt){
        choiceBtn(m, '이 기기에 앱으로 설치', '홈 화면·작업 표시줄에서 아이콘으로 바로 열 수 있습니다.', function(){
          installPrompt.prompt(); installPrompt = null; closeModal();
        }, 'primary-choice');
      }
      steps(m, '휴대폰에 설치하기', [
        '안드로이드: Chrome에서 이 주소를 열고 오른쪽 위 ⋮ → ‘앱 설치’(또는 ‘홈 화면에 추가’)',
        '아이폰: Safari에서 이 주소를 열고 아래쪽 공유 버튼(□↑) → ‘홈 화면에 추가’',
        '홈 화면에 생긴 ‘목표 플래너’ 아이콘으로 열고, 같은 계정으로 로그인하면 끝'
      ]);
      steps(m, '컴퓨터에 설치하기', [
        'Chrome 또는 Edge에서 이 주소를 엽니다',
        '주소창 오른쪽의 설치 아이콘(모니터 모양 ⊕)을 누르고 ‘설치’',
        '시작 메뉴·작업 표시줄에 ‘목표 플래너’가 생깁니다 (작업 표시줄에 고정 추천)'
      ]);
      steps(m, '컴퓨터를 켜면 자동으로 열기 (Windows)', [
        '먼저 위 방법으로 컴퓨터에 앱을 설치합니다',
        '키보드 Win + R → shell:startup 입력 → 확인 (시작프로그램 폴더가 열림)',
        '시작 메뉴에서 ‘목표 플래너’를 찾아 → 마우스 오른쪽 → 자세히 → 파일 위치 열기',
        '열린 ‘목표 플래너’ 바로가기를 시작프로그램 폴더로 복사(Ctrl+C → Ctrl+V)',
        'Edge로 설치했다면 더 간단: edge://apps → 목표 플래너의 ⋯ → ‘로그인할 때 자동 시작’ 체크'
      ]);
      steps(m, '컴퓨터를 켜면 자동으로 열기 (Mac)', [
        '먼저 Chrome으로 앱을 설치합니다',
        '시스템 설정 → 일반 → 로그인 항목 → ‘로그인 시 열기’의 + 버튼',
        '응용 프로그램 → Chrome 앱 → ‘목표 플래너’를 선택해 추가'
      ]);

      section(m, '데이터');
      choiceBtn(m, '백업 파일 내려받기', '현재 내용을 .json 파일로 저장합니다.', function(){ exportBackup(); });
      choiceBtn(m, '파일 불러오기', '백업 파일(전체 덮어쓰기) 또는 일정 파일(기존에 추가)을 불러옵니다.', function(){ $('fileInput').click(); });
      choiceBtn(m, '초기화', '목표만 비우거나 전부 지울 수 있습니다.', function(){ openReset(); });

      section(m, '계정');
      choiceBtn(m, '로그아웃', '이 기기에서만 로그아웃됩니다. 데이터는 클라우드에 남아 있습니다.', function(){
        closeModal(); backend.signOut();
      }, 'danger');
    });
  }

  /* ---------- auth & session ---------- */
  var authMode = 'signin';
  function showOnly(id){
    ['app', 'authView', 'loadingView', 'setupView'].forEach(function(v){ $(v).hidden = v !== id; });
  }
  function setAuthMode(mode){
    authMode = mode;
    $('authSubmit').textContent = mode === 'signin' ? '로그인' : '계정 만들기';
    $('authToggle').textContent = mode === 'signin' ? '처음이신가요? 계정 만들기' : '이미 계정이 있어요 · 로그인';
    $('authPw').setAttribute('autocomplete', mode === 'signin' ? 'current-password' : 'new-password');
    $('authErr').textContent = '';
  }
  function authMessage(err){
    var c = (err && err.code) || '';
    var map = {
      'auth/invalid-email': '이메일 형식을 확인해 주세요.',
      'auth/missing-password': '비밀번호를 입력해 주세요.',
      'auth/invalid-credential': '이메일 또는 비밀번호가 맞지 않습니다.',
      'auth/wrong-password': '이메일 또는 비밀번호가 맞지 않습니다.',
      'auth/user-not-found': '가입되지 않은 이메일입니다. 아래에서 계정을 만들어 주세요.',
      'auth/email-already-in-use': '이미 가입된 이메일입니다. 로그인해 주세요.',
      'auth/weak-password': '비밀번호는 6자 이상이어야 합니다.',
      'auth/network-request-failed': '인터넷 연결을 확인해 주세요.',
      'auth/too-many-requests': '시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.',
      'auth/operation-not-allowed': '이메일 로그인이 아직 켜져 있지 않습니다. (Firebase 설정 확인)'
    };
    return map[c] || ('로그인에 실패했습니다. ' + (c ? '(' + c + ')' : ''));
  }
  $('authToggle').addEventListener('click', function(){ setAuthMode(authMode === 'signin' ? 'signup' : 'signin'); });
  $('authForm').addEventListener('submit', function(e){
    e.preventDefault();
    var em = $('authEmail').value.trim(), pw = $('authPw').value;
    var btn = $('authSubmit'); btn.disabled = true; $('authErr').textContent = '';
    (authMode === 'signin' ? backend.signIn(em, pw) : backend.signUp(em, pw)).catch(function(err){
      $('authErr').textContent = authMessage(err);
    }).then(function(){ btn.disabled = false; });
  });
  $('authReset').addEventListener('click', function(){
    var em = $('authEmail').value.trim();
    if (!em){ $('authErr').textContent = '비밀번호를 재설정할 이메일을 먼저 입력해 주세요.'; return; }
    backend.resetPassword(em).then(function(){
      $('authErr').textContent = em + ' 로 재설정 메일을 보냈습니다. 메일함을 확인해 주세요.';
    }, function(err){ $('authErr').textContent = authMessage(err); });
  });
  $('btnSettings').addEventListener('click', openSettings);
  function applyStruct(){
    document.body.classList.toggle('show-struct', !!ui.showStruct);
    $('structToggle').textContent = ui.showStruct ? '핵심 영역 접기 ▴' : '핵심 영역 ' + (state.areas.length ? state.areas.length + '개 ' : '') + '보기 ▾';
    $('structToggle').setAttribute('aria-expanded', !!ui.showStruct);
  }
  $('structToggle').addEventListener('click', function(){ ui.showStruct = !ui.showStruct; applyStruct(); saveUi(); });

  function endSession(){
    if (live){ try { live.unsubscribe(); } catch (e) {} }
    live = null;
    clearTimeout(flushTimer); flushTimer = null;
    state = blank();
    synced = { meta:null, items:new Map(), events:new Map() };
    pendingWrites = 0; writeError = false;
  }
  function startSession(user){
    endSession();
    showOnly('loadingView');
    var gotMeta = false, gotItems = false, gotEvents = false, shown = false;
    var reveal = function(){
      if (shown || !gotMeta || !gotItems || !gotEvents) return;
      shown = true;
      anchor = today();
      ui.tab = 'cal';
      showOnly('app');
      if (!state.areas.length) ui.showStruct = true;
      render(); applyStruct(); refreshStatus();
      if (!state.areas.length && !state.core) toast('최종 목적과 핵심 영역부터 적어 보세요');
    };
    var sub = backend.subscribe(user.uid, {
      meta:function(d){ var ch = applyRemoteMeta(d); gotMeta = true; if (shown){ if (ch) scheduleRender(); } else reveal(); },
      items:function(changes){ var ch = applyRemoteItems(changes); gotItems = true; if (shown){ if (ch) scheduleRender(); } else reveal(); },
      events:function(changes){ var ch = applyRemoteEvents(changes); gotEvents = true; if (shown){ if (ch) scheduleRender(); } else reveal(); },
      error:function(err){ console.error(err); writeError = true; refreshStatus(); }
    });
    live = sub;
    live.email = user.email || '';
  }

  /* ---------- boot ---------- */
  function boot(){
    var params = new URLSearchParams(location.search);
    var load = params.has('mock')
      ? import('./mock-backend.js?v=6').then(function(m){ return m.create(params.get('mock')); })
      : import('./firebase-config.js?v=6').then(function(c){
          if (!c.firebaseConfig || !c.firebaseConfig.apiKey){ showOnly('setupView'); return null; }
          return import('./firebase-backend.js?v=6').then(function(m){ return m.create(c.firebaseConfig); });
        });
    load.then(function(b){
      if (!b) return;
      backend = b;
      backend.onAuth(function(user){
        if (user) startSession(user);
        else { endSession(); setAuthMode('signin'); showOnly('authView'); }
      });
    }).catch(function(err){
      console.error(err);
      $('setupMsg').textContent = '앱을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.';
      showOnly('setupView');
    });
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:'){
    navigator.serviceWorker.register('sw.js').catch(function(){});
  }
  boot();

