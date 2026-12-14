/*!
 * heritage_models.js — 1209_PM_06 지방 문화재 모형 16곳 (통합본)
 *
 *   A. 누각·정자 4 · 서원·사찰 4 = 8곳 (내용 생성 방식: 이 파일이 지오메트리를 직접 계산)
 *      삼척 죽서루(51230) · 진주 촉석루(48170) · 남원 광한루원(52190) · 강릉 경포대(51150)
 *      안동 병산서원(47170) · 안동 도산서원(47170) · 부산 범어사(26410) · 부산 해동용궁사(26710)
 *      → window.HERITAGE / window.addHeritage / window.heritagePointHit
 *   B. 성문 5 · 성곽 3 = 8곳 (틀: 석축 육축·홍예·성벽·여장 + 한옥형 지붕)
 *      숭례문(11140) · 광화문(11110) · 팔달문(41115) · 풍남문(52111) · 남한산성 남문(41610)
 *      진주성(48170) · 공산성(44150) · 부소산성(44760)
 *      → window.HeritageModels / window.HERITAGE_CLEAR / window.HERITAGE_REPLACE
 *
 * 두 묶음은 서로 다른 팀이 만든 모듈을 한 파일로 합친 것이다. 각 묶음은 자기 클로저 안에서만
 * 이름을 쓰므로 전역 이름은 위에 적은 것만 공유한다(HERITAGE / HeritageModels / *_CLEAR / *_REPLACE).
 * 지붕은 두 묶음 모두 저장소의 한옥 지붕 생성기 vendor/hanok_roof.js 를 그대로 호출한다.
 *
 * 적재 순서: landmarks.js 다음, 블록·건물 모형보다 먼저. (landmarks.js 가 HERITAGE_CLEAR·HERITAGE_REPLACE 를
 * 읽고, 이 파일이 lmHit 체인에 판정을 덧붙이기 때문이다.)
 *
 * License: 코드·지오메트리 자체 제작. 외부 모델·사진·텍스처 0건.
 *          좌표·치수 근거 OSM ODbL 1.0 / 국가유산청 공개 자료.
 */

(function () {
  if (window.HERITAGE) return;
  'use strict';

  /* ── 색 (지도 낮 팔레트에 맞춘 밝은 값) ─────────────────────────────── */
  function srgb(h) {
    var r = ((h >> 16) & 255) / 255, g = ((h >> 8) & 255) / 255, b = (h & 255) / 255;
    function lin(v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return [lin(r), lin(g), lin(b)];
  }
  var C = {
    stone: srgb(0xcfc8b6), granite: srgb(0xbdb6a6), rock: srgb(0xa3a094),
    wood: srgb(0xa2533a), woodD: srgb(0x7c3a24), woodL: srgb(0xbb7d5c),
    deck: srgb(0xc9a36a), deckD: srgb(0xa9855a),
    wall: srgb(0xf1e9d8), paper: srgb(0xf6f1e6), door: srgb(0x8a5a3b),
    rail: srgb(0xa2533a), beam: srgb(0x833f29), bronze: srgb(0x8b6f47)
  };
  var LIGHT = (function () { var v = [-0.42, 0.78, 0.46], n = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / n, v[1] / n, v[2] / n]; })();

  /* ── 정점 버퍼(건물 몸체) ───────────────────────────────────────────── */
  function Buf() { this.p = []; this.n = []; this.c = []; this.tris = 0; }
  Buf.prototype.face = function (a, b, c, col) {
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    var d = Math.hypot(nx, ny, nz);
    if (d < 1e-9) return;
    nx /= d; ny /= d; nz /= d;
    var lit = 0.62 + 0.42 * Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
    if (ny < -0.3) lit *= 0.82;
    var cr = Math.pow(Math.min(1, col[0] * lit), 1 / 2.2),
      cg = Math.pow(Math.min(1, col[1] * lit), 1 / 2.2),
      cb = Math.pow(Math.min(1, col[2] * lit), 1 / 2.2);
    var P = this.p, N = this.n, K = this.c;
    P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    N.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    K.push(cr, cg, cb, cr, cg, cb, cr, cg, cb);
    this.tris++;
  };
  Buf.prototype.quad = function (a, b, c, d, col) { this.face(a, b, c, col); this.face(a, c, d, col); };
  /* 회전 사각기둥: (cx,cz) 중심, y0~y1, 폭 w(X)·깊이 d(Z), yaw(라디안) */
  Buf.prototype.box = function (cx, cz, w, d, y0, y1, yaw, col) {
    if (y1 - y0 < 0.02 || w <= 0 || d <= 0) return;
    var ca = Math.cos(yaw), sa = Math.sin(yaw);
    function P(px, pz, y) { return [cx + px * ca + pz * sa, y, cz - px * sa + pz * ca]; }
    var hw = w / 2, hd = d / 2;
    var b0 = P(-hw, -hd, y0), b1 = P(hw, -hd, y0), b2 = P(hw, hd, y0), b3 = P(-hw, hd, y0);
    var t0 = P(-hw, -hd, y1), t1 = P(hw, -hd, y1), t2 = P(hw, hd, y1), t3 = P(-hw, hd, y1);
    this.quad(b3, b2, t2, t3, col);
    this.quad(b1, b0, t0, t1, col);
    this.quad(b2, b1, t1, t2, col);
    this.quad(b0, b3, t3, t0, col);
    this.quad(t0, t1, t2, t3, col);
  };
  Buf.prototype.geometry = function (THREE) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.computeBoundingSphere();
    return g;
  };

  /* ── 지형 도우미 ─────────────────────────────────────────────────────── */
  function terr(x, z) {
    try { if (window.Terrain3D && Terrain3D.meshH) return Terrain3D.meshH(x, z) || 0; if (window.Terrain3D && Terrain3D.h) return Terrain3D.h(x, z) || 0; } catch (e) { }
    return 0;
  }
  function spanY(cx, cz, w, d, yaw) {
    var ca = Math.cos(yaw), sa = Math.sin(yaw), lo = 1e9, hi = -1e9;
    [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0], [0, -1], [0, 1], [1, 0], [-1, 0]].forEach(function (s) {
      var px = s[0] * w / 2, pz = s[1] * d / 2;
      var y = terr(cx + px * ca + pz * sa, cz - px * sa + pz * ca);
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    });
    return [lo, hi];
  }

  /* ── 한옥 건물 1동 ──────────────────────────────────────────────────
   * o = {x, z: 중심(지역 상대 m), w, d: 몸체 폭·깊이, yaw: 라디안(정면 방위),
   *      kind: 'pavilion'|'hall'|'gate'|'shrine', storey: 1|2,
   *      base: 기단 덧높이, lower: 누하층 높이(storey=2), wall: 벽체/상층 높이,
   *      bx, bz: 칸수, col: 기둥 굵이, roof: 'paljak'|'matbae', eave2: 겹처마, ov: 처마 }
   */
  function hanok(B, roofOut, o) {
    var ca = Math.cos(o.yaw), sa = Math.sin(o.yaw);
    function W2(px, pz) { return [o.x + px * ca + pz * sa, o.z - px * sa + pz * ca]; }
    var sp = spanY(o.x, o.z, o.w + 1.5, o.d + 1.5, o.yaw);
    var hmin = sp[0], hmax = sp[1];

    var baseTop = Math.max(hmax + 0.35, hmin + (o.base || 1.0));
    /* 석축 기단: 경사에 따라 2~4단으로 물러쌓기 (아래 단이 가장 넓다) */
    var drop = Math.min(7.0, (baseTop - hmin) + 1.2);
    var tiers = Math.max(2, Math.min(5, Math.round(drop / 1.6)));
    for (var ti = 0; ti < tiers; ti++) {
      var y1 = baseTop - drop * ti / tiers;
      var y0 = baseTop - drop * (ti + 1) / tiers;
      var grow = (tiers - 1 - ti) * 0.55;
      B.box(o.x, o.z, o.w + 0.9 + grow * 2, o.d + 0.9 + grow * 2, y0, y1, o.yaw,
        ti === tiers - 1 ? C.granite : C.granite);
    }
    B.box(o.x, o.z, o.w + 0.9, o.d + 0.9, baseTop - 0.22, baseTop, o.yaw, C.stone);

    /* 정면 계단 (좁게, 건물 중앙) */
    var steps = Math.max(2, Math.min(7, Math.round((baseTop - hmin) / 0.34)));
    for (var s = 0; s < steps; s++) {
      var yy = baseTop - (baseTop - hmin) * (s + 1) / steps;
      var q = W2(0, o.d / 2 + 1.1 + (steps - s) * 0.36);
      B.box(q[0], q[1], 2.6, 0.38, yy - 0.24, yy, o.yaw, C.stone);
    }

    var floorY = baseTop;
    var lowerH = o.storey === 2 ? (o.lower || 4.6) : 0;
    var upY = floorY + lowerH;
    var wallH = o.wall || 3.4;
    var topY = upY + wallH;
    var bx = o.bx || 4, bz = o.bz || 2, colSz = o.col || 0.5;

    /* 누하층 기둥 (2층 누각) — 기단과 마루 사이 */
    if (o.storey === 2) {
      for (var ix = 0; ix <= bx; ix++) for (var iz = 0; iz <= bz; iz++) {
        var px = -o.w / 2 + 0.5 + (o.w - 1.0) * ix / bx, pz2 = -o.d / 2 + 0.5 + (o.d - 1.0) * iz / bz;
        var q2 = W2(px, pz2);
        B.box(q2[0], q2[1], colSz, colSz, floorY, upY, o.yaw, C.woodD);
      }
    }

    /* 마루 */
    B.box(o.x, o.z, o.w + 0.9, o.d + 0.9, upY - 0.3, upY, o.yaw, C.deck);
    B.box(o.x, o.z, o.w + 1.0, o.d + 1.0, upY - 0.62, upY - 0.3, o.yaw, C.deckD);

    /* 벽체(강당·사당·문) */
    if (o.kind === 'hall' || o.kind === 'shrine') {
      B.box(o.x, o.z, o.w - 0.25, o.d - 0.25, upY, topY, o.yaw, C.wall);
      var qf = W2(0, o.d / 2 - 0.42);
      B.box(qf[0], qf[1], o.w - 1.8, 0.26, upY + wallH * 0.16, upY + wallH * 0.84, o.yaw, C.door);
      var qb = W2(0, -o.d / 2 + 0.42);
      B.box(qb[0], qb[1], o.w - 1.8, 0.26, upY + wallH * 0.22, upY + wallH * 0.8, o.yaw, C.paper);
    } else if (o.kind === 'gate') {
      var gw = o.w / 3;
      [-1, 1].forEach(function (sd) {
        var qq = W2(sd * gw, 0);
        B.box(qq[0], qq[1], gw, o.d - 0.3, upY, topY, o.yaw, C.wall);
      });
      var qc = W2(0, 0);
      B.box(qc[0], qc[1], gw * 0.98, 0.24, upY, topY - 0.25, o.yaw, C.door);
    }
    /* 기둥 */
    for (var ax = 0; ax <= bx; ax++) for (var az = 0; az <= bz; az++) {
      var ex = -o.w / 2 + o.w * ax / bx, ez = -o.d / 2 + o.d * az / bz;
      var q3 = W2(ex, ez);
      B.box(q3[0], q3[1], colSz, colSz, upY, topY, o.yaw, C.wood);
    }
    /* 창방 */
    B.box(o.x, o.z, o.w + 0.36, o.d + 0.36, topY - 0.44, topY, o.yaw, C.beam);

    /* 난간 (누각 마루 사방) — 계자난간: 기둥 + 위·아래 가로재 */
    if (o.kind === 'pavilion') {
      var rw = o.w + 0.7, rd = o.d + 0.7;
      function railLine(ax, az, bx, bz) {
        var len = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(len / 1.25));
        var ang = Math.atan2(bx - ax, bz - az);
        var mx = (ax + bx) / 2, mz = (az + bz) / 2;
        var q6 = W2(mx, mz);
        /* 가로재 2줄 */
        B.box(q6[0], q6[1], 0.12, len, upY + 1.02, upY + 1.14, o.yaw + ang, C.rail);
        B.box(q6[0], q6[1], 0.1, len, upY + 0.34, upY + 0.44, o.yaw + ang, C.rail);
        for (var i = 0; i <= n; i++) {
          var t = i / n, px = ax + (bx - ax) * t, pz = az + (bz - az) * t;
          var q7 = W2(px, pz);
          B.box(q7[0], q7[1], 0.13, 0.13, upY + 0.3, upY + 1.1, o.yaw, C.rail);
        }
      }
      var hw = rw / 2, hd = rd / 2;
      railLine(-hw, -hd, hw, -hd);
      railLine(hw, -hd, hw, hd);
      railLine(hw, hd, -hw, hd);
      railLine(-hw, hd, -hw, -hd);
    }

    /* 지붕 — 저장소 한옥 지붕 생성기 */
    function ring(w, d) {
      var r = [];
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (sg) {
        r.push(W2(sg[0] * w / 2, sg[1] * d / 2));
      });
      return r;
    }
    var ov = o.ov || 1.2;
    /* 처마 띠(서까래·부연 자리) — 겹처마는 이 띠를 두껍게 해서 표현한다 */
    B.box(o.x, o.z, o.w + 0.9, o.d + 0.9, topY - (o.eave2 ? 0.62 : 0.42), topY + 0.06, o.yaw, C.beam);
    roofOut.push({ ring: ring(o.w, o.d), baseY: topY, type: o.roof,
      opt: { overhang: ov * (o.eave2 ? 1.15 : 1.0), rise: Math.min(4.6, Math.max(2.4, (o.d || 8) * 0.29)) } });
    return { topY: topY, roofY: topY, hmin: hmin, hmax: hmax, baseTop: baseTop,
      baseBot: baseTop - drop, embed: +(hmin - (baseTop - drop)).toFixed(2) };
  }

  /* ── 8곳 ────────────────────────────────────────────────────────────────
   * parts: {x,z 오프셋(m, 동/남), w,d 치수, front 정면방위(0=남 90=동), ...}
   * OSM 외곽선에서 온 오프셋·치수를 그대로 쓴다.
   */
  var SITES = [
    /* 1. 삼척 죽서루 — 국보(2023-12-28 승격). 중층 정면 7·측면 3, 팔작 겹처마, 자연암반 위 */
    { id: 'jukseoru', code: '51230', name: '삼척 죽서루', lng: 129.16090, lat: 37.44119, r: 16,
      parts: [{ x: 0, z: 0, w: 25.2, d: 10.8, front: 270, kind: 'pavilion', storey: 2,
        lower: 4.2, wall: 3.3, bx: 7, bz: 3, col: 0.56, roof: 'paljak', eave2: true, ov: 1.5 }],
      extra: function (B, R, x, z) {
        for (var i = 0; i < 8; i++) {
          var a = i * 0.82, rr = 5.0 + (i % 3) * 1.7;
          var rx = x + Math.cos(a) * rr, rz = z + Math.sin(a) * rr * 0.55;
          var y = terr(rx, rz);
          B.box(rx, rz, 7.2 - (i % 2) * 1.8, 4.6 + (i % 3), y - 1.8, y + 0.35 + (i % 3) * 0.3, a, C.rock);
        }
      } },

    /* 2. 진주 촉석루 — 정면 5·측면 4, 팔작, 남강 벼랑 위 2층 높이 누각 */
    { id: 'chokseongnu', code: '48170', name: '진주 촉석루', lng: 128.08182, lat: 35.18944, r: 18,
      parts: [{ x: 1.2, z: 2.6, w: 27.8, d: 17.1, front: 14, kind: 'pavilion', storey: 2,
        lower: 5.0, wall: 3.5, bx: 5, bz: 4, col: 0.62, roof: 'paljak', eave2: true, ov: 1.7 }] },

    /* 3. 남원 광한루원 — 광한루(5·4 + 익루 3·2, 2층, 팔작) · 완월정 · 오작교 */
    { id: 'gwanghallu', code: '52190', name: '남원 광한루원', lng: 127.37953, lat: 35.40294, r: 22,
      parts: [
        { x: -119.2, z: -111.1, w: 28.6, d: 15.4, front: -7, kind: 'pavilion', storey: 2,
          lower: 4.6, wall: 3.4, bx: 5, bz: 4, col: 0.6, roof: 'paljak', eave2: true, ov: 1.8, main: 1 },
        { x: -100.4, z: -109.4, w: 10.2, d: 7.4, front: -7, kind: 'hall', storey: 1, base: 1.2,
          wall: 3.0, bx: 3, bz: 2, col: 0.48, roof: 'paljak', ov: 1.1 },
        { x: 5.4, z: 0.7, w: 12.6, d: 8.2, front: 177, kind: 'pavilion', storey: 1, base: 1.0,
          wall: 3.0, bx: 4, bz: 2, col: 0.46, roof: 'paljak', ov: 1.2 }
      ],
      extra: function (B, R, x, z) {
        /* 오작교 — 연지(남서쪽) 위 돌다리(연출값) */
        for (var k = 0; k < 9; k++) {
          var t = k / 8, px = x - 49 + (t - 0.5) * 30, pz = z - 44 - Math.sin(t * Math.PI) * 2.0;
          B.box(px, pz, 3.4, 4.0, terr(px, pz) - 1.0, terr(px, pz) + 1.15 + Math.sin(t * Math.PI) * 0.5, 0, C.stone);
        }
      } },

    /* 4. 강릉 경포대 — 보물(2019). 정면 5·측면 5 정방형 단층, 팔작 겹처마 */
    { id: 'gyeongpodae', code: '51150', name: '강릉 경포대', lng: 128.896423, lat: 37.794869, r: 12,
      parts: [{ x: -1.1, z: -13.4, w: 14.4, d: 14.4, front: 80, kind: 'pavilion', storey: 1,
        base: 1.5, wall: 4.0, bx: 5, bz: 5, col: 0.52, roof: 'paljak', eave2: true, ov: 1.5 }] },

    /* 5. 안동 병산서원 — 사적 제260호. 만대루(7·2 중층 팔작)·입교당(5·2 팔작)·존덕사(3·2 맞배)·동·서재(맞배)·삼문·복례문 */
    { id: 'byeongsan', code: '47170', name: '안동 병산서원', lng: 128.55269, lat: 36.54065, r: 30,
      parts: [
        { x: 34.0, z: 25.8, w: 22.8, d: 7.1, front: 28, kind: 'pavilion', storey: 2, lower: 3.2,
          wall: 3.1, bx: 7, bz: 2, col: 0.5, roof: 'paljak', ov: 1.3, main: 1 },
        { x: -0.7, z: 6.5, w: 13.4, d: 7.2, front: 27, kind: 'hall', storey: 1, base: 1.0,
          wall: 3.5, bx: 5, bz: 2, col: 0.5, roof: 'paljak', ov: 1.1 },
        { x: 20.6, z: 12.2, w: 10.4, d: 6.0, front: 297, kind: 'hall', storey: 1, base: 0.9,
          wall: 2.9, bx: 4, bz: 2, col: 0.42, roof: 'matbae', ov: 0.9 },
        { x: 14.7, z: 20.0, w: 9.6, d: 5.4, front: 90, kind: 'hall', storey: 1, base: 0.9,
          wall: 2.9, bx: 4, bz: 2, col: 0.42, roof: 'matbae', ov: 0.9 },
        { x: -43.3, z: -22.7, w: 8.6, d: 5.9, front: 0, kind: 'shrine', storey: 1, base: 1.2,
          wall: 3.0, bx: 3, bz: 2, col: 0.46, roof: 'matbae', ov: 1.0 },
        { x: -21.6, z: -11.2, w: 6.1, d: 3.4, front: 0, kind: 'gate', storey: 1, base: 0.9,
          wall: 2.9, bx: 3, bz: 1, col: 0.4, roof: 'matbae', ov: 0.8 },
        { x: -24.6, z: -19.7, w: 8.4, d: 4.3, front: 0, kind: 'hall', storey: 1, base: 0.8,
          wall: 2.7, bx: 3, bz: 1, col: 0.4, roof: 'matbae', ov: 0.8 },
        { x: -38.5, z: -11.1, w: 7.7, d: 4.3, front: 0, kind: 'hall', storey: 1, base: 0.8,
          wall: 2.7, bx: 3, bz: 1, col: 0.4, roof: 'matbae', ov: 0.8 },
        { x: 56.3, z: 37.8, w: 8.3, d: 4.2, front: 28, kind: 'gate', storey: 1, base: 0.9,
          wall: 3.0, bx: 3, bz: 1, col: 0.44, roof: 'matbae', ov: 0.9 }
      ] },

    /* 6. 안동 도산서원 — 사적 제170호. 전교당(4·2 팔작)·상덕사(3·2 팔작)·삼문(맞배)·동·서재(맞배)·장판각(맞배) */
    { id: 'dosan', code: '47170', name: '안동 도산서원', lng: 128.84356, lat: 36.72730, r: 26,
      parts: [
        { x: -7.2, z: -7.8, w: 12.2, d: 7.5, front: -4, kind: 'hall', storey: 1, base: 1.1,
          wall: 3.6, bx: 4, bz: 2, col: 0.5, roof: 'paljak', ov: 1.1, main: 1 },
        { x: 10.7, z: 1.1, w: 7.9, d: 4.9, front: 270, kind: 'hall', storey: 1, base: 0.9,
          wall: 2.8, bx: 4, bz: 2, col: 0.4, roof: 'matbae', ov: 0.9 },
        { x: -4.5, z: 1.2, w: 7.9, d: 5.2, front: 90, kind: 'hall', storey: 1, base: 0.9,
          wall: 2.8, bx: 4, bz: 2, col: 0.4, roof: 'matbae', ov: 0.9 },
        { x: -28.5, z: -31.0, w: 8.6, d: 4.3, front: 0, kind: 'shrine', storey: 1, base: 1.3,
          wall: 3.0, bx: 3, bz: 2, col: 0.46, roof: 'paljak', ov: 1.0 },
        { x: -10.7, z: -17.0, w: 7.6, d: 4.7, front: 0, kind: 'gate', storey: 1, base: 1.0,
          wall: 2.9, bx: 3, bz: 1, col: 0.42, roof: 'matbae', ov: 0.8 },
        { x: 9.5, z: -8.7, w: 9.1, d: 4.5, front: 0, kind: 'hall', storey: 1, base: 0.9,
          wall: 2.7, bx: 3, bz: 1, col: 0.4, roof: 'matbae', ov: 0.8 }
      ] },

    /* 7. 부산 범어사 — 보물 제434호 대웅전(3·3 다포 맞배 겹처마) + 보제루(누각 팔작) + 종루 */
    { id: 'beomeosa', code: '26410', name: '부산 범어사', lng: 129.06864, lat: 35.28398, r: 46,
      parts: [
        { x: -41.8, z: 3.0, w: 15.9, d: 15.3, front: 100, kind: 'hall', storey: 1, base: 1.8,
          wall: 5.0, bx: 3, bz: 3, col: 0.72, roof: 'matbae', eave2: true, ov: 1.9, main: 1 },
        { x: 22.9, z: 14.0, w: 29.2, d: 18.7, front: 259, kind: 'pavilion', storey: 2, lower: 3.4,
          wall: 3.2, bx: 7, bz: 3, col: 0.52, roof: 'paljak', ov: 1.4 },
        { x: -10.5, z: -10.7, w: 10.2, d: 8.6, front: 169, kind: 'pavilion', storey: 2, lower: 2.8,
          wall: 2.8, bx: 3, bz: 2, col: 0.44, roof: 'paljak', ov: 1.1 }
      ],
      extra: function (B, R, x, z) {
        for (var i = 0; i < 3; i++) {
          var sx = x - 28.0 + i * 1.7, sz = z + 3.0;
          B.box(sx, sz, 3.2, 12.0, terr(sx, sz) - 1.6, terr(sx, sz) + 1.0 - i * 0.3, 0, C.granite);
        }
      } },

    /* 8. 부산 기장 해동용궁사 — 대웅전(3·3 다포 겹처마 팔작) + 용궁단 · 석조여래좌상 감실 */
    { id: 'yonggungsa', code: '26710', name: '부산 해동용궁사', lng: 129.22307, lat: 35.18840, r: 16,
      parts: [
        { x: -3.4, z: -2.6, w: 14.4, d: 13.4, front: 90, kind: 'hall', storey: 1, base: 1.6,
          wall: 4.6, bx: 3, bz: 3, col: 0.64, roof: 'paljak', eave2: true, ov: 1.8, main: 1 },
        { x: -1.0, z: 15.0, w: 4.2, d: 4.2, front: 90, kind: 'shrine', storey: 1, base: 1.0,
          wall: 2.7, bx: 1, bz: 1, col: 0.34, roof: 'paljak', ov: 0.8 },
        { x: 12.0, z: 10.0, w: 5.0, d: 4.4, front: 90, kind: 'gate', storey: 1, base: 0.9,
          wall: 2.8, bx: 1, bz: 1, col: 0.34, roof: 'matbae', ov: 0.7 }
      ],
      extra: function (B, R, x, z) {
        for (var s = 0; s < 9; s++) {
          var px = x + 14 + s * 0.95, pz = z - 12;
          B.box(px, pz, 0.95, 6.0, terr(px, pz) - 0.7, terr(px, pz) + 0.45 + s * 0.26, 0, C.stone);
        }
      } }
  ];

  /* 범어사는 기존 블록 모형(전각·담장)이 더 알아보기 쉬워 새 모형을 쓰지 않는다 */
  SITES = SITES.filter(function (s) { return s.id !== 'beomeosa'; });
  window.HERITAGE = SITES;

  /* ── 숨김 판정용 외곽 사각형(모형 생성 전에도 쓸 수 있게 데이터에서 바로 계산) ── */
  SITES.forEach(function (s) {
    s.rects = s.parts.map(function (p) {
      return { x: p.x, z: p.z, w: p.w + 4.4, d: p.d + 4.4, yaw: p.front * Math.PI / 180 };
    });
  });
  function pointInRect(dx, dz, w, d, yaw) {
    var ca = Math.cos(-yaw), sa = Math.sin(-yaw);
    var u = dx * ca + dz * sa, v = -dx * sa + dz * ca;
    return Math.abs(u) <= w / 2 && Math.abs(v) <= d / 2;
  }
  /* (lng,lat) 점이 이 모형들의 외곽 사각형 안인가 — 상자 건물·블록 모형 숨김 판정 */
  window.heritagePointHit = function (lng, lat) {
    for (var i = 0; i < SITES.length; i++) {
      var s = SITES[i];
      var dx = (lng - s.lng) * 88800, dz = -(lat - s.lat) * 111000;
      if (Math.abs(dx) > s.r + 140 || Math.abs(dz) > s.r + 140) continue;
      /* 모형 자리 자체(중심 18m)에 서 있던 일반 블록·상자 건물은 숨긴다 */
      if (dx * dx + dz * dz < 18 * 18) return true;
      for (var k = 0; k < s.rects.length; k++) {
        var q = s.rects[k];
        if (pointInRect(dx - q.x, dz - q.z, q.w, q.d, q.yaw)) return true;
      }
    }
    return false;
  };

  /* 기존 lmHit 체인에 덧붙인다(기존 판정이 true면 그대로 true) */
  var baseLmHit = window.lmHit;
  window.lmHit = function (ring) {
    if (baseLmHit && baseLmHit(ring)) return true;
    /* ring 은 경위도 고리다(app.html poly() 규약). 중심점으로 사각형 판정 */
    var lon = 0, lat = 0, i;
    for (i = 0; i < ring.length; i++) { lon += ring[i][0]; lat += ring[i][1]; }
    return window.heritagePointHit(lon / ring.length, lat / ring.length);
  };

  window.addHeritage = function (base, clon, clat, xzf, add, alive) {
    if (!window.THREE || !window.HanokRoof) return 0;
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    var meshes = 0, tris = 0;
    var roofMat = window.HanokRoof.createMaterial(window.THREE, { fogColor: 0xdfe9ee, fogNear: 3500, fogFar: 9000,
      ribPeriod: 0.52, rowPeriod: 0.95 });
    for (var i = 0; i < SITES.length; i++) {
      var s = SITES[i];
      var p = xzf(s.lng, s.lat);
      /* 이 지역 문화재는 코드가 같으면 거리와 무관하게 세우고(안동처럼 넓은 시·군),
         다른 지역 문화재는 14km 안에 들어올 때만 함께 세운다. */
      var d0 = Math.hypot(p[0], p[1]);
      if (d0 > 30000) continue;
      if (d0 > 14000 && String(s.code) !== String(window.CODE || (location.pathname.match(/\/b\/(\d{5})\//) || [])[1] || '')) continue;
      var B = new Buf(), roofs = [];
      var seats = [];
      s._seat = seats;
      try {
        for (var k = 0; k < s.parts.length; k++) {
          var pt = s.parts[k];
          var info = hanok(B, roofs, {
            x: p[0] + pt.x, z: p[1] + pt.z, w: pt.w, d: pt.d, yaw: pt.front * Math.PI / 180,
            kind: pt.kind, storey: pt.storey || 1, base: pt.base, lower: pt.lower, wall: pt.wall,
            bx: pt.bx, bz: pt.bz, col: pt.col, roof: pt.roof, eave2: pt.eave2, ov: pt.ov
          });
          seats.push({ i: k, x: pt.x, z: pt.z, terrMin: +info.hmin.toFixed(2), terrMax: +info.hmax.toFixed(2),
            baseBot: +info.baseBot.toFixed(2), floor: +info.baseTop.toFixed(2), top: +info.topY.toFixed(2),
            embed: info.embed });
        }
        if (s.extra) s.extra(B, roofs, p[0], p[1]);
      } catch (e) { continue; }
      if (alive && !alive()) return meshes;
      if (B.p.length) {
        var g = B.geometry(window.THREE);
        var m = new window.THREE.Mesh(g, new window.THREE.MeshBasicMaterial({ vertexColors: true, side: window.THREE.DoubleSide }));
        m.name = 'heritage_' + s.id;
        m.userData.heritage = s.id;
        add(m); meshes++; tris += B.tris;
      }
      /* 지붕은 한 사이트의 것을 하나의 지오메트리로 합친다(그리기 호출 1회) */
      var rp = [], rn = [], rc = [], ru = [], ri = [], rbase = 0, rok = 0;
      for (var r = 0; r < roofs.length; r++) {
        var rd = roofs[r], opt = { type: rd.type, baseY: rd.baseY };
        for (var kk in rd.opt) if (rd.opt.hasOwnProperty(kk)) opt[kk] = rd.opt[kk];
        var data = window.HanokRoof.buildRoof(rd.ring, opt);
        if (!data || !data.ok) continue;
        for (var q1 = 0; q1 < data.positions.length; q1++) rp.push(data.positions[q1]);
        for (var q2 = 0; q2 < data.normals.length; q2++) rn.push(data.normals[q2]);
        for (var q3 = 0; q3 < data.colors.length; q3++) rc.push(data.colors[q3]);
        for (var q4 = 0; q4 < data.tileUv.length; q4++) ru.push(data.tileUv[q4]);
        for (var q5 = 0; q5 < data.indices.length; q5++) ri.push(data.indices[q5] + rbase);
        rbase += data.positions.length / 3;
        tris += data.stats.tris; rok++;
      }
      if (rok) {
        var rg = new window.THREE.BufferGeometry();
        rg.setAttribute('position', new window.THREE.BufferAttribute(new Float32Array(rp), 3));
        rg.setAttribute('normal', new window.THREE.BufferAttribute(new Float32Array(rn), 3));
        rg.setAttribute('color', new window.THREE.BufferAttribute(new Float32Array(rc), 3));
        rg.setAttribute('tileUv', new window.THREE.BufferAttribute(new Float32Array(ru), 2));
        rg.setIndex(ri);
        rg.computeBoundingSphere();
        var rm = new window.THREE.Mesh(rg, roofMat);
        rm.name = 'heritage_roof_' + s.id;
        rm.userData.heritage = s.id;
        add(rm); meshes++;
      }
    }
    var t1 = (window.performance && performance.now) ? performance.now() : Date.now();
    window.__heritageSeat = SITES.map(function (s) {
      return { id: s.id, seat: s._seat || [] };
    });
    window.__heritageMs = +(t1 - t0).toFixed(1);
    window.__heritageMeshes = meshes;
    window.__heritageTris = tris;
    return meshes;
  };
})();

/* ===========================================================================
 * B. 성문·성곽 구간 모형 8곳 — 위 A 묶음과 독립된 클로저(전역 이름만 공유)
 * ========================================================================= */
/*!
 * heritage_models.js — 1209_PM_06 성문·성곽 구간 저폴리 모형 8곳
 *   틀(석축 육축·홍예·성벽·여장) + 한옥형 지붕(팔작·맞배, 기록에 따라 우진각).
 *
 * 대상(배정 8곳):
 *   성문 5: 숭례문(11140) · 광화문(11110) · 팔달문(41115) · 풍남문(52111) · 남한산성 남문(41610)
 *   성곽 3: 진주성(48170) · 공산성(44150) · 부소산성(44760)
 *
 * 원칙
 *   - 외부 에셋·텍스처·사진·모델 파일 0건. 지오메트리는 전부 코드로 계산한다.
 *     지붕은 같은 저장소의 `vendor/hanok_roof.js`(1205_PM_06) 생성기를 그대로 쓴다.
 *   - 치수·형식은 국가유산청·한국민족문화대백과 등 공개 기록을 따르고, 근거가 없는 값은
 *     추정으로 표시한다(PR 문서 표).
 *   - 성곽 3곳의 선형은 OpenStreetMap `historic=citywalls` / `barrier=wall` 실측 way (ODbL 1.0).
 *   - 좌표계: 페이지의 투영 함수(PC `toXZ`, 휴대폰 `xz`)와 지형 높이 함수를 주입받는다.
 *     x=동쪽(m), z=남쪽(m), y=위(m). 모형은 지형 높이에 맞춰 앉고, 경사면에서는 바닥을
 *     지형 아래로 조금 파묻어 뜨지 않게 한다.
 *   - 걷기 충돌: `WalkMode.addObstacles()` 에 육축·옹성·성벽 발자국을 넘긴다.
 *
 * License: MIT (1209_PM_06). 지도 데이터 © OpenStreetMap contributors (ODbL 1.0).
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HeritageModels = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var VERSION = '1.0.1';

  var TUNNEL = [0.42, 0.40, 0.37];      /* 홍예 통로 안쪽(어둡게 해 깊이를 읽게) */
  var C = {
    stone: [0.665, 0.645, 0.590], stoneDark: [0.610, 0.590, 0.540], stoneLight: [0.745, 0.725, 0.675],
    brick: [0.70, 0.50, 0.41], earth: [0.52, 0.45, 0.33], grass: [0.44, 0.54, 0.30],
    wood: [0.55, 0.34, 0.24], woodDark: [0.40, 0.25, 0.18], woodLight: [0.66, 0.46, 0.32],
    wallCream: [0.90, 0.86, 0.77], green: [0.30, 0.45, 0.36]
  };
  var SUN = (function () { var v = [-0.55, 0.62, 0.56], L = Math.hypot(v[0], v[1], v[2]); return [v[0] / L, v[1] / L, v[2] / L]; })();

  /* ── 배정 8곳 ───────────────────────────────────────────────────────────
   * bearing: 문이 바라보는 방위(도, 0=북, 90=동). 공개 기록·기존 모형 값.
   * src:'record' = 공개 기록 치수, 'est' = 기록 없음(추정). */
  var SITES = [
    { code: '11140', id: 'sungnyemun', name: '숭례문', kind: 'gate',
      lon: 126.97536, lat: 37.55999, bearing: 192,
      base: { W: 26.0, D: 12.0, H: 8.0 },            /* 통후 12m 기록, 육축 6.7m(현 지반) */
      arches: [{ u0: -2.7, u1: 2.7, h: 6.9 }],        /* 홍예 높이 약 7m 기록 */
      pav: { bays: [5, 2], bayW: 4.3, bayD: 3.9, h1: 3.9, h2: 3.5, floors: 2 },
      roof: 'paljak', parapet: true, annex: 2, clearR: 46, src: 'record' },

    { code: '11110', id: 'gwanghwamun', name: '광화문', kind: 'gate',
      lon: 126.97689, lat: 37.57599, bearing: 181.5,
      base: { W: 30.0, D: 14.0, H: 7.0 },             /* 육축 약 7m, 총 19m 기록 */
      arches: [{ u0: -6.8, u1: -2.2, h: 4.85 }, { u0: -2.75, u1: 2.75, h: 5.3 }, { u0: 2.2, u1: 6.8, h: 4.85 }],
      pav: { bays: [3, 2], bayW: 7.6, bayD: 3.6, h1: 4.1, h2: 3.7, floors: 2 },
      roof: 'ujingak', parapet: true, annex: 0, clearR: 52, src: 'record' },

    { code: '41115', id: 'paldalmun', name: '팔달문', kind: 'gate',
      lon: 127.01676, lat: 37.27763, bearing: 179.1,
      base: { W: 26.0, D: 12.0, H: 7.6 },             /* 육축 높이는 추정 */
      arches: [{ u0: -2.6, u1: 2.6, h: 6.8 }],
      pav: { bays: [5, 2], bayW: 4.3, bayD: 3.9, h1: 4.0, h2: 3.6, floors: 2 },
      roof: 'ujingak', parapet: true, annex: 0, ongseong: { r: 10.5, h: 5.0, gate: true }, clearR: 52, src: 'record' },

    { code: '52111', id: 'pungnammun', name: '풍남문', kind: 'gate',
      lon: 127.14758, lat: 35.81344, bearing: 160.5,
      base: { W: 18.0, D: 10.0, H: 6.2 },
      arches: [{ u0: -2.1, u1: 2.1, h: 5.6 }],
      pav: { bays: [3, 3], bayW: 4.3, bayD: 2.9, h1: 3.7, h2: 3.2, floors: 2, topBays: [3, 1] },
      roof: 'paljak', parapet: true, brickParapet: true, annex: 2, ongseong: { r: 7.5, h: 4.3, gate: true }, clearR: 40, src: 'record' },

    { code: '41610', id: 'namhansanseong-nammun', name: '남한산성 남문', kind: 'gate',
      lon: 127.18116, lat: 37.47331, bearing: 243,
      base: { W: 20.0, D: 8.6, H: 6.4 },              /* 홍예 4.75×3.35m, 통후 8.6m 기록 */
      arches: [{ u0: -1.7, u1: 1.7, h: 4.75 }],
      pav: { bays: [3, 3], bayW: 4.1, bayD: 2.8, h1: 3.5, h2: 3.1, floors: 2 },
      roof: 'paljak', parapet: true, annex: 0, flank: { len: 26, h: 5.2 }, clearR: 44, src: 'record' },

    { code: '48170', id: 'jinjuseong', name: '진주성', kind: 'wall',
      lon: 128.07923, lat: 35.18928, bearing: 90,
      wall: { H: 6.2, baseW: 4.6, topW: 2.8, parapet: true, maxLen: 1700, clearR: 60 },
      gate: { id: 'gongbungmun', name: '공북문', lon: 128.080132, lat: 35.19026, bearing: 0,
              base: { W: 12.0, D: 8.0, H: 5.3 }, arches: [{ u0: -2.3, u1: 2.3, h: 4.6 }],
              pav: { bays: [3, 2], bayW: 3.1, bayD: 3.0, h1: 3.3, h2: 2.9, floors: 2 },
              roof: 'paljak', parapet: true, annex: 0 },
      src: 'record' },

    { code: '44150', id: 'gongsanseong', name: '공산성', kind: 'wall',
      lon: 127.12688, lat: 36.46280, bearing: 0,
      wall: { H: 4.6, baseW: 3.6, topW: 2.4, parapet: true, maxLen: 2400, clearR: 60 },
      gate: { id: 'gongbungnu', name: '공북루', lon: 127.12666, lat: 36.464677, bearing: 0,
              base: { W: 17.5, D: 9.0, H: 4.2 }, arches: [{ u0: -2.3, u1: 2.3, h: 3.6 }],
              pav: { bays: [5, 2], bayW: 3.4, bayD: 3.4, h1: 3.4, h2: 3.0, floors: 2 },
              roof: 'paljak', parapet: false, annex: 0 },
      src: 'record' },

    { code: '44760', id: 'busosanseong', name: '부소산성', kind: 'wall',
      lon: 126.91716, lat: 36.28882, bearing: 0,
      /* OSM 에 이 산성 성벽이 매핑되어 있지 않아, 배정 좌표의 등고선을 따라 140m 대표 구간을 세운다 */
      wall: { H: 3.6, baseW: 5.2, topW: 3.2, parapet: false, earth: true, segment: 150, dir: 70, bury: 9, lift: 6, clearR: 70 },
      src: 'record' }
  ];

  /* ══════════════════════════════════════════════════════════════════════════
   * 1213_PM_03 — 수원화성 후속: 문루 4종(장안문·화서문·화홍문·방화수류정) + 성곽 링
   *
   *  ★ 좌표 설정부 ★
   *   1213_PO_01(2026-12-13 도착 · AI_idea#713 Draft, OSM 7자리 일치 3곳 + 포털 보물1709) 좌표를
   *   아래 SUWON.sites[] 에 반영했다. 이후 확정 좌표가 또 오면
   *   lon · lat 두 값만 바꾼다. 나머지는 그 좌표에서 다시 계산된다.
   *     · 문 모형(육축·홍예·옹성·적대·문루·지붕)은 그 문 좌표를 원점으로 다시 선다.
   *     · 성곽 링(SUWON.ring)은 ringRef(링을 만들 때 쓴 문 좌표)와의 차이만큼
   *       snapR(60m) 안에서 가중 이동하고, 링 끝은 항상 새 문 좌표에서 계산한
   *       연결점으로 이어진다 → 좌표를 옮겨도 성벽이 문에서 떨어지지 않는다.
   *     · 나무·옛 블록 상자 회피(HERITAGE_CLEAR·_XY)와 걷기 충돌도 새 좌표를 쓴다.
   *   좌표가 50m 넘게 바뀌면 tools/build_suwon_hwaseong_ring.py 로 링을 다시 만든다.
   *
   *  치수·형식 근거(공개 기록 — 국가유산청·한국민족문화대백과·수원화성관광)
   *   장안문  북문. 정면 5칸·측면 2칸 중층 문루, 우진각지붕(다포). 육축 위 홍예 1개,
   *           벽돌 반월 옹성 + 문에서 53보(≈62m) 좌우 적대, 옹성 위 오성지.
   *   화서문  보물 제403호. 정면 3칸·측면 2칸 단층 문루, 팔작 겹처마(이익공).
   *           육축이 장안문·팔달문보다 작고, 반월형 전돌 옹성은 한쪽이 트여 있다.
   *   화홍문  북수문. 7개 석조 홍예(가운데가 넓다) 위에 돌다리 + 전돌 첩(낮은 성벽).
   *           북측에 정면 3칸·측면 2칸 겹처마 팔작 누각(아래층 기둥 + 마루 위 누각 = 2층).
   *   방화수류정 보물 제1709호. ㄱ자형 평면에 북측·동측을 凸으로 돌출, 2층.
   *           팔작지붕을 ㄱ자로 꺾고 툇칸마다 작은 지붕을 덧붙였으며 용마루에 3마디
   *           절병통. 하층은 돌 + 전돌벽에 총안. 용연(연못) 남측 용두 바위 위.
   *   창룡문  동문. 기록상 화서문과 거의 같은 구조(단층 팔작)라 같은 틀로 세운다.
   *   성곽    둘레 5,744m·높이 4.9~6.2m(사적). 선형은 OSM barrier=city_wall 5구간
   *           (ODbL 1.0, 229점) 실측. 문 앞에서 끊긴 구간은 문 모형이 잇는다.
   *
   *  License: 코드·지오메트리 자체 제작(외부 모델·사진·텍스처 0건).
   *           성곽 선형 © OpenStreetMap contributors (ODbL 1.0).
   * ══════════════════════════════════════════════════════════════════════════ */
  var SUWON = {
    code: '41115', id: 'suwon-hwaseong', name: '수원화성',
    /* ★ 좌표 설정부 — 확정 좌표가 오면 이 표의 lon·lat 만 교체한다 ★ */
    sites: [
      { id: 'janganmun', name: '장안문', lon: 127.0142186, lat: 37.2888318, bearing: 0, design: 'jangan', clearR: 52, ring: true },
      { id: 'hwaseomun', name: '화서문', lon: 127.0096699, lat: 37.2856096, bearing: 270, design: 'hwaseo', clearR: 46, ring: true },
      { id: 'hwahongmun', name: '화홍문', lon: 127.0176036, lat: 37.2875264, bearing: 0, design: 'hwahong', clearR: 44, ring: true },
      { id: 'banghwasuryujeong', name: '방화수류정', lon: 127.018119, lat: 37.287563, bearing: 0, design: 'banghwa', clearR: 55, ring: true, span: 12 },
      { id: 'changryongmun', name: '창룡문', lon: 127.025105, lat: 37.287789, bearing: 90, design: 'hwaseo', clearR: 46, ring: true }
    ],
    /* 링을 만들 때 쓴 문 좌표 — 확정 좌표와의 차이만큼 링 점을 함께 민다 */
    ringRef: {
      janganmun: [127.014154, 37.288898], hwaseomun: [127.009669, 37.285582],
      hwahongmun: [127.017604, 37.287526], changryongmun: [127.025105, 37.287789],
      paldalmun: [127.016761, 37.277600]
    },
    snapR: 60,
    ringStyle: { id: 'hwaseong', H: 5.6, baseW: 6.2, topW: 3.8, parapet: true, step: 5.0, bury: 1.8, capEnds: true },
    /* OSM barrier=city_wall 5구간(ODbL 1.0). 문 앞에서 끊긴 실측 선형 그대로 둔다. */
    ring: [
      [
        [127.01398,37.28902],[127.01392,37.28891],[127.01396,37.28877],[127.01368,37.28862],[127.01354,37.28860],[127.01348,37.28866],
        [127.01342,37.28864],[127.01347,37.28855],[127.01334,37.28826],[127.01316,37.28809],[127.01283,37.28758],[127.01263,37.28740],
        [127.01233,37.28720],[127.01226,37.28725],[127.01221,37.28722],[127.01227,37.28716],[127.01219,37.28709],[127.01176,37.28687],
        [127.01143,37.28663],[127.01103,37.28641],[127.01087,37.28634],[127.01084,37.28639],[127.01076,37.28636],[127.01079,37.28631],
        [127.01049,37.28620],[127.00972,37.28585],[127.00960,37.28581],[127.00957,37.28587],[127.00950,37.28584],[127.00953,37.28578],
        [127.00956,37.28579],[127.00962,37.28567],[127.00954,37.28567],[127.00946,37.28562],[127.00945,37.28554],[127.00951,37.28550]
      ],
      [
        [127.00962,37.28552],[127.00958,37.28538],[127.00932,37.28523],[127.00878,37.28456],[127.00859,37.28442],[127.00840,37.28435],
        [127.00836,37.28438],[127.00824,37.28432],[127.00837,37.28418],[127.00825,37.28379],[127.00819,37.28379],[127.00818,37.28375],
        [127.00827,37.28372],[127.00860,37.28324],[127.00877,37.28269],[127.00886,37.28254],[127.00875,37.28251],[127.00878,37.28246],
        [127.00888,37.28249],[127.00925,37.28199],[127.00963,37.28160],[127.00957,37.28158],[127.00961,37.28154],[127.00966,37.28157],
        [127.00972,37.28150],[127.00987,37.28120],[127.00995,37.28095],[127.00989,37.28075],[127.01021,37.28051],[127.01023,37.28032],
        [127.01019,37.28032],[127.01004,37.27942],[127.00995,37.27901],[127.00985,37.27896],[127.00986,37.27891],[127.00995,37.27893],
        [127.01023,37.27848],[127.01048,37.27795],[127.01061,37.27782],[127.01089,37.27763],[127.01086,37.27759],[127.01090,37.27758],
        [127.01094,37.27762],[127.01148,37.27743],[127.01166,37.27728],[127.01172,37.27715],[127.01177,37.27712],[127.01199,37.27672],
        [127.01228,37.27591],[127.01226,37.27560],[127.01222,37.27548],[127.01219,37.27549],[127.01218,37.27536],[127.01215,37.27536],
        [127.01215,37.27532],[127.01237,37.27531],[127.01237,37.27535],[127.01233,37.27535],[127.01234,37.27548],[127.01231,37.27548],
        [127.01234,37.27590],[127.01216,37.27653],[127.01190,37.27709],[127.01226,37.27717],[127.01311,37.27727],[127.01314,37.27718],
        [127.01321,37.27719],[127.01318,37.27728],[127.01337,37.27733],[127.01435,37.27739],[127.01435,37.27733],[127.01442,37.27733],
        [127.01441,37.27740],[127.01504,37.27741],[127.01539,37.27745]
      ],
      [
        [127.01842,37.27815],[127.01848,37.27820],[127.01860,37.27824],[127.01861,37.27831],[127.01895,37.27832],[127.01896,37.27829],
        [127.01948,37.27836],[127.01961,37.27835],[127.02005,37.27880],[127.02012,37.27886],[127.02019,37.27883],[127.02023,37.27889],
        [127.02016,37.27891],[127.02029,37.27997],[127.02042,37.28025],[127.02053,37.28022],[127.02056,37.28027],[127.02045,37.28030],
        [127.02084,37.28098],[127.02111,37.28135],[127.02115,37.28132],[127.02125,37.28145],[127.02121,37.28147],[127.02125,37.28156],
        [127.02209,37.28250],[127.02216,37.28246],[127.02219,37.28250],[127.02212,37.28254],[127.02269,37.28320],[127.02299,37.28353],
        [127.02308,37.28348],[127.02312,37.28353],[127.02303,37.28358],[127.02382,37.28441],[127.02392,37.28458],[127.02398,37.28455],
        [127.02401,37.28459],[127.02394,37.28461],[127.02402,37.28507],[127.02396,37.28546],[127.02419,37.28565],[127.02433,37.28587],
        [127.02443,37.28583],[127.02446,37.28588],[127.02436,37.28592],[127.02459,37.28627],[127.02490,37.28700],[127.02504,37.28745],
        [127.02522,37.28754],[127.02515,37.28765],[127.02517,37.28771]
      ],
      [
        [127.02517,37.28786],[127.02517,37.28792],[127.02523,37.28792],[127.02526,37.28805],[127.02526,37.28822],[127.02512,37.28888],
        [127.02517,37.28891],[127.02512,37.28897],[127.02509,37.28892],[127.02458,37.28919],[127.02446,37.28934],[127.02422,37.28935],
        [127.02383,37.28910],[127.02362,37.28907],[127.02353,37.28890],[127.02312,37.28859],[127.02280,37.28854],[127.02272,37.28847],
        [127.02241,37.28800],[127.02191,37.28766],[127.02135,37.28743],[127.02135,37.28737],[127.02129,37.28735],[127.02124,37.28741],
        [127.02042,37.28713],[127.02021,37.28717],[127.01978,37.28732],[127.01954,37.28734],[127.01954,37.28739],[127.01946,37.28739],
        [127.01946,37.28734],[127.01920,37.28726],[127.01901,37.28710],[127.01880,37.28707],[127.01861,37.28713],[127.01847,37.28724],
        [127.01823,37.28751],[127.01810,37.28761],[127.01804,37.28759],[127.01797,37.28762],[127.01778,37.28763],[127.01779,37.28757],
        [127.01769,37.28756]
      ],
      [
        [127.01753,37.28756],[127.01744,37.28756],[127.01742,37.28764],[127.01727,37.28765],[127.01720,37.28770],[127.01707,37.28801],
        [127.01697,37.28813],[127.01642,37.28852],[127.01648,37.28858],[127.01643,37.28862],[127.01637,37.28856],[127.01498,37.28909],
        [127.01488,37.28916],[127.01487,37.28921],[127.01492,37.28926],[127.01488,37.28930],[127.01481,37.28926],[127.01475,37.28933],
        [127.01469,37.28930],[127.01476,37.28921],[127.01468,37.28913],[127.01436,37.28898],[127.01422,37.28908],[127.01409,37.28907]
      ]
    ]
  };

  /* 문루 4종 + 창룡문의 틀 — 위 머리말의 공개 기록 치수를 따른다 */
  function suwonSite(c) {
    var o;
    if (c.design === 'jangan') o = {
      kind: 'gate',
      base: { W: 26.0, D: 13.0, H: 7.4 },
      arches: [{ u0: -2.9, u1: 2.9, h: 6.8 }],
      pav: { bays: [5, 2], bayW: 4.4, bayD: 4.0, h1: 3.9, h2: 3.4, floors: 2 },
      roof: 'ujingak', parapet: true, brickParapet: true,
      ongseong: { r: 11.0, h: 5.2, gate: true, oseongji: true },
      bastions: [{ u: -62, v: 1.2 }, { u: 62, v: 1.2 }]
    };
    else if (c.design === 'hwaseo') o = {
      kind: 'gate',
      base: { W: 20.0, D: 10.5, H: 6.0 },
      arches: [{ u0: -2.3, u1: 2.3, h: 5.5 }],
      pav: { bays: [3, 2], bayW: 3.7, bayD: 3.8, h1: 4.1, floors: 1 },
      roof: 'paljak', eave2: true, parapet: true, brickParapet: true,
      ongseong: { r: 8.6, h: 3.9, open: [18, 74] }
    };
    else if (c.design === 'hwahong') o = {
      kind: 'gate', waterGate: true,
      base: { W: 24.6, D: 9.0, H: 3.3 },
      /* 홍예 7개 — 가운데 한 칸이 넓고(기록) 나머지는 너비 2.6m·높이 2.5m */
      arches: (function () {
        var a = [], u = -12.3, w = [2.6, 2.6, 2.6, 3.2, 2.6, 2.6, 2.6];
        for (var i = 0; i < 7; i++) { u += 0.72; a.push({ u0: u, u1: u + w[i], h: w[i] * 0.72 + 0.62 }); u += w[i]; }
        return a;
      })(),
      openBottom: true, noStairs: true,
      pav: { bays: [3, 2], bayW: 3.5, bayD: 3.3, h1: 3.4, h2: 2.9, floors: 2 },
      pavOffset: [0, 2.2],
      roof: 'paljak', eave2: true, parapet: true, brickParapet: true
    };
    else o = { kind: 'pavilion' };
    o.code = SUWON.code; o.id = c.id; o.name = c.name; o.lon = c.lon; o.lat = c.lat;
    o.bearing = c.bearing; o.clearR = c.clearR; o.onRing = !!c.ring; o.src = 'record';
    return o;
  }
  SUWON.built = SUWON.sites.map(suwonSite);
  SUWON.built.forEach(function (s) { SITES.push(s); });

  /* 성문 자리의 옛 상자·블록 모형을 숨기기 위한 목록(landmarks.js·blocks3d.js 가 읽는다) */
  root.HERITAGE_CLEAR = SITES.filter(function (s) { return (s.kind === 'gate' || s.kind === 'pavilion') && s.clearR; })
    .map(function (s) { return { code: s.code, id: s.id, lng: s.lon, lat: s.lat, r: s.clearR }; });
  /* 성문 모형으로 대체하는 기존 랜드마크 glb */
  root.HERITAGE_REPLACE = (function () {
    var ids = [];
    SITES.forEach(function (s) {
      if (s.kind !== 'gate') return;
      var l = (root.LANDMARKS || []).filter(function (x) { return Math.abs(x.lng - s.lon) < 0.0004 && Math.abs(x.lat - s.lat) < 0.0004; })[0];
      if (l) ids.push(l.id);
    });
    return ids;
  })();

  function siteByCode(code) {
    code = String(code || '');
    for (var i = 0; i < SITES.length; i++) if (SITES[i].code === code) return SITES[i];
    return null;
  }

  var D2R = Math.PI / 180;
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function mixc(a, b, t) { return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; }

  function makeFrame(X0, Z0, bearing) {
    var t = bearing * D2R, c = Math.cos(t), s = Math.sin(t);
    return function (u, v) { return [X0 + u * c + v * s, Z0 + u * s - v * c]; };
  }

  /* 면 법선 음영을 정점 색으로 굽는 수집기(기존 랜드마크 glb 와 같은 방식) */
  function Mesh() { this.p = []; this.c = []; this.n = 0; }
  Mesh.prototype.tri = function (a, b, c, col, shade) {
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    var L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    var lit = 0.80 + 0.30 * Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]);
    if (shade !== undefined) lit *= shade;
    var r = Math.min(1, col[0] * lit), g = Math.min(1, col[1] * lit), bl = Math.min(1, col[2] * lit);
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.c.push(r, g, bl, r, g, bl, r, g, bl);
    this.n += 3;
  };
  Mesh.prototype.quad = function (a, b, c, d, col, shade) {
    this.tri(a, b, c, col, shade); this.tri(a, c, d, col, shade);
  };
  Mesh.prototype.box = function (F, u0, u1, v0, v1, y0, y1, col) {
    if (u1 - u0 < 0.01 || v1 - v0 < 0.01 || y1 - y0 < 0.01) return;
    var p000 = F(u0, v0), p100 = F(u1, v0), p110 = F(u1, v1), p010 = F(u0, v1);
    var A = [p000[0], y0, p000[1]], B = [p100[0], y0, p100[1]], Cc = [p110[0], y0, p110[1]], D = [p010[0], y0, p010[1]];
    var A2 = [p000[0], y1, p000[1]], B2 = [p100[0], y1, p100[1]], C2 = [p110[0], y1, p110[1]], D2 = [p010[0], y1, p010[1]];
    this.quad(A2, B2, C2, D2, col);
    this.quad(A, D, Cc, B, col, 0.72);
    this.quad(A, B, B2, A2, col);
    this.quad(B, Cc, C2, B2, col);
    this.quad(Cc, D, D2, C2, col);
    this.quad(D, A, A2, D2, col);
  };
  Mesh.prototype.geometry = function (THREE) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.computeVertexNormals();
    return g;
  };

  function stoneBand(y, H, o) {
    var k = Math.floor((y / Math.max(0.6, H)) * 7 + 0.0001);
    return (k % 2) ? ((o && o.stoneDark) || C.stoneDark) : ((o && o.stone) || C.stone);
  }

  /* ── 육축(석축 기단 + 홍예) ──────────────────────────────────────────── */
  function buildBase(M, F, o) {
    var W = o.W, D = o.D, H = o.H;
    var arches = (o.arches || []).slice().sort(function (a, b) { return a.u0 - b.u0; })
      .map(function (a) { return { u0: a.u0, u1: a.u1, h: a.h, r: (a.u1 - a.u0) / 2 }; });
    /* 좌우 기둥부 */
    var segs = [], u = -W / 2;
    arches.forEach(function (a) { if (a.u0 > u) segs.push([u, a.u0]); u = a.u1; });
    segs.push([u, W / 2]);
    var batter = Math.min(1.1, 0.045 * H);          /* 위로 갈수록 안으로 (물매) */
    segs.forEach(function (s) {
      if (s[1] - s[0] < 0.05) return;
      var steps = 6;
      for (var i = 0; i < steps; i++) {
        var y0 = H * i / steps, y1 = H * (i + 1) / steps;
        var k0 = batter * (i / steps), k1 = batter * ((i + 1) / steps);
        var u0 = s[0] + (s[0] > 0 ? k0 : -k0 * 0.2), u1 = s[1] - (s[1] < 0 ? k0 : k0 * 0.2);
        if (u1 - u0 < 0.2) { u0 = s[0]; u1 = s[1]; }
        M.box(F, u0, u1, -D / 2 + k0, D / 2 - k0, y0, y1, stoneBand(y0, H));
      }
    });
    /* 홍예: 위쪽 벽은 홍예 고리 바깥(ro)에서 시작하고, 고리는 ri~ro 띠로 매끄럽게 채운다 */
    arches.forEach(function (a) {
      var spring = a.h - a.r, top = H, uc = (a.u0 + a.u1) / 2;
      var ri = a.r, ro = a.r + 0.75;
      var strips = Math.max(10, Math.round((a.u1 - a.u0) / 0.3));
      for (var st = 0; st < strips; st++) {
        var x0 = a.u0 + (a.u1 - a.u0) * st / strips, x1 = a.u0 + (a.u1 - a.u0) * (st + 1) / strips;
        var xm = (x0 + x1) / 2;
        var dyOut = Math.sqrt(Math.max(0, ro * ro - (xm - uc) * (xm - uc)));
        var yBase = Math.max(spring, spring + dyOut);
        if (top - yBase < 0.05) continue;
        var steps2 = 4;
        for (var i = 0; i < steps2; i++) {
          var y0 = yBase + (top - yBase) * i / steps2, y1 = yBase + (top - yBase) * (i + 1) / steps2;
          M.box(F, x0, x1, -D / 2, D / 2, y0, y1, stoneBand(y0, H));
        }
      }
      /* 앞뒤 면의 홍예 고리(ri~ro 띠) */
      var N = 18, yc = spring;
      for (var face = 0; face < 2; face++) {
        var vv = (face ? D / 2 : -D / 2);
        for (var k = 0; k < N; k++) {
          var a0 = Math.PI * k / N, a1 = Math.PI * (k + 1) / N;
          var p1 = [uc - ri * Math.cos(a0), yc + ri * Math.sin(a0)];
          var p2 = [uc - ri * Math.cos(a1), yc + ri * Math.sin(a1)];
          var p3 = [uc - ro * Math.cos(a1), yc + ro * Math.sin(a1)];
          var p4 = [uc - ro * Math.cos(a0), yc + ro * Math.sin(a0)];
          var q1 = F(p1[0], vv), q2 = F(p2[0], vv), q3 = F(p3[0], vv), q4 = F(p4[0], vv);
          M.quad([q1[0], p1[1], q1[1]], [q2[0], p2[1], q2[1]], [q3[0], p3[1], q3[1]], [q4[0], p4[1], q4[1]],
                 (k % 2) ? C.stoneLight : C.stone);
        }
      }
      /* 통로 천장(soffit)과 안쪽 면 */
      var segN = 12;
      for (var s2 = 0; s2 < segN; s2++) {
        var b0 = Math.PI * s2 / segN, b1 = Math.PI * (s2 + 1) / segN;
        var t0 = [uc - ri * Math.cos(b0), yc + ri * Math.sin(b0)];
        var t1 = [uc - ri * Math.cos(b1), yc + ri * Math.sin(b1)];
        var e0 = F(t0[0], -D / 2), e1 = F(t0[0], D / 2);
        var e2 = F(t1[0], D / 2), e3 = F(t1[0], -D / 2);
        M.quad([e0[0], t0[1], e0[1]], [e1[0], t0[1], e1[1]], [e2[0], t1[1], e2[1]], [e3[0], t1[1], e3[1]], TUNNEL, 1.0);
      }
      /* 통로 바닥 — 수문(화홍문)은 물이 지나가도록 깔지 않는다 */
      if (!o.openBottom) {
        var f0 = F(a.u0, -D / 2), f1 = F(a.u1, -D / 2), f2 = F(a.u1, D / 2), f3 = F(a.u0, D / 2);
        M.quad([f0[0], 0.06, f0[1]], [f1[0], 0.06, f1[1]], [f2[0], 0.06, f2[1]], [f3[0], 0.06, f3[1]], TUNNEL);
      }
    });
    /* 경사면에서 뜨지 않게 지면 아래로 1.2m (수문은 홍예 아래가 물길이라 받침돌을 두지 않는다) */
    if (!o.openBottom) M.box(F, -W / 2 + 0.3, W / 2 - 0.3, -D / 2 + 0.3, D / 2 - 0.3, -1.2, 0.02, C.stoneDark);
  }

  /* ── 여장 ─────────────────────────────────────────────────────────────── */
  /* 로컬 경로(닫힌 고리)를 따라 낮은 담 + 총안(번갈아 솟은 부분) */
  function parapetRing(M, F, ring, y, h, thick, col) {
    for (var i = 0; i < ring.length; i++) {
      var a = ring[i], b = ring[(i + 1) % ring.length];
      var du = b[0] - a[0], dv = b[1] - a[1], L = Math.hypot(du, dv);
      if (L < 0.05) continue;
      var segs = Math.max(1, Math.round(L / 1.4));
      for (var s = 0; s < segs; s++) {
        var t0 = s / segs, t1 = (s + 1) / segs;
        var u0 = mix(a[0], b[0], t0), v0 = mix(a[1], b[1], t0);
        var u1 = mix(a[0], b[0], t1), v1 = mix(a[1], b[1], t1);
        var p0 = F(u0, v0), p1 = F(u1, v1);
        var nx = -(v1 - v0) / L * thick / 2, nz = (u1 - u0) / L * thick / 2;
        var A = [p0[0] + nx, p0[1] + nz], B = [p1[0] + nx, p1[1] + nz];
        var Cc = [p1[0] - nx, p1[1] - nz], D = [p0[0] - nx, p0[1] - nz];
        var y0 = y, y1 = y + h * 0.55;
        M.quad([A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]], col);
        M.quad([Cc[0], y0, Cc[1]], [D[0], y0, D[1]], [D[0], y1, D[1]], [Cc[0], y1, Cc[1]], col, 0.9);
        M.quad([A[0], y1, A[1]], [B[0], y1, B[1]], [Cc[0], y1, Cc[1]], [D[0], y1, D[1]], col);
        if (s % 2 === 0) {                                 /* 총안 사이로 솟은 부분 */
          var y2 = y + h;
          M.quad([A[0], y1, A[1]], [B[0], y1, B[1]], [B[0], y2, B[1]], [A[0], y2, A[1]], col);
          M.quad([Cc[0], y1, Cc[1]], [D[0], y1, D[1]], [D[0], y2, D[1]], [Cc[0], y2, Cc[1]], col, 0.9);
          M.quad([A[0], y2, A[1]], [B[0], y2, B[1]], [Cc[0], y2, Cc[1]], [D[0], y2, D[1]], col);
        }
      }
    }
  }

  function baseParapet(M, F, o) {
    var W = o.W, D = o.D, y = o.H, inset = 0.4;
    var ring = [[-W / 2 + inset, -D / 2 + inset], [W / 2 - inset, -D / 2 + inset],
                [W / 2 - inset, D / 2 - inset], [-W / 2 + inset, D / 2 - inset]];
    parapetRing(M, F, ring, y, 1.05, 0.55, o.brick ? C.brick : C.stoneLight);
  }

  /* ── 계단 ─────────────────────────────────────────────────────────────── */
  function stairs(M, F, u0, u1, v, yTop, col) {
    var steps = 7, d = 0.42;
    for (var i = 0; i < steps; i++) {
      var hh = yTop * (steps - i) / steps;
      M.box(F, u0, u1, v + i * d, v + (i + 1) * d, 0, hh, col);
    }
  }

  /* ── 문루 ─────────────────────────────────────────────────────────────── */
  function buildPavilion(M, F, o, out) {
    var b = o.bays, bayW = o.bayW, bayD = o.bayD;
    var W = b[0] * bayW, D = b[1] * bayD;
    var y0 = o.y0, h1 = o.h1, h2 = o.h2, floors = o.floors || 2;
    M.box(F, -W / 2 - 0.55, W / 2 + 0.55, -D / 2 - 0.55, D / 2 + 0.55, y0, y0 + 0.35, C.stoneLight);
    var base = y0 + 0.35;
    for (var i = 0; i <= b[0]; i++) {
      for (var j = 0; j <= b[1]; j++) {
        var u = -W / 2 + i * bayW, v = -D / 2 + j * bayD;
        M.box(F, u - 0.19, u + 0.19, v - 0.19, v + 0.19, base, base + h1, C.wood);
      }
    }
    var beamY = base + h1 - 0.38;
    M.box(F, -W / 2 - 0.12, W / 2 + 0.12, -D / 2 - 0.12, -D / 2 + 0.26, beamY, base + h1, C.woodDark);
    M.box(F, -W / 2 - 0.12, W / 2 + 0.12, D / 2 - 0.26, D / 2 + 0.12, beamY, base + h1, C.woodDark);
    M.box(F, -W / 2 - 0.12, -W / 2 + 0.26, -D / 2 - 0.12, D / 2 + 0.12, beamY, base + h1, C.woodDark);
    M.box(F, W / 2 - 0.26, W / 2 + 0.12, -D / 2 - 0.12, D / 2 + 0.12, beamY, base + h1, C.woodDark);
    M.box(F, -W / 2 - 0.14, W / 2 + 0.14, -D / 2 - 0.14, -D / 2 + 0.08, base + h1 - 0.14, base + h1 - 0.02, C.green);
    M.box(F, -W / 2 - 0.14, W / 2 + 0.14, D / 2 - 0.08, D / 2 + 0.14, base + h1 - 0.14, base + h1 - 0.02, C.green);

    var y1 = base + h1, roofY, rw, rd;
    if (floors >= 2) {
      M.box(F, -W / 2 - 0.25, W / 2 + 0.25, -D / 2 - 0.25, D / 2 + 0.25, y1, y1 + 0.28, C.woodLight);
      var fy = y1 + 0.28, rh = 0.95;
      M.box(F, -W / 2 - 0.25, W / 2 + 0.25, -D / 2 - 0.37, -D / 2 - 0.25, fy, fy + rh, C.woodDark);
      M.box(F, -W / 2 - 0.25, W / 2 + 0.25, D / 2 + 0.25, D / 2 + 0.37, fy, fy + rh, C.woodDark);
      M.box(F, -W / 2 - 0.37, -W / 2 - 0.25, -D / 2 - 0.37, D / 2 + 0.37, fy, fy + rh, C.woodDark);
      M.box(F, W / 2 + 0.25, W / 2 + 0.37, -D / 2 - 0.37, D / 2 + 0.37, fy, fy + rh, C.woodDark);
      var topBains = o.topBays || b;
      var W2 = topBains[0] * bayW, D2 = topBains[1] * bayD;
      M.box(F, -W2 / 2, W2 / 2, -D2 / 2, D2 / 2, fy, fy + h2, C.wallCream);
      for (var i2 = 0; i2 <= topBains[0]; i2++) {
        var u2 = -W2 / 2 + i2 * bayW;
        M.box(F, u2 - 0.16, u2 + 0.16, -D2 / 2 - 0.16, -D2 / 2 + 0.16, fy, fy + h2, C.wood);
        M.box(F, u2 - 0.16, u2 + 0.16, D2 / 2 - 0.16, D2 / 2 + 0.16, fy, fy + h2, C.wood);
      }
      M.box(F, -W2 / 2 - 0.1, W2 / 2 + 0.1, -D2 / 2 - 0.1, D2 / 2 + 0.1, fy + h2 - 0.3, fy + h2, C.woodDark);
      roofY = fy + h2; rw = Math.max(W, W2); rd = Math.max(D, D2);
    } else {
      roofY = base + h1; rw = W; rd = D;
    }
    out.width = rw; out.depth = rd; out.roofY = roofY;
    out.roofRing = [F(-rw / 2, -rd / 2), F(rw / 2, -rd / 2), F(rw / 2, rd / 2), F(-rw / 2, rd / 2)];
    return out;
  }

  function addRoof(ctx, ring, y, type, opts) {
    if (!root.HanokRoof) return null;
    var o = { type: type, baseY: y, rings: 6 };
    if (opts) for (var k in opts) o[k] = opts[k];
    var data = root.HanokRoof.buildRoof(ring, o);
    if (!data || !data.ok) {
      (ctx.roofErrors = ctx.roofErrors || []).push({ type: type, err: data && data.error });
      return null;
    }
    var mesh = root.HanokRoof.addToScene(ctx.THREE, ctx.group, data,
      { fogColor: ctx.fogColor || 0xdfe9ee, fogNear: 2500, fogFar: 9000 });
    if (mesh) {
      ctx.roofTypes[type] = (ctx.roofTypes[type] || 0) + 1;
      ctx.triangles += (data.indices ? data.indices.length / 3 : 0);
    }
    return mesh;
  }

  function annexGate(ctx, M, F, u, v, y, w, d, h) {
    M.box(F, u - w / 2, u + w / 2, v - d / 2, v + d / 2, y, y + h, C.woodDark);
    M.box(F, u - w / 2 - 0.12, u + w / 2 + 0.12, v - d / 2 - 0.12, v + d / 2 + 0.12, y + h - 0.12, y + h, C.wood);
    var ring = [F(u - w / 2 - 0.35, v - d / 2 - 0.35), F(u + w / 2 + 0.35, v - d / 2 - 0.35),
                F(u + w / 2 + 0.35, v + d / 2 + 0.35), F(u - w / 2 - 0.35, v + d / 2 + 0.35)];
    addRoof(ctx, ring, y + h, 'matbae', { overhang: 0.4, rise: Math.max(0.8, w * 0.4), cornerLift: 0.06, rings: 4 });
  }

  function rectRing(F, u0, u1, v0, v1) { return [F(u0, v0), F(u1, v0), F(u1, v1), F(u0, v1)]; }

  /* ── 성문 1곳 ─────────────────────────────────────────────────────────── */
  function buildGate(ctx, site) {
    var F = makeFrame(ctx.X0, ctx.Z0, site.bearing);
    /* 1213_PM_03: 누각을 육축 가운데가 아니라 정해진 자리에 올리는 경우(화홍문 — 북측)
       프레임만 옮긴 사본을 쓴다. 치수·기하 계산은 그대로다. */
    var Fp = F;
    if (site.pavOffset) {
      var po = site.pavOffset;
      Fp = function (u, v) { return F(u + po[0], v + po[1]); };
    }
    var M = new Mesh(), b = site.base;
    buildBase(M, F, { W: b.W, D: b.D, H: b.H, arches: site.arches, openBottom: !!site.openBottom });
    if (site.parapet) baseParapet(M, F, { W: b.W, D: b.D, H: b.H, brick: !!site.brickParapet });
    if (!site.noStairs) stairs(M, F, b.W / 2 + 0.15, b.W / 2 + 2.0, -2.4, b.H, C.stone);
    var info = {};
    buildPavilion(M, Fp, { bays: site.pav.bays, bayW: site.pav.bayW, bayD: site.pav.bayD,
                          h1: site.pav.h1, h2: site.pav.h2, floors: site.pav.floors,
                          topBays: site.pav.topBays, y0: b.H }, info);
    var mesh = new ctx.THREE.Mesh(M.geometry(ctx.THREE), ctx.mat);
    mesh.name = 'heritage_' + site.id;
    ctx.group.add(mesh);
    ctx.triangles += M.n / 3;
    addRoof(ctx, info.roofRing, info.roofY, site.roof,
            { overhang: clamp(0.06 * Math.min(info.width, info.depth), 0.9, 2.0),
              rise: clamp(0.46 * Math.min(info.width, info.depth), 2.6, 6.4) });
    if (site.annex) {
      for (var k = 0; k < 2; k++) {
        var uu = (k ? 1 : -1) * (b.W / 2 - 1.8);
        annexGate(ctx, M, F, uu, b.D / 2 - 0.95, b.H, 1.6, 1.5, 1.6);
      }
    }
    if (site.ongseong) buildOngseong(ctx, F, b, site.ongseong);
    if (site.ongseong && site.ongseong.oseongji) buildOseongji(M, F, b, site.ongseong);
    if (site.bastions) site.bastions.forEach(function (bs) { buildBastion(M, F, b, bs); });
    if (site.flank) buildFlank(M, F, b, site.flank);
    /* 협문·성벽 몸체는 이미 M 에 쌓였으므로 정점 수 갱신 */
    ctx.triangles += 0;
    /* 1215: 걷기 충돌 — 육축 전체를 막지 않고 홍예 폭만큼 통로를 비운다(문을 통과해 걸을 수 있게) */
    var cuts = [], uu0 = -b.W / 2;
    (site.arches || []).slice().sort(function (x, y) { return x.u0 - y.u0; }).forEach(function (ar) {
      if (ar.u0 > uu0) cuts.push([uu0, ar.u0]);
      uu0 = Math.max(uu0, ar.u1);
    });
    if (uu0 < b.W / 2) cuts.push([uu0, b.W / 2]);
    if (!site.arches || !site.arches.length || site.waterGate) cuts = [[-b.W / 2, b.W / 2]];
    cuts.forEach(function (c0) { ctx.obstacles.push(rectRing(F, c0[0], c0[1], -b.D / 2, b.D / 2)); });
    if (site.ongseong) ongseongBands(F, b, site.ongseong).forEach(function (r) { ctx.obstacles.push(r); });
    return mesh;
  }

  /* 오성지(五星池) — 옹성 위 다섯 구멍 물통(장안문 기록). 작은 함지로만 보이게 둔다 */
  function buildOseongji(M, F, b, o) {
    var v = b.D / 2 + o.r * 0.62;
    M.box(F, -1.7, 1.7, v - 1.0, v + 1.0, o.h, o.h + 0.85, C.stoneLight);
    M.box(F, -1.4, 1.4, v - 0.7, v + 0.7, o.h + 0.85, o.h + 0.92, TUNNEL);
  }

  /* 적대(敵臺) — 성벽 밖으로 내민 네모난 대(장안문 좌우). 여장을 두른 낮은 상자 */
  function buildBastion(M, F, b, bs) {
    var u = bs.u, v = bs.v, w = bs.w || 12.0, d = bs.d || 10.0, h = bs.h || 6.4;
    for (var i = 0; i < 5; i++) {
      var k = 0.5 * (i / 5);
      M.box(F, u - w / 2 + k, u + w / 2 - k, v - d / 2 + k, v + d / 2 - k, h * i / 5, h * (i + 1) / 5, stoneBand(h * i / 5, h));
    }
    for (var s = 0; s < 8; s++) {
      var u0 = u - w / 2 + 0.5 + (w - 1.0) * s / 8, u1 = u - w / 2 + 0.5 + (w - 1.0) * (s + 1) / 8;
      M.box(F, u0 + 0.08, u1 - 0.08, v + d / 2 - 0.9, v + d / 2 - 0.35, h, h + 1.0, C.stoneLight);
      M.box(F, u0 + 0.08, u1 - 0.08, v + d / 2 - 0.9, v + d / 2 - 0.35, h, h + (s % 2 ? 0.62 : 1.0), C.stoneLight);
    }
  }

  /* 옹성 — 문 앞을 감싸는 반월형 담. 문 폭(rx)에 맞춰 앞으로 ry 만큼 내밀고,
     양 끝은 성벽선(v=0)까지 곧게 물린다. open [a0,a1](도)은 트인 구간(화서문). */
  function buildOngseong(ctx, F, b, o) {
    var M = new Mesh(), N = 24, ry = o.r, v0 = b.D / 2, rx = o.rx || (b.W / 2 + 1.2);
    var op = o.open, segs = [];
    function pt(a) { return [rx * Math.cos(a), v0 + ry * Math.sin(a)]; }
    for (var i = 0; i < N; i++) {
      var a0 = Math.PI * i / N, a1 = Math.PI * (i + 1) / N;
      var am = ((a0 + a1) / 2) * 180 / Math.PI;
      if (op && am > op[0] && am < op[1]) continue;         /* 트인 구간은 담을 쌓지 않는다 */
      if (o.gate && am > 81 && am < 99) continue;           /* 옹성 한가운데 문(정문과 마주 본다) */
      segs.push([pt(a0), pt(a1), i]);
    }
    /* 양 끝에서 성벽선까지 */
    segs.push([pt(0), [rx, 0], 0]);
    segs.push([pt(Math.PI), [-rx, 0], 1]);
    segs.forEach(function (s2) {
      var p0 = s2[0], p1 = s2[1];
      var L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, w = o.thick || 1.1;
      var nu = (p1[1] - p0[1]) / L * w / 2, nv = -(p1[0] - p0[0]) / L * w / 2;
      var A = F(p0[0] + nu, p0[1] + nv), B = F(p1[0] + nu, p1[1] + nv);
      var Cc = F(p1[0] - nu, p1[1] - nv), D = F(p0[0] - nu, p0[1] - nv);
      var col = (s2[2] % 2) ? C.brick : mixc(C.brick, C.stone, 0.35);
      var h = o.h;
      M.quad([A[0], 0, A[1]], [B[0], 0, B[1]], [B[0], h, B[1]], [A[0], h, A[1]], col);
      M.quad([Cc[0], 0, Cc[1]], [D[0], 0, D[1]], [D[0], h, D[1]], [Cc[0], h, Cc[1]], col, 0.9);
      M.quad([A[0], h, A[1]], [B[0], h, B[1]], [Cc[0], h, Cc[1]], [D[0], h, D[1]], col);
      if (s2[2] % 2 === 0) {                                  /* 여장 */
        var y1 = h + 0.95;
        M.quad([A[0], h, A[1]], [B[0], h, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]], col);
        M.quad([Cc[0], h, Cc[1]], [D[0], h, D[1]], [D[0], y1, D[1]], [Cc[0], y1, Cc[1]], col, 0.9);
        M.quad([A[0], y1, A[1]], [B[0], y1, B[1]], [Cc[0], y1, Cc[1]], [D[0], y1, D[1]], col);
      }
    });
    var g = new ctx.THREE.Mesh(M.geometry(ctx.THREE), ctx.mat);
    g.name = 'heritage_ongseong';
    ctx.group.add(g);
    ctx.triangles += M.n / 3;
  }
  function ongseongRing(F, b, o) {
    var ring = [], N = 16, ry = o.r, rx = o.rx || (b.W / 2 + 1.2), v0 = b.D / 2;
    for (var k = 0; k <= N; k++) {
      var a = Math.PI * k / N;
      ring.push(F(rx * Math.cos(a), v0 + ry * Math.sin(a)));
    }
    ring.push(F(-rx, 0));
    ring.push(F(rx, 0));
    return ring;
  }

  /* 옹성 충돌 — 담 모양대로 얇은 띠로 막고, 트인 구간·옹성 문은 비운다(buildOngseong 와 같은 기하) */
  function ongseongBands(F, b, o) {
    var N = 24, ry = o.r, v0 = b.D / 2, rx = o.rx || (b.W / 2 + 1.2), op = o.open, w = (o.thick || 1.1) + 0.5, out = [];
    function pt(a) { return [rx * Math.cos(a), v0 + ry * Math.sin(a)]; }
    function band(p0, p1) {
      var L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
      var nu = (p1[1] - p0[1]) / L * w / 2, nv = -(p1[0] - p0[0]) / L * w / 2;
      out.push([F(p0[0] + nu, p0[1] + nv), F(p1[0] + nu, p1[1] + nv), F(p1[0] - nu, p1[1] - nv), F(p0[0] - nu, p0[1] - nv)]);
    }
    for (var i = 0; i < N; i++) {
      var a0 = Math.PI * i / N, a1 = Math.PI * (i + 1) / N, am = ((a0 + a1) / 2) * 180 / Math.PI;
      if (op && am > op[0] && am < op[1]) continue;
      if (o.gate && am > 81 && am < 99) continue;
      band(pt(a0), pt(a1));
    }
    band(pt(0), [rx, 0]);
    band(pt(Math.PI), [-rx, 0]);
    return out;
  }

  function buildFlank(M, F, b, fl) {
    var len = fl.len, h = fl.h, th = 2.4;
    [-1, 1].forEach(function (sgn) {
      var u0 = sgn * b.W / 2, u1 = sgn * (b.W / 2 + len);
      var a = Math.min(u0, u1), bb = Math.max(u0, u1);
      for (var i = 0; i < 6; i++) M.box(F, a, bb, -th / 2, th / 2, h * i / 6, h * (i + 1) / 6, stoneBand(h * i / 6, h));
    });
  }

  /* ── 성곽 구간 ────────────────────────────────────────────────────────── */
  function buildWallRun(ctx, path, o) {
    var M = new Mesh(), H = o.H, baseW = o.baseW, topW = o.topW, earth = !!o.earth;
    var step = o.step || 2.4, rings = [path[0]], prev = path[0];
    for (var i = 1; i < path.length; i++) {
      var seg = Math.hypot(path[i][0] - prev[0], path[i][1] - prev[1]);
      var n = Math.max(1, Math.round(seg / step));
      for (var k = 1; k <= n; k++) rings.push([mix(prev[0], path[i][0], k / n), mix(prev[1], path[i][1], k / n)]);
      prev = path[i];
    }
    var cnt = 0;
    for (var r = 0; r < rings.length - 1; r++) {
      var a = rings[r], b = rings[r + 1];
      var dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
      var nx = -dz / L, nz = dx / L;
      var ya = o.flat ? 0 : ctx.ground(a[0], a[1]), yb = o.flat ? 0 : ctx.ground(b[0], b[1]);
      var A0 = [a[0] + nx * baseW / 2, a[1] + nz * baseW / 2], B0 = [b[0] + nx * baseW / 2, b[1] + nz * baseW / 2];
      var A1 = [a[0] - nx * baseW / 2, a[1] - nz * baseW / 2], B1 = [b[0] - nx * baseW / 2, b[1] - nz * baseW / 2];
      var A0t = [a[0] + nx * topW / 2, a[1] + nz * topW / 2], B0t = [b[0] + nx * topW / 2, b[1] + nz * topW / 2];
      var A1t = [a[0] - nx * topW / 2, a[1] - nz * topW / 2], B1t = [b[0] - nx * topW / 2, b[1] - nz * topW / 2];
      var bury = (o.bury || 1.4);
      var topA = ya + H, topB = yb + H, botA = ya - bury, botB = yb - bury;
      var col = earth ? mixc(C.earth, C.grass, 0.12) : stoneBand((r % 7) * (H / 7), H, o);
      M.quad([A0[0], botA, A0[1]], [B0[0], botB, B0[1]], [B0t[0], topB, B0t[1]], [A0t[0], topA, A0t[1]], col);
      M.quad([B1[0], botB, B1[1]], [A1[0], botA, A1[1]], [A1t[0], topA, A1t[1]], [B1t[0], topB, B1t[1]], col, 0.93);
      M.quad([A0t[0], topA, A0t[1]], [B0t[0], topB, B0t[1]], [B1t[0], topB, B1t[1]], [A1t[0], topA, A1t[1]],
             o.topCol || (earth ? C.grass : C.stoneLight));
      if (earth) {
        /* 토성: 아래 1/4은 잡석 기단, 위쪽 띠는 잔디 */
        var yb0 = Math.min(topA, topB) - H * 0.25;
        M.quad([A0[0], ya - 1.0, A0[1]], [B0[0], yb - 1.0, B0[1]], [B0[0], yb0, B0[1]], [A0[0], yb0, A0[1]], C.stoneDark, 0.95);
      }
      if (o.parapet) {
        var ph = 1.0, thick = 0.55, pcol = o.parapetCol || C.stoneLight;
        var I0 = [A0t[0] - nx * thick, A0t[1] - nz * thick], I1 = [B0t[0] - nx * thick, B0t[1] - nz * thick];
        var cA = topA + ph * 0.55, cB = topB + ph * 0.55, fA = topA + ph, fB = topB + ph;
        M.quad([A0t[0], topA, A0t[1]], [B0t[0], topB, B0t[1]], [B0t[0], cB, B0t[1]], [A0t[0], cA, A0t[1]], pcol);
        M.quad([I1[0], topB, I1[1]], [I0[0], topA, I0[1]], [I0[0], cA, I0[1]], [I1[0], cB, I1[1]], pcol, 0.92);
        if (r % 2 === 0) {
          M.quad([A0t[0], cA, A0t[1]], [B0t[0], cB, B0t[1]], [B0t[0], fB, B0t[1]], [A0t[0], fA, A0t[1]], pcol);
          M.quad([I1[0], cB, I1[1]], [I0[0], cA, I0[1]], [I0[0], fA, I0[1]], [I1[0], fB, I1[1]], pcol, 0.92);
          M.quad([A0t[0], fA, A0t[1]], [B0t[0], fB, B0t[1]], [I1[0], fB, I1[1]], [I0[0], fA, I0[1]], pcol);
        }
      }
      cnt++;
    }
    /* 끝단 막이 — 문·각루 앞에서 끊긴 성벽의 단면이 뚫려 보이지 않게 한다 */
    if (o.capEnds && rings.length > 1) {
      [0, rings.length - 1].forEach(function (ei) {
        var a2 = rings[ei], b3 = rings[ei === 0 ? 1 : rings.length - 2];
        var dx2 = b3[0] - a2[0], dz2 = b3[1] - a2[1], L2 = Math.hypot(dx2, dz2) || 1;
        var nx2 = -dz2 / L2 * baseW / 2, nz2 = dx2 / L2 * baseW / 2;
        var tx = -dz2 / L2 * topW / 2, tz = dx2 / L2 * topW / 2;
        var gy2 = o.flat ? 0 : ctx.ground(a2[0], a2[1]);
        var top2 = gy2 + H, bot2 = gy2 - (o.bury || 1.4);
        M.quad([a2[0] + nx2, bot2, a2[1] + nz2], [a2[0] + tx, top2, a2[1] + tz],
               [a2[0] - tz, top2, a2[1] + tx], [a2[0] - nx2, bot2, a2[1] - nz2], C.stoneDark);
      });
    }
    if (cnt) {
      var g = new ctx.THREE.Mesh(M.geometry(ctx.THREE), ctx.mat);
      g.name = 'heritage_wall_' + (o.id || '');
      ctx.group.add(g);
      ctx.triangles += M.n / 3;
    }
    return cnt;
  }

  /* ── 상태·초기화 ──────────────────────────────────────────────────────── */
  var STATE = { sites: 0, triangles: 0, walls: 0, walls_m: 0, obstacles: 0, roofs: {}, loaded: false, buildMs: 0 };
  function resetState() { STATE = { sites: 0, triangles: 0, walls: 0, walls_m: 0, obstacles: 0, roofs: {}, loaded: false }; }

  function registerObstacles(rings) {
    if (!rings || !rings.length) return;
    var WM = root.WalkMode;
    if (WM && WM.addObstacles) { WM.addObstacles(rings, { tag: 'heritage' }); return; }
    var tries = 0, iv = setInterval(function () {
      tries++;
      if (root.WalkMode && root.WalkMode.addObstacles) {
        clearInterval(iv);
        root.WalkMode.addObstacles(rings, { tag: 'heritage' });
      } else if (tries > 150) clearInterval(iv);
    }, 200);
  }

  /* 성벽 발자국(중심선 + 폭)을 충돌용 고리로 만든다 */
  function wallRing(path, width) {
    var left = [], right = [], n = path.length;
    for (var i = 0; i < n; i++) {
      var a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)];
      var dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
      var nx = -dz / L * width / 2, nz = dx / L * width / 2;
      left.push([path[i][0] + nx, path[i][1] + nz]);
      right.push([path[i][0] - nx, path[i][1] - nz]);
    }
    var ring = left.concat(right.reverse()), out = [];
    for (var k = 0; k < ring.length; k += 2) {           /* 점 수를 줄여 충돌 비용을 낮춘다 */
      out.push(ring[k][0], ring[k][1]);
    }
    return out;
  }

  /* 나무·옛 블록 상자가 서지 않을 자리 — 문·누각 둘레 + 성벽 띠(수원화성) */
  function clearXY(ctx) {
    var out = SITES.filter(function (s) { return (s.kind === 'gate' || s.kind === 'pavilion') && s.clearR; }).map(function (s) {
      var q = ctx.proj(s.lon, s.lat); return { x: q[0], z: q[1], r: s.clearR };
    });
    /* 성곽 링 위에는 나무를 심지 않는다 — 12m 간격 원(반지름 7m)으로 띠를 만든다 */
    if (ctx.code === SUWON.code) {
      SUWON.ring.forEach(function (run) {
        var acc = 0, last = null;
        for (var i = 0; i < run.length; i++) {
          var q = ctx.proj(run[i][0], run[i][1]);
          if (!last) { out.push({ x: q[0], z: q[1], r: 8 }); last = q; continue; }
          var d = Math.hypot(q[0] - last[0], q[1] - last[1]);
          if (d >= 12) {
            var n = Math.max(1, Math.round(d / 12));
            for (var k = 1; k <= n; k++) {
              var t = k / n;
              out.push({ x: last[0] + (q[0] - last[0]) * t, z: last[1] + (q[1] - last[1]) * t, r: 7.5 });
            }
            last = q;
          }
          acc += d;
        }
      });
    }
    root.HERITAGE_CLEAR_XY = out;
    return out;
  }

  function buildWallSite(ctx, site, data) {
    var p = ctx.proj(site.lon, site.lat);
    var maxLen = (site.wall && site.wall.maxLen) || 1500, used = 0, usedM = 0, obs = [];
    var nearAll = [];
    data.ways.slice().sort(function (a, b) { return (b.len_m || 0) - (a.len_m || 0); }).forEach(function (w) {
      if (usedM >= maxLen) return;
      var world = w.pts.map(function (q) { var xy = ctx.proj(q[0], q[1]); return [xy[0], xy[1]]; });
      var near = world.some(function (q) { return Math.hypot(q[0] - p[0], q[1] - p[1]) < 2600; });
      if (!near) return;
      var segs = buildWallRun(ctx, world, site.wall);
      if (segs) {
        usedM += (w.len_m || 0); used++;
        var ring = wallRing(world.map(function (q) { return [q[0] - p[0], q[1] - p[1]]; }), site.wall.baseW);
        for (var i = 0; i < ring.length; i += 2) nearAll.push([p[0] + ring[i], p[1] + ring[i + 1]]);
      }
    });
    STATE.walls = used; STATE.walls_m = Math.round(usedM);
    if (nearAll.length >= 6 && nearAll.length <= 400) obs.push(nearAll);
    return obs;
  }

  /* 지형 격자가 준비된 뒤에 세운다(먼저 세우면 지면보다 낮게/높게 앉는다) */
  function terrainReady() {
    try {
      if (!root.Terrain3D) return true;
      if (typeof root.Terrain3D.isReady === 'function') return !!root.Terrain3D.isReady();
      return true;
    } catch (e) { return true; }
  }
  function init(ctx) {
    if (!ctx) return null;
    /* 나무·건물을 피할 자리는 지형·지붕 생성기를 기다리지 않고 바로 알린다.
       (나무 심기가 먼저 돌기 때문에 여기서 늦으면 성문·성벽 위에 나무가 선다 — 1213_PM_03) */
    try {
      if (ctx.proj) clearXY(ctx);
    } catch (e) {}
    /* 지붕 생성기(hanok_roof.js)가 아직이면 기다렸다가 세운다 — 지붕 없는 틀만 남기지 않는다 */
    if (!root.HanokRoof) {
      var hn = 0, hiv = setInterval(function () {
        hn++;
        if (root.HanokRoof || hn > 100) { clearInterval(hiv); init(ctx); }
      }, 120);
      return { pendingRoof: true };
    }
    if (!terrainReady()) {
      var n = 0, iv = setInterval(function () {
        n++;
        if (terrainReady() || n > 120) { clearInterval(iv); buildAll(ctx); }
      }, 120);
      return { pendingTerrain: true };
    }
    return buildAll(ctx);
  }

  /* 지형 표면 높이 — 렌더된 지형 메시와 고도 격자가 어긋나는 지역이 있어(부소산성 등),
     지형 메시에 광선을 쏴 실제 표면 높이를 우선 사용한다. */
  function surfaceY(ctx, x, z, THREE) {
    var gy = (ctx.ground ? ctx.ground(x, z) : 0) || 0;
    try {
      if (ctx.scene && THREE.Raycaster) {
        var rc = new THREE.Raycaster(new THREE.Vector3(x, 9000, z), new THREE.Vector3(0, -1, 0));
        var cand = [];
        ctx.scene.traverse(function (o) {
          if (!o.isMesh || !o.geometry || !o.geometry.attributes) return;
          var pa = o.geometry.attributes.position;
          if (!pa || pa.count < 1500) return;                    /* 지형 메시(조밀)만 대상 */
          if ((o.name || '').indexOf('heritage') >= 0) return;
          cand.push(o);
        });
        var hits = rc.intersectObjects(cand, false);
        if (!cand.length) { gy = 0; }        /* 지형 메시가 없는 페이지(평면 바닥)는 0 기준 */
        for (var hi = 0; hi < hits.length && hi < 12; hi++) {
          var o = hits[hi].object;
          if (!o || !o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) continue;
          if ((o.name || '').indexOf('heritage') >= 0) continue;
          if (o.geometry.attributes.position.count < 1500) continue;   /* 지형 메시(조밀)만 */
          var sy = hits[hi].point.y;
          if (isFinite(sy) && Math.abs(sy - gy) > 1.5) gy = sy;
          break;
        }
      }
    } catch (e) {}
    return gy;
  }

  function buildAll(ctx) {
    if (!ctx || !ctx.THREE || !ctx.scene || !ctx.proj) return null;
    var THREE = ctx.THREE;
    var code = ctx.code || (function () { var m = /\/b\/(\d{5})\//.exec(location.pathname); return m ? m[1] : ''; })();
    var site = siteByCode(code);
    if (!site) return null;
    var p = ctx.proj(site.lon, site.lat);
    /* 나무·건물을 피할 자리(월드 좌표) — 페이지의 나무 심기에서 읽는다 */
    try { clearXY(ctx); } catch (e) {}
    var t0 = (root.performance && performance.now) ? performance.now() : Date.now();
    var baseGround = ctx.ground || function () { return 0; };
    /* 1213_PM_03: 수원화성 — 한 지역에 문 5곳 + 성곽 링을 함께 세우는 묶음 */
    if (code === SUWON.code) return buildCluster(ctx, SUWON, site, t0);
    var gy = surfaceY(ctx, p[0], p[1], THREE);
    var C2 = {
      THREE: THREE, scene: ctx.scene, proj: ctx.proj, fogColor: ctx.fogColor || 0xdfe9ee,
      X0: p[0], Z0: p[1], triangles: 0, obstacles: [], roofTypes: {}, roofErrors: [], code: code,
      ground: function (x, z) { return (baseGround(x, z) || 0) - gy; }
    };
    C2.mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    C2.group = new THREE.Group();
    C2.group.name = 'heritage_' + site.id;
    C2.group.position.y = gy;
    if (root.__heritageGroup && root.__heritageGroup.parent) root.__heritageGroup.parent.remove(root.__heritageGroup);
    root.__heritageGroup = C2.group;
    (ctx.parent || ctx.scene).add(C2.group);
    STATE = { sites: 1, triangles: 0, walls: 0, walls_m: 0, obstacles: 0, roofs: {}, loaded: false };

    function finish(obstacles) {
      STATE.triangles += Math.round(C2.triangles);
      STATE.roofs = C2.roofTypes;
      STATE.loaded = true;
      var all = C2.obstacles.concat(obstacles || []);
      registerObstacles(all);
      STATE.obstacles += all.length;
      STATE.buildMs = Math.round(((root.performance && performance.now) ? performance.now() : Date.now()) - t0);
      return { id: site.id, triangles: Math.round(C2.triangles), obstacles: all.length, roofs: C2.roofTypes, roofErrors: C2.roofErrors, buildMs: STATE.buildMs };
    }

    if (site.kind === 'gate') {
      buildGate(C2, site);
      return finish([]);
    }
    if (site.kind === 'wall') {
      /* 성곽 선형은 같은 저장소 data/heritage_walls.json (OSM ODbL) */
      if (site.wall && site.wall.segment) {
        /* 등고선 방향을 찾아 그 방향으로 대표 구간을 만든다(성벽이 능선을 따라 도는 성격) */
        var L = site.wall.segment, best = null;
        if (site.wall.dir !== undefined) {
          best = { th: site.wall.dir * Math.PI / 180 };          /* 문서에 적은 대표 방향 */
        } else {
          for (var a = 0; a < 16; a++) {
            var th = a * Math.PI / 8, dx = Math.sin(th) * 30, dz = Math.cos(th) * 30;
            var dh = Math.abs(C2.ground(p[0] + dx, p[1] + dz) - C2.ground(p[0] - dx, p[1] - dz));
            if (!best || dh < best.dh) best = { dh: dh, th: th };
          }
        }
        var path = [], n = 10;
        for (var i2 = 0; i2 <= n; i2++) {
          var t2 = (i2 / n - 0.5) * L;
          var bow = Math.sin((i2 / n) * Math.PI * 2) * (L * 0.03);   /* 살짝 휘게(양끝·중심은 기준선 위) */
          path.push([p[0] + Math.sin(best.th) * t2 + Math.cos(best.th) * bow,
                     p[1] + Math.cos(best.th) * t2 - Math.sin(best.th) * bow]);
        }
        C2.group.position.y = gy + (site.wall.lift || 0);
        var segs2 = buildWallRun(C2, path, site.wall);
        var ring2 = wallRing(path.map(function (q) { return [q[0] - p[0], q[1] - p[1]]; }), site.wall.baseW);
        var obs2 = [];
        for (var k2 = 0; k2 < ring2.length; k2 += 2) obs2.push([p[0] + ring2[k2], p[1] + ring2[k2 + 1]]);
        finish(obs2.length >= 6 ? [obs2] : []);
        return { id: site.id, pending: true, segment: true };
      }
      var url = ctx.wallDataUrl || 'data/heritage_walls.json';
      var ready = function (j) {
        var d = (j && j.sites && j.sites[site.code]) || { ways: [] };
        var obs = buildWallSite(C2, site, d);
        if (site.gate) {
          var gp = ctx.proj(site.gate.lon, site.gate.lat);
          var subGroup = new THREE.Group();
          subGroup.position.y = (baseGround(gp[0], gp[1]) || 0) - gy;
          C2.group.add(subGroup);
          var sub = {
            THREE: THREE, scene: ctx.scene, group: subGroup, proj: ctx.proj, fogColor: C2.fogColor,
            X0: gp[0], Z0: gp[1], triangles: 0, obstacles: [], roofTypes: C2.roofTypes, roofErrors: C2.roofErrors,
            mat: C2.mat, ground: function (x, z) { return (baseGround(x, z) || 0) - (baseGround(gp[0], gp[1]) || 0); }
          };
          buildGate(sub, site.gate);
          C2.triangles += sub.triangles;
          sub.obstacles.forEach(function (r) { C2.obstacles.push(r); });
        }
        finish(obs);
      };
      try {
        fetch(url).then(function (r) { return r.ok ? r.json() : null; }).then(ready).catch(function () { ready(null); });
      } catch (e) { ready(null); }
      return { id: site.id, pending: true };
    }
    return finish([]);
  }


  /* ── 1213_PM_03 수원화성 묶음 — 문 5곳 + 성곽 링 ─────────────────────────
   *  한 지역(41115)에 문이 여럿이라 문마다 자기 지형 높이에 앉히고, 성곽은
   *  문 좌표에서 계산한 연결점까지 이어 붙인다.
   */
  function buildCluster(ctx, cfg, primary, t0) {
    var THREE = ctx.THREE;
    var baseGround = ctx.ground || function () { return 0; };
    var p0 = ctx.proj(primary.lon, primary.lat);
    var gy0 = surfaceY(ctx, p0[0], p0[1], THREE);
    var C2 = {
      THREE: THREE, scene: ctx.scene, proj: ctx.proj, fogColor: ctx.fogColor || 0xdfe9ee,
      X0: p0[0], Z0: p0[1], triangles: 0, obstacles: [], roofTypes: {}, roofErrors: [], code: cfg.code,
      ground: function (x, z) { return (baseGround(x, z) || 0) - gy0; }
    };
    C2.mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    C2.group = new THREE.Group();
    C2.group.name = 'heritage_' + cfg.id;
    C2.group.position.y = gy0;
    if (root.__heritageGroup && root.__heritageGroup.parent) root.__heritageGroup.parent.remove(root.__heritageGroup);
    root.__heritageGroup = C2.group;
    (ctx.parent || ctx.scene).add(C2.group);
    STATE = { sites: 0, triangles: 0, walls: 0, walls_m: 0, obstacles: 0, roofs: {}, loaded: false, buildMs: 0 };

    /* 문 모형 — 기존 팔달문(1209_PM_06) + 신규 4종 + 창룡문 */
    var all = [primary].concat(cfg.built), built = [];
    all.forEach(function (site) {
      if (!site || (!site.base && site.kind !== 'pavilion')) return;
      var p = ctx.proj(site.lon, site.lat);
      var gy = surfaceY(ctx, p[0], p[1], THREE);
      var sub = new THREE.Group();
      sub.name = 'heritage_' + site.id;
      sub.position.y = gy - gy0;
      C2.group.add(sub);
      var c = {
        THREE: THREE, scene: ctx.scene, group: sub, proj: ctx.proj, fogColor: C2.fogColor,
        X0: p[0], Z0: p[1], triangles: 0, obstacles: [], roofTypes: C2.roofTypes, roofErrors: C2.roofErrors,
        mat: C2.mat, ground: function (x, z) { return (baseGround(x, z) || 0) - gy; }
      };
      if (site.kind === 'pavilion') buildPavilionSite(c, site);
      else buildGate(c, site);
      C2.triangles += c.triangles;
      c.obstacles.forEach(function (r) { C2.obstacles.push(r); });
      built.push(site.id);
    });

    var ring = buildSuwonRing(C2, cfg, ctx, baseGround, gy0, THREE);

    STATE.sites = built.length;
    STATE.triangles = Math.round(C2.triangles);
    STATE.roofs = C2.roofTypes;
    STATE.walls = ring.runs; STATE.walls_m = ring.m;
    STATE.loaded = true;
    var allObs = C2.obstacles.concat(ring.obstacles);
    registerObstacles(allObs);
    STATE.obstacles = allObs.length;
    STATE.buildMs = Math.round(((root.performance && performance.now) ? performance.now() : Date.now()) - t0);
    return { id: cfg.id, sites: built.length, triangles: STATE.triangles, walls: ring.runs, walls_m: ring.m,
             obstacles: STATE.obstacles, roofs: C2.roofTypes, roofErrors: C2.roofErrors, buildMs: STATE.buildMs };
  }

  /* 성곽 링 — OSM 실측 선형 + 문 앞 연결 + 문 좌표 이동 추종 */
  function buildSuwonRing(C2, cfg, ctx, baseGround, gy0, THREE) {
    var st = cfg.ringStyle;
    /* 수원화성 성벽은 회백색 도로와 구분되도록 따뜻한 화강암 톤으로 둔다 */
    if (!st.stone) st.stone = [0.60, 0.54, 0.42];
    if (!st.stoneDark) st.stoneDark = [0.53, 0.47, 0.36];
    if (!st.topCol) st.topCol = [0.63, 0.57, 0.45];
    if (!st.parapetCol) st.parapetCol = [0.66, 0.60, 0.48];
    var sx = 0, sz = 0, cnt = 0;
    cfg.ring.forEach(function (run) { run.forEach(function (p) { sx += p[0]; sz += p[1]; cnt++; }); });
    var rp = ctx.proj(sx / Math.max(1, cnt), sz / Math.max(1, cnt));
    var gy = surfaceY(ctx, rp[0], rp[1], THREE);
    var sub = new THREE.Group();
    sub.name = 'heritage_hwaseong_wall';
    sub.position.y = gy - gy0;
    C2.group.add(sub);
    var rc = {
      THREE: THREE, scene: ctx.scene, group: sub, proj: ctx.proj, fogColor: C2.fogColor,
      X0: rp[0], Z0: rp[1], triangles: 0, obstacles: [], roofTypes: C2.roofTypes, roofErrors: C2.roofErrors,
      mat: C2.mat, ground: function (x, z) { return (baseGround(x, z) || 0) - gy; }
    };
    /* 링 위에 서는 문 — 지금 좌표와 링 생성 때 좌표의 차이를 점마다 가중해 따라 민다 */
    var gates = [];
    var pal = siteByCode(cfg.code);
    if (pal) gates.push({ id: pal.id, site: pal });
    cfg.built.forEach(function (s) { if (s.onRing) gates.push({ id: s.id, site: s }); });
    gates.forEach(function (g) {
      /* 성벽이 문·각루 몸체를 가로지르지 않도록 그 자리는 비워 둔다(문 모형이 잇는다) */
      g.gapR = g.site.base ? g.site.base.W / 2 + 1.6 : (g.site.span || 13) / 2;
    });
    var snap = cfg.snapR || 60;
    gates.forEach(function (g) {
      var ref = cfg.ringRef[g.id];
      if (!ref) { g.dx = 0; g.dz = 0; g.c = ctx.proj(g.site.lon, g.site.lat); return; }
      var pc = ctx.proj(g.site.lon, g.site.lat), pr = ctx.proj(ref[0], ref[1]);
      g.c = pc; g.dx = pc[0] - pr[0]; g.dz = pc[1] - pr[1];
    });
    function shift(wx, wz) {
      var dx = 0, dz = 0;
      for (var i = 0; i < gates.length; i++) {
        var g = gates[i];
        if (!g.dx && !g.dz) continue;
        var d = Math.hypot(wx - g.c[0], wz - g.c[1]);
        if (d >= snap) continue;
        var wgt = 1 - d / snap; wgt *= wgt;      /* 문에 가까울수록 그대로 따라온다 */
        dx += g.dx * wgt; dz += g.dz * wgt;
      }
      return [wx + dx, wz + dz];
    }
    var runs = 0, meters = 0, ends = [], obstacles = [];
    function inGap(q) {
      for (var i = 0; i < gates.length; i++) {
        if (Math.hypot(q[0] - gates[i].c[0], q[1] - gates[i].c[1]) < gates[i].gapR) return true;
      }
      return false;
    }
    cfg.ring.forEach(function (run) {
      var cur = [];
      run.forEach(function (p) {
        var q = ctx.proj(p[0], p[1]);
        var w = shift(q[0], q[1]);
        if (inGap(w)) { if (cur.length > 1) ends.push(cur); cur = []; return; }
        cur.push(w);
      });
      if (cur.length > 1) ends.push(cur);
    });
    var pieces = ends; ends = [];
    pieces.forEach(function (path) {
      for (var i = 1; i < path.length; i++) meters += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      if (buildWallRun(rc, path, st)) runs++;
      ends.push(path[0], path[path.length - 1]);
      /* 걷기 충돌 — 구간별 얇은 띠(닫힌 고리로 만들면 온 성 안이 막힌다) */
      var band = wallRing(path, st.baseW);
      if (band.length >= 6) obstacles.push(band);
    });
    /* 문 앞 연결 — 문 앞에서 끊긴 성벽 끝을 문 육축 옆까지 잇는다 */
    gates.forEach(function (g) {
      if (!g.site.base) return;            /* 각루(방화수류정)는 성벽이 몸체 아래로 지나므로 잇지 않는다 */
      if (!cfg.ringRef[g.id] && !g.c) return;
      var half = ((g.site.base ? g.site.base.W : 16) / 2) + 1.6;
      var near = ends.slice().sort(function (a, b) {
        return Math.hypot(a[0] - g.c[0], a[1] - g.c[1]) - Math.hypot(b[0] - g.c[0], b[1] - g.c[1]);
      }).slice(0, 2);
      near.forEach(function (e) {
        var d = Math.hypot(e[0] - g.c[0], e[1] - g.c[1]);
        if (d < 2 || d > 420) return;
        /* 1215: 성벽 끝이 문의 폭 안(문 앞·뒤 축 위)에 있으면 연결 벽이 홍예를 가로지르므로 잇지 않는다 */
        var tb = (g.site.bearing || 0) * D2R, ul = (e[0] - g.c[0]) * Math.cos(tb) + (e[1] - g.c[1]) * Math.sin(tb);
        if (Math.abs(ul) < g.site.base.W / 2 + 0.5) return;
        var ux = (e[0] - g.c[0]) / d, uz = (e[1] - g.c[1]) / d;
        var f = [g.c[0] + ux * half, g.c[1] + uz * half];
        if (buildWallRun(rc, [e, f], st)) { runs++; meters += Math.max(0, d - half); }
        var band = wallRing([e, f], st.baseW);
        if (band.length >= 6) obstacles.push(band);
      });
    });
    C2.triangles += rc.triangles;
    /* 1215: 문 통로(홍예 폭 × 육축 깊이+앞뒤 10m) 안에 중심이 놓인 성벽 충돌은 걷기를 막으므로 뺀다 */
    obstacles = obstacles.filter(function (ring) {
      var mx = 0, mz = 0;
      ring.forEach(function (q) { mx += q[0]; mz += q[1]; });
      mx /= ring.length; mz /= ring.length;
      for (var gi = 0; gi < gates.length; gi++) {
        var gg = gates[gi], st2 = gg.site;
        if (!gg.c || !st2.base || st2.waterGate || !st2.arches || !st2.arches.length) continue;
        var t2 = (st2.bearing || 0) * D2R, dx = mx - gg.c[0], dz = mz - gg.c[1];
        var uu = dx * Math.cos(t2) + dz * Math.sin(t2), vv = dx * Math.sin(t2) - dz * Math.cos(t2);
        var half = 0;
        st2.arches.forEach(function (ar) { half = Math.max(half, Math.abs(ar.u0), Math.abs(ar.u1)); });
        if (Math.abs(uu) < half && Math.abs(vv) < st2.base.D / 2 + 10) return false;
      }
      return true;
    });
    return { runs: runs, m: Math.round(meters), obstacles: obstacles };
  }

  /* ── 방화수류정(동북각루) — 용두 바위 위 2층 누각, ㄱ자 평면에 북·동 凸 ──────
   *  하층: 돌 아래단 + 전돌벽(총안) · 상층: 누마루 + 기둥 + 온돌방 + 계자난간
   *  지붕: 팔작지붕을 ㄱ자로 꺾고 툇칸마다 작은 지붕을 덧붙임 + 용마루 절병통 3마디
   */
  function buildPavilionSite(ctx, site) {
    var F = makeFrame(ctx.X0, ctx.Z0, site.bearing);
    var M = new Mesh();
    var baseY = 1.3;                       /* 기단 위 높이 */
    var upY = baseY + 2.6;                 /* 상층 마루(하층바닥~상층바닥 2.6m 기록) */
    var UW = 10.8, UD = 7.2;               /* 상층 동서 3칸 × 남북 2칸 */
    var upTop = upY + 3.4;
    /* 용두 바위 — 기단 아래를 받치는 돌덩이 */
    for (var i = 0; i < 10; i++) {
      var a = i * 0.63, rr = 4.4 + (i % 4) * 1.3;
      var ru = Math.cos(a) * rr, rv = Math.sin(a) * rr * 0.72;
      M.box(F, ru - 2.1, ru + 2.1, rv - 1.5, rv + 1.5, -2.6 + (i % 3) * 0.4, baseY - 0.3, i % 2 ? C.stoneDark : C.stone);
    }
    /* 기단 — 남측 5단 돌계단 */
    M.box(F, -UW / 2 - 1.0, UW / 2 + 1.0, -UD / 2 - 1.0, UD / 2 + 1.0, baseY - 0.95, baseY, C.stoneLight);
    for (var stp = 0; stp < 5; stp++) {
      var sy = baseY * (5 - stp) / 5;
      M.box(F, -1.5, 1.5, -UD / 2 - 1.0 - (5 - stp) * 0.4, -UD / 2 - 0.6 - (4 - stp) * 0.4, sy - 0.2, sy, C.stone);
    }
    /* 하층 — 돌 아래단 + 전돌벽 + 총안 */
    M.box(F, -UW / 2 - 0.35, UW / 2 + 0.35, -UD / 2 - 0.35, UD / 2 + 0.35, baseY, baseY + 0.95, C.stone);
    M.box(F, -UW / 2 - 0.3, UW / 2 + 0.3, -UD / 2 - 0.3, UD / 2 + 0.3, baseY + 0.95, upY - 0.3, C.brick);
    for (var k = -3; k <= 3; k++) {
      var uu = k * 1.5;
      M.box(F, uu - 0.22, uu + 0.22, -UD / 2 - 0.34, -UD / 2 - 0.24, baseY + 1.5, baseY + 1.78, TUNNEL);
      M.box(F, uu - 0.22, uu + 0.22, UD / 2 + 0.24, UD / 2 + 0.34, baseY + 1.5, baseY + 1.78, TUNNEL);
      M.box(F, -UW / 2 - 0.34, -UW / 2 - 0.24, uu - 0.22, uu + 0.22, baseY + 1.5, baseY + 1.78, TUNNEL);
    }
    /* 상층 누마루 + 북·동 凸 돌출 퇴마루 */
    M.box(F, -UW / 2 - 0.8, UW / 2 + 0.8, -UD / 2 - 0.8, UD / 2 + 0.8, upY - 0.3, upY, C.woodLight);
    M.box(F, -UW / 2 - 0.95, UW / 2 + 0.95, -UD / 2 - 0.95, UD / 2 + 0.95, upY - 0.62, upY - 0.3, C.woodDark);
    M.box(F, -2.9, 2.9, UD / 2 + 0.8, UD / 2 + 3.6, upY - 0.3, upY, C.woodLight);                 /* 북 돌출 */
    M.box(F, UW / 2 + 0.8, UW / 2 + 3.4, -UD / 2 - 0.8, UD / 2 + 0.8, upY - 0.3, upY, C.woodLight); /* 동 돌출 */
    /* 기둥 3×2 + 온돌방 */
    for (var ix = 0; ix <= 3; ix++) for (var iz = 0; iz <= 2; iz++) {
      var cu = -UW / 2 + UW * ix / 3, cv = -UD / 2 + UD * iz / 2;
      M.box(F, cu - 0.19, cu + 0.19, cv - 0.19, cv + 0.19, upY, upTop, C.wood);
    }
    M.box(F, -1.7, 1.7, -1.4, 1.4, upY, upY + 2.7, C.wallCream);
    M.box(F, -1.75, 1.75, -1.45, -1.35, upY + 0.9, upY + 2.4, C.woodDark);   /* 만자 장지 */
    /* 돌출 퇴칸 기둥 */
    [-1, 1].forEach(function (sd) {
      M.box(F, sd * 2.6 - 0.18, sd * 2.6 + 0.18, UD / 2 + 3.3 - 0.18, UD / 2 + 3.3 + 0.18, upY, upTop - 0.3, C.wood);
      M.box(F, UW / 2 + 3.15 - 0.18, UW / 2 + 3.15 + 0.18, sd * 2.6 - 0.18, sd * 2.6 + 0.18, upY, upTop - 0.3, C.wood);
    });
    /* 창방(머리띠) */
    M.box(F, -UW / 2 - 0.28, UW / 2 + 0.28, -UD / 2 - 0.28, UD / 2 + 0.28, upTop - 0.42, upTop, C.woodDark);
    /* 난간 — 계자난간(사방) + 북측 평난간 */
    function rail(u0, u1, v0, v1) {
      var segs = [[u0, v0, u1, v0], [u1, v0, u1, v1], [u1, v1, u0, v1], [u0, v1, u0, v0]];
      segs.forEach(function (s) {
        var L = Math.hypot(s[2] - s[0], s[3] - s[1]) || 1;
        M.box(F, Math.min(s[0], s[2]) - 0.06, Math.max(s[0], s[2]) + 0.06, Math.min(s[1], s[3]) - 0.06, Math.max(s[1], s[3]) + 0.06,
          upY + 0.98, upY + 1.1, C.wood);
        M.box(F, Math.min(s[0], s[2]) - 0.05, Math.max(s[0], s[2]) + 0.05, Math.min(s[1], s[3]) - 0.05, Math.max(s[1], s[3]) + 0.05,
          upY + 0.32, upY + 0.42, C.wood);
      });
    }
    rail(-UW / 2 - 0.75, UW / 2 + 0.75, -UD / 2 - 0.75, UD / 2 + 0.75);
    rail(-2.85, 2.85, UD / 2 + 0.85, UD / 2 + 3.0);           /* 북 퇴마루 난간 */
    rail(UW / 2 + 0.85, UW / 2 + 3.35, -UD / 2 - 0.75, UD / 2 + 0.75); /* 동 퇴마루 난간 */
    /* 지붕 — 주 지붕(팔작) + 동·북 돌출부 작은 팔작(툇칸마다 덧붙인 지붕) */
    function ringF(u0, u1, v0, v1) { return [F(u0, v0), F(u1, v0), F(u1, v1), F(u0, v1)]; }
    /* 주 지붕(동서) + 동측에서 북으로 꺾이는 지붕(남북) — ㄱ자로 꺾인 지붕 덩어리 */
    addRoof(ctx, ringF(-UW / 2 - 0.4, UW / 2 + 0.4, -UD / 2 - 0.4, UD / 2 + 0.4), upTop, 'paljak',
            { overhang: 1.4, rise: 3.9, rings: 6 });
    addRoof(ctx, ringF(UW / 2 - 1.4, UW / 2 + 3.4, -UD / 2 - 0.4, UD / 2 + 3.4), upTop - 0.35, 'ujingak',
            { overhang: 1.15, rise: 3.2, rings: 6 });
    /* 용마루 절병통 3마디 + 용두 */
    var ridgeY = upTop + 3.9;
    [0, 1, 2].forEach(function (n) {
      var w = 0.62 - n * 0.12, h = 0.55;
      M.box(F, -w, w, -w, w, ridgeY - 0.15 + n * h, ridgeY - 0.15 + (n + 1) * h, C.stoneLight);
    });
    [-1, 1].forEach(function (sd) {
      M.box(F, sd * (UW / 2 - 0.2) - 0.3, sd * (UW / 2 - 0.2) + 0.3, -0.25, 0.25, ridgeY - 0.1, ridgeY + 0.5, C.woodDark);
    });
    var mesh = new ctx.THREE.Mesh(M.geometry(ctx.THREE), ctx.mat);
    mesh.name = 'heritage_' + site.id;
    ctx.group.add(mesh);
    ctx.triangles += M.n / 3;
    ctx.obstacles.push(rectRing(F, -UW / 2 - 1.0, UW / 2 + 1.0, -UD / 2 - 1.0, UD / 2 + 1.0));

    /* 용연(龍淵) — 각루 북쪽 못. 지도 자료에 물 폴리곤이 없어 지형을 따라 작은 못으로 그린다 */
    var pond = site.pond || { u: -5, v: 32, rx: 23, rz: 13 };
    var W2 = new Mesh(), wc = [0.33, 0.58, 0.84], N = 22;
    function ppu(t) { return [pond.u + Math.cos(t) * pond.rx, pond.v + Math.sin(t) * pond.rz]; }
    var hi = -1e9;
    for (var pi = 0; pi < N; pi++) {
      var t = Math.PI * 2 * pi / N, q = ppu(t), wq = F(q[0], q[1]);
      hi = Math.max(hi, ctx.ground(wq[0], wq[1]) || 0);
    }
    hi = Math.max(hi, ctx.ground(F(pond.u, pond.v)[0], F(pond.u, pond.v)[1]) || 0);
    var wy = hi + 0.18;
    var cc = F(pond.u, pond.v);
    for (var pj = 0; pj < N; pj++) {
      var t0 = Math.PI * 2 * pj / N, t1 = Math.PI * 2 * (pj + 1) / N;
      var a = ppu(t0), b2 = ppu(t1), wa = F(a[0], a[1]), wb = F(b2[0], b2[1]);
      W2.tri([cc[0], wy, cc[1]], [wa[0], wy, wa[1]], [wb[0], wy, wb[1]], wc, 1.0);   /* 못 수면 */
      /* 못 둑 — 물가를 따라 이어지는 낮은 돌단 */
      var ga = ctx.ground(wa[0], wa[1]) || 0, gb = ctx.ground(wb[0], wb[1]) || 0;
      W2.quad([wa[0], Math.min(ga, gb) - 0.5, wa[1]], [wb[0], Math.min(ga, gb) - 0.5, wb[1]],
              [wb[0], wy + 0.22, wb[1]], [wa[0], wy + 0.22, wa[1]], C.stoneDark);
    }
    var pm = new ctx.THREE.Mesh(W2.geometry(ctx.THREE), ctx.mat);
    pm.name = 'heritage_yongyeon';
    pm.renderOrder = 1;
    ctx.group.add(pm);
    ctx.triangles += W2.n / 3;
    return mesh;
  }

  function stats() {
    return { version: VERSION, sites: STATE.sites, triangles: STATE.triangles, walls: STATE.walls,
             walls_m: STATE.walls_m, obstacles: STATE.obstacles, roofs: STATE.roofs, loaded: STATE.loaded,
             buildMs: STATE.buildMs || 0 };
  }

  return { VERSION: VERSION, SITES: SITES, SUWON: SUWON, siteByCode: siteByCode, init: init, stats: stats,
           _setWalls: function (o) { root.HERITAGE_WALLS = o; } };
});
