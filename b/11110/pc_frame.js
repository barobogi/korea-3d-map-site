/* 1205_PM_48 — 종로 PC 페이지(b/11110)를 다른 지역 페이지와 같은 '표준 틀' 구성으로 통일한다.
 *
 * 표준 틀(다른 지역 b/1xxxx 페이지와 동일한 구성):
 *   상단 헤더 바(#header-bar) · 좌측 목록 패널(#sidebar) + 접기 버튼 · 우측 컨트롤(#controls)
 *   · 정보창(표준 상세 패널) · 하단 출처 바(#attribution-bar) · 온보딩 안내 · 폴백 배너
 *
 * 이 파일이 하는 일
 *   1) 표준 틀 CSS 주입(PC 769px 이상). 기존 페이지의 '표준 UI 숨김' 규칙을 덮어쓴다.
 *   2) 헤더를 표준 구성(브랜드 + 배지 + 구 목록/공유)으로 교체.
 *   3) 좌측 한 줄에 겹쳐 있던 도구 바·카테고리·시간 슬라이더·레고 바를 표준 위치로 분리:
 *      - 카테고리(탭) → 좌측 패널 상단
 *      - 도구(시간대·EN·투어·내 지도·공유·설치)·시간 슬라이더·공간 카테고리 → 좌측 패널 하단
 *      - 레고 시그니처 블록 바 → 우측 상단(컨트롤과 같은 오른쪽 기둥)
 *      - 정보 시트 → 표준 정보창 자리(좌측 패널 오른쪽, 하단)
 *      - 빠른 시점 도크/마커 캐러셀 → 표준 틀과 중복이므로 숨김
 *   4) 정보창을 한 개로 통일: 목록 클릭(openDetail)도 같은 표준 정보창으로 표시.
 *   5) 빈 항목 숨김: '0항목'·'0건' 같은 0 배지/0 구역을 감춘다.
 *   6) 첫 진입: 표준 틀 + 로딩 안내(배너·패널 문구)를 첫 페인트부터 보여 준다.
 *   7) WebGL 컨텍스트 손실 시 안내 배너를 띄우고 복구 시 다시 그린다(빈 화면 방지).
 *
 * 3D 자산(경복궁·창덕궁 등 전용 모형, 51개 시그니처 블록, 타일)은 건드리지 않는다.
 */
(function () {
  'use strict';
  if (window.__PM48_FRAME__) return;
  window.__PM48_FRAME__ = true;

  var PC = '(min-width:769px)';
  var IS_PC = false;
  try { IS_PC = window.matchMedia(PC).matches; } catch (e) {}

  var CSS = [
    /* ── 표준 틀 전체 ───────────────────────────────────────────── */
    '@media ' + PC + '{',
    '  body.pm48{background:#d9e9f5;}',
    '  #header-bar{display:flex!important;visibility:visible!important;pointer-events:none!important;',
    '    position:fixed;top:0;left:0;right:0;height:56px;z-index:60;padding:0 16px;',
    '    align-items:center;justify-content:space-between;',
    '    background:linear-gradient(180deg,rgba(255,255,255,.95) 0%,rgba(255,255,255,.82) 78%,rgba(255,255,255,0) 100%);}',
    '  #header-bar .brand-title{font-size:15px;font-weight:bold;color:#0f172a;letter-spacing:.4px;',
    '    display:flex;align-items:center;gap:8px;pointer-events:auto;}',
    '  #header-bar .brand-badge{background:#e0f2fe;color:#0369a1;font-size:11px;padding:3px 9px;',
    '    border-radius:12px;border:1px solid #7dd3fc;font-weight:700;}',
    '  #header-bar .header-links{pointer-events:auto;display:flex;gap:8px;align-items:center;}',
    '  #header-bar .nav-btn{min-width:44px;min-height:44px;box-sizing:border-box;background:rgba(255,255,255,.92);',
    '    color:#1e293b;border:1px solid rgba(15,23,42,.16);padding:8px 12px;border-radius:8px;font-size:12px;',
    '    text-decoration:none;font-weight:600;display:inline-flex;align-items:center;justify-content:center;',
    '    box-shadow:0 2px 6px rgba(15,23,42,.08);cursor:pointer;font-family:inherit;}',
    '  #header-bar .nav-btn:hover,#header-bar .nav-btn:active{background:#0284c7;color:#fff;border-color:#0284c7;}',

    /* 좌측 목록 패널 */
    '  #sidebar{display:flex!important;visibility:visible!important;top:66px!important;bottom:36px!important;',
    '    left:0!important;width:290px!important;max-width:290px!important;box-sizing:border-box!important;z-index:50!important;',
    '    background:rgba(255,255,255,.94)!important;border:1px solid rgba(15,23,42,.12)!important;',
    '    border-radius:0 16px 16px 0!important;box-shadow:0 10px 28px rgba(15,23,42,.14)!important;',
    '    transform:none!important;transition:transform .25s cubic-bezier(.4,0,.2,1)!important;}',
    '  body.ui-collapsed #sidebar,#sidebar.collapsed{transform:translateX(-100%)!important;}',
    '  #sidebar .sidebar-header{padding:14px 16px!important;background:rgba(241,245,249,.9)!important;',
    '    border-bottom:1px solid rgba(15,23,42,.08)!important;}',
    '  #sidebar .sidebar-title{font-size:14px!important;font-weight:bold!important;color:#0f172a!important;',
    '    display:flex!important;align-items:center!important;gap:6px!important;}',
    '  #sidebar .sidebar-count{font-size:11px!important;background:#0284c7!important;color:#fff!important;',
    '    padding:2px 8px!important;border-radius:10px!important;font-weight:bold!important;}',
    '  #sidebar .panel-footer{padding:7px 14px!important;border-top:1px solid rgba(15,23,42,.08)!important;',
    '    font-size:9.5px!important;color:#64748b!important;line-height:1.5!important;background:#f8fafc!important;}',
    '  #collapse-btn{display:flex!important;visibility:visible!important;pointer-events:auto!important;',
    '    position:fixed!important;left:290px!important;top:120px!important;width:28px!important;height:80px!important;',
    '    z-index:55!important;border-radius:0 10px 10px 0!important;font-size:11px!important;}',
    '  body.ui-collapsed #collapse-btn{left:0!important;}',

    /* 우측 컨트롤 */
    '  #controls{display:flex!important;visibility:visible!important;pointer-events:auto!important;',
    '    position:fixed!important;right:16px!important;bottom:44px!important;top:auto!important;left:auto!important;',
    '    flex-direction:column!important;gap:8px!important;z-index:25!important;}',
    '  #controls .ctrl-btn{min-width:44px!important;min-height:44px!important;box-sizing:border-box!important;',
    '    background:rgba(255,255,255,.94)!important;color:#0f172a!important;border:1px solid rgba(15,23,42,.16)!important;',
    '    border-radius:10px!important;padding:10px 14px!important;font-size:12px!important;font-weight:bold!important;',
    '    box-shadow:0 4px 12px rgba(15,23,42,.14)!important;display:flex!important;align-items:center!important;',
    '    justify-content:center!important;gap:6px!important;}',
    '  #controls .ctrl-btn:hover,#controls .ctrl-btn:active{background:#0284c7!important;color:#fff!important;border-color:#0284c7!important;}',

    /* 정보창 — 표준 상세 패널(좌측 패널 오른쪽, 하단) */
    '  #commercial-bottom-ui{display:flex!important;position:fixed!important;left:305px!important;right:auto!important;',
    '    bottom:42px!important;top:auto!important;width:400px!important;max-width:400px!important;margin:0!important;',
    '    z-index:45!important;pointer-events:none!important;}',
    '  body.ui-collapsed #commercial-bottom-ui{left:16px!important;}',
    '  #spot-carousel,#quick-mode-dock{display:none!important;}',
    '  #inapp-detail-sheet{background:rgba(255,255,255,.97)!important;border:1px solid rgba(2,132,199,.35)!important;',
    '    border-radius:14px!important;box-shadow:0 12px 30px rgba(15,23,42,.18)!important;color:#1e293b!important;',
    '    padding:14px 16px!important;gap:6px!important;max-height:calc(100vh - 176px)!important;overflow:auto!important;}',
    '  #inapp-detail-sheet .sheet-drag-handle{display:none!important;}',
    '  #inapp-detail-sheet .sheet-title{color:#0369a1!important;font-size:15px!important;font-weight:bold!important;}',
    '  #inapp-detail-sheet .sheet-cat-badge{background:#e0f2fe!important;color:#0369a1!important;border-color:#7dd3fc!important;}',
    '  #inapp-detail-sheet .sheet-live-badge{background:#dcfce7!important;color:#15803d!important;border-color:#86efac!important;}',
    '  #inapp-detail-sheet .sheet-close{background:#f1f5f9!important;border:1px solid rgba(15,23,42,.16)!important;color:#475569!important;}',
    '  #inapp-detail-sheet .sheet-desc{color:#334155!important;font-size:12px!important;line-height:1.55!important;}',
    '  #inapp-detail-sheet .sheet-full-extra{color:#475569!important;border-top-color:rgba(15,23,42,.1)!important;}',
    '  #inapp-detail-sheet .spec-chip{color:#b45309!important;background:#fef3c7!important;border:1px solid #fcd34d!important;}',
    '  #inapp-detail-sheet .inapp-act-btn{background:#f8fafc!important;color:#0f172a!important;border:1px solid rgba(15,23,42,.16)!important;}',
    '  #inapp-detail-sheet .inapp-act-btn.primary{background:#0284c7!important;color:#fff!important;border-color:#0284c7!important;}',
    '  #inapp-detail-sheet .sheet-foot{color:#64748b!important;border-top:1px solid rgba(15,23,42,.08)!important;}',

    /* 시그니처 블록 바 — 우측 기둥(컨트롤 위) */
    '  #lego-block-bar{display:flex!important;flex-wrap:wrap!important;position:fixed!important;top:66px!important;right:16px!important;',
    '    left:auto!important;bottom:auto!important;transform:none!important;max-width:240px!important;width:auto!important;z-index:44!important;',
    '    background:rgba(255,255,255,.94)!important;border:1px solid rgba(15,23,42,.12)!important;',
    '    border-radius:12px!important;box-shadow:0 6px 18px rgba(15,23,42,.14)!important;color:#0f172a!important;padding:6px 8px!important;}',
    '  #lego-block-bar button,#lego-block-bar select{color:#0f172a!important;background:#f8fafc!important;',
    '    border:1px solid rgba(15,23,42,.16)!important;border-radius:7px!important;font:600 10px/1.3 inherit!important;',
    '    padding:3px 7px!important;white-space:normal!important;max-width:100%!important;text-align:left!important;}',
    '  #lego-block-bar>div{font:800 10px/1.3 inherit!important;padding:3px 7px!important;}',
    '  #lego-block-bar .lego-badge{color:#b45309!important;background:#fef3c7!important;border-color:#fcd34d!important;}',

    /* 하단 출처 바 */
    '  #attribution-bar{display:flex!important;position:fixed;left:0;right:0;bottom:0;height:28px;z-index:15;',
    '    align-items:center;justify-content:center;padding:0 12px;background:rgba(255,255,255,.88);',
    '    border-top:1px solid rgba(15,23,42,.1);font-size:11px;color:#475569;pointer-events:auto;}',
    '  #attribution-bar a{color:#0284c7;text-decoration:none;margin-left:4px;font-weight:600;}',

    /* 온보딩·폴백 배너(표준) */
    '  #onboarding-guide{display:block;position:absolute;top:110px;left:50%;transform:translateX(-50%);z-index:35;',
    '    background:rgba(2,132,199,.92);color:#fff;font-size:12px;font-weight:600;padding:8px 16px;border-radius:20px;',
    '    box-shadow:0 4px 14px rgba(15,23,42,.18);pointer-events:none;transition:opacity .4s ease;}',
    '  #fallback-banner{position:absolute;top:62px;left:50%;transform:translateX(-50%);z-index:36;',
    '    background:rgba(255,255,255,.95);border:1px solid rgba(2,132,199,.35);border-radius:10px;padding:7px 14px;',
    '    font-size:12px;color:#1e293b;display:none;align-items:center;gap:10px;box-shadow:0 4px 16px rgba(15,23,42,.12);}',
    '  #pc-loading{position:fixed;left:305px;bottom:16px;z-index:46;display:none;align-items:center;gap:8px;',
    '    background:rgba(15,23,42,.86);color:#e2e8f0;font-size:11px;font-weight:700;padding:7px 12px;border-radius:9px;}',
    '  #pc-loading .dot{width:7px;height:7px;border-radius:50%;background:#38bdf8;animation:pcPulse 1s infinite alternate;}',
    '  @keyframes pcPulse{from{opacity:.35}to{opacity:1}}',
    '  #pc-map-placeholder{position:fixed;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;',
    '    pointer-events:none;transition:opacity .45s ease;',
    '    background:linear-gradient(180deg,#dcebf6 0%,#e7eff3 55%,#eef4f8 100%);}',
    '  #pc-map-placeholder .ph-card{display:flex;flex-direction:column;align-items:center;gap:10px;',
    '    background:rgba(255,255,255,.9);border:1px solid rgba(2,132,199,.28);border-radius:16px;',
    '    padding:22px 28px;box-shadow:0 12px 30px rgba(15,23,42,.12);}',
    '  #pc-map-placeholder .ph-spin{width:26px;height:26px;border-radius:50%;border:3px solid #bae6fd;',
    '    border-top-color:#0284c7;animation:pcSpin .9s linear infinite;}',
    '  @keyframes pcSpin{to{transform:rotate(360deg)}}',
    '  #pc-map-placeholder .ph-t{font-size:14px;font-weight:bold;color:#0f172a;}',
    '  #pc-map-placeholder .ph-s{font-size:11.5px;color:#475569;}',
    '  body.pm48-loading #ar-callout-layer{display:none!important;}',

    /* 패널 안쪽(목록·카드) — 표준 밝은 테마 */
    '  #sidebar .pc-tabs{display:flex!important;visibility:visible!important;pointer-events:auto!important;',
  '    position:static!important;left:auto!important;top:auto!important;transform:none!important;border-radius:0!important;',
  '    box-shadow:none!important;backdrop-filter:none!important;overflow-x:auto!important;',
  '    gap:4px;padding:8px 10px;',
    '    background:rgba(248,250,252,.95);border-bottom:1px solid rgba(15,23,42,.08);}',
    '  #sidebar .main-tab-btn{background:#f8fafc;color:#475569;border:1px solid rgba(15,23,42,.12);border-radius:9px;',
    '    padding:5px 8px;font-size:10px;line-height:1.25;font-weight:700;cursor:pointer;white-space:nowrap;overflow:hidden;',
    '    text-overflow:ellipsis;font-family:inherit;flex:0 0 auto;}',
    '  #sidebar .main-tab-btn:hover{background:#e2e8f0;color:#0f172a;}',
    '  #sidebar .main-tab-btn.active{background:#0369a1;color:#fff;box-shadow:0 2px 8px rgba(2,132,199,.3);}',
    '  #sidebar .pc-tools{border-top:1px solid rgba(15,23,42,.08);background:rgba(248,250,252,.95);',
    '    padding:8px 10px;display:flex;flex-direction:column;gap:6px;max-height:44%;overflow:auto;}',
    '  #sidebar .pc-tools .top-actions{display:flex;flex-wrap:wrap;gap:4px;}',
    '  #sidebar .util-pill{background:#fff!important;border:1px solid rgba(15,23,42,.16)!important;color:#334155!important;',
    '    padding:4px 8px!important;border-radius:8px!important;font-size:10.5px!important;font-weight:700!important;}',
    '  #sidebar .util-pill.active{background:#e0f2fe!important;border-color:#7dd3fc!important;color:#0369a1!important;}',
    '  #sidebar #spatial-cat-bar{display:flex;flex-wrap:wrap;gap:4px;overflow:visible;padding:0;}',
    '  #spatial-license-bar{display:none!important;}',
  '  #sidebar .cat-pill{background:#fff!important;border:1px solid rgba(15,23,42,.14)!important;color:#334155!important;',
    '    box-shadow:none!important;padding:4px 8px!important;border-radius:9px!important;font-size:10px!important;font-weight:700!important;}',
    '  #sidebar .cat-pill.active{background:#0369a1!important;border-color:#0369a1!important;color:#fff!important;}',
    '  #sidebar .cat-cnt{background:rgba(15,23,42,.08)!important;color:inherit!important;font-size:9px!important;padding:1px 5px!important;border-radius:7px!important;}',
    '  #sidebar .cat-pill.active .cat-cnt{background:#e0f2fe!important;color:#075985!important;}',
    '  #sidebar #time-tour-bar{background:#fff!important;border:1px solid rgba(15,23,42,.14)!important;border-radius:9px!important;padding:4px 8px!important;box-shadow:none!important;}',
    '  #sidebar .time-lbl{color:#334155!important;font-size:9.5px!important;}',
    '  #sidebar .tour-fly-btn{font-size:9.5px!important;padding:3px 7px!important;}',
    '  #sidebar .panel-body{color:#334155!important;padding:10px!important;gap:8px!important;}',
    '  #sidebar .panel-note{font-size:10.5px!important;color:#475569!important;background:#f1f5f9!important;',
    '    border:1px solid rgba(15,23,42,.08)!important;border-radius:8px!important;}',
    '  #sidebar .panel-note b{color:#0369a1!important;}',
    '  #sidebar .sec-title{color:#0369a1!important;font-size:11px!important;}',
    '  #sidebar .asof{color:#64748b!important;}',
    '  #sidebar .src-note,#sidebar .leg-note{color:#64748b!important;}',
    '  #sidebar .src-note a,.sidebar .src-link{color:#0284c7!important;border-bottom-color:#7dd3fc!important;}',
    '  #sidebar .poi-item{background:#f8fafc!important;border:1px solid rgba(15,23,42,.08)!important;}',
    '  #sidebar .poi-item:hover,#sidebar .poi-item.active{background:#e0f2fe!important;border-color:#0284c7!important;}',
    '  #sidebar .poi-name{color:#0f172a!important;}',
    '  #sidebar .poi-desc{color:#475569!important;}',
    '  #sidebar .poi-meta{display:flex!important;flex-wrap:wrap!important;gap:4px!important;}',
    '  #sidebar .mini-badge{background:#e0f2fe!important;color:#0369a1!important;border:1px solid #7dd3fc!important;}',
    '  #sidebar .mini-badge.gold{background:#fef3c7!important;color:#b45309!important;border-color:#fcd34d!important;}',
    '  #sidebar .office-head{background:linear-gradient(135deg,#fef3c7,#e0f2fe)!important;border:1px solid #fcd34d!important;}',
    '  #sidebar .office-name{color:#92400e!important;}',
    '  #sidebar .office-sub{color:#475569!important;}',
    '  #sidebar .fact-card{background:#f8fafc!important;border:1px solid rgba(15,23,42,.08)!important;}',
    '  #sidebar .fact-label{color:#64748b!important;}',
    '  #sidebar .fact-value{color:#0f172a!important;}',
    '  #sidebar .fact-note{color:#475569!important;}',
    '  #sidebar .fact-meta{color:#64748b!important;}',
    '  #sidebar .hist-item{color:#334155!important;border-bottom:1px dashed rgba(15,23,42,.12)!important;}',
    '  #sidebar .hist-year{color:#b45309!important;}',
    '  #sidebar .route-card{background:#f8fafc!important;border:1px solid rgba(15,23,42,.08)!important;}',
    '  #sidebar .route-title{color:#0f172a!important;}',
    '  #sidebar .route-total{color:#0369a1!important;}',
    '  #sidebar .route-toggle{color:#0369a1!important;border-color:#7dd3fc!important;background:#e0f2fe!important;}',
    '  #sidebar .route-toggle.off{color:#64748b!important;border-color:rgba(15,23,42,.14)!important;background:#fff!important;}',
    '  #sidebar .stop-row{border-bottom:1px dashed rgba(15,23,42,.1)!important;}',
    '  #sidebar .stop-name{color:#334155!important;}',
    '  #sidebar .stop-row:hover .stop-name{color:#0369a1!important;}',
    '  #sidebar .stop-dist{color:#64748b!important;}',
    '  #sidebar .toolbar{background:#f1f5f9!important;border:1px solid rgba(15,23,42,.08)!important;color:#334155!important;}',
    '  #sidebar .spatial-toast,#spatial-toast{bottom:44px!important;top:auto!important;left:50%!important;transform:translateX(-50%)!important;}',
    '  #intro-overlay{display:none!important;}',
    '  #tile-stat,#ext-badge{display:none!important;}',
    '}',
    /* 모바일(<=768)은 기존 구성을 그대로 두고 표준 틀 전용 요소만 감춘다 */
    '@media (max-width:768px){#pc-loading,#pc-map-placeholder,#attribution-bar.pm48-pc{display:none!important;}}'
  ].join('\n');

  var st = document.createElement('style');
  st.id = 'pm48-standard-frame';
  st.textContent = CSS;
  /* 페이지 안쪽 <style> 블록이 뒤에 있어 같은 !important 규칙도 나중 것이 이긴다 → body 끝에 붙여 표준 틀 규칙이 최종이 되게 한다 */
  (document.body || document.head).appendChild(st);

  document.body.classList.add('pm48');
  document.body.classList.add('pm48-loading');

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function $(id) { return document.getElementById(id); }

  /* ── 1. 헤더: 표준 구성 ─────────────────────────────────────── */
  var header = $('header-bar');
  if (header && IS_PC) {
    header.innerHTML = '';
    var brand = el('div', 'brand-title',
      '<span>🗺️ 종로구 3D 지도</span><span class="brand-badge">서울특별시 종로구 11110</span>');
    var links = el('div', 'header-links');
    var back = el('a', 'nav-btn', '구 목록');
    back.href = '../../index.html';
    back.title = '전체 구 목록';
    links.appendChild(back);
    var share = el('button', 'nav-btn', '공유');
    share.type = 'button';
    share.title = '3D 공유 카드';
    share.onclick = function () { if (window.openSpatialShareModal) window.openSpatialShareModal(); };
    links.appendChild(share);
    header.appendChild(brand);
    header.appendChild(links);
  }

  /* ── 2. 좌측 패널: 카테고리 탭을 패널 안으로, 도구·시간 슬라이더를 패널 하단으로 ── */
  var sidebar = $('sidebar');
  var tabs = $('top-tab-bar');
  if (sidebar && tabs && IS_PC) {
    tabs.className = 'pc-tabs';
    tabs.style.cssText = '';
    var hdr = sidebar.querySelector('.sidebar-header');
    if (hdr && hdr.parentNode === sidebar) sidebar.insertBefore(tabs, hdr.nextSibling);
    else sidebar.insertBefore(tabs, sidebar.firstChild);
  }
  if (sidebar && IS_PC) {
    var tools = el('div', 'pc-tools');
    var actions = document.querySelector('#commercial-top-ui .top-actions');
    if (actions) tools.appendChild(actions);
    [['spatial-cat-bar', 'cat-scroll-row'], ['time-tour-bar', '']].forEach(function (pair) {
      var node = $(pair[0]);
      if (node) { if (pair[1]) node.className = pair[1]; tools.appendChild(node); }
    });
    var foot = sidebar.querySelector('.panel-footer');
    if (foot && foot.parentNode === sidebar) sidebar.insertBefore(tools, foot);
    else sidebar.appendChild(tools);
  }
  var shell = $('commercial-top-ui');
  if (shell && IS_PC) shell.style.display = 'none';

  /* 시그니처 블록 바는 오른쪽 위에 접힌 채로 둔다(펼치면 48개 블록 메뉴) */
  var legoBar = $('lego-block-bar');
  if (legoBar && IS_PC) {
    for (var li = 0; li < legoBar.children.length; li++) {
      var lc = legoBar.children[li];
      if (/블록 메뉴/.test(lc.textContent || '') && lc.getAttribute('aria-expanded') === 'true') { lc.click(); break; }
    }
  }

  /* ── 3. 표준 틀 보조 요소: 온보딩·폴백 배너·출처 바·로딩 표시 ─────────── */
  if (!$('onboarding-guide')) {
    var guide = el('div', '', '👆 화면을 드래그해 종로 3D 도시를 돌려 보세요 · 왼쪽 목록에서 명소를 고를 수 있습니다');
    guide.id = 'onboarding-guide';
    document.body.appendChild(guide);
    setTimeout(function () {
      if (!document.body.classList.contains('ui-collapsed')) {
        guide.style.opacity = '0';
        setTimeout(function () { guide.style.display = 'none'; }, 500);
      }
    }, 6000);
  }
  if (!$('fallback-banner')) {
    var banner = el('div', '', '<span id="pm48-banner-text">3D 지도 준비 중…</span>');
    banner.id = 'fallback-banner';
    document.body.appendChild(banner);
  }
  if (!$('attribution-bar')) {
    var attr = el('footer', 'pm48-pc',
      '건물 정보: OpenStreetMap contributors (ODbL 1.0) · 건축물대장 표제부(공공데이터포털 15134735) · ' +
      '문화유산 공공누리 제1유형 · 국토지리정보원 DEM · <a href="../../terms.html#sources">출처·라이선스 전문</a>');
    attr.id = 'attribution-bar';
    document.body.appendChild(attr);
  }
  if (!$('pc-loading')) {
    var load = el('div', '', '<span class="dot"></span><span id="pm48-load-text">지도 데이터 불러오는 중…</span>');
    load.id = 'pc-loading';
    document.body.appendChild(load);
  }
  if (!$('pc-map-placeholder')) {
    var ph = el('div', '', '<div class="ph-card"><div class="ph-spin"></div>' +
      '<div class="ph-t">종로구 3D 지도 준비 중…</div><div class="ph-s" id="pm48-ph-sub">건물·지형 데이터를 불러오고 있어요</div></div>');
    ph.id = 'pc-map-placeholder';
    document.body.insertBefore(ph, document.body.firstChild);
  }

  /* 로딩 진행 표시 — 첫 타일이 그려지면 사라진다 */
  var bannerShown = true, loadShown = true;
  function progress() {
    var loaded = window.loadedTileCount || 0;
    var total = window.totalTileCount || 0;
    var b = $('fallback-banner'), l = $('pc-loading'), ph = $('pc-map-placeholder');
    if (loaded > 0) {
      if (bannerShown) {
        var t = $('pm48-banner-text');
        if (t) t.textContent = '✨ 3D 건물 ' + (window.loadedBuildingCount || 0).toLocaleString() + '동 · 타일 ' +
          loaded + '/' + total + ' 로드 완료';
        setTimeout(function () { if (b) b.style.display = 'none'; }, 2500);
        bannerShown = false;
      }
      if (loadShown) { if (l) l.style.display = 'none'; loadShown = false; }
      if (ph && !ph.__pm48Hide) {
        ph.__pm48Hide = true;
        /* 실제 첫 3D 프레임이 화면에 올라온 뒤(2프레임) 걷어낸다 */
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            document.body.classList.remove('pm48-loading');
            ph.style.opacity = '0';
            setTimeout(function () { if (ph && ph.parentNode) ph.parentNode.removeChild(ph); }, 450);
          });
        });
      }
      return;
    }
    if (b) b.style.display = 'flex';
    if (l) l.style.display = 'flex';
    var t2 = $('pm48-load-text');
    if (t2) t2.textContent = total ? ('지도 데이터 불러오는 중… 타일 ' + loaded + '/' + total) : '지도 데이터 불러오는 중…';
    var sub = $('pm48-ph-sub');
    if (sub && total) sub.textContent = '건물·지형 데이터를 불러오고 있어요 (' + loaded + '/' + total + ' 타일)';
  }
  progress();
  var progTimer = setInterval(progress, 700);
  setTimeout(function () { clearInterval(progTimer); }, 60000);

  /* 온보딩 안내는 목록·정보창 조작 때 사라진다 */
  function hideGuide() {
    var g = $('onboarding-guide');
    if (g && g.style.display !== 'none') {
      g.style.opacity = '0';
      setTimeout(function () { g.style.display = 'none'; }, 400);
    }
  }

  /* ── 4. 정보창 하나로 통일: 목록 클릭(openDetail)도 표준 정보창에 표시 ── */
  var origOpenDetail = window.openDetail;
  window.openDetail = function (poi) {
    if (origOpenDetail) { try { origOpenDetail.apply(this, arguments); } catch (e) {} }
    var sheet = $('inapp-detail-sheet');
    if (!sheet || !poi) return;
    var cat = $('modal-cat'), title = $('sh-title'), desc = $('sh-desc'), specs = $('sh-specs');
    if (title) title.textContent = poi.name || '';
    if (cat) $('sh-cat').textContent = cat.textContent || '';
    var badge = $('sh-badge'); if (badge) { badge.textContent = ''; badge.style.display = 'none'; }
    var addr = $('sh-addr');
    if (addr) {
      var txt = (poi.source && poi.source.quote) ? '' : '';
      addr.textContent = txt; addr.style.display = 'none';
    }
    if (desc) desc.textContent = poi.story || '';
    if (specs) specs.innerHTML = '';
    var extra = sheet.querySelector('.sheet-full-extra'); if (extra) extra.style.display = 'none';
    var src = $('sh-source');
    if (src) {
      var stitle = poi.source ? (poi.source.title || poi.source.page_title || '') : '';
      src.textContent = stitle ? ('출처: ' + stitle) : '';
      src.style.display = stitle ? '' : 'none';
    }
    var hrs = $('sh-hours'); if (hrs) hrs.style.display = 'none';
    sheet.style.display = 'flex';
    sheet.classList.remove('stage-peek', 'stage-full');
    sheet.classList.add('stage-half');
    var wrap = $('commercial-bottom-ui'); if (wrap) wrap.style.display = 'flex';
    document.body.classList.add('sheet-open');
    hideGuide();
  };
  var origCloseModal = window.closeModal;
  window.closeModal = function () {
    if (origCloseModal) { try { origCloseModal.apply(this, arguments); } catch (e) {} }
    var wrap = $('commercial-bottom-ui'); if (wrap) wrap.style.display = 'none';
    document.body.classList.remove('sheet-open');
  };
  /* 목록 항목 클릭 시 온보딩 숨김 */
  document.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('#panel-body [data-poi-id]')) hideGuide();
  }, true);

  /* ── 5. 빈 항목 숨김: '0항목'·'0건'·'0곳' 배지/구역 ──────────────── */
  var ZERO = /^(0\s*(항목|건|곳|개|코스)?|0개 코스)$/;
  function cleanEmpty() {
    var badge = $('sidebar-poi-count');
    if (badge) {
      var txt = (badge.textContent || '').trim();
      badge.style.display = (txt === '' || ZERO.test(txt)) ? 'none' : '';
    }
    var body = $('panel-body');
    if (!body) return;
    body.querySelectorAll('.sec-title').forEach(function (h) {
      if (/(^|\s)0\s*(건|곳|항목)(\s|$)/.test(h.textContent || '')) h.style.display = 'none';
    });
    body.querySelectorAll('.hist-list,.fact-grid,.poi-list').forEach(function (l) {
      if (!l.children.length) l.style.display = 'none';
    });
  }
  ['switchTab', 'renderBasic', 'renderHeritage', 'renderMarket', 'renderHealing', 'renderRoadmap'].forEach(function (fn) {
    var orig = window[fn];
    if (typeof orig !== 'function') return;
    window[fn] = function () {
      var r = orig.apply(this, arguments);
      try { cleanEmpty(); } catch (e) {}
      return r;
    };
  });
  setTimeout(cleanEmpty, 0);
  setTimeout(cleanEmpty, 1500);

  /* ── 6. 접기/펼치기 버튼 문구를 표준처럼 유지 + 첫 진입은 목록을 연다 ── */
  if (sidebar && IS_PC) sidebar.style.setProperty('transition', 'none', 'important');  /* 첫 진입에서 미끄러지는 애니메이션 없이 바로 연 상태로 */
  if (IS_PC) { document.body.classList.remove('ui-collapsed'); if (sidebar) sidebar.classList.remove('collapsed'); }
  setTimeout(function () { if (sidebar && IS_PC) sidebar.style.removeProperty('transition'); }, 80);
  var cb = $('collapse-btn');
  if (cb) cb.textContent = '◀ 접기';
  var origToggle = window.togglePanel;
  window.togglePanel = function () {
    if (origToggle) origToggle.apply(this, arguments);
    var b = $('collapse-btn');
    if (b && sidebar) b.textContent = sidebar.classList.contains('collapsed') ? '▶ 펼치기' : '◀ 접기';
  };

  /* ── 7. WebGL 컨텍스트 손실/복구 — 빈 화면으로 남지 않게 ────────────── */
  function watchCanvas() {
    var c = document.querySelector('canvas');
    if (!c || c.__pm48) return c;
    c.__pm48 = true;
    c.addEventListener('webglcontextlost', function (ev) {
      ev.preventDefault();
      var b = $('fallback-banner'), t = $('pm48-banner-text');
      if (b && t) { t.textContent = '그래픽 컨텍스트를 복구하는 중…'; b.style.display = 'flex'; }
    }, false);
    c.addEventListener('webglcontextrestored', function () {
      var b = $('fallback-banner');
      if (b) b.style.display = 'none';
      try { if (typeof applyEnv === 'function') applyEnv(envByClock()); } catch (e) {}
    }, false);
    return c;
  }
  watchCanvas();
  var wt = setInterval(function () { if (watchCanvas()) clearInterval(wt); }, 500);
  setTimeout(function () { clearInterval(wt); }, 20000);
})();
