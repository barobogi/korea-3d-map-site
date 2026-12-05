/* 1205_PM_13 저사양 모드 공용 모듈 (피망)
   - 렌더 루프의 프레임 시간을 재서 일정 기준(평균 FPS 24 미만 2초 지속)이면 자동 전환
   - 저사양 모드: 나무 인스턴스 밀도 축소 + 건물 창문 셰이더 단순화 (페이지가 apply 훅에서 처리)
   - 설정 버튼: 자동 / 일반 / 저사양 (휴대폰·PC 공통 UI)
   - 저장하는 값은 화면 설정 한 가지(localStorage 'hm_lp_v1')뿐. 사용자 위치·개인정보는 읽지도 쓰지도 않는다. */
(function () {
  'use strict';
  if (window.LowPower) return;

  var KEY = 'hm_lp_v1';
  var THRESH_FPS = 24;      /* 이보다 낮으면 느리다고 판단 */
  var THRESH_MS = 1000 / 24;/* 프레임 타임 41.7ms 초과 */
  var WINDOW_MS = 1000;     /* 1초 창 평균 */
  var SLOW_RUNS = 2;        /* 2초 연속 느리면 전환 */
  var WARMUP_MS = 4000;     /* 첫 로딩 구간은 판정에서 제외 */
  var BAD_DT = 1000;        /* 1초 넘는 프레임(로딩 멈춤)은 평균에서 제외 */

  var state = {
    mode: 'auto',        /* auto | high | low */
    low: false,
    fps: 0,
    frameMs: 0,
    windows: 0,
    switches: 0,
    autoAt: 0,           /* 자동 전환 시각(ms, 성능 측정용) */
    autoTriggered: false,
    ready: false
  };
  var hooks = { apply: null };
  var variant = 'pc';
  var startT = 0, lastT = 0, winStart = 0, winFrames = 0, slowRuns = 0, lastManual = 0;
  var panelEl = null, btnEl = null, toastEl = null, styleEl = null, statusEl = null;

  try {
    var saved = localStorage.getItem(KEY);
    if (saved === 'auto' || saved === 'high' || saved === 'low') state.mode = saved;
  } catch (e) {}
  state.low = state.mode === 'low';

  function save() {
    try { localStorage.setItem(KEY, state.mode); } catch (e) {}
  }

  function label(m) {
    return m === 'low' ? '저사양' : (m === 'high' ? '일반' : '자동');
  }

  /* 상태를 적용하고 페이지 훅(나무·창문)을 부른다 */
  function apply(low, reason) {
    var changed = state.low !== low;
    state.low = low;
    if (changed && hooks.apply) {
      try { hooks.apply(low, reason); } catch (e) {
        if (window.console && console.warn) console.warn('[lowpower] apply', e);
      }
    }
    if (changed && reason === 'auto') {
      state.switches++;
      state.autoTriggered = true;
      state.autoAt = Math.round(performance.now());
      var told=false;try{told=localStorage.getItem('hm_low_told')==='1';localStorage.setItem('hm_low_told','1');}catch(e){}
      if(!told) toast('화면이 느려 저사양 모드로 바꿨어요(나무·창문을 간단히 표시) · 오른쪽 저사양 버튼에서 되돌릴 수 있어요');
    }
    render();
  }

  function setMode(m) {
    if (m !== 'auto' && m !== 'high' && m !== 'low') return;
    state.mode = m;
    save();
    winStart = 0; winFrames = 0; slowRuns = 0;
    state.autoTriggered = false;
    state.autoAt = 0;
    apply(m === 'low', 'user');
    render();
  }

  /* 렌더 루프가 매 프레임 호출한다(없으면 아래 자체 rAF 샘플러가 대신 잰다) */
  function frame(ts) {
    if (typeof ts !== 'number') ts = performance.now();
    lastManual = ts;
    if (!startT) startT = ts;
    sample(ts);
  }

  function sample(ts) {
    if (lastT) {
      var dt = ts - lastT;
      if (dt > 0 && dt < BAD_DT) {
        state.frameMs = state.frameMs ? state.frameMs * 0.9 + dt * 0.1 : dt;
        if (!winStart) { winStart = ts; winFrames = 0; }
        winFrames++;
        var el = ts - winStart;
        if (el >= WINDOW_MS) {
          var fps = winFrames * 1000 / el;
          state.fps = Math.round(fps * 10) / 10;
          state.windows++;
          winStart = ts; winFrames = 0;
          if (state.mode === 'auto' && !state.low) {
            if (fps < THRESH_FPS) {
              slowRuns++;
              if (slowRuns >= SLOW_RUNS && (!startT || ts - startT > WARMUP_MS)) apply(true, 'auto');
            } else {
              slowRuns = 0;
            }
          }
        }
      }
    }
    lastT = ts;
  }

  /* 페이지가 frame()를 부르지 않는 화면(구형 PC 지역 페이지 등)을 위한 자체 샘플러 */
  (function sampler() {
    requestAnimationFrame(sampler);
    if (performance.now() - lastManual < 1500) return;
    if (!startT) startT = performance.now();
    sample(performance.now());
  })();

  function toast(msg) {
    if (!document.body) return;
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'lp-toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove('on'); }, 4200);
  }

  function css() {
    if (styleEl) return;
    styleEl = document.createElement('style');
    styleEl.id = 'lp-style';
    styleEl.textContent = [
      '.lp-btn{display:flex;align-items:center;justify-content:center;gap:6px;border:1px solid rgba(15,23,42,.14);background:rgba(255,255,255,.94);color:#0369a1;font-weight:800;cursor:pointer}',
      '.lp-btn .lp-dot{width:8px;height:8px;border-radius:4px;background:#cbd5e1;flex:0 0 8px}',
      '.lp-btn.lp-on{background:#0ea5e9;color:#fff;border-color:#0ea5e9}',
      '.lp-btn.lp-on .lp-dot{background:#fde68a}',
      '.lp-panel{position:fixed;z-index:70;background:#fff;color:#1f2a37;border:1px solid rgba(15,23,42,.14);box-shadow:0 14px 34px rgba(15,23,42,.22);display:none;font-family:-apple-system,BlinkMacSystemFont,"Noto Sans KR","Malgun Gothic",sans-serif}',
      '.lp-panel.on{display:block}',
      '.lp-h{display:flex;align-items:center;justify-content:space-between;font-size:15px;font-weight:800;padding:14px 16px 6px}',
      '.lp-h button{border:0;background:none;font-size:20px;line-height:1;color:#64748b;cursor:pointer;min-width:32px;min-height:32px}',
      '.lp-sub{font-size:12px;color:#64748b;padding:0 16px 10px;line-height:1.5}',
      '.lp-opt{display:flex;align-items:flex-start;gap:10px;width:calc(100% - 24px);margin:0 12px 6px;padding:11px 12px;border:1px solid rgba(15,23,42,.12);border-radius:12px;background:#fff;text-align:left;cursor:pointer;min-height:48px}',
      '.lp-opt b{display:block;font-size:14px;color:#0f172a}',
      '.lp-opt span{display:block;font-size:12px;color:#64748b;margin-top:2px;line-height:1.4}',
      '.lp-opt i{flex:0 0 18px;height:18px;border-radius:9px;border:2px solid #cbd5e1;margin-top:2px}',
      '.lp-opt[aria-pressed="true"]{border-color:#0284c7;background:#f0f9ff}',
      '.lp-opt[aria-pressed="true"] i{border-color:#0284c7;background:#0284c7;box-shadow:inset 0 0 0 3px #fff}',
      '.lp-st{font-size:11.5px;color:#64748b;padding:8px 16px 14px;line-height:1.5}',
      '.lp-toast{position:fixed;left:50%;transform:translate(-50%,12px);bottom:96px;z-index:60;max-width:min(92vw,420px);background:rgba(30,41,59,.96);color:#fff;font-size:13px;font-weight:700;line-height:1.45;padding:11px 14px;border-radius:12px;box-shadow:0 8px 22px rgba(15,23,42,.28);opacity:0;pointer-events:none;transition:opacity .2s ease,transform .2s ease}',
      '.lp-toast.on{opacity:1;transform:translate(-50%,0)}',
      'body.lp-mobile .lp-panel{left:10px;right:10px;bottom:calc(64px + env(safe-area-inset-bottom,0px));border-radius:18px;max-height:70vh;overflow:auto}',
      'body.lp-mobile .lp-toast{bottom:calc(150px + env(safe-area-inset-bottom,0px))}',
      'body.lp-pc .lp-panel{right:18px;bottom:96px;width:288px;border-radius:14px}'
    ].join('\n');
    document.head.appendChild(styleEl);
  }

  function render() {
    if (btnEl) {
      btnEl.classList.toggle('lp-on', state.low);
      btnEl.setAttribute('aria-label', '화면 설정 · 지금 ' + label(state.mode) + (state.low ? ' (저사양 적용)' : ''));
      var t = btnEl.querySelector('.lp-txt');
      if (t) t.textContent = state.low ? '저사양' : '화면 설정';
    }
    if (statusEl) {
      var fps = state.fps ? state.fps.toFixed(1) : '-';
      statusEl.textContent = '지금 ' + (state.low ? '저사양 모드' : '일반 모드') + ' · 자동 판정 ' +
        (state.mode === 'auto' ? '켜짐(기준 24fps)' : '꺼짐') + ' · 최근 ' + fps + 'fps' +
        (state.autoTriggered ? ' · 자동 전환됨' : '');
    }
    if (panelEl) {
      Array.prototype.forEach.call(panelEl.querySelectorAll('.lp-opt'), function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-mode') === state.mode ? 'true' : 'false');
      });
    }
  }

  function closePanel() { if (panelEl) panelEl.classList.remove('on'); }

  function buildPanel() {
    panelEl = document.createElement('div');
    panelEl.className = 'lp-panel';
    panelEl.setAttribute('role', 'dialog');
    panelEl.setAttribute('aria-label', '화면 설정');
    panelEl.innerHTML =
      '<div class="lp-h"><span>화면 설정</span><button type="button" class="lp-x" aria-label="닫기">×</button></div>' +
      '<div class="lp-sub">느린 기기에서는 나무와 창문을 줄여 끊김을 줄입니다. 바꾼 값은 이 기기에만 저장돼요.</div>' +
      '<button type="button" class="lp-opt" data-mode="auto"><i></i><span><b>자동 (권장)</b><span>느려지면 스스로 저사양으로 바꿔요(평균 24fps 미만 2초 지속)</span></span></button>' +
      '<button type="button" class="lp-opt" data-mode="high"><i></i><span><b>일반</b><span>나무와 창문을 모두 그려요</span></span></button>' +
      '<button type="button" class="lp-opt" data-mode="low"><i></i><span><b>저사양</b><span>나무 밀도·창문 디테일을 줄여 프레임을 지켜요</span></span></button>' +
      '<div class="lp-st" id="lp-status"></div>';
    statusEl = panelEl.querySelector('#lp-status');
    panelEl.querySelector('.lp-x').onclick = closePanel;
    Array.prototype.forEach.call(panelEl.querySelectorAll('.lp-opt'), function (b) {
      b.onclick = function () { setMode(b.getAttribute('data-mode')); };
    });
    document.body.appendChild(panelEl);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePanel(); });
    document.addEventListener('pointerdown', function (e) {
      if (!panelEl.classList.contains('on')) return;
      if (panelEl.contains(e.target) || (btnEl && btnEl.contains(e.target))) return;
      closePanel();
    }, true);
  }

  function init(opts) {
    opts = opts || {};
    if (opts.variant === 'mobile' || opts.variant === 'pc') variant = opts.variant;
    if (typeof opts.apply === 'function') hooks.apply = opts.apply;
    if (!document.body || state.ready) return;
    state.ready = true;
    css();
    document.body.classList.add(variant === 'mobile' ? 'lp-mobile' : 'lp-pc');

    btnEl = document.createElement('button');
    btnEl.type = 'button';
    btnEl.id = 'lpBtn';
    btnEl.className = 'lp-btn' + (state.low ? ' lp-on' : '');
    btnEl.innerHTML = '<span class="lp-dot"></span><span class="lp-txt">' + (state.low ? '저사양' : '화면 설정') + '</span>';
    btnEl.title = '저사양 모드 설정';
    if (variant === 'mobile') {
      btnEl.style.cssText = 'width:auto;height:48px;padding:0 14px;border-radius:24px;font-size:13px;box-shadow:0 4px 12px rgba(15,23,42,.15)';
      var fab = document.getElementById('fab');
      if (fab) fab.insertBefore(btnEl, fab.firstChild);
      else { btnEl.style.position = 'fixed'; btnEl.style.right = '12px'; btnEl.style.bottom = '210px'; btnEl.style.zIndex = 20; document.body.appendChild(btnEl); }
    } else {
      btnEl.className += ' ctrl-btn';
      btnEl.style.cssText = 'min-height:36px;border-radius:8px;padding:0 12px;font-size:13px';
      var ctr = document.getElementById('controls');
      if (ctr) ctr.appendChild(btnEl);
      else { btnEl.style.position = 'fixed'; btnEl.style.right = '18px'; btnEl.style.bottom = '60px'; btnEl.style.zIndex = 60; btnEl.style.padding = '8px 12px'; document.body.appendChild(btnEl); }
    }
    btnEl.onclick = function () {
      if (!panelEl) buildPanel();
      var open = panelEl.classList.toggle('on');
      if (open && toastEl) toastEl.classList.remove('on');
      render();
      if (open && window.console) console.log('[lowpower] panel open');
    };

    /* 처음 상태를 페이지 훅에 알린다(저장된 '저사양'이면 바로 적용) */
    if (hooks.apply) {
      try { hooks.apply(state.low, 'init'); } catch (e) {}
    }
    render();
  }

  window.LowPower = {
    init: init,
    frame: frame,
    setMode: setMode,
    mode: function () { return state.mode; },
    isLow: function () { return state.low; },
    stats: function () {
      return {
        mode: state.mode, low: state.low, fps: state.fps, frameMs: Math.round(state.frameMs * 10) / 10,
        windows: state.windows, switches: state.switches, autoTriggered: state.autoTriggered,
        autoAt: state.autoAt, thresholdFps: THRESH_FPS, slowRuns: SLOW_RUNS, variant: variant
      };
    },
    /* 측정·검증용: 판정을 건너뛰고 즉시 적용 */
    force: function (low) { apply(!!low, 'force'); },
    hooks: hooks
  };
  window.__lowpower = window.LowPower;
})();
