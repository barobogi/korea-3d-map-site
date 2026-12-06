/* 1205_PM_47 — 구형 /mobile/ 범위 워커 정리용 껍데기
 *
 * 이 사이트의 서비스워커는 이제 사이트 루트(../service-worker.js) 하나뿐이다.
 * 예전에 /mobile/ 범위로 설치된 클라이언트가 옛 캐시(k3dmap-mobile-v1)를 계속 쓰지 않도록,
 * 이 워커는 스스로 캐시를 지우고 등록을 해제한 뒤 페이지에 알린다.
 * 페이지는 ../vendor/sw-update.js 가 루트 워커를 등록한다.
 */
'use strict';

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.filter(function (k) {
      return k === 'k3dmap-mobile-v1' || k.indexOf('k3dmap-') === 0 || k.indexOf('k3d-mobile-') === 0;
    }).map(function (k) { return caches.delete(k); }));

    var clients = await self.clients.matchAll({ type: 'window' });
    clients.forEach(function (c) {
      try { c.postMessage({ type: 'K3D_SW_LEGACY_REMOVED' }); } catch (e) {}
    });

    try { await self.registration.unregister(); } catch (e) {}
  })());
});
