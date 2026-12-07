/* 지도 데이터(tiles_1000m, ground_m.json, bridges_m.json)는 용량 때문에 .gz 로 올린다. fetch 를 감싸 받아서 풀어 준다.
 *
 * 1205_PM_23 (구형 폰 대응)
 *  - DecompressionStream 이 있는 브라우저는 지금처럼 네이티브로 먼저 푼다.
 *  - 없거나(iOS 16.4 미만 Safari 등) 네이티브가 실패하면 저장소에 동봉한 vendor/gzinflate.js
 *    (RFC 1952/1951 순수 JS, MIT)로 자동 대체 해제한다. 외부 CDN 을 쓰지 않는다.
 *  - 데이터를 받는 동안 진행 표시(불러온 개수)를 띄우고, 전부 실패하면 빈 화면 대신
 *    안내 화면과 [다시 시도] 버튼을 보여 준다.
 *  - 강제 확인용: 주소에 ?gzjs=1 을 붙이거나 window.__GZ_FORCE_JS=true 로 두면 대체 해제기를 쓴다.
 */
(function(){
  'use strict';
  if (!window.fetch) return;
  var raw = window.fetch.bind(window);
  var RE = /(tiles_1000m\/[^?#]+\.json|ground_m\.json|bridges_m\.json|recr_m\.json|terrain_m\.json)(\?[^#]*)?$/;

  var S = { started:0, active:0, ok:0, failed:0, plain:0, native:0, js:0,
            bytesIn:0, bytesOut:0, errors:[] };            /* 지금 화면을 그리는 한 묶음(session) */
  var T = { ok:0, failed:0, plain:0, native:0, js:0, bytesIn:0, bytesOut:0 };  /* 페이지 전체 누적(초기화하지 않음) */
  var lastActivity = 0, uiTimer = null, settleTimer = null, chipShown = false;
  var dom = null;

  function now(){ return (window.performance && performance.now) ? performance.now() : +new Date(); }

  /* ---------- 대체 해제기(gzinflate.js) 로더 ---------- */
  var BASE = (function(){
    var s = document.currentScript, src = (s && s.src) || '';
    var m = src.match(/^(.*\/)gzdata\.js(\?[^#]*)?$/);
    if (m) return m[1];
    var p = (window.location && location.pathname) || '';
    if (/(^|\/)b\/[^\/]+\//.test(p)) return '../../vendor/';
    if (/(^|\/)mobile\//.test(p)) return '../vendor/';
    return 'vendor/';
  })();

  var modPromise = null;
  function loadInflate(){
    if (window.GZInflate) return Promise.resolve(window.GZInflate);
    if (!modPromise){
      modPromise = new Promise(function(resolve, reject){
        var s = document.createElement('script');
        s.src = BASE + 'gzinflate.js?v=1';
        s.async = true;
        s.onload = function(){
          if (window.GZInflate) resolve(window.GZInflate);
          else reject(new Error('gzinflate.js: 해제기를 찾지 못했습니다'));
        };
        s.onerror = function(){ reject(new Error('gzinflate.js: 파일을 불러오지 못했습니다')); };
        (document.head || document.documentElement).appendChild(s);
      });
    }
    return modPromise;
  }

  function jsInflate(u8){
    return loadInflate().then(function(G){
      var out = G.gunzip(u8);
      S.js++; T.js++;
      S.bytesOut += out.length; T.bytesOut += out.length;
      return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
    });
  }

  function forced(){
    if (window.__GZ_FORCE_JS === true) return true;
    try { return /(^|[?&])gzjs=1(&|$)/.test(location.search); } catch(e) { return false; }
  }

  function decompress(body){
    var u8 = new Uint8Array(body);
    if (u8.length < 2 || u8[0] !== 0x1f || u8[1] !== 0x8b) return Promise.resolve(body); /* gzip 이 아니면 그대로 */
    if (forced() || typeof window.DecompressionStream !== 'function') return jsInflate(u8);
    var p;
    try {
      p = new Response(new Blob([body]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    } catch(e) {
      return jsInflate(u8); /* 생성자 호출 자체가 실패하는 브라우저 */
    }
    return p.then(function(ab){
      S.native++; T.native++;
      S.bytesOut += ab.byteLength; T.bytesOut += ab.byteLength;
      return ab;
    }, function(){
      return jsInflate(u8); /* 네이티브가 실패하면 내장 해제기로 한 번 더 */
    });
  }

  /* ---------- 진행 표시 · 실패 안내 화면 ---------- */
  var CSS = [
    '#gzd-chip{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);',
    'z-index:70;display:none;align-items:center;gap:9px;padding:11px 15px 13px;border-radius:15px;max-width:calc(100vw - 24px);',
    'background:rgba(15,23,42,.9);color:#fff;box-shadow:0 8px 24px rgba(15,23,42,.3);pointer-events:none;',
    'font:600 13px/1.2 -apple-system,BlinkMacSystemFont,"Noto Sans KR","Malgun Gothic",sans-serif}',
    '#gzd-chip.on{display:flex}',
    '#gzd-chip.gzd-walk{background:rgba(15,23,42,.86)}',
    '#gzd-chip.gzd-walk .gzd-sp{display:none}',
    '#gzd-chip .gzd-sp{width:14px;height:14px;flex:0 0 auto;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;',
    'border-radius:50%;animation:gzdspin .9s linear infinite}',
    '@keyframes gzdspin{to{transform:rotate(360deg)}}',
    '#gzd-chip .gzd-t{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#gzd-chip .gzd-n{font-variant-numeric:tabular-nums;opacity:.85;white-space:nowrap}',
    '#gzd-chip .gzd-bar{position:absolute;left:15px;right:15px;bottom:6px;height:2px;border-radius:2px;',
    'background:rgba(255,255,255,.2);overflow:hidden}',
    '#gzd-chip .gzd-bar i{display:block;height:100%;width:0;background:#7dd3fc;transition:width .25s ease}',
    '#gzd-err{position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;padding:20px;',
    'background:rgba(15,23,42,.55);font-family:-apple-system,BlinkMacSystemFont,"Noto Sans KR","Malgun Gothic",sans-serif}',
    '#gzd-err.on{display:flex}',
    '#gzd-err .gzd-box{width:100%;max-width:340px;background:#fff;border-radius:18px;padding:24px 20px 16px;text-align:center;',
    'box-shadow:0 20px 50px rgba(15,23,42,.35)}',
    '#gzd-err .gzd-ico{width:52px;height:52px;margin:0 auto 12px;border-radius:50%;background:#fee2e2;color:#b91c1c;',
    'font:800 26px/52px -apple-system,sans-serif}',
    '#gzd-err h2{margin:0 0 8px;font-size:17px;line-height:1.35;color:#0f172a}',
    '#gzd-err p{margin:0 0 18px;font-size:13px;line-height:1.6;color:#475569}',
    '#gzd-retry{width:100%;min-height:48px;border:0;border-radius:24px;background:#0369a1;color:#fff;font-size:15px;font-weight:800}',
    '#gzd-close{margin-top:6px;width:100%;min-height:44px;border:0;background:none;color:#64748b;font-size:13px;font-weight:700}',
    '#gzd-part{position:fixed;left:12px;right:12px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:69;display:none;',
    'align-items:center;justify-content:space-between;gap:10px;padding:9px 12px;border-radius:14px;',
    'background:rgba(120,53,15,.95);color:#fff;box-shadow:0 6px 18px rgba(15,23,42,.25);',
    'font:600 13px/1.3 -apple-system,BlinkMacSystemFont,"Noto Sans KR","Malgun Gothic",sans-serif}',
    '#gzd-part.on{display:flex}',
    '#gzd-part button{flex:0 0 auto;min-height:44px;padding:0 14px;border:0;border-radius:10px;background:#fff;',
    'color:#7c2d12;font-size:13px;font-weight:800}'
  ].join('');

  function build(){
    if (dom || !document.body) return dom;
    var st = document.createElement('style');
    st.id = 'gzd-style';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);

    var chip = document.createElement('div');
    chip.id = 'gzd-chip';
    chip.setAttribute('role', 'status');
    chip.setAttribute('aria-live', 'polite');
    chip.innerHTML = '<span class="gzd-sp"></span><span class="gzd-t">지도 데이터를 불러오는 중이에요</span>' +
                     '<span class="gzd-n"></span><span class="gzd-bar"><i></i></span>';

    var err = document.createElement('div');
    err.id = 'gzd-err';
    err.setAttribute('role', 'alertdialog');
    err.setAttribute('aria-modal', 'true');
    err.setAttribute('aria-labelledby', 'gzd-err-h');
    err.innerHTML = '<div class="gzd-box"><div class="gzd-ico" aria-hidden="true">!</div>' +
      '<h2 id="gzd-err-h">지도 데이터를 불러오지 못했어요</h2>' +
      '<p>인터넷 연결을 확인한 뒤 다시 시도해 주세요.<br>계속 같은 화면이 나오면 브라우저를 최신 버전으로 업데이트해 주세요.</p>' +
      '<button id="gzd-retry" type="button">다시 시도</button>' +
      '<button id="gzd-close" type="button">닫기</button></div>';

    var part = document.createElement('div');
    part.id = 'gzd-part';
    part.setAttribute('role', 'alert');
    part.innerHTML = '<span>일부 지도 데이터를 불러오지 못했어요.</span>' +
                     '<button id="gzd-part-retry" type="button">다시 시도</button>';

    document.body.appendChild(chip);
    document.body.appendChild(part);
    document.body.appendChild(err);

    /* 모바일은 아래 탭바(56px) 위로 띄운다. */
    if (document.getElementById('tabs')) chip.style.bottom = 'calc(66px + env(safe-area-inset-bottom,0px))';

    dom = {
      chip: chip, t: chip.querySelector('.gzd-t'), n: chip.querySelector('.gzd-n'),
      bar: chip.querySelector('.gzd-bar i'), err: err, part: part
    };

    var retry = function(){
      dom.err.className = '';
      dom.part.className = '';
      reset(true);
      try { location.reload(); } catch(e) {}
    };
    document.getElementById('gzd-retry').addEventListener('click', retry);
    document.getElementById('gzd-part-retry').addEventListener('click', retry);
    document.getElementById('gzd-close').addEventListener('click', function(){ dom.err.className = ''; });
    return dom;
  }

  function reset(force){
    if (!force && S.active > 0) return;
    S.started = S.ok = S.failed = S.plain = S.native = S.js = 0;
    S.bytesIn = S.bytesOut = 0;
    S.errors = [];
    var t = document.getElementById('ldt');
    if (t) t.__gzdBase = '';
  }

  function paint(){
    if (!dom) build();
    if (!dom) { uiTimer = setTimeout(paint, 250); return; }
    /* 1206_PM_72: 응답을 기다리는 동안에도 화면이 바뀌면(첫 타일 표시) 문구를 다시 그린다 */
    if (S.active > 0 && !uiTimer){ uiTimer = setTimeout(function(){ uiTimer = null; paint(); }, 500); }
    var done = S.ok + S.failed;
    var pct = S.started ? Math.min(100, Math.round(done * 100 / S.started)) : 0;

    /* 1206_PM_55/72: 앱이 자기 로딩 카드나 '움직일 수 있음' 칩(#ld)을 띄우는 동안에는
       별도 '지도 데이터를 불러오는 중' 칩을 겹쳐 띄우지 않는다. */
    var ld = document.getElementById('ld');
    var ldOn = !!(ld && ld.style.display !== 'none');
    if (ldOn){ hideChip(); return; }
    /* PC도 k3d_style.js 의 진행 카드가 떠 있는 동안은 이 칩을 겹치지 않는다. */
    var pc = document.getElementById('ls55prog');
    if (pc && getComputedStyle(pc).opacity !== '0'){ hideChip(); return; }

    if (done >= S.started && S.active === 0){
      hideChip();
      return;
    }
    dom.bar.style.width = pct + '%';
    if (window.__mapMovable){
      /* 첫 타일이 화면에 오른 뒤: 더 이상 '불러오는 중'이 아니라 조작 가능 안내 + 남은 비율 */
      dom.t.textContent = '움직일 수 있음';
      dom.n.textContent = '완료 ' + pct + '% · 남은 ' + (100 - pct) + '%';
      if (!chipShown || dom.chip.className !== 'on gzd-walk'){ dom.chip.className = 'on gzd-walk'; chipShown = true; }
      return;
    }
    dom.t.textContent = '지도 데이터를 불러오는 중이에요';
    dom.n.textContent = done + '/' + S.started;
    if (!chipShown){ dom.chip.className = 'on'; chipShown = true; }
  }

  function hideChip(){
    chipShown = false;
    if (dom) dom.chip.className = '';
  }

  function showError(){
    if (!dom) build();
    if (!dom) return;
    var ld = document.getElementById('ld');
    if (ld) ld.style.display = 'none';
    hideChip();
    dom.err.className = 'on';
    try { var b = document.getElementById('gzd-retry'); if (b && b.focus) b.focus(); } catch(e) {}
  }

  function showPartial(){
    if (!dom) build();
    if (!dom) return;
    hideChip();
    dom.part.className = 'on';
  }

  function begin(){
    if (S.active === 0 && now() - lastActivity > 2500) reset(true);
    S.started++;
    S.active++;
    lastActivity = now();
    if (settleTimer){ clearTimeout(settleTimer); settleTimer = null; }
    if (uiTimer){ clearTimeout(uiTimer); }
    uiTimer = setTimeout(function(){ uiTimer = null; paint(); }, 220);
  }

  function finishReq(ok, detail){
    S.active--; if (S.active < 0) S.active = 0;
    if (ok) { S.ok++; T.ok++; }
    else {
      S.failed++; T.failed++;
      try { S.errors.push(String((detail && detail.message) || detail || '').slice(0, 120)); } catch(e) {}
    }
    lastActivity = now();
    if (uiTimer){ clearTimeout(uiTimer); uiTimer = null; }
    paint();
    if (S.active === 0){
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(finish, 900);
    }
  }

  function finish(){
    settleTimer = null;
    hideChip();
    if (!S.failed){ if (dom) dom.part.className = ''; return; }
    if (!S.ok && !S.failed) return;
    if (!S.ok) showError();                 /* 하나도 못 열었으면 안내 화면 */
    else if (!document.getElementById('retryBar')) showPartial();  /* 일부만 실패(모바일은 자체 재시도 바가 있음) */
  }

  /* ---------- fetch 가로채기 ---------- */
  window.fetch = function(input, init){
    if (typeof input !== 'string' || !RE.test(input)) return raw(input, init);
    var jsonUrl = input;
    var gzUrl = input.replace(RE, function(m, p, q){ return p + '.gz' + (q || ''); });
    var settled = false;

    begin();

    function done(ok, detail){
      if (settled) return;
      settled = true;
      finishReq(ok, detail);
    }

    return raw(gzUrl, init).then(function(r){
      if (!r.ok){
        /* .gz 가 없는 블록은 예전처럼 원본 .json 으로 */
        return raw(jsonUrl, init).then(function(r2){ S.plain++; T.plain++; done(true); return r2; },
                                       function(e){ done(false, e); throw e; });
      }
      return r.arrayBuffer().then(function(buf){
        S.bytesIn += buf.byteLength; T.bytesIn += buf.byteLength;
        return decompress(buf).then(function(out){
          done(true);
          return new Response(out, { status: 200, headers: { 'Content-Type': 'application/json' } });
        });
      });
    }).catch(function(e){
      done(false, e);
      throw e;
    });
  };

  /* 검증·디버그용 상태 창구 */
  window.GZData = {
    version: '1205_PM_23',
    stats: function(){
      return { started:S.started, ok:S.ok, failed:S.failed, active:S.active, plain:S.plain,
               native:S.native, js:S.js, bytesIn:S.bytesIn, bytesOut:S.bytesOut,
               errors:S.errors.slice(0), forced:forced(),
               hasDecompressionStream: typeof window.DecompressionStream === 'function',
               total:{ ok:T.ok, failed:T.failed, plain:T.plain, native:T.native, js:T.js,
                       bytesIn:T.bytesIn, bytesOut:T.bytesOut } };
    },
    forceJS: function(v){ window.__GZ_FORCE_JS = v !== false; },
    retry: function(){ reset(true); location.reload(); }
  };
  window.__GZ_STATS = S;
  window.__GZ_TOTALS = T;

  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', function(){ if (S.started) paint(); });
  }
})();
