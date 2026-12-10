/* 1206_PM_66 이름표 한영 병기 UI (모바일)
   - 지도 위 검색바의 EN 버튼과 정보 탭 설정에서 켜고 끈다. 상태는 이 기기에만 저장(localStorage 'hm_label_en_v1').
   - 켜면 명소 이름표·도로/역 이름표·지역 카드·명소 목록·상세 머리말에 영문이 함께 보인다.
   - 영문 표기 자체는 공용 모듈 vendor/name_en.js 가 만든다(국립국어원 로마자 표기법 + 행정구역 공식 영문명).
   - 1206_PM_66 r3: EN 버튼을 오른쪽 버튼 열(#fab)에서 상단 검색바(#top) 안으로 옮겼다.
     오른쪽 열은 이름표 배치(declutter)의 UI 회피 사각형으로 쓰여, 버튼을 하나 더 넣으면
     열의 top 이 58px 올라가고 기본(한국어) 모드 이름표가 그만큼 밀려난다(만복 지적 2026-12-10).
     #top 은 left/right·높이 46px 이 고정이라 자식을 넣어도 사각형이 1px 도 변하지 않아,
     EN 을 꺼 둔 상태의 이름표 배치가 기준 main 과 완전히 같아진다. */
(function () {
  'use strict';
  if (!window.NameEN || window.__labelENUI) return;
  window.__labelENUI = 1;

  function $(id) { return document.getElementById(id); }

  /* ── 스타일 ─────────────────────────────────────────────────────────── */
  (function () {
    var st = document.createElement('style');
    st.id = 'en-ui-style';
    st.textContent =
      '.en-set{margin-top:16px;border:1px solid var(--line,#e2e8f0);border-radius:14px;background:#fff;padding:12px 14px}' +
      '.en-h{font-size:12px;font-weight:800;color:#64748b;margin-bottom:6px}' +
      '.en-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;cursor:pointer}' +
      '.en-t{font-size:14px;font-weight:800;color:#0f172a;display:flex;flex-direction:column;gap:2px;line-height:1.25}' +
      '.en-t small{font-weight:600;font-size:11.5px;color:#64748b;letter-spacing:.1px}' +
      '.en-sw{position:relative;width:48px;height:28px;flex:0 0 48px}' +
      '.en-sw input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}' +
      '.en-sw i{position:absolute;inset:0;border-radius:14px;background:#cbd5e1;transition:background .18s;pointer-events:none}' +
      '.en-sw i:after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:11px;background:#fff;box-shadow:0 1px 3px rgba(15,23,42,.3);transition:transform .18s}' +
      '.en-sw input:checked + i{background:var(--accent2,#0284c7)}' +
      '.en-sw input:checked + i:after{transform:translateX(20px)}' +
      '.en-sw input:focus-visible + i{outline:2px solid #0284c7;outline-offset:2px}' +
      '.en-note{font-size:11.5px;line-height:1.55;color:#64748b;margin-top:6px}' +
      /* 상단 검색바용 EN 버튼: 검색 입력(높이 46px)과 같은 줄에 서는 보조 버튼 */
      '#bEN{flex:0 0 auto;height:46px;min-width:46px;padding:0 13px;border-radius:23px;border:1px solid var(--line,#e2e8f0);' +
      'background:var(--panel,#fff);font-size:12.5px;font-weight:800;letter-spacing:.4px;color:var(--accent2,#0284c7);' +
      'box-shadow:0 4px 14px rgba(15,23,42,.12);white-space:nowrap}' +
      '#bEN[aria-pressed="true"]{background:#e0f2fe;border-color:#7dd3fc}' +
      '#bEN:active{transform:scale(.95)}' +
      '#bEN:focus-visible{outline:2px solid #0284c7;outline-offset:2px}' +
      /* 영문 병기로 지역 이름이 길어져도 검색창이 좁아지지 않게 지역 버튼을 말줄임한다 */
      '#top #q{min-width:150px}#top .reg{flex:0 1 auto;min-width:0;max-width:38vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}';
    document.head.appendChild(st);
  })();

  /* ── 상단 검색바 버튼(EN) ───────────────────────────────────────────── */
  function syncBtn() {
    var b = $('bEN');
    if (!b) return;
    var on = NameEN.on();
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.title = on ? '이름표 한영 병기 끄기' : '이름표 한영 병기 켜기';
    b.setAttribute('aria-label', '이름표 한영 병기 ' + (on ? '켜짐, 누르면 끄기' : '꺼짐, 누르면 켜기'));
  }
  function mountBtn() {
    var top = $('top');
    if (!top || $('bEN')) return;
    var b = document.createElement('button');
    b.id = 'bEN'; b.type = 'button'; b.textContent = 'EN';
    b.onclick = function (e) { e.stopPropagation(); NameEN.toggle(); };
    /* 검색 입력 → 지역 버튼 → EN 순서. 지역 버튼이 없으면 맨 뒤에 붙인다. */
    var reg = $('regBtn');
    if (reg && reg.parentNode === top) top.insertBefore(b, reg.nextSibling);
    else top.appendChild(b);
    syncBtn();
  }

  /* ── 정보 탭 설정 카드 ───────────────────────────────────────────────── */
  function settingsCard() {
    var w = document.createElement('div');
    w.className = 'en-set';
    w.innerHTML = '<div class="en-h">이름표 표시</div>' +
      '<label class="en-row" for="enSw"><span class="en-t">한영 병기<small>경복궁 · Gyeongbokgung</small></span>' +
      '<span class="en-sw"><input type="checkbox" id="enSw" role="switch" aria-label="이름표 한영 병기" ' +
      (NameEN.on() ? 'checked' : '') + '><i></i></span></label>' +
      '<div class="en-note">명소·도로·지하철역 이름표와 지역 이름에 영문을 함께 보여 줍니다. 설정은 이 기기에만 저장돼요.</div>';
    return w;
  }
  function decorateInfo() {
    var body = $('sh-body');
    if (!body || body.querySelector('.en-set')) return;
    body.insertBefore(settingsCard(), body.firstChild);
    var sw = $('enSw');
    if (sw) sw.onchange = function () { NameEN.set(this.checked); };
  }

  /* ── 상태 반영 ───────────────────────────────────────────────────────── */
  /* 적용된 상태를 기억해, 부팅 직후(이미 같은 상태로 그려진 경우)에는 무거운 재생성을 건너뛴다.
     기준 main 과 같은 경로만 타게 해 EN 을 꺼 둔 화면이 main 과 완전히 같아지도록 한다. */
  var applied = null;
  function apply() {
    var on = NameEN.on();
    syncBtn();
    if (applied === on) return;
    applied = on;
    if (typeof window.__relabelMarkers === 'function') window.__relabelMarkers();
    if (typeof window.__roadLabelsSetEN === 'function') window.__roadLabelsSetEN(on);
    if (typeof window.__transitSetEN === 'function') window.__transitSetEN();
    if (typeof window.__regLabelRefresh === 'function') window.__regLabelRefresh();
    try {
      if (typeof CUR_TAB !== 'undefined') {
        if (CUR_TAB === 'list') renderList($('q').value);
        else if (CUR_TAB === 'region') renderRegions($('q').value);
        else if (CUR_TAB === 'info') renderInfo();
      }
    } catch (e) {}
    if (typeof LBL_KEY !== 'undefined') LBL_KEY = '';
  }
  NameEN.onChange(apply);

  /* ── 기존 렌더 함수에 설정 카드·영문 머리말을 덧붙인다 ─────────────────── */
  function wrap() {
    if (typeof renderInfo === 'function' && !renderInfo.__enWrapped) {
      var _ri = renderInfo;
      renderInfo = function () {
        _ri.apply(this, arguments);
        decorateInfo();
      };
      renderInfo.__enWrapped = 1;
    }
  }

  function boot() {
    mountBtn();
    wrap();
    /* 다른 스크립트가 함수를 다시 감싸므로 한 박자 뒤 한 번 더 확인 */
    setTimeout(wrap, 600);
    /* 꺼진 상태로 시작하면 이름표·도로·역은 이미 한국어로 만들어져 있다 → 다시 그리지 않는다 */
    if (NameEN.on()) apply();
    else { applied = false; syncBtn(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
