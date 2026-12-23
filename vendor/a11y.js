/* ============================================================================
   1205_PM_41 — 접근성 공통 동작 보정 (키보드·스크린리더)
   ----------------------------------------------------------------------------
   모든 페이지가 함께 불러 쓴다. 화면에 보이는 모습은 바꾸지 않고, 키보드와
   스크린리더로 쓸 수 없는 동작만 채운다. 각 기능은 실패해도 페이지 동작을
   막지 않도록 따로 감싸 두었다.
     1) 건너뛰기 링크 + 화면 읽기 전용 안내(live region)
     2) role="button" 요소의 Enter/Space 활성화
     3) Esc 로 열린 패널·오버레이 닫기 + 초점 되돌리기
     4) 사이드바 접힘 상태를 aria-hidden/inert·aria-expanded 로 알리기
     5) 3D 캔버스 키보드 조작(방향키·+/-·0)과 조작 안내
     6) 모바일 앱 탭/시트/온보딩의 탭·대화상자 의미 부여
     7) 선택한 명소를 status 영역으로 안내(aria-live)
     8) 하단 저작권 표시줄 높이 실측 → 목록·컨트롤이 가리지 않게(2.4.11)
   ========================================================================== */
(function () {
  'use strict';
  if (window.__a11yInit) return;
  window.__a11yInit = true;

  function $(id) { return document.getElementById(id); }
  function q(sel, root) { try { return (root || document).querySelector(sel); } catch (e) { return null; } }
  function qa(sel, root) { try { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); } catch (e) { return []; } }
  function safe(fn) { try { fn(); } catch (e) { if (window.console && console.warn) console.warn('[a11y]', e && e.message); } }
  function visible(el) {
    if (!el) return false;
    var cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    var r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  }

  /* ── 1) live region ───────────────────────────────────────────────────── */
  var live = null;
  function announce(msg) {
    safe(function () {
      if (!live) {
        live = document.createElement('div');
        live.id = 'a11y-live';
        live.className = 'a11y-sr';
        live.setAttribute('role', 'status');
        live.setAttribute('aria-live', 'polite');
        document.body.appendChild(live);
      }
      live.textContent = '';
      setTimeout(function () { live.textContent = msg; }, 30);
    });
  }
  window.__a11yAnnounce = announce;

  /* ── 2) 건너뛰기 링크 ─────────────────────────────────────────────────── */
  function skipTarget() {
    return q('main, [role="main"]') || $('sidebar') || $('sh-body') || $('blockList');
  }
  function addSkip() {
    if (q('.a11y-skip')) return;
    var t = skipTarget();
    if (!t) return;
    if (!t.id) t.id = 'a11y-main';
    if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
    var a = document.createElement('a');
    a.className = 'a11y-skip';
    a.href = '#' + t.id;
    /* 1224_MB(루 #4187 G09): 모바일은 본문이 명소 목록(바닥 시트)이라 목록을 열고 초점을 준다 */
    var mobileList = !!($('sheet') && $('sh-body'));
    a.textContent = mobileList ? '명소 목록으로 건너뛰기' : '본문으로 건너뛰기';
    a.addEventListener('click', function (ev) {
      ev.preventDefault();
      safe(function () {
        if (mobileList) {
          if (typeof window.sheet === 'function' && $('sheet').getAttribute('data-s') === 'peek') window.sheet('half');
          var f2 = q('#sh-body .item, #sh-body button, #sh-body input') || $('sh-head');
          setTimeout(function () { (f2 || $('sh-head')).focus(); }, 160);
          return;
        }
        var sb = $('sidebar');
        if (sb && sb.getBoundingClientRect().right <= 4 && typeof window.toggleSidebar === 'function') {
          window.toggleSidebar();
        }
        var first = q('.block-item', sb) || q('a, button', t) || t;
        setTimeout(function () { (first || t).focus(); }, 120);
        if (history.replaceState) history.replaceState(null, '', '#' + t.id);
      });
    });
    document.body.insertBefore(a, document.body.firstChild);
  }

  /* ── 3) role="button" 키보드 활성화 ───────────────────────────────────── */
  function keyActivation() {
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
      var el = e.target;
      if (!el || !el.closest) return;
      var t = el.closest('[role="button"],[role="link"],[role="tab"]');
      if (!t) return;
      var tag = t.tagName.toLowerCase();
      if (tag === 'button' || tag === 'a' || tag === 'input') return;   /* 브라우저 기본 동작 */
      if (e.key !== 'Enter') e.preventDefault();
      t.click();
    });
  }

  /* ── 4) Esc 로 닫기 ───────────────────────────────────────────────────── */
  function escHandler() {
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' && e.key !== 'Esc') return;
      var done = false;
      safe(function () {
        var ob = $('ob');
        if (!done && ob && visible(ob)) { var sk = $('obs'); if (sk) sk.click(); done = true; }
      });
      safe(function () {
        var lp = q('.lp-panel.on');
        if (!done && lp) { var x = q('.lp-x', lp); if (x) x.click(); done = true; }
      });
      safe(function () {
        var det = $('block-detail');
        if (!done && det && visible(det)) {
          var back = q('.block-item.active') || $('blockList') || $('searchInput');
          if (typeof window.closeDetail === 'function') window.closeDetail();
          else det.style.display = 'none';
          if (back) back.focus();
          announce('상세 정보를 닫았습니다');
          done = true;
        }
      });
      safe(function () {
        var sh = $('sheet');
        if (!done && sh && sh.getAttribute('data-s') === 'full' && typeof window.sheet === 'function') {
          window.sheet('peek');
          var head = $('sh-head'); if (head) head.focus();
          done = true;
        }
      });
      safe(function () {
        var res = $('results');
        if (!done && res && visible(res)) { res.innerHTML = ''; res.style.display = 'none'; done = true; }
      });
    }, true);
  }

  /* ── 5) 사이드바 접힘 상태 ────────────────────────────────────────────── */
  function sidebarState() {
    var sb = $('sidebar'), btn = $('collapse-btn');
    if (!sb || !btn) return;
    /* 페이지가 쓰는 상태 클래스로 판단한다(접힘 이동은 transition 중일 수 있음) */
    var mobile = window.innerWidth <= 768;
    var hidden = mobile
      ? !sb.classList.contains('show-mobile')
      : (sb.classList.contains('collapsed') || getComputedStyle(sb).visibility === 'hidden');
    var was = sb.getAttribute('aria-hidden');
    sb.setAttribute('aria-hidden', hidden ? 'true' : 'false');
    if ('inert' in sb) sb.inert = hidden;
    btn.setAttribute('aria-expanded', hidden ? 'false' : 'true');
    if (hidden && was !== 'true' && sb.contains(document.activeElement)) btn.focus();
  }

  /* ── 6) 3D 캔버스 키보드 조작 ─────────────────────────────────────────── */
  function canvasKeys() {
    var cv = q('canvas');
    if (!cv) {                       /* three.js 가 나중에 캔버스를 붙이는 페이지 */
      var tries = 0;
      var iv = setInterval(function () {
        tries++;
        if (q('canvas')) { clearInterval(iv); safe(canvasKeys); }
        else if (tries > 40) clearInterval(iv);
      }, 120);
      return;
    }
    var gl = $('gl');
    if (gl && !gl.getAttribute('role')) gl.setAttribute('role', 'region');
    if (!cv.getAttribute('role')) cv.setAttribute('role', 'img');
    if (!cv.getAttribute('aria-label')) {
      cv.setAttribute('aria-label', (gl && gl.getAttribute('aria-label')) || document.title + ' 3D 지도 화면');
    }
    var help = document.createElement('div');
    help.id = 'a11y-map-help';
    help.className = 'a11y-sr';
    help.textContent = '3D 지도입니다. 방향키로 시점을 옮기고, 더하기·빼기 키로 확대·축소하며, 0 키로 처음 시점으로 돌아갑니다. 명소 목록은 본문 건너뛰기로 이동하세요.';
    document.body.appendChild(help);
    cv.setAttribute('aria-describedby', 'a11y-map-help');
    cv.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown + - 0');
    if (!cv.hasAttribute('tabindex')) cv.setAttribute('tabindex', '0');

    var say = (function () {
      var t = null;
      return function (m) { clearTimeout(t); t = setTimeout(function () { announce(m); }, 450); };
    })();

    /* 페이지 스크립트의 지역 변수(let/const)는 window 속성이 아니므로
       typeof 로 존재를 확인하고, 없으면 조용히 넘어간다. */
    function V() {
      return {
        cam: (typeof camera !== 'undefined') ? camera : null,
        look: (typeof currentLook !== 'undefined') ? currentLook : null,
        tc: (typeof targetCam !== 'undefined') ? targetCam : undefined,
        tl: (typeof targetLook !== 'undefined') ? targetLook : undefined,
        three: (typeof THREE !== 'undefined') ? THREE : null
      };
    }
    /* 1221_PM_04: 모바일 앱(mobile/app.html)에는 targetCam·targetLook 전역이 없고 카메라 상태가
       tgt·dist·yaw·pitch 라서, 여기서 targetCam 에 그대로 대입하면 strict 모드 ReferenceError 가
       나고 호출부의 tgt·dist 폴백까지 가지 못했다(방향키·+/− 키 무반응). 없으면 false 로 넘긴다. */
    function panRegion(dx, dz) {
      var v = V();
      if (!v.cam || !v.three) return false;
      if (typeof targetCam === 'undefined' || typeof targetLook === 'undefined') return false;
      var tc = (v.tc && v.tc.clone) ? v.tc.clone() : v.cam.position.clone();
      var tl = (v.tl && v.tl.clone) ? v.tl.clone() : (v.look ? v.look.clone() : tc.clone());
      tc.x += dx; tc.z += dz; tl.x += dx; tl.z += dz;
      targetCam = tc; targetLook = tl;
      return true;
    }
    function zoomRegion(k) {
      var v = V();
      if (!v.cam || !v.three) return false;
      if (typeof targetCam === 'undefined' || typeof targetLook === 'undefined') return false;
      var tc = (v.tc && v.tc.clone) ? v.tc.clone() : v.cam.position.clone();
      var tl = (v.tl && v.tl.clone) ? v.tl.clone() : (v.look ? v.look.clone() : tc.clone());
      var nv = tc.sub(tl).multiplyScalar(k);
      targetCam = tl.clone().add(nv); targetLook = tl.clone();
      return true;
    }
    cv.addEventListener('keydown', function (e) {
      var handled = true, msg = '';
      try {
        var step = 160, appStep = 600;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          var dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
          var dz = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
          msg = '지도 시점 ' + (dx < 0 ? '왼쪽' : dx > 0 ? '오른쪽' : dz < 0 ? '위' : '아래') + '으로 이동';
          if (!panRegion(dx * step, dz * step) && typeof tgt !== 'undefined' && tgt) {
            if (typeof goal !== 'undefined' && goal) goal = null;   /* 이동 중이던 비행 목표는 접는다 */
            tgt.x += dx * appStep; tgt.z += dz * appStep;
          }
        } else if (e.key === '+' || e.key === '=' || e.key === '-') {
          var zin = e.key !== '-';
          msg = zin ? '지도 확대' : '지도 축소';
          var k = zin ? 0.78 : 1.28;
          if (!zoomRegion(k)) {
            if (typeof dist === 'number') { if (typeof goal !== 'undefined' && goal) goal = null; dist = Math.max(120, Math.min(6000, dist * k)); }
          }
        } else if (e.key === '0' || e.key === 'Home') {
          msg = '처음 시점으로 복귀';
          if (typeof resetView === 'function') resetView();
          else if ($('bHome')) $('bHome').click();
        } else {
          handled = false;
        }
      } catch (err) {
        handled = false;
      }
      if (!handled) return;
      e.preventDefault();
      say(msg);
    });
  }

  /* ── 7) 선택한 명소 안내 · 목록 현재 항목 표시 ───────────────────────── */
  function detailAnnounce() {
    var orig = window.flyToBlock;
    if (typeof orig === 'function' && !orig.__a11yWrapped) {
      var wrapped = function (b) {
        var r = orig.apply(this, arguments);
        safe(function () {
          if (b && b.name) announce(b.name + ' 상세 정보를 열었습니다. ' + (b.cat ? b.cat + ', ' : '') + (b.addr || ''));
        });
        return r;
      };
      wrapped.__a11yWrapped = true;
      window.flyToBlock = wrapped;
    }
    var list = $('blockList');
    if (!list || !window.MutationObserver) return;
    function sync() {
      qa('.block-item', list).forEach(function (el) {
        if (el.classList.contains('active')) el.setAttribute('aria-current', 'true');
        else el.removeAttribute('aria-current');
      });
    }
    new MutationObserver(sync).observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    sync();
    var cnt = $('blockCount');
    if (cnt && window.MutationObserver) {
      new MutationObserver(function () { announce('명소 ' + cnt.textContent + '곳이 목록에 표시됩니다'); })
        .observe(cnt, { childList: true, characterData: true, subtree: true });
    }
  }

  /* ── 8) 모바일 앱: 탭·시트·온보딩 의미 ───────────────────────────────── */
  function mobileApp() {
    var tabs = $('tabs');
    if (tabs) {
      tabs.setAttribute('role', 'tablist');
      tabs.setAttribute('aria-label', '화면 전환');
      var btns = qa('button', tabs);
      btns.forEach(function (b) {
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', b.classList.contains('on') ? 'true' : 'false');
      });
      function syncTabs() {
        btns.forEach(function (b) {
          b.setAttribute('aria-selected', b.classList.contains('on') ? 'true' : 'false');
          b.setAttribute('tabindex', b.classList.contains('on') ? '0' : '-1');
        });
      }
      if (window.MutationObserver) {
        new MutationObserver(syncTabs).observe(tabs, { subtree: true, attributes: true, attributeFilter: ['class'] });
      }
      document.addEventListener('keydown', function (e) {
        if (!tabs.contains(document.activeElement)) return;
        var i = btns.indexOf(document.activeElement);
        if (i < 0) return;
        var n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1;
        if (n < 0 || n >= btns.length) return;
        e.preventDefault();
        btns[n].focus();
        btns[n].click();
      });
    }
    var sheet = $('sheet'), head = $('sh-head');
    if (sheet && head) {
      head.setAttribute('role', 'button');
      head.setAttribute('tabindex', '0');
      head.setAttribute('aria-controls', 'sh-body');
      function syncSheet() {
        var s = sheet.getAttribute('data-s') || 'peek';
        head.setAttribute('aria-expanded', s === 'peek' ? 'false' : 'true');
        sheet.setAttribute('aria-label', '명소 목록과 상세 정보');
      }
      if (window.MutationObserver) {
        new MutationObserver(syncSheet).observe(sheet, { attributes: true, attributeFilter: ['data-s'] });
      }
      syncSheet();
    }
    var ob = $('ob');
    if (ob) {
      ob.setAttribute('role', 'dialog');
      ob.setAttribute('aria-modal', 'true');
      ob.setAttribute('aria-labelledby', 'obh');
      ob.setAttribute('aria-describedby', 'obp');
      if (window.MutationObserver) {
        new MutationObserver(function () {
          if (visible(ob) && !ob.__focused) {
            ob.__focused = true;
            var b = $('obn'); if (b) b.focus();
            var h = $('obh'); if (h) announce(h.textContent);
          }
        }).observe(ob, { attributes: true, attributeFilter: ['style'] });
      }
      if (visible(ob)) {
        var b0 = $('obn'); if (b0) b0.focus();
        var h0 = $('obh'); if (h0) announce(h0.textContent);
      }
    }
    var title = $('sh-title');
    if (title && window.MutationObserver) {
      new MutationObserver(function () { if (title.textContent.trim()) announce(title.textContent.trim() + ' 정보를 열었습니다'); })
        .observe(title, { childList: true, characterData: true, subtree: true });
    }
    ['state', 'ld'].forEach(function (id) {
      var e = $(id);
      if (e && !e.getAttribute('aria-live')) {
        e.setAttribute('role', 'status');
        e.setAttribute('aria-live', 'polite');
      }
    });
    if (window.MutationObserver) {
      var st = $('state');
      if (st) new MutationObserver(function () { if (st.textContent) announce(st.textContent); })
        .observe(st, { childList: true, characterData: true, subtree: true });
    }
  }

  /* ── 9) 홈: SVG 지도 안내 ────────────────────────────────────────────────  *
     시군구 도형 256개에 각각 Tab 정지점을 주면 키보드 사용자가 256번을 지나야
     하므로, 지도는 그림(role=img)으로 두고 같은 선택을 시도 칩·목록(44px 버튼)으로
     하도록 안내한다. */
  function homeMap() {
    var map = $('map');
    if (!map || map.tagName.toLowerCase() !== 'svg') return;
    if (!map.getAttribute('role')) map.setAttribute('role', 'img');
    var note = document.createElement('div');
    note.id = 'a11y-map-note';
    note.className = 'a11y-sr';
    note.textContent = '지도 그림입니다. 키보드로는 아래 시도 선택 버튼과 지역 목록에서 같은 곳을 고를 수 있습니다.';
    document.body.appendChild(note);
    map.setAttribute('aria-describedby', 'a11y-map-note');
    var tip = $('tip');
    if (tip && !tip.getAttribute('aria-live')) tip.setAttribute('aria-live', 'polite');
  }

  /* ── 9) 하단 저작권 표시줄 높이 실측 ───────────────────────────────────── *
     1210_PM_05 — 바의 높이는 늘 28px 이 아니다. 안전영역(홈 인디케이터),
     글자 확대, 두 줄 바꿈이면 더 높아진다. 실측값을 --a11y-attrbar-h 에 넣어
     목록·컨트롤의 bottom 이 바 위로 따라 올라오게 한다(a11y.css 9항). */
  /* 관찰자를 변수에 담아 둔다. 지역 변수로만 두면 GC 대상이 되어 콜백이 끊긴다. */
  var barRO = null;
  function barClearance() {
    var bar = $('attribution-bar');
    if (!bar) return;
    function apply() {
      var h = Math.ceil(bar.getBoundingClientRect().height);
      if (!h || h < 1) h = 28;
      document.documentElement.style.setProperty('--a11y-attrbar-h', h + 'px');
    }
    apply();
    window.addEventListener('resize', apply);
    window.addEventListener('orientationchange', apply);
    if (window.ResizeObserver) {
      try { barRO = new ResizeObserver(apply); barRO.observe(bar); } catch (e) { /* 무시: resize 로도 동작한다 */ }
    }
    /* 글꼴·출처 링크가 늦게 자리를 잡는 경우 한 번 더 */
    setTimeout(apply, 400);
    setTimeout(apply, 1500);
    window.addEventListener('load', apply);
    /* 바 안의 글(출처 목록은 스크립트가 나중에 더한다)이 바뀌면 높이도 바뀔다 */
    if (window.MutationObserver) {
      try { new MutationObserver(apply).observe(bar, { childList: true, subtree: true, characterData: true }); } catch (e) {}
    }
    if (document.fonts && document.fonts.ready) { try { document.fonts.ready.then(apply).catch(function () {}); } catch (e) {} }
  }

  function init() {
    safe(addSkip);
    safe(keyActivation);
    safe(escHandler);
    safe(sidebarState);
    safe(canvasKeys);
    safe(detailAnnounce);
    safe(mobileApp);
    safe(homeMap);
    safe(barClearance);
    safe(function () {
      window.addEventListener('resize', function () { safe(sidebarState); });
      var sb = $('sidebar');
      if (sb && window.MutationObserver) {
        new MutationObserver(function () { safe(sidebarState); }).observe(sb, { attributes: true, attributeFilter: ['class', 'style'] });
      }
      var btn = $('collapse-btn');
      if (btn) btn.addEventListener('click', function () { setTimeout(function () { safe(sidebarState); }, 320); });
      setTimeout(function () { safe(sidebarState); }, 400);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
