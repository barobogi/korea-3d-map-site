/*! 지역 선택 — 전국 → 시도 → 지역 (1205_PM_35)
 *  첫 화면에서 3단계로 좁혀 들어갑니다: 전국(16개 시도) → 시도(시군구) → 지역(미리보기 후 3D).
 *  데이터는 저장소 안의 data/regions.json · data/sgg.json 만 씁니다.
 *  외부 지도 API 호출·응답 저장, 사용자 위치(GPS) 사용·전송, 쿠키·서버 전송이 없습니다. */
(function () {
  'use strict';

  var mount = document.getElementById('regionSelect');
  if (!mount) return;

  var SHORT = {
    '서울특별시': '서울', '부산광역시': '부산', '대구광역시': '대구', '인천광역시': '인천',
    '광주광역시': '광주', '대전광역시': '대전', '울산광역시': '울산', '세종특별자치시': '세종',
    '경기도': '경기', '강원특별자치도': '강원', '충청북도': '충북', '충청남도': '충남',
    '전북특별자치도': '전북', '전라남도': '전남', '전남광주통합특별시': '전남·광주',
    '경상북도': '경북', '경상남도': '경남', '제주특별자치도': '제주'
  };
  /* 시·도 노출 순서: 수도권 → 충청 → 전라 → 경상 → 제주 */
  var ORDER = ['서울특별시', '인천광역시', '경기도', '부산광역시', '대구광역시', '광주광역시',
    '대전광역시', '울산광역시', '세종특별자치시', '전남광주통합특별시', '강원특별자치도',
    '충청북도', '충청남도', '전북특별자치도', '경상북도', '경상남도', '제주특별자치도'];
  var COLORS = {
    '서울특별시': '#f2a7a0', '부산광역시': '#8fb8ee', '대구광역시': '#e9c46a', '인천광역시': '#f7c873',
    '광주광역시': '#d8a7d8', '대전광역시': '#8ecfc9', '울산광역시': '#c3a6e8', '세종특별자치시': '#f6d55c',
    '경기도': '#a5d8b4', '강원특별자치도': '#b8c9f2', '충청북도': '#f5b7a6', '충청남도': '#c9e4a8',
    '전북특별자치도': '#d9c2ee', '전라남도': '#8fd0a8', '전남광주통합특별시': '#8fd0a8',
    '경상북도': '#a9dbe6', '경상남도': '#f3c6da', '제주특별자치도': '#f5b7a6'
  };
  var TERRAIN = {
    city: '도심', basin: '분지', plain: '평야', mountain: '산지', newtown: '신도시', farmland: '농지',
    port: '항만', industrial: '산업단지', island: '섬', river: '하천', coast: '해안', sea: '바다', forest: '숲'
  };
  var NS = 'http://www.w3.org/2000/svg';
  /* 전국 지도에서 시·도 이름을 놓을 위치(경도, 위도). 작은 시·도가 몰린 수도권·충청에서도 겹치지 않게 고정합니다. */
  var PROV_ANCHOR = {
    '서울특별시': [126.98, 37.58], '인천광역시': [126.35, 37.45], '경기도': [127.45, 37.30],
    '강원특별자치도': [128.20, 37.75], '충청북도': [127.85, 36.85], '충청남도': [126.65, 36.55],
    '세종특별자치시': [127.28, 36.48], '대전광역시': [127.42, 36.30], '전북특별자치도': [127.10, 35.65],
    '전남광주통합특별시': [126.85, 34.95], '경상북도': [128.75, 36.45], '대구광역시': [128.60, 35.85],
    '경상남도': [128.30, 35.15], '부산광역시': [129.06, 35.12], '울산광역시': [129.32, 35.55],
    '제주특별자치도': [126.55, 33.38]
  };
  var reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  var REG = [], BY = {}, SIDOS = [], SHAPES = [], BYCODE = {};
  var state = { sido: '', code: '' };
  var el = {}, vb = [0, 0, 100, 100], anim = null;

  function num(n) { return (n || 0).toLocaleString('ko-KR'); }
  function shortName(p) { return SHORT[p] || p; }
  function enterUrl(code) {
    if (typeof window.regionUrl === 'function') return window.regionUrl(code);
    return 'b/' + code + '/';
  }
  function fetchJSON(u) {
    return fetch(u, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error(u + ' ' + r.status);
      return r.json();
    });
  }

  /* ── 뼈대 ─────────────────────────────────────────────────────────── */
  function skeleton() {
    mount.classList.add('rs');
    mount.setAttribute('aria-busy', 'true');
    mount.innerHTML = [
      '<div class="rs-top">',
      '  <div class="rs-steps" role="group" aria-label="지역 선택 단계">',
      '    <button type="button" class="rs-step" data-step="1"><span class="n">1</span>전국</button>',
      '    <span class="rs-sep" aria-hidden="true">›</span>',
      '    <button type="button" class="rs-step" data-step="2" disabled><span class="n">2</span>시·도</button>',
      '    <span class="rs-sep" aria-hidden="true">›</span>',
      '    <button type="button" class="rs-step" data-step="3" disabled><span class="n">3</span>지역</button>',
      '  </div>',
      '  <p class="rs-count" id="rsCount">지역 목록을 불러오는 중…</p>',
      '</div>',
      '<div class="rs-body">',
      '  <div class="rs-map">',
      '    <svg id="rsMap" role="img" aria-label="대한민국 시·도 지도"></svg>',
      '    <p class="rs-tip" id="rsTip">시·도를 누르면 그 시·도의 동네가 나옵니다.</p>',
      '  </div>',
      '  <div class="rs-panel">',
      '    <nav class="rs-crumbs" id="rsCrumbs" aria-label="선택 경로"></nav>',
      '    <div class="rs-view" id="rsNation"></div>',
      '    <div class="rs-view" id="rsProvince" hidden></div>',
      '    <div class="rs-view" id="rsRegion" hidden></div>',
      '    <p class="rs-live" id="rsLive" aria-live="polite"></p>',
      '  </div>',
      '</div>'
    ].join('');
    el.svg = document.getElementById('rsMap');
    el.tip = document.getElementById('rsTip');
    el.count = document.getElementById('rsCount');
    el.crumbs = document.getElementById('rsCrumbs');
    el.nation = document.getElementById('rsNation');
    el.province = document.getElementById('rsProvince');
    el.region = document.getElementById('rsRegion');
    el.live = document.getElementById('rsLive');
    el.steps = Array.prototype.slice.call(mount.querySelectorAll('.rs-step'));

    el.steps.forEach(function (b) {
      b.addEventListener('click', function () {
        var s = +b.getAttribute('data-step');
        if (s === 1) go({ sido: '', code: '' });
        else if (s === 2 && state.sido) go({ sido: state.sido, code: '' });
        else if (s === 3 && state.code) go({ sido: state.sido, code: state.code });
      });
    });

    /* Esc: 한 단계 뒤로 (지역 → 시도 → 전국) */
    mount.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (state.code) { e.preventDefault(); go({ sido: state.sido, code: '' }); }
      else if (state.sido) { e.preventDefault(); go({ sido: '', code: '' }); }
    });

    var bar = document.createElement('a');
    bar.className = 'rs-enterbar';
    bar.id = 'rsEnterBar';
    bar.href = '#';
    bar.innerHTML = '<span><b id="rsBarName"></b><span>미리보기에서 고른 동네</span></span><span class="go">3D로 열기 →</span>';
    document.body.appendChild(bar);
    el.bar = bar;
    el.barName = document.getElementById('rsBarName');

    window.addEventListener('popstate', function () { readUrl(false); }); // 상태 복원(뒤로/앞으로)
    if (window.matchMedia) {
      var mq = matchMedia('(min-width: 901px)');
      (mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(function () {
        el.bar.classList.toggle('on', !mq.matches && !!state.code);
      });
    }
  }

  /* ── 데이터 ───────────────────────────────────────────────────────── */
  function boot() {
    skeleton();
    var regionsReq = (window.regionDataPromise && typeof window.regionDataPromise.then === 'function')
      ? window.regionDataPromise : fetchJSON('data/regions.json');
    Promise.all([regionsReq, fetchJSON('data/sgg.json')]).then(function (res) {
      REG = (res[0].regions || []).filter(function (r) { return r.status === 'open'; });
      REG.forEach(function (r) { BY[r.code] = r; });
      SIDOS = ORDER.filter(function (p) {
        return REG.some(function (r) { return r.province === p; });
      });
      REG.forEach(function (r) { if (SIDOS.indexOf(r.province) < 0) SIDOS.push(r.province); });
      buildMap(res[1].regions || []);
      buildNation();
      readUrl(false);
      mount.setAttribute('aria-busy', 'false');
    }).catch(function () {
      mount.innerHTML = '<p class="rs-skel">지역 목록을 불러오지 못했습니다. 새로고침해 주세요.' +
        '<br><button type="button" id="rsRetry">다시 시도</button></p>';
      var b = document.getElementById('rsRetry');
      if (b) b.addEventListener('click', function () { location.reload(); });
    });
  }

  /* ── 지도 ─────────────────────────────────────────────────────────── */
  var CX = Math.cos(36 * Math.PI / 180);
  function X(l) { return (l - 124.5) * CX * 100; }
  function Y(a) { return (38.7 - a) * 100; }

  function buildMap(regs) {
    var g = document.createElementNS(NS, 'g');
    regs.forEach(function (r) {
      if (!r.rings || !r.rings.length) return;
      var meta = BY[r.code] || {};
      var province = meta.province || r.province || '';
      var xs = [], ys = [], biggest = null, ringInfos = [];
      r.rings.forEach(function (ring) {
        var rx = [], ry = [], a = 0, n = ring.length;
        ring.forEach(function (q) { var x = X(q[0]), y = Y(q[1]); rx.push(x); ry.push(y); xs.push(x); ys.push(y); });
        for (var i = 0; i < n; i++) { var j = (i + 1) % n; a += rx[j] * ry[i] - rx[i] * ry[j]; }
        ringInfos.push({ a: Math.abs(a) / 2,
          b: [Math.min.apply(null, rx), Math.min.apply(null, ry), Math.max.apply(null, rx), Math.max.apply(null, ry)] });
        if (!biggest || ring.length > biggest.length) biggest = ring;
      });
      if (!biggest) return;
      /* 화면 맞춤 대표 영역: 최대 면적 링의 1% 이상 크기 링만 bbox 에 포함(독도처럼 작고 먼 링 제외) */
      var mainA = ringInfos.reduce(function (m, z) { return Math.max(m, z.a); }, 0);
      var rep = ringInfos.filter(function (z) { return z.a >= mainA * 0.01; });
      var vbox = [
        Math.min.apply(null, rep.map(function (z) { return z.b[0]; })),
        Math.min.apply(null, rep.map(function (z) { return z.b[1]; })),
        Math.max.apply(null, rep.map(function (z) { return z.b[2]; })),
        Math.max.apply(null, rep.map(function (z) { return z.b[3]; }))
      ];
      /* 1219 보정: 먼 외딴 링(독도처럼 전체 범위가 대표 범위의 4배 이상)일 때만 제외. 섬이 가까운 군산·태안 등은 전체 범위를 쓴다 */
      var fx0 = Math.min.apply(null, xs), fy0 = Math.min.apply(null, ys), fx1 = Math.max.apply(null, xs), fy1 = Math.max.apply(null, ys);
      if ((fx1 - fx0) < 4 * Math.max(vbox[2] - vbox[0], 1e-6) && (fy1 - fy0) < 4 * Math.max(vbox[3] - vbox[1], 1e-6)) vbox = [fx0, fy0, fx1, fy1];
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', r.rings.map(function (ring) {
        return 'M' + ring.map(function (q) { return X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1); }).join('L') + 'Z';
      }).join(''));
      p.setAttribute('fill', COLORS[province] || '#cbd5e1');
      p.setAttribute('tabindex', '-1');
      p.setAttribute('aria-hidden', 'true');
      p.setAttribute('data-code', r.code);
      var name = meta.name || r.name;
      var s = {
        code: r.code, name: name, province: province, path: p,
        box: [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)],
        vbox: vbox,
        c: [biggest.reduce(function (a, q) { return a + X(q[0]); }, 0) / biggest.length,
            biggest.reduce(function (a, q) { return a + Y(q[1]); }, 0) / biggest.length]
      };
      p.addEventListener('mouseenter', function () { tipFor(s); });
      p.addEventListener('focus', function () { tipFor(s); });
      p.addEventListener('mouseleave', function () { tipFor(null); });
      p.addEventListener('click', function () { choose(s); });
      p.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(s); }
      });
      g.appendChild(p);
      SHAPES.push(s);
      BYCODE[s.code] = s;
    });
    el.svg.appendChild(g);
    el.g = g;
  }

  function bboxOf(list) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    list.forEach(function (s) {
      var b = (list.length === 1 && s.vbox) ? s.vbox : s.box; /* 단일 지역만 대표 범위, 전국·시도는 전체 범위(독도 포함) */
      x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]);
      x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]);
    });
    return [x0, y0, x1, y1];
  }

  function targetView() {
    var list, pad, minSpan = 0;
    if (state.code && BYCODE[state.code]) {
      list = [BYCODE[state.code]];
      var bb = list[0].vbox || list[0].box;
      var w0 = bb[2] - bb[0], h0 = bb[3] - bb[1];
      pad = Math.max(w0, h0) * 0.55;
      minSpan = 26;
    } else if (state.sido) {
      list = SHAPES.filter(function (s) { return s.province === state.sido; });
      pad = 6;
    } else {
      list = SHAPES.filter(function (s) { return s.box[0] > X(125.55); });
      pad = 3;
    }
    if (!list.length) list = SHAPES;
    var b = bboxOf(list);
    var w = b[2] - b[0] + pad * 2, h = b[3] - b[1] + pad * 2;
    if (minSpan && w < minSpan) { b[0] -= (minSpan - w) / 2; w = minSpan; }
    if (minSpan && h < minSpan) { b[1] -= (minSpan - h) / 2; h = minSpan; }
    return [b[0] - pad, b[1] - pad, w, h];
  }

  function setView(v) {
    vb = v;
    el.svg.setAttribute('viewBox', v[0].toFixed(2) + ' ' + v[1].toFixed(2) + ' ' + v[2].toFixed(2) + ' ' + v[3].toFixed(2));
  }

  function animateView(to) {
    if (anim) cancelAnimationFrame(anim);
    if (reduceMotion) { setView(to); drawLabels(); return; }
    var from = vb.slice(), t0 = performance.now(), dur = 280;
    function step(t) {
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      setView([from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e,
        from[2] + (to[2] - from[2]) * e, from[3] + (to[3] - from[3]) * e]);
      if (k < 1) anim = requestAnimationFrame(step);
      else { anim = null; drawLabels(); }
    }
    anim = requestAnimationFrame(step);
    drawLabels();
  }

  function clearLabels() {
    Array.prototype.slice.call(el.svg.querySelectorAll('[data-label], .rs-mk')).forEach(function (n) { n.remove(); });
  }

  function label(x, y, text, size, cls) {
    var t = document.createElementNS(NS, 'text');
    t.setAttribute('x', x.toFixed(1));
    t.setAttribute('y', y.toFixed(1));
    t.setAttribute('font-size', size.toFixed(2));
    t.setAttribute('stroke-width', (size / 5).toFixed(2));
    t.setAttribute('data-label', '1');
    if (cls) t.setAttribute('class', cls);
    t.textContent = text;
    el.svg.appendChild(t);
    return t;
  }

  function drawLabels() {
    clearLabels();
    if (!SHAPES.length) return;
    var rect = el.svg.getBoundingClientRect();
    var unit = Math.max(vb[2] / (rect.width || 600), vb[3] / (rect.height || 560));
    var placed = [];

    function free(x, y, w, h) {
      var box = [x - w / 2, y - h, x + w / 2, y + h * 0.25];
      for (var i = 0; i < placed.length; i++) {
        var o = placed[i];
        if (box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1]) return false;
      }
      placed.push(box);
      return true;
    }
    function put(x, y, text, px, cls) {
      var size = px * unit, w = text.length * size * 1.02, h = size * 1.05;
      var tries = [[0, 0], [0, -h * 2.2], [0, h * 2.2], [w * 0.6, 0], [-w * 0.6, 0],
        [w * 0.6, -h * 2.2], [-w * 0.6, -h * 2.2], [w * 1.1, 0], [-w * 1.1, 0], [0, -h * 4.2]];
      for (var i = 0; i < tries.length; i++) {
        var tx = x + tries[i][0], ty = y + tries[i][1];
        if (free(tx, ty, w, h)) { label(tx, ty, text, size, cls); return true; }
      }
      return false;
    }

    if (state.code && BYCODE[state.code]) {
      var sel = BYCODE[state.code];
      var smallSel = rect.width < 560;
      var fs2 = 13 * unit;
      label(sel.c[0], sel.c[1] - fs2 * 1.35, sel.name, fs2);
      /* 주변 동네 이름도 옅게 남겨 위치를 알 수 있게 합니다(고른 동네 이름 다음에 배치). */
      SHAPES.filter(function (s) { return s.province === sel.province && s.code !== sel.code; })
        .slice().sort(function (a, b) {
          return (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]) - (a.box[2] - a.box[0]) * (a.box[3] - a.box[1]);
        }).forEach(function (s) { put(s.c[0], s.c[1], s.name, smallSel ? 8.5 : 9.5, ''); });
      return;
    }

    if (state.sido) {
      var small = rect.width < 560;
      var inProv = SHAPES.filter(function (s) { return s.province === state.sido; });
      inProv.sort(function (a, b) {
        return (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]) - (a.box[2] - a.box[0]) * (a.box[3] - a.box[1]);
      });
      /* 휴대폰처럼 지도가 작을 때는 넓은 동네 10곳만 이름을 답니다(나머지는 목록·눌러서 확인). */
      (small ? inProv.slice(0, 10) : inProv)
        .forEach(function (s) { put(s.c[0], s.c[1], s.name, small ? 8.5 : 10.5, ''); });
      return;
    }

    var small2 = rect.width < 560;
    var byProv = {};
    SHAPES.forEach(function (s) { (byProv[s.province] = byProv[s.province] || []).push(s); });
    Object.keys(byProv).sort(function (a, b) { return byProv[b].length - byProv[a].length; }).forEach(function (p) {
      var a = PROV_ANCHOR[p];
      var x, y;
      if (a) { x = X(a[0]); y = Y(a[1]); }
      else { var b = bboxOf(byProv[p]); x = (b[0] + b[2]) / 2; y = (b[1] + b[3]) / 2; }
      put(x, y, shortName(p), small2 ? 10.5 : 13.5, '');
    });
  }

  /* ── 패널 ─────────────────────────────────────────────────────────── */
  function provinceStats(p) {
    var list = REG.filter(function (r) { return r.province === p; });
    return {
      n: list.length,
      blocks: list.reduce(function (a, r) { return a + (r.blocks || 0); }, 0)
    };
  }

  function buildNation() {
    el.nation.innerHTML = [
      '<h3 class="rs-h">시·도를 고르세요 <button type="button" class="rs-maplink">지도로 보기 ↓</button></h3>',
      '<p class="rs-note">하나를 고르면 그 안의 동네가 나옵니다. 지도에서 바로 눌러도 됩니다.</p>',
      '<div class="rs-prov-grid" role="group" aria-label="시·도 목록"></div>'
    ].join('');
    var mapLink = el.nation.querySelector('.rs-maplink');
    mapLink.addEventListener('click', function () {
      var m = mount.querySelector('.rs-map');
      if (m) m.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    });
    var grid = el.nation.querySelector('.rs-prov-grid');
    SIDOS.forEach(function (p) {
      var st = provinceStats(p);
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'rs-prov';
      b.setAttribute('data-sido', p);
      b.innerHTML = '<span class="sw" style="background:' + (COLORS[p] || '#cbd5e1') + '"></span>' +
        '<span class="nm">' + shortName(p) + '</span>' +
        '<span class="full">' + p + '</span>' +
        '<span class="mt"><b>' + st.n + '</b>개 지역 · 명소 ' + num(st.blocks) + '</span>';
      b.addEventListener('click', function () { go({ sido: p, code: '' }); });
      grid.appendChild(b);
    });
    gridKeys(grid, '.rs-prov', 2);
  }

  function buildProvince() {
    var p = state.sido;
    var list = REG.filter(function (r) { return r.province === p; }).slice()
      .sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); });
    el.province.innerHTML = [
      '<h3 class="rs-h" tabindex="-1">동네를 고르세요 <button type="button" class="rs-maplink">지도로 보기 ↓</button></h3>',
      '<div class="rs-search"><input id="rsq" type="search" autocomplete="off" placeholder="' + shortName(p) + '에서 동네 찾기" aria-label="' + p + ' 동네 검색"><button type="button" class="clr" id="rsqClr">지우기</button></div>',
      '<div class="rs-region-grid" role="group" aria-label="' + p + ' 시군구 목록"></div>'
    ].join('');
    var grid = el.province.querySelector('.rs-region-grid');
    if (p === '서울특별시') {
      /* 1225: 서울 25개 구를 한 화면에서 보는 개요 지도 */
      var all = document.createElement('a');
      all.className = 'rs-region';
      all.href = 'seoul/';
      all.style.gridColumn = '1 / -1';
      all.innerHTML = '<span class="nm">서울 전체 한 화면으로 보기</span><span class="mt">25개 구를 3D로 · 구를 누르면 상세 지도</span><span class="tg">개요</span>';
      grid.appendChild(all);
    }
    list.forEach(function (r) {
      var a = document.createElement('a');
      a.className = 'rs-region';
      a.href = enterUrl(r.code);
      a.setAttribute('data-code', r.code);
      a.setAttribute('data-name', r.name);
      a.innerHTML = '<span class="nm">' + r.name + '</span>' +
        '<span class="mt">명소 ' + num(r.blocks) + '<span class="bld"> · 건물 ' + num(r.buildings) + '동</span></span>' +
        '<span class="tg">' + (TERRAIN[r.terrain] || '지역') + '</span>';
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        go({ sido: p, code: r.code });
      });
      grid.appendChild(a);
    });
    var mapLink = el.province.querySelector('.rs-maplink');
    mapLink.addEventListener('click', function () {
      var m = mount.querySelector('.rs-map');
      if (m) m.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    });
    var q = el.province.querySelector('#rsq');
    var clr = el.province.querySelector('#rsqClr');
    q.addEventListener('input', function () { filterRegions(q.value); });
    q.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { q.value = ''; filterRegions(''); }
      if (e.key === 'Enter') {
        var first = grid.querySelector('.rs-region:not([hidden])');
        if (first) first.click();
      }
    });
    clr.addEventListener('click', function () { q.value = ''; filterRegions(''); q.focus(); });
    gridKeys(grid, '.rs-region', 2);
    el.provinceGrid = grid;
    el.provinceH = el.province.querySelector('.rs-h');
  }

  function filterRegions(text) {
    var q = (text || '').trim().toLowerCase().replace(/\s+/g, '');
    var shown = 0;
    Array.prototype.forEach.call(el.provinceGrid.querySelectorAll('.rs-region'), function (a) {
      var hit = !q || a.getAttribute('data-name').toLowerCase().replace(/\s+/g, '').indexOf(q) >= 0;
      a.hidden = !hit;
      if (hit) shown++;
    });
    var empty = el.provinceGrid.querySelector('.rs-empty');
    if (!shown && !empty) {
      empty = document.createElement('p');
      empty.className = 'rs-empty';
      empty.textContent = '찾는 동네가 없습니다.';
      el.provinceGrid.appendChild(empty);
    } else if (shown && empty) empty.remove();
  }

  function buildRegion() {
    var r = BY[state.code];
    if (!r) return;
    var img = 'mobile/ui/region/region_' + (r.terrain || 'city') + '.png';
    el.region.innerHTML = [
      '<div class="rs-preview">',
      '  <div class="rs-pv-card">',
      '    <span class="rs-pv-thumb" role="img" aria-label="' + (TERRAIN[r.terrain] || '지역') + ' 대표 그림" style="background-image:url(\'' + img + '\')"></span>',
      '    <div><h3 class="rs-pv-name" tabindex="-1">' + r.name + '</h3>',
      '      <p class="rs-pv-sub">' + r.province + ' · ' + (TERRAIN[r.terrain] || '지역') + '</p></div>',
      '  </div>',
      '  <dl class="rs-pv-stats">',
      '    <div><dt>명소</dt><dd>' + num(r.blocks) + '곳</dd></div>',
      '    <div><dt>건물</dt><dd>' + num(r.buildings) + '동</dd></div>',
      '    <div><dt>타일</dt><dd>' + num(r.tiles) + '개</dd></div>',
      '  </dl>',
      '  <a class="rs-enter" href="' + enterUrl(r.code) + '">3D 지도로 들어가기 <span aria-hidden="true">→</span></a>',
      '  <button type="button" class="rs-back" data-act="back">‹ ' + shortName(r.province) + '에서 다른 동네 고르기</button>',
      '  <p class="rs-note" style="margin:0">지도에서 이웃한 동네를 눌러 바로 바꿀 수도 있습니다.</p>',
      '</div>'
    ].join('');
    el.region.querySelector('[data-act="back"]').addEventListener('click', function () {
      go({ sido: state.sido, code: '' });
    });
    el.regionH = el.region.querySelector('.rs-pv-name');
    el.regionA = el.region.querySelector('.rs-enter');
  }

  /* ── 상태 ─────────────────────────────────────────────────────────── */
  function go(next) {
    next = { sido: next.sido || '', code: next.code || '' };
    if (next.code) {
      var r = BY[next.code];
      if (!r) next.code = '';
      else next.sido = r.province;
    }
    if (next.sido && SIDOS.indexOf(next.sido) < 0) next.sido = '';
    if (next.sido === state.sido && next.code === state.code) {
      if (next.code && el.regionH) el.regionH.focus();
      return;
    }
    state = next;
    render(true);
    syncUrl(true);
    announce();
  }

  function render(animate) {
    var stepNo = state.code ? 3 : (state.sido ? 2 : 1);
    var body = mount.querySelector('.rs-body');
    if (body) body.setAttribute('data-step', stepNo);
    el.steps.forEach(function (b) {
      var n = +b.getAttribute('data-step');
      if (n === stepNo) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
      b.disabled = (n === 2 && !state.sido) || (n === 3 && !state.code);
    });

    if (state.sido) buildProvince(); else el.province.innerHTML = '';
    if (state.code) buildRegion(); else el.region.innerHTML = '';
    el.nation.hidden = stepNo !== 1;
    el.province.hidden = stepNo !== 2;
    el.region.hidden = stepNo !== 3;

    if (stepNo === 1) {
      var blocks = REG.reduce(function (a, r) { return a + (r.blocks || 0); }, 0);
      el.count.innerHTML = '전국 <b>' + num(REG.length) + '</b>개 시군구 · <b>' + SIDOS.length + '</b>개 시도 · 명소 <b>' + num(blocks) + '</b>곳';
    } else if (stepNo === 2) {
      var st = provinceStats(state.sido);
      el.count.innerHTML = state.sido + ' <b>' + st.n + '</b>개 지역 · 명소 <b>' + num(st.blocks) + '</b>곳';
    } else {
      var r = BY[state.code];
      el.count.innerHTML = r.name + ' · 명소 <b>' + num(r.blocks) + '</b>곳 · 건물 <b>' + num(r.buildings) + '</b>동';
    }

    drawCrumbs();
    updateMap(stepNo, animate);
    updateBar();

    if (stepNo === 2 && el.provinceH) el.provinceH.focus({ preventScroll: true });
    /* 휴대폰에서 단계가 바뀌면 바뀐 단계의 처음부터 보이게 합니다. */
    if (animate && stepNo !== 3 && window.matchMedia && matchMedia('(max-width: 900px)').matches) {
      mount.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
    }
    if (stepNo === 3 && el.regionH) {
      el.regionH.focus({ preventScroll: true });
      if (window.matchMedia && matchMedia('(max-width: 900px)').matches && el.region.scrollIntoView) {
        el.region.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    }
  }

  function updateMap(stepNo, animate) {
    var activeCode = state.code, prov = state.sido;
    SHAPES.forEach(function (s) {
      var on = !prov || s.province === prov;
      s.path.classList.toggle('dim', !on);
      s.path.classList.toggle('sel', activeCode === s.code);
      /* 지도는 마우스·손가락 보조 수단입니다. 같은 선택지를 목록 버튼으로도 제공하므로
         탭 이동이 지도 도형 256개에 막히지 않게 포커스 대상에서 뺍니다. */
      s.path.setAttribute('tabindex', '-1');
    });
    var to = targetView();
    if (animate) animateView(to); else { setView(to); drawLabels(); }
    el.svg.setAttribute('aria-label', stepNo === 1 ? '대한민국 시·도 지도'
      : (stepNo === 2 ? prov + ' 시군구 지도' : BY[activeCode].name + ' 위치'));
    el.tip.textContent = stepNo === 1 ? '시·도를 누르면 그 시·도의 동네가 나옵니다.'
      : (stepNo === 2 ? prov + ' · 동네를 누르면 미리보기가 열립니다.' : BY[activeCode].name + ' 선택됨 · 지도에서 다른 동네를 눌러 바꿀 수 있어요.');
  }

  function drawCrumbs() {
    if (!state.sido) { el.crumbs.innerHTML = ''; return; }
    var parts = ['<button type="button" data-crumb="1">‹ 전국</button>'];
    parts.push('<span class="sl" aria-hidden="true">›</span>');
    if (state.code) parts.push('<button type="button" data-crumb="2">' + state.sido + '</button>');
    else parts.push('<span class="now">' + state.sido + '</span>');
    if (state.code) {
      parts.push('<span class="sl" aria-hidden="true">›</span>');
      parts.push('<span class="now">' + BY[state.code].name + '</span>');
    }
    el.crumbs.innerHTML = parts.join('');
    Array.prototype.forEach.call(el.crumbs.querySelectorAll('[data-crumb]'), function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('data-crumb') === '1') go({ sido: '', code: '' });
        else go({ sido: state.sido, code: '' });
      });
    });
  }

  function updateBar() {
    var on = !!state.code;
    el.bar.classList.toggle('on', on && !(window.matchMedia && matchMedia('(min-width: 901px)').matches));
    if (on) {
      el.bar.href = enterUrl(state.code);
      el.bar.setAttribute('aria-label', BY[state.code].name + ' 3D 지도 열기');
      el.barName.textContent = BY[state.code].name;
    }
  }

  function announce() {
    var msg = !state.sido ? '전국. 시·도를 고르세요.'
      : (!state.code ? state.sido + ' ' + provinceStats(state.sido).n + '개 지역 중에서 고르세요.'
        : state.code && BY[state.code].name + ' 선택됨. 3D 지도로 들어갈 수 있습니다.');
    el.live.textContent = msg;
  }

  /* ── 지도·목록 상호작용 ───────────────────────────────────────────── */
  function tipFor(s) {
    if (!s) {
      el.tip.textContent = state.code ? BY[state.code].name + ' 선택됨 · 지도에서 다른 동네를 눌러 바꿀 수 있어요.'
        : state.sido ? state.sido + ' · 동네를 누르면 미리보기가 열립니다.'
        : '시·도를 누르면 그 시·도의 동네가 나옵니다.';
      return;
    }
    var meta = BY[s.code] || {};
    if (state.code) {
      el.tip.textContent = s.province + ' ' + s.name + ' · 누르면 이 동네로 바꿉니다.';
    } else if (state.sido && s.province !== state.sido) {
      el.tip.textContent = s.province + ' · 누르면 이 시·도로 이동합니다.';
    } else if (state.sido) {
      el.tip.textContent = s.name + ' · 명소 ' + num(meta.blocks) + '곳 · 누르면 미리보기';
    } else {
      var st = provinceStats(s.province);
      el.tip.textContent = s.province + ' · ' + st.n + '개 지역 · 누르면 확대';
    }
  }

  function choose(s) {
    if (s.province !== state.sido) go({ sido: s.province, code: '' });
    else go({ sido: state.sido, code: s.code });
  }

  /* 그리드 안에서 방향키로 이동 */
  function gridKeys(grid, sel, cols) {
    grid.addEventListener('keydown', function (e) {
      var keys = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols };
      if (!(e.key in keys)) return;
      var items = Array.prototype.filter.call(grid.querySelectorAll(sel), function (n) { return !n.hidden; });
      var i = items.indexOf(document.activeElement);
      if (i < 0) return;
      var j = i + keys[e.key];
      if (j < 0 || j >= items.length) return;
      e.preventDefault();
      items[j].focus();
    });
  }

  /* ── URL ──────────────────────────────────────────────────────────── */
  function syncUrl(push) {
    if (!window.history || !history.pushState) return;
    var q = new URLSearchParams(location.search);
    if (state.sido) q.set('sido', state.sido); else q.delete('sido');
    if (state.code) q.set('region', state.code); else q.delete('region');
    q.delete('r');
    var s = q.toString();
    var url = location.pathname + (s ? '?' + s : '') + location.hash;
    try {
      history[push ? 'pushState' : 'replaceState']({ rs: 1 }, '', url);
    } catch (e) { /* file:// 등에서 실패해도 선택은 그대로 동작 */ }
  }

  /* readUrl 은 render 를 직접 부르지 않고 상태만 채운 뒤 한 번 그립니다. */
  function readUrl(animate) {
    var q = new URLSearchParams(location.search);
    var sido = q.get('sido') || '';
    var code = q.get('region') || q.get('r') || '';
    if (code && BY[code]) sido = BY[code].province; else code = '';
    if (sido && SIDOS.indexOf(sido) < 0) sido = '';
    state = { sido: sido, code: code };
    render(!!animate);
  }

  boot();
})();
