/* 대한민국 3D 지도 — 사이트 전체 서비스워커 (1205_PM_47)
 *
 * 1) 오프라인: 앱 셸(첫 화면)을 설치 때 미리 받아 두고, 방문한 타일·블록 데이터는 런타임에 캐시한다.
 * 2) 갱신 안내: 스스로 skipWaiting 하지 않는다. 새 버전이 설치는 되면 '대기' 상태로 두고,
 *    페이지(vendor/sw-update.js)가 사용자에게 안내한 뒤 K3D_SKIP_WAITING 메시지를 보내면 그때 교체한다.
 * 3) 버전 관리: 이 파일의 SW_VERSION 을 올려 배포한다. activate 에서 예전 버전 캐시(k3d-*)와
 *    구형 모바일 워커 캐시(k3dmap-mobile-v1)를 전부 지우므로 옛 파일이 남지 않는다.
 *
 * 배포 규칙: ① SW_VERSION 을 올린다 ② mobile/service-worker.js 의 정리 목록도 같은 이름을 쓴다
 *            ③ 페이지 쪽은 vendor/sw-update.js?v= 로 캐시를 갱신한다.
 */
'use strict';

var SW_VERSION = '2027.01.01.1';   /* 형식 YYYY.MM.DD.n — 지도 코드(주소·화면·데이터 파일 등)를 배포하는 커밋마다 올린다(12/28 R154-B: 12/27 배포 3건에서 누락됨) */
var CACHE_NAME = 'k3d-' + SW_VERSION;
var CACHE_PREFIX = 'k3d-';
var LEGACY_PREFIXES = ['k3dmap-'];          /* 구형 mobile/service-worker.js 캐시 */

var ROOT = self.location.href.replace(/service-worker\.js.*$/, '');
var OFFLINE_URL = ROOT + 'offline.html';

/* 설치 시 미리 받아 두는 앱 셸 — 합계 약 1.1MB. 한 항목이 실패해도 설치는 계속한다. */
var PRECACHE = [
  './index.html',
  './404.html',
  './offline.html',
  './mobile/app.html',
  './mobile/manifest.json',
  './mobile/icons/icon-192.png',
  './data/regions.json',
  './data/sgg.json',
  './vendor/gzdata.js?v=2',
  './vendor/searchmatch.js?v=1',
  './vendor/three.min.js'
];

var NET_TIMEOUT = 4000;                 /* 네트워크 우선 전략의 대기 한도(ms) */
var MAX_ENTRIES = 200;                  /* 런타임 캐시 항목 상한(LRU, 앱 셸 제외) */
var MAX_ONE_BYTES = 6 * 1024 * 1024;    /* 6MB 넘는 응답은 캐시하지 않는다(타일 묶음 보호) */
var DATA_EXT = /\.(json|geojson|topojson|gz)$/i;

var PRECACHE_KEYS = PRECACHE.map(function (u) { return new URL(u, ROOT).href; });

/* ── 설치: 앱 셸 선캐시 (여기서는 skipWaiting 하지 않는다) ───────────────── */
self.addEventListener('install', function (event) {
  event.waitUntil((async function () {
    var cache = await caches.open(CACHE_NAME);
    await Promise.all(PRECACHE.map(async function (url) {
      try {
        /* cache:'reload' 로 HTTP 캐시를 건너뛰고 새 파일을 받는다 */
        await cache.add(new Request(url, { cache: 'reload' }));
      } catch (e) { /* 앱 셸 일부 실패 → 오프라인 범위만 줄어든다 */ }
    }));
  })());
});

/* ── 활성화: 이 버전이 아닌 k3d 캐시·구형 모바일 캐시를 모두 삭제 ────────── */
self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.filter(function (k) {
      if (k === CACHE_NAME) return false;
      if (k.indexOf(CACHE_PREFIX) === 0) return true;
      return LEGACY_PREFIXES.some(function (p) { return k.indexOf(p) === 0; });
    }).map(function (k) {
      return caches.delete(k);
    }));
    try { await self.clients.claim(); } catch (e) {}
    /* 설치 전에 이미 열려 있던 화면(첫 방문 내비게이션)은 캐시에 없다.
       지금 보고 있는 페이지를 한 번 받아 두어야 '한 번 열어 본 화면은 오프라인에서도' 성립한다. */
    await cacheOpenPages(await caches.open(CACHE_NAME));
  })());
});

async function cacheUrls(urls) {
  var cache = await caches.open(CACHE_NAME);
  var list = urls.filter(function (u) {
    return typeof u === 'string' && u.indexOf(self.location.origin) === 0 && !/service-worker\.js/.test(u);
  }).slice(-160);
  for (var i = 0; i < list.length; i++) {
    try { if (await cache.match(list[i])) continue; } catch (e) {}
    try {
      var res = await fetch(new Request(list[i], { cache: 'no-cache' }));
      if (res && res.ok) await put(cache, list[i], res);
    } catch (e) {}
  }
}

async function cacheOpenPages(cache) {
  try {
    var list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (var i = 0; i < list.length; i++) {
      var url = list[i].url;
      if (!url || url.indexOf(self.location.origin) !== 0) continue;
      try {
        var res = await fetch(new Request(url, { cache: 'reload' }));
        if (res && res.ok) await put(cache, url, res);
      } catch (e) {}
    }
  } catch (e) {}
}

/* ── 메시지: 페이지의 '지금 새로고침' 요청, 진단 조회 ────────────────────── */
self.addEventListener('message', function (event) {
  var data = event.data || {};
  if (data.type === 'K3D_SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (data.type === 'K3D_CACHE_URLS' && Array.isArray(data.urls)) {
    /* 페이지가 이번 방문에서 실제로 쓴 자원 목록을 넘겨 준다 → 오프라인 범위를 넓힌다 */
    event.waitUntil(cacheUrls(data.urls));
    return;
  }
  if (data.type === 'K3D_VERSION') {
    var reply = { type: 'K3D_VERSION', version: SW_VERSION, cache: CACHE_NAME };
    if (event.ports && event.ports[0]) event.ports[0].postMessage(reply);
    else if (event.source) { try { event.source.postMessage(reply); } catch (e) {} }
    return;
  }
  if (data.type === 'K3D_DIAG' && event.ports && event.ports[0]) {
    (async function () {
      var names = await caches.keys();
      var entries = {};
      for (var i = 0; i < names.length; i++) {
        try { entries[names[i]] = (await (await caches.open(names[i])).keys()).length; } catch (e) { entries[names[i]] = -1; }
      }
      event.ports[0].postMessage({
        version: SW_VERSION, cache: CACHE_NAME, caches: entries,
        precache: PRECACHE_KEYS.length, maxEntries: MAX_ENTRIES
      });
    })();
  }
});

/* ── 요청 가로채기 ───────────────────────────────────────────────────────── */
self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }

  /* 외부 지도 API(V-World 등)·다른 출처는 손대지 않는다 */
  if (url.origin !== self.location.origin) return;
  /* 페이지가 cache:'no-store' 로 '항상 새로' 요청한 것은 그대로 통과 (루트 목록·지도 경계) */
  if (req.cache === 'no-store') return;
  /* 부분 요청(Range)은 캐시 규칙 밖 */
  if (req.headers.has('range')) return;

  if (req.mode === 'navigate') { event.respondWith(handleNavigation(event)); return; }
  if (DATA_EXT.test(url.pathname)) { event.respondWith(networkFirst(event)); return; }
  event.respondWith(cacheFirst(event));
});

/* 화면(HTML): 네트워크 우선 → 실패하면 캐시 → 그것도 없으면 offline.html */
async function handleNavigation(event) {
  var req = event.request;
  var cache = await caches.open(CACHE_NAME);
  try {
    var res = await withTimeout(fetch(req), NET_TIMEOUT);
    if (!res || !res.ok) throw new Error('bad-status');
    event.waitUntil(put(cache, req, res.clone()));
    return res;
  } catch (e) {
    var hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    var offline = await cache.match(OFFLINE_URL);
    if (offline) return offline;
    return new Response('<!doctype html><meta charset="utf-8"><title>오프라인</title><p>오프라인 상태입니다. 연결 후 다시 시도해 주세요.</p>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}

/* 데이터(JSON·gz): 네트워크 우선 — 옛 데이터가 캐시에 남아 화면이 굳지 않게 */
async function networkFirst(event) {
  var req = event.request;
  var cache = await caches.open(CACHE_NAME);
  try {
    var res = await withTimeout(fetch(req), NET_TIMEOUT);
    if (!res || !res.ok) throw new Error('bad-status');
    event.waitUntil(put(cache, req, res.clone()));
    return res;
  } catch (e) {
    var hit = await cache.match(req, { ignoreSearch: true });
    return hit || Response.error();
  }
}

/* 정적 자산(스크립트·그림·글꼴): 캐시 우선 + 뒤에서 조용히 갱신 */
async function cacheFirst(event) {
  var req = event.request;
  var cache = await caches.open(CACHE_NAME);
  var hit = await cache.match(req);
  if (hit) {
    event.waitUntil((async function () {
      try {
        var fresh = await fetch(req);
        if (fresh && fresh.ok) await put(cache, req, fresh.clone());
      } catch (e) {}
    })());
    return hit;
  }
  try {
    var res = await fetch(req);
    if (res && res.ok) event.waitUntil(put(cache, req, res.clone()));
    return res;
  } catch (e) {
    return Response.error();
  }
}

/* ── 캐시 쓰기 + 상한 유지 ──────────────────────────────────────────────── */
async function put(cache, req, res) {
  try {
    if (!res || !res.ok || res.status === 206 || res.type === 'opaque') return;
    var len = Number(res.headers.get('content-length') || 0);
    if (len > MAX_ONE_BYTES) return;
    /* 내비게이션 응답은 Cache.put(request) 로는 저장되지 않아(실측) URL 문자열 키로 넣는다.
       조회는 request/ignoreSearch 로 하므로 키 형식이 달라도 그대로 맞는다. */
    var key = typeof req === 'string' ? req : req.url;
    await cache.put(key, res);
    await trim(cache);
  } catch (e) { /* QuotaExceededError 등 → 오프라인 범위만 줄어든다 */ }
}

async function trim(cache) {
  try {
    var keys = await cache.keys();
    if (keys.length <= MAX_ENTRIES) return;
    var over = keys.length - MAX_ENTRIES;
    for (var i = 0; i < keys.length && over > 0; i++) {
      var href = keys[i].url.split('#')[0];
      if (PRECACHE_KEYS.indexOf(href) >= 0) continue;   /* 앱 셸은 지우지 않는다 */
      await cache.delete(keys[i]);
      over--;
    }
  } catch (e) {}
}

function withTimeout(promise, ms) {
  return new Promise(function (resolve, reject) {
    var t = setTimeout(function () { reject(new Error('timeout')); }, ms);
    promise.then(function (v) { clearTimeout(t); resolve(v); },
                 function (e) { clearTimeout(t); reject(e); });
  });
}
