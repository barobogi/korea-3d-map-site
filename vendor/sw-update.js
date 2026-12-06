/* 1205_PM_47 — 서비스워커 등록 + '새 버전' 갱신 안내 (모든 페이지 공용)
 *
 * 쓰는 법:
 *   <script src="../../vendor/sw-update.js?v=1"></script>
 *   <script>if (window.K3DSW) window.K3DSW.register();</script>
 * 스크립트 위치(vendor/)에서 두 단계 위를 사이트 루트로 보므로, 지역 페이지·모바일·루트 어디서나 같은 워커를 쓴다.
 * 루트 상대경로('/service-worker.js')는 쓰지 않는다 — GitHub Pages 프로젝트 경로(/korea-3d-map-site/)에서 깨진다.
 */
(function () {
  if (window.K3DSW) return;

  var SCRIPT = (document.currentScript && document.currentScript.src) || '';
  var SW_URL = SCRIPT ? new URL('../service-worker.js', SCRIPT).href : '';
  var BANNER_ID = 'k3d-sw-update';
  var CHECK_EVERY = 30 * 60 * 1000;    /* 열어 둔 화면도 30분마다 새 버전 확인 */

  var state = {
    phase: 'idle',      /* idle → registering → controlled → waiting → applying → reloaded */
    swUrl: SW_URL,
    scope: '',
    version: '',
    waiting: null,
    shownAt: null,
    reloaded: false
  };
  window.__k3dSW = state;   /* 검증·진단용 상태(화면에는 영향 없음) */

  var CSS = ''
    + '#k3d-sw-update{position:fixed;left:50%;transform:translateX(-50%);bottom:12px;z-index:2147483000;'
    + 'display:none;width:min(92vw,520px);box-sizing:border-box;padding:12px 14px;'
    + 'border-radius:14px;background:rgba(15,23,42,.96);color:#fff;font:700 14px/1.35 system-ui,-apple-system,"Noto Sans KR","Malgun Gothic",sans-serif;'
    + 'box-shadow:0 10px 30px rgba(15,23,42,.34)}'
    + '#k3d-sw-update.k3d-show{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px}'
    + '#k3d-sw-update .k3d-sw-txt{flex:1 1 220px;min-width:0;overflow-wrap:break-word}'
    + '#k3d-sw-update .k3d-sw-sub{display:block;font-weight:400;font-size:11.5px;opacity:.78;margin-top:2px}'
    + '#k3d-sw-update button{flex:0 0 auto;font:700 13px/1 system-ui,-apple-system,"Noto Sans KR",sans-serif;border-radius:10px;'
    + 'min-height:44px;min-width:44px;padding:0 14px;cursor:pointer;border:1px solid transparent}'
    + '#k3d-sw-update .k3d-sw-go{background:#38bdf8;color:#0b1220;white-space:nowrap}'
    + '#k3d-sw-update .k3d-sw-go:active{transform:scale(.97)}'
    + '#k3d-sw-update .k3d-sw-later{background:transparent;color:#cbd5e1;border-color:rgba(203,213,225,.45);padding:0 10px}'
    + '@media (max-width:420px){#k3d-sw-update{padding:10px 12px;font-size:13px}'
    + '#k3d-sw-update .k3d-sw-txt{flex:1 1 100%}'
    + '#k3d-sw-update button{padding:0 11px;font-size:12.5px}}';

  function injectStyle() {
    if (document.getElementById('k3d-sw-style')) return;
    var st = document.createElement('style');
    st.id = 'k3d-sw-style';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* 화면 아래 고정 막대(모바일 탭바·출처 바·오프라인 안내)와 겹치지 않게 위치를 계산한다 */
  function bottomOffset() {
    var vh = window.innerHeight || 0, below = 0;
    ['#tabs', '#attribution-bar', '#offlineBar'].forEach(function (sel) {
      var el = document.querySelector(sel);
      if (!el) return;
      var cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      var r = el.getBoundingClientRect();
      if (r.height <= 0 || r.bottom < vh - 6) return;
      below = Math.max(below, vh - r.top);
    });
    return Math.round(below) + 12;
  }

  function ensureBanner() {
    var el = document.getElementById(BANNER_ID);
    if (el) return el;
    injectStyle();
    el = document.createElement('div');
    el.id = BANNER_ID;
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<span class="k3d-sw-txt">새 버전이 준비되었습니다'
      + '<span class="k3d-sw-sub">지금 새로고침하면 최신 화면으로 바뀌고 옛 캐시는 정리됩니다</span></span>'
      + '<button type="button" class="k3d-sw-go">지금 새로고침</button>'
      + '<button type="button" class="k3d-sw-later" aria-label="나중에">✕</button>';
    (document.body || document.documentElement).appendChild(el);

    el.querySelector('.k3d-sw-go').addEventListener('click', applyNow);
    el.querySelector('.k3d-sw-later').addEventListener('click', function () {
      el.classList.remove('k3d-show');
      state.dismissed = true;
    });
    window.addEventListener('resize', place);
    return el;
  }

  function place() {
    var el = document.getElementById(BANNER_ID);
    if (!el || !el.classList.contains('k3d-show')) return;
    el.style.bottom = bottomOffset() + 'px';
  }

  function show(waiting) {
    if (waiting) state.waiting = waiting;
    /* 첫 실행 안내·스플래시 같은 전체 화면이 떠 있으면 그 뒤로 미룬다(버튼 가림 방지) */
    if (blockingOverlay()) { scheduleShow(); return; }
    var el = ensureBanner();
    el.classList.add('k3d-show');
    state.phase = 'waiting';
    if (!state.shownAt) state.shownAt = Date.now();
    place();
  }

  var showTries = 0;
  function scheduleShow() {
    if (showTries++ > 15) return;
    setTimeout(function () { show(null); }, 3000);
  }

  function blockingOverlay() {
    var ids = ['ob', 'splash', 'intro-overlay'];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (!el) continue;
      if (window.getComputedStyle(el).display === 'none') continue;
      if (el.getBoundingClientRect().height > 120) return true;
    }
    return false;
  }

  function applyNow() {
    var w = state.waiting;
    state.phase = 'applying';
    var reload = function () {
      if (state.reloaded) return;
      state.reloaded = true;
      window.location.reload();
    };
    if (w) {
      try { w.postMessage({ type: 'K3D_SKIP_WAITING' }); } catch (e) {}
    }
    /* skipWaiting → controllerchange → reload 가 정상 경로. 3초 안에 안 오면 직접 새로고침 */
    setTimeout(reload, 3000);
  }

  /* 이번 방문에서 실제로 쓴 자원(?v= 붙은 스크립트·타일 포함)을 워커에 알려 오프라인 범위를 넓힌다 */
  function cacheUsedResources() {
    var sw = navigator.serviceWorker && (navigator.serviceWorker.controller || null);
    if (!sw) return;
    var urls = [];
    try {
      performance.getEntriesByType('resource').forEach(function (e) {
        if (!e.name || e.name.indexOf(location.origin) !== 0) return;
        if (/service-worker\.js/.test(e.name)) return;
        if (urls.indexOf(e.name) < 0) urls.push(e.name);
      });
    } catch (e) {}
    if (!urls.length) return;
    try { sw.postMessage({ type: 'K3D_CACHE_URLS', urls: urls }); } catch (e) {}
  }

  function version() {
    if (!navigator.serviceWorker || !navigator.serviceWorker.controller) return;
    try {
      var ch = new MessageChannel();
      ch.port1.onmessage = function (ev) {
        if (ev.data && ev.data.type === 'K3D_VERSION') state.version = ev.data.version;
      };
      navigator.serviceWorker.controller.postMessage({ type: 'K3D_VERSION' }, [ch.port2]);
    } catch (e) {}
  }

  var registered = false;
  function register() {
    if (!('serviceWorker' in navigator) || !SW_URL || registered) return;
    if (window.top !== window.self) return;   /* iframe 안에서는 등록하지 않는다 */
    registered = true;

    state.phase = 'registering';
    navigator.serviceWorker.register(SW_URL).then(function (reg) {
      state.scope = reg.scope || '';
      if (state.phase === 'registering') state.phase = 'controlled';
      version();

      /* 이미 대기 중인 새 버전이 있으면 바로 안내 */
      if (reg.waiting && navigator.serviceWorker.controller) show(reg.waiting);

      reg.addEventListener('updatefound', function () {
        var w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', function () {
          if (w.state === 'installed' && navigator.serviceWorker.controller) show(w);
        });
      });

      window.addEventListener('load', function () { setTimeout(cacheUsedResources, 3000); }, { once: true });
      if (document.readyState === 'complete') setTimeout(cacheUsedResources, 3000);

      var check = function () { try { reg.update(); } catch (e) {} };
      setInterval(check, CHECK_EVERY);
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') check();
      });
    }).catch(function () { state.phase = 'failed'; });

    navigator.serviceWorker.addEventListener('controllerchange', function () {
      /* 새 워커가 활성화되어 제어권을 넘겨받은 순간 */
      if (state.phase === 'applying' && !state.reloaded) {
        state.reloaded = true;
        state.phase = 'reloaded';
        window.location.reload();
      } else if (state.phase !== 'applying') {
        version();
        setTimeout(cacheUsedResources, 2500);
      }
    });
  }

  window.K3DSW = {
    register: register,
    show: function () { show(null); },   /* 안내 화면을 직접 띄워 보는 용도(검증) */
    state: state
  };

  /* 스크립트만 넣어도 등록되게(지역 페이지 공용 로더가 별도 호출하지 않아도 됨) */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', register, { once: true });
  } else {
    register();
  }
})();
