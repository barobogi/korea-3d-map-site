/*!
 * heritage_palace.js — 1209_PM_06 전각·지붕형 문화재 모형 7곳 (피망)
 *
 * 무엇을 하나
 *   궁궐·행궁·사묘·주택의 **전각(지붕형) 틀** 하나로 7곳을 세운다.
 *   지붕은 저장소의 한옥 지붕 생성기 vendor/hanok_roof.js(HanokRoof.buildRoof)를 그대로 불러
 *   팔작(paljak)·맞배(matbae) 두 형식만 쓴다. 건물 몸체(기단·기둥·벽·창방·계단)는 이 파일이 직접 계산한다.
 *   석조전은 근대 서양식 석조건축이므로 한옥 틀을 쓰지 않고 **신고전주의 석조 틀**(기단·열주·페디먼트·
 *   코니스·난간)로 따로 세운다(§ 아래 stoneHall 참고). 이 판단은 보고서에도 적었다.
 *
 * 지도 규칙(기존 방식과 동일)
 *   · 좌표계: app.html 과 같은 x=동, z=남(m), y=위(m). 지역 중심 기준 상대좌표.
 *   · 모형 자리의 상자 건물은 숨긴다 → window.lmHit 체인에 이 모형들의 외곽 사각형 판정을 덧붙인다.
 *   · blocks3d 명소 블록(같은 자리에 서는 일반 블록 모형)은 window.palacePointHit 로 건너뛴다.
 *   · 걷기 충돌: 몸체 메시에 userData.wmSolid=true 를 표시한다(1209_PM_02 규칙). 그리고 걷기 모듈이
 *     WalkMode.addObstacles 를 제공하면(성문·성곽 패치와 같은 함수) 발자국 고리를 같은 판정에 넣는다.
 *     addObstacles 가 아직 없는 main 에서는 아무 일도 하지 않는다.
 *   · 지형 안착: 발자국 네 귀퉁이+중심의 Terrain3D 높이를 재서 가장 낮은 지점보다 아래에서 시작하는
 *     석축 기단을 깔고, 마루·벽은 가장 높은 지점 위에 올린다(공중에 뜸/파묻힘 방지).
 *
 * 치수·형식 근거(공개 자료)
 *   · 근정전: 국보 223, 정면 5칸(30m)·측면 5칸(21m) 중층 팔작지붕 다포, 2중 월대.
 *   · 인정전: 국보 225, 정면 5칸·측면 4칸 중층 팔작지붕 겹처마, 2단 월대.
 *   · 종묘 정전: 국보 227, 정면 19칸(약 101m)·측면 3칸(약 12.6m) 단층 홑처마 맞배지붕, 건평 1,270㎡.
 *   · 석조전: 사적, 정면 54.2m·측면 31m, 지하 1층+지상 2층(외관 3층) 신고전주의 석조, 도리스 열주·중앙 페디먼트.
 *   · 경기전 정전: 보물 1578, 정면 3칸·측면 3칸 맞배지붕 겹처마 다포, 앞 1칸 첨각(정자각), 좌우 익랑·월랑.
 *   · 화성행궁 봉수당: 정면 7칸 팔작지붕, 월대·어로, 좌우 행랑과 중양문.
 *   · 오죽헌: 보물 165, 정면 3칸·측면 2칸 단층 겹처마 팔작지붕(대청 2칸 + 온돌방 1칸).
 *   · 발자국 치수·방위: 저장소 타일(OSM ODbL 1.0) 건물 외곽선의 최소외접사각형을 참고하고,
 *     제원이 있는 건물은 제원값을 우선했다.
 *
 * License: 코드·지오메트리 자체 제작. 외부 모델·사진·텍스처 0건. 좌표·치수 근거는 공개 자료·OSM ODbL 1.0.
 */
(function () {
  if (window.PALACE_HERITAGE) return;
  'use strict';

  /* ── 색(지도 낮 팔레트) ─────────────────────────────────────────────── */
  function srgb(h) {
    var r = ((h >> 16) & 255) / 255, g = ((h >> 8) & 255) / 255, b = (h & 255) / 255;
    function lin(v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return [lin(r), lin(g), lin(b)];
  }
  var C = {
    stone: srgb(0xc2bbaa), granite: srgb(0xb0a998), stoneD: srgb(0x968f80),
    wood: srgb(0x9d4b32), woodD: srgb(0x76351f), woodL: srgb(0xb87551),
    deck: srgb(0xc7a06a), deckD: srgb(0xa47f52),
    wall: srgb(0xf2ecdc), paper: srgb(0xf7f2e7), door: srgb(0x8a5636),
    beam: srgb(0x7f3b26), rail: srgb(0x9d4b32), bronze: srgb(0x8a6e46),
    slate: srgb(0x9aa3ad), slateD: srgb(0x7f8894), glass: srgb(0x3b4753), glassL: srgb(0x7d8d99),
    graniteL: srgb(0xcfc9b8)
  };
  var LIGHT = (function () { var v = [-0.42, 0.78, 0.46], n = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / n, v[1] / n, v[2] / n]; })();

  /* ── 정점 버퍼 ─────────────────────────────────────────────────────── */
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
  /* 회전 사각기둥: (cx,cz) 중심, y0~y1, 폭 w(X)·깊이 d(Z), yaw */
  Buf.prototype.box = function (cx, cz, w, d, y0, y1, yaw, col) {
    if (y1 - y0 < 0.015 || w <= 0 || d <= 0) return;
    var ca = Math.cos(yaw), sa = Math.sin(yaw);
    function W(px, pz) { return [cx + px * ca + pz * sa, cz - px * sa + pz * ca]; }
    var hw = w / 2, hd = d / 2, y0v = y0, y1v = y1;
    var A = W(-hw, -hd), B2 = W(hw, -hd), C2 = W(hw, hd), D2 = W(-hw, hd);
    var f = [[A, y0v], [B2, y0v], [C2, y0v], [D2, y0v]];
    /* 위·아래 */
    this.face([A[0], y0v, A[1]], [B2[0], y0v, B2[1]], [C2[0], y0v, C2[1]], col);
    this.face([A[0], y0v, A[1]], [C2[0], y0v, C2[1]], [D2[0], y0v, D2[1]], col);
    this.face([A[0], y1v, A[1]], [C2[0], y1v, C2[1]], [B2[0], y1v, B2[1]], col);
    this.face([A[0], y1v, A[1]], [D2[0], y1v, D2[1]], [C2[0], y1v, C2[1]], col);
    /* 옆 4면 */
    this.quad([A[0], y0v, A[1]], [B2[0], y0v, B2[1]], [B2[0], y1v, B2[1]], [A[0], y1v, A[1]], col);
    this.quad([B2[0], y0v, B2[1]], [C2[0], y0v, C2[1]], [C2[0], y1v, C2[1]], [B2[0], y1v, B2[1]], col);
    this.quad([C2[0], y0v, C2[1]], [D2[0], y0v, D2[1]], [D2[0], y1v, D2[1]], [C2[0], y1v, C2[1]], col);
    this.quad([D2[0], y0v, D2[1]], [A[0], y0v, A[1]], [A[0], y1v, A[1]], [D2[0], y1v, D2[1]], col);
  };
  Buf.prototype.geometry = function (THREE) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.computeBoundingSphere();
    return g;
  };

  /* ── 지형 ──────────────────────────────────────────────────────────── */
  function terr(x, z) {
    /* 화면에 실제로 그려진 지형 메시 높이(meshH)를 우선 읽는다 — Terrain3D.h 는 격자 원본값이라
       메시(200m 칸)와 어긋나는 곳에서 모형이 땅에 묻히거나 뜬다(화성행궁 실측에서 확인). */
    try {
      if (window.Terrain3D) {
        if (Terrain3D.meshH) return Terrain3D.meshH(x, z) || 0;
        if (Terrain3D.h) return Terrain3D.h(x, z) || 0;
      }
    } catch (e) { }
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

  /* ── 전각 1동 ──────────────────────────────────────────────────────────
   * o = {x,z 중심, w,d 몸체, yaw, kind:'hall'|'shrine'|'open'|'gate',
   *      storey:1|2, lower: 아래층 높이, wall: 상층 벽 높이, base: 기단 덧높이,
   *      bx,bz 칸수, col 기둥 굵기, roof:'paljak'|'matbae', eave2 겹처마, ov 처마}
   */
  function hanok(B, roofs, o) {
    var ca = Math.cos(o.yaw), sa = Math.sin(o.yaw);
    function W2(px, pz) { return [o.x + px * ca + pz * sa, o.z - px * sa + pz * ca]; }
    var sp = spanY(o.x, o.z, o.w + 2.0, o.d + 2.0, o.yaw);
    var hmin = sp[0], hmax = sp[1];

    /* 기단: 가장 높은 지점 위 0.4m 에서 시작, 경사면은 여러 단으로 물러쌓기 */
    var baseTop = hmax + 0.4 + (o.base || 0);
    var drop = Math.min(8.0, (baseTop - hmin) + 1.4);
    var tiers = Math.max(2, Math.min(5, Math.round(drop / 1.7)));
    for (var ti = 0; ti < tiers; ti++) {
      var y1 = baseTop - drop * ti / tiers;
      var y0 = baseTop - drop * (ti + 1) / tiers;
      var grow = (tiers - 1 - ti) * 0.6;
      B.box(o.x, o.z, o.w + 1.1 + grow * 2, o.d + 1.1 + grow * 2, y0, y1, o.yaw,
        ti % 2 ? C.granite : C.stone);
    }
    B.box(o.x, o.z, o.w + 1.0, o.d + 1.0, baseTop - 0.24, baseTop, o.yaw, C.graniteL);

    /* 정면 계단 */
    var steps = Math.max(2, Math.min(8, Math.round((baseTop - hmin) / 0.32)));
    for (var s = 0; s < steps; s++) {
      var yy = baseTop - (baseTop - hmin) * (s + 1) / steps;
      var q = W2(0, o.d / 2 + 1.3 + (steps - s) * 0.36);
      B.box(q[0], q[1], Math.min(7.0, o.w * 0.35), 0.38, yy - 0.22, yy, o.yaw, C.stone);
    }

    var floorY = baseTop;
    var s1 = o.storey === 2;
    var lowerH = s1 ? (o.lower || 6.4) : 0;
    var upY = floorY + lowerH;
    var wallH = o.wall || (s1 ? 4.0 : 3.6);
    var topY = upY + wallH;
    var bx = o.bx || 4, bz = o.bz || 2, colSz = o.col || 0.52;

    /* 아래층 기둥(중층 전각) + 하층 벽체 띠 */
    if (s1) {
      B.box(o.x, o.z, o.w - 0.6, o.d - 0.6, floorY, floorY + 0.6, o.yaw, C.stone);
      for (var ix = 0; ix <= bx; ix++) for (var iz = 0; iz <= bz; iz++) {
        var px = -o.w / 2 + 0.55 + (o.w - 1.1) * ix / bx;
        var pz = -o.d / 2 + 0.55 + (o.d - 1.1) * iz / bz;
        var q2 = W2(px, pz);
        B.box(q2[0], q2[1], colSz, colSz, floorY, upY, o.yaw, C.woodD);
      }
      /* 하층 벽은 기둥 사이를 채우되 문(어두운 목재)으로 읽히게 하고, 위에 회벽 띠를 둔다 */
      B.box(o.x, o.z, o.w - 1.2, o.d - 1.2, floorY + 0.5, upY - 3.1, o.yaw, C.door);
      B.box(o.x, o.z, o.w - 1.15, o.d - 1.15, upY - 3.1, upY - 2.2, o.yaw, C.wall);
      B.box(o.x, o.z, o.w + 0.2, o.d + 0.2, upY - 0.7, upY - 0.2, o.yaw, C.beam);
    }

    /* 마루(상층 바닥) */
    B.box(o.x, o.z, o.w + 1.2, o.d + 1.2, upY - 0.42, upY, o.yaw, C.deck);
    B.box(o.x, o.z, o.w + 1.35, o.d + 1.35, upY - 0.75, upY - 0.42, o.yaw, C.deckD);

    /* 벽체 */
    if (o.kind === 'hall' || o.kind === 'shrine') {
      B.box(o.x, o.z, o.w - 0.3, o.d - 0.3, upY, topY, o.yaw, C.wall);
      /* 정면 문짝 띠 + 후면 창호 */
      var qf = W2(0, o.d / 2 - 0.4);
      B.box(qf[0], qf[1], o.w - 2.0, 0.24, upY + wallH * 0.14, upY + wallH * 0.86, o.yaw, C.door);
      var qb = W2(0, -o.d / 2 + 0.4);
      B.box(qb[0], qb[1], o.w - 2.4, 0.22, upY + wallH * 0.22, upY + wallH * 0.8, o.yaw, C.paper);
    } else if (o.kind === 'open') {
      /* 대청: 벽 없이 기둥·난간만 (오죽헌 대청) */
      var qd = W2(-o.w * 0.18, 0);
      B.box(qd[0], qd[1], o.w * 0.5, o.d - 0.5, upY, upY + 0.35, o.yaw, C.deck);
    }

    /* 기둥 */
    for (var ax = 0; ax <= bx; ax++) for (var az = 0; az <= bz; az++) {
      var ex = -o.w / 2 + 0.35 + (o.w - 0.7) * ax / bx;
      var ez = -o.d / 2 + 0.35 + (o.d - 0.7) * az / bz;
      var q3 = W2(ex, ez);
      if (o.kind === 'open' && az > 0 && az < bz && ax > 0 && ax < bx) continue;
      B.box(q3[0], q3[1], colSz, colSz, upY, topY, o.yaw, C.wood);
      /* 초석 */
      B.box(q3[0], q3[1], colSz + 0.3, colSz + 0.3, upY - 0.18, upY + 0.05, o.yaw, C.granite);
    }
    /* 창방(기둥 위 가로재) */
    B.box(o.x, o.z, o.w + 0.3, o.d + 0.3, topY - 0.5, topY + 0.06, o.yaw, C.beam);
    B.box(o.x, o.z, o.w + 0.5, o.d + 0.5, topY - 0.95, topY - 0.5, o.yaw, C.woodD);
    /* 다포·공포 자리(처마 밑 띠) */
    B.box(o.x, o.z, o.w + 0.8, o.d + 0.8, topY - (o.eave2 ? 0.95 : 0.7), topY - 0.3, o.yaw, C.woodL);

    /* 난간(월대 위) */
    if (o.rail) {
      var rw = o.w + 5.0, rd = o.d + 5.0;
      [[-rw / 2, -rd / 2, rw / 2, -rd / 2], [rw / 2, -rd / 2, rw / 2, rd / 2],
       [rw / 2, rd / 2, -rw / 2, rd / 2], [-rw / 2, rd / 2, -rw / 2, -rd / 2]].forEach(function (L) {
        var cx = (L[0] + L[2]) / 2, cz = (L[1] + L[3]) / 2, len = Math.hypot(L[2] - L[0], L[3] - L[1]);
        var q6 = W2(cx, cz), alongX = Math.abs(L[2] - L[0]) >= Math.abs(L[3] - L[1]);
        B.box(q6[0], q6[1], alongX ? len : 0.16, alongX ? 0.16 : len, baseTop + 0.72, baseTop + 0.86, o.yaw, C.stoneD);
        var n = Math.max(2, Math.round(len / 3.2));
        for (var i = 0; i <= n; i++) {
          var t = i / n, q7 = W2(L[0] + (L[2] - L[0]) * t, L[1] + (L[3] - L[1]) * t);
          B.box(q7[0], q7[1], 0.3, 0.3, baseTop, baseTop + 0.9, o.yaw, C.stone);
        }
      });
    }

    /* 지붕 */
    function ring(w, d) {
      var r = [];
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (sg) { r.push(W2(sg[0] * w / 2, sg[1] * d / 2)); });
      return r;
    }
    var ov = o.ov || 1.35;
    /* 맞배지붕 박공면(삼각 벽) — 지붕 생성기는 지붕면만 만들므로 끝면을 벽으로 막는다 */
    if ((o.roof || 'paljak') === 'matbae') {
      var rise = Math.min(5.4, Math.max(2.0, (o.d || 8) * 0.28));
      /* 지붕 생성기는 긴 변에 용마루를 놓는다 → 긴 변의 양 끝을 박공면으로 막는다 */
      var alongX = o.w >= o.d;
      [-1, 1].forEach(function (sd) {
        if (alongX) {
          var xe = sd * (o.w / 2 + ov);
          var A2 = W2(xe, -o.d / 2 - ov), B2 = W2(xe, o.d / 2 + ov), C2 = W2(xe, 0);
          B.face([A2[0], topY + 0.05, A2[1]], [B2[0], topY + 0.05, B2[1]], [C2[0], topY + 0.1 + rise, C2[1]], C.wall);
        } else {
          var ze = sd * (o.d / 2 + ov);
          var A3 = W2(-o.w / 2 - ov, ze), B3 = W2(o.w / 2 + ov, ze), C3 = W2(0, ze);
          B.face([A3[0], topY + 0.05, A3[1]], [B3[0], topY + 0.05, B3[1]], [C3[0], topY + 0.1 + rise, C3[1]], C.wall);
        }
      });
    }
    roofs.push({ ring: ring(o.w, o.d), baseY: topY + 0.1, type: o.roof || 'paljak',
      opt: { overhang: ov * (o.eave2 ? 1.18 : 1.0), rise: Math.min(5.4, Math.max(2.0, (o.d || 8) * 0.28)),
        cornerLift: o.roof === 'matbae' ? 0.16 : 0.26, rings: 8,
        gableFrac: o.roof === 'matbae' ? 0.5 : 0.42 }, tint: 0.86 });
    return { topY: topY, hmin: hmin, hmax: hmax, baseTop: baseTop, baseBot: baseTop - drop,
      embed: +(hmin - (baseTop - drop)).toFixed(2) };
  }

  /* ── 석조전: 신고전주의 석조 틀 ─────────────────────────────────────── */
  function stoneHall(B, o) {
    var yaw = o.yaw, ca = Math.cos(yaw), sa = Math.sin(yaw);
    function W2(px, pz) { return [o.x + px * ca + pz * sa, o.z - px * sa + pz * ca]; }
    var sp = spanY(o.x, o.z, o.w + 6, o.d + 6, yaw), hmin = sp[0], hmax = sp[1];
    var baseTop = hmax + 0.5, drop = Math.min(6, baseTop - hmin + 1.6);
    B.box(o.x, o.z, o.w + 6.0, o.d + 6.0, hmin - 1.2, baseTop - 1.9, yaw, C.stoneD);   /* 지층 기단 */
    B.box(o.x, o.z, o.w + 3.2, o.d + 3.2, baseTop - 1.9, baseTop, yaw, C.granite);        /* 러스티케이션 */
    var fh = 4.7, y = baseTop + 0.6, w = o.w, d = o.d;
    for (var f = 0; f < 3; f++) {
      var y0 = y + f * fh, y1 = y0 + fh;
      B.box(o.x, o.z, w, d, y0, y1 - 0.5, yaw, f === 0 ? C.stone : C.graniteL);
      /* 층별 창(어두운 유리) — 정면·측면 */
      var nf = Math.max(3, Math.round(w / 4.2));
      for (var i = 0; i < nf; i++) {
        var px = -w / 2 + w * (i + 0.5) / nf, q = W2(px, d / 2 + 0.06);
        B.box(q[0], q[1], Math.min(2.3, w / nf * 0.56), 0.3, y0 + 0.9, y1 - 1.3, yaw, C.glass);
        var q2 = W2(px, -d / 2 - 0.06);
        B.box(q2[0], q2[1], Math.min(2.3, w / nf * 0.56), 0.3, y0 + 0.9, y1 - 1.3, yaw, C.glass);
      }
      var ns = Math.max(2, Math.round(d / 5.5));
      for (var k = 0; k < ns; k++) {
        var pz = -d / 2 + d * (k + 0.5) / ns;
        var q3 = W2(w / 2 + 0.06, pz); B.box(q3[0], q3[1], 0.3, Math.min(2.0, d / ns * 0.5), y0 + 0.9, y1 - 1.3, yaw, C.glass);
        var q4 = W2(-w / 2 - 0.06, pz); B.box(q4[0], q4[1], 0.3, Math.min(2.0, d / ns * 0.5), y0 + 0.9, y1 - 1.3, yaw, C.glass);
      }
      /* 코니스 */
      B.box(o.x, o.z, w + 0.9, d + 0.9, y1 - 0.5, y1, yaw, C.granite);
    }
    var topY = y + 3 * fh;
    /* 정면 열주(도리스) — 기둥 6개, 중앙 포르티코는 4m 돌출 */
    var portW = Math.min(w * 0.46, 24), portD = 4.2;
    var pc = W2(0, d / 2 + portD / 2);
    /* 포르티코 바닥(2단)과 계단 */
    B.box(pc[0], pc[1], portW + 1.2, portD + 0.6, baseTop - 0.9, baseTop - 0.2, yaw, C.granite);
    B.box(pc[0], pc[1], portW + 2.4, portD + 2.0, baseTop - 1.7, baseTop - 0.9, yaw, C.stoneD);
    for (var st = 0; st < 2; st++) {
      var qs = W2(0, d / 2 + portD + 1.2 + st * 0.45);
      B.box(qs[0], qs[1], portW + 1.0, 0.5, baseTop - 0.95 - st * 0.42, baseTop - 0.5 - st * 0.42, yaw, C.granite);
    }
    for (var c2 = 0; c2 < 6; c2++) {
      var cx2 = -portW / 2 + portW * (c2 + 0.5) / 6, qq = W2(cx2, d / 2 + portD - 0.5);
      B.box(qq[0], qq[1], 0.9, 0.9, baseTop - 0.2, topY - 1.1, yaw, C.graniteL);
      B.box(qq[0], qq[1], 1.25, 1.25, topY - 1.1, topY - 0.55, yaw, C.granite);
      B.box(qq[0], qq[1], 1.55, 1.55, baseTop - 0.2, baseTop + 0.15, yaw, C.granite);
      /* 어두운 현관문 뒤판(기둥 사이) */
      if (c2 < 5) {
        var qd = W2(cx2 + portW / 12, d / 2 + 0.15);
        B.box(qd[0], qd[1], portW / 6 - 0.3, 0.5, baseTop, topY - 2.4, yaw, C.glass);
      }
    }
    /* 포르티코 상부 엔타블레이처 */
    B.box(pc[0], pc[1], portW + 1.6, portD + 0.4, topY - 0.55, topY + 0.15, yaw, C.graniteL);
    /* 측면 부기둥(각 층 사이벽에 붙은 사각 피라스터) */
    for (var pf = 0; pf < 6; pf++) {
      var ppx = -w / 2 + 1.6 + (w - 3.2) * pf / 5;
      var q5 = W2(ppx, d / 2 + 0.35);
      B.box(q5[0], q5[1], 0.7, 0.55, baseTop, topY - 1.2, yaw, C.stoneD);
    }
    /* 중앙 페디먼트(삼각) — 앞뒤 두 면과 밑면을 막아 속이 비지 않게 한다 */
    var pw = portW + 2.4, ph = 3.4, pz0 = d / 2 + portD - 0.2;
    var A = W2(-pw / 2, pz0), Bq = W2(pw / 2, pz0), Cq = W2(0, pz0);
    var A2b = W2(-pw / 2, d / 2), B2b = W2(pw / 2, d / 2), C2b = W2(0, d / 2);
    var yb = topY + 0.15;
    B.face([A[0], yb, A[1]], [Bq[0], yb, Bq[1]], [Cq[0], yb + ph, Cq[1]], C.stoneD);
    B.face([A2b[0], yb, A2b[1]], [B2b[0], yb, B2b[1]], [C2b[0], yb + ph, C2b[1]], C.graniteL);
    B.quad([A[0], yb, A[1]], [Bq[0], yb, Bq[1]], [B2b[0], yb, B2b[1]], [A2b[0], yb, A2b[1]], C.stoneD);
    /* 페디먼트 위 얇은 처마 띠 */
    /* 옥상 난간 + 지붕 */
    var rw = w / 2 + 0.6, rd = d / 2 + 0.6;
    [[-rw, -rd, rw, -rd], [rw, -rd, rw, rd], [rw, rd, -rw, rd], [-rw, rd, -rw, -rd]].forEach(function (L) {
      var cx = (L[0] + L[2]) / 2, cz = (L[1] + L[3]) / 2, len = Math.hypot(L[2] - L[0], L[3] - L[1]);
      var q6 = W2(cx, cz), alongX = Math.abs(L[2] - L[0]) >= Math.abs(L[3] - L[1]);
      B.box(q6[0], q6[1], alongX ? len : 0.35, alongX ? 0.35 : len, topY + 0.55, topY + 0.95, yaw, C.granite);
    });
    B.box(o.x, o.z, w - 1.4, d - 1.4, topY, topY + 0.75, yaw, srgb(0x6d7681));
    B.box(o.x, o.z, w * 0.5, d * 0.5, topY + 0.7, topY + 1.55, yaw, srgb(0x8b959f));
    return { topY: topY + 1.55, baseTop: baseTop, hmin: hmin, hmax: hmax, embed: +(hmin - (hmin - 1.2)).toFixed(2) };
  }

  /* ── 7곳 ──────────────────────────────────────────────────────────────
   * part: {x,z 오프셋(m 동/남), w,d, front 정면방위(0=남), ...}
   */
  var SITES = [
    /* 1. 경복궁 근정전 — 국보 223, 30×21m, 2층, 팔작, 2중 월대. 기존 랜드마크 glb 를 대체한다. */
    { id: 'geunjeongjeon', code: '11110', name: '경복궁 근정전', lng: 126.97702, lat: 37.57861, r: 26,
      replace: ['geunjeongjeon'],
      parts: [{ x: -6.5, z: 10.0, w: 30.0, d: 21.0, front: 2, kind: 'hall', storey: 2,
        lower: 8.6, wall: 5.0, bx: 5, bz: 5, col: 0.62, roof: 'paljak', eave2: true, ov: 1.9, base: 1.2, rail: true }],
      extra: function (B, R, x, z, yaw) {
        /* 아래 월대(38×29) · 위 월대(34×24) */
        var p = spanY(x, z, 40, 31, yaw), hi = p[1];
        B.box(x, z, 39, 30, hi - 1.5, hi + 0.6, yaw, C.stone);
        B.box(x, z, 35, 25, hi + 0.6, hi + 1.5, yaw, C.granite);
        /* 답도(중앙 계단 띠) */
        B.box(x + Math.sin(yaw) * 19, z + Math.cos(yaw) * 19, 3.2, 4.0, hi - 0.6, hi + 0.55, yaw, C.graniteL);
      } },

    /* 2. 창덕궁 인정전 — 국보 225, 정면 5·측면 4칸(약 25×18m), 중층 팔작 겹처마, 2단 월대 */
    { id: 'injeongjeon', code: '11110', name: '창덕궁 인정전', lng: 126.99101, lat: 37.57962, r: 23,
      parts: [{ x: 10.4, z: 15.8, w: 25.0, d: 18.0, front: -6, kind: 'hall', storey: 2,
        lower: 8.0, wall: 4.6, bx: 5, bz: 4, col: 0.58, roof: 'paljak', eave2: true, ov: 1.75, base: 1.0 }],
      extra: function (B, R, x, z, yaw) {
        var p = spanY(x, z, 36, 28, yaw), hi = p[1];
        B.box(x, z, 34, 26, hi - 1.4, hi + 0.5, yaw, C.stone);
        B.box(x, z, 31, 23, hi + 0.5, hi + 1.35, yaw, C.granite);
        /* 동·서 복랑(행랑) — 담장 대신 낮은 맞배 행랑 2동 */
        [-1, 1].forEach(function (sd) {
          var q = [x + sd * 26 * Math.cos(yaw), z - sd * 26 * Math.sin(yaw)];
          var s = spanY(q[0], q[1], 7, 34, yaw);
          B.box(q[0], q[1], 6.2, 34, s[1], s[1] + 3.4, yaw, C.wall);
          B.box(q[0], q[1], 7.0, 35, s[1] + 3.4, s[1] + 3.9, yaw, C.beam);
          R.push({ ring: [[q[0] - 3.5, q[1] - 17.5], [q[0] + 3.5, q[1] - 17.5], [q[0] + 3.5, q[1] + 17.5], [q[0] - 3.5, q[1] + 17.5]],
            baseY: s[1] + 3.9, type: 'matbae', opt: { overhang: 1.1, rise: 2.2 } });
        });
      } },

    /* 3. 종묘 정전 — 국보 227, 정면 19칸(101m)·측면 3칸(12.6m), 단층 홑처마 맞배, 건평 1,270㎡ */
    { id: 'jongmyo', code: '11110', name: '종묘 정전', lng: 126.99478, lat: 37.57503, r: 58,
      parts: [{ x: 0, z: 4.0, w: 101.0, d: 12.6, front: 0, kind: 'shrine', storey: 1,
        wall: 6.2, bx: 19, bz: 3, col: 0.44, roof: 'matbae', eave2: false, ov: 1.5, base: 1.4 }],
      extra: function (B, R, x, z, yaw) {
        /* 넓은 월대(동서 105 · 남북 46m)와 신로 */
        var p = spanY(x, z + 16, 106, 48, yaw), hi = p[1];
        B.box(x, z + 16, 105, 46, hi - 2.2, hi - 0.9, yaw, C.stone);
        B.box(x, z + 16, 102, 43, hi - 0.9, hi - 0.2, yaw, C.granite);
        B.box(x, z + 22, 3.4, 30, hi - 0.2, hi + 0.12, yaw, C.graniteL);
        /* 좌우 월랑(5칸) */
        [-1, 1].forEach(function (sd) {
          var gx = x + sd * 53.5;
          B.box(gx, z + 6, 5.4, 17, terr(gx, z + 6) - 0.8, terr(gx, z + 6) + 4.2, yaw, C.wall);
          R.push({ ring: [[gx - 3, z - 3], [gx + 3, z - 3], [gx + 3, z + 15], [gx - 3, z + 15]],
            baseY: terr(gx, z + 6) + 4.2, type: 'matbae', opt: { overhang: 1.1, rise: 2.2 } });
        });
      } },

    /* 4. 덕수궁 석조전 — 사적, 정면 54.2×측면 31m, 외관 3층 신고전주의 석조 (한옥 틀 아님) */
    { id: 'seokjojeon', code: '11140', name: '덕수궁 석조전', lng: 126.97424, lat: 37.56636, r: 36,
      stone: { x: 0, z: 0, w: 54.2, d: 31.0, front: -4 } },

    /* 5. 전주 경기전 — 보물 1578, 정면 3·측면 3칸 맞배 겹처마, 앞 1칸 첨각, 좌우 익랑·월랑 */
    { id: 'gyeonggijeon', code: '52111', name: '전주 경기전', lng: 127.14979, lat: 35.81508, r: 24,
      parts: [
        { x: -4.1, z: -3.8, w: 12.6, d: 10.8, front: -5, kind: 'shrine', storey: 1,
          wall: 4.6, bx: 3, bz: 3, col: 0.42, roof: 'matbae', eave2: true, ov: 1.4, base: 0.8 },
        { x: -4.1, z: 6.6, w: 4.4, d: 4.4, front: -5, kind: 'open', storey: 1,
          wall: 3.4, bx: 1, bz: 1, col: 0.34, roof: 'matbae', eave2: false, ov: 1.0, base: 0.3 }
      ],
      extra: function (B, R, x, z, yaw) {
        [-1, 1].forEach(function (sd) {
          /* 익랑 2칸 · 월랑 4칸 (남쪽으로 길게) */
          var gx = x + sd * 11.2;
          var gz = z + 1.0;
          B.box(gx, gz, 4.6, 12.0, terr(gx, gz) - 0.7, terr(gx, gz) + 3.2, yaw, C.wall);
          R.push({ ring: [[gx - 2.8, gz - 6.6], [gx + 2.8, gz - 6.6], [gx + 2.8, gz + 6.6], [gx - 2.8, gz + 6.6]],
            baseY: terr(gx, gz) + 3.2, type: 'matbae', opt: { overhang: 1.0, rise: 1.9 } });
          var wx = x + sd * 14.2, wz = z + 11.5;
          B.box(wx, wz, 4.4, 9.0, terr(wx, wz) - 0.7, terr(wx, wz) + 3.0, yaw, C.wall);
          R.push({ ring: [[wx - 2.6, wz - 5.0], [wx + 2.6, wz - 5.0], [wx + 2.6, wz + 5.0], [wx - 2.6, wz + 5.0]],
            baseY: terr(wx, wz) + 3.0, type: 'matbae', opt: { overhang: 1.0, rise: 1.8 } });
        });
      } },

    /* 6. 수원 화성행궁 봉수당 — 정면 7칸 팔작, 월대·어로, 좌우 행랑과 중양문 */
    { id: 'hwaseong', code: '41115', name: '수원 화성행궁', lng: 127.01371, lat: 37.28184, r: 36,
      parts: [
        { x: 0, z: 0, w: 25.4, d: 9.4, front: -4, kind: 'hall', storey: 1,
          wall: 4.4, bx: 7, bz: 2, col: 0.46, roof: 'paljak', eave2: false, ov: 1.5, base: 0.9 },
        { x: 0, z: 30.0, w: 9.0, d: 5.2, front: -4, kind: 'gate', storey: 1,
          wall: 3.6, bx: 3, bz: 1, col: 0.34, roof: 'matbae', eave2: false, ov: 1.1, base: 0.2 }
      ],
      extra: function (B, R, x, z, yaw) {
        var p = spanY(x, z + 4, 32, 18, yaw), hi = p[1];
        B.box(x, z + 4, 31, 17, hi - 1.2, hi + 0.55, yaw, C.stone);
        B.box(x, z + 22, 3.2, 22, hi - 0.2, hi + 0.15, yaw, C.graniteL);   /* 어로 */
        [-1, 1].forEach(function (sd) {
          var gx = x + sd * 17.0, gz = z + 6.0;
          B.box(gx, gz, 4.6, 26, terr(gx, gz) - 0.8, terr(gx, gz) + 3.6, yaw, C.wall);
          R.push({ ring: [[gx - 2.8, gz - 13.4], [gx + 2.8, gz - 13.4], [gx + 2.8, gz + 13.4], [gx - 2.8, gz + 13.4]],
            baseY: terr(gx, gz) + 3.6, type: 'matbae', opt: { overhang: 1.05, rise: 2.0 } });
        });
      } },

    /* 7. 강릉 오죽헌 — 보물 165, 정면 3·측면 2칸(약 10×6.6m) 겹처마 팔작, 대청 2칸 + 온돌방 1칸 */
    { id: 'ojukheon', code: '51150', name: '강릉 오죽헌', lng: 128.87803, lat: 37.77892, r: 16,
      parts: [{ x: 0, z: 0, w: 10.2, d: 6.6, front: 120, kind: 'open', storey: 1,
        wall: 3.2, bx: 3, bz: 2, col: 0.34, roof: 'paljak', eave2: true, ov: 1.15, base: 0.7 }],
      extra: function (B, R, x, z, yaw) {
        /* 온돌방(동쪽 1칸) 벽 + 본가 쪽 낮은 담 */
        var q = [x + 3.4 * Math.cos(yaw), z - 3.4 * Math.sin(yaw)];
        B.box(q[0], q[1], 3.0, 6.0, terr(q[0], q[1]) + 0.7, terr(q[0], q[1]) + 3.4, yaw, C.wall);
        var wx = x - 10.6, wz = z - 2.4;
        B.box(wx, wz, 7.0, 5.4, terr(wx, wz) - 0.6, terr(wx, wz) + 2.8, yaw, C.wall);
        R.push({ ring: [[wx - 4.0, wz - 3.4], [wx + 4.0, wz - 3.4], [wx + 4.0, wz + 3.4], [wx - 4.0, wz + 3.4]],
          baseY: terr(wx, wz) + 2.8, type: 'matbae', opt: { overhang: 1.0, rise: 1.8 } });
      } }
  ];

  window.PALACE = SITES;

  /* ── 숨김 판정용 외곽 사각형(모형 생성 전에도 쓸 수 있게 데이터에서 계산) ── */
  SITES.forEach(function (s) {
    var ps = s.parts || (s.stone ? [s.stone] : []);
    s.rects = ps.map(function (p) {
      return { x: p.x, z: p.z, w: p.w + 5.0, d: p.d + 5.0, yaw: p.front * Math.PI / 180 };
    });
  });
  function pointInRect(dx, dz, w, d, yaw) {
    var ca = Math.cos(-yaw), sa = Math.sin(-yaw);
    var u = dx * ca + dz * sa, v = -dx * sa + dz * ca;
    return Math.abs(u) <= w / 2 && Math.abs(v) <= d / 2;
  }
  window.palacePointHit = function (lng, lat) {
    for (var i = 0; i < SITES.length; i++) {
      var s = SITES[i];
      var dx = (lng - s.lng) * 88800, dz = -(lat - s.lat) * 111000;
      if (Math.abs(dx) > s.r + 160 || Math.abs(dz) > s.r + 160) continue;
      if (dx * dx + dz * dz < s.r * s.r) return true;
      for (var k = 0; k < s.rects.length; k++) {
        var q = s.rects[k];
        if (pointInRect(dx - q.x, dz - q.z, q.w, q.d, q.yaw)) return true;
      }
    }
    return false;
  };

  /* 기존 lmHit 체인에 덧붙인다 */
  var baseLmHit = window.lmHit;
  window.lmHit = function (ring) {
    if (baseLmHit && baseLmHit(ring)) return true;
    var lon = 0, lat = 0, i;
    for (i = 0; i < ring.length; i++) { lon += ring[i][0]; lat += ring[i][1]; }
    return window.palacePointHit(lon / ring.length, lat / ring.length);
  };

  /* 기존 랜드마크 glb 중 이 모형이 대신하는 것 */
  window.PALACE_REPLACE = (function () {
    var a = [];
    SITES.forEach(function (s) { if (s.replace) a = a.concat(s.replace); });
    return a;
  })();

  window.addPalaceHeritage = function (base, clon, clat, xzf, add, alive) {
    if (!window.THREE || !window.HanokRoof) return 0;
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    var meshes = 0, tris = 0, solid = [];
    var roofMat = window.HanokRoof.createMaterial(window.THREE, { fogColor: 0xdfe9ee, fogNear: 3500, fogFar: 9000,
      ribPeriod: 0.52, rowPeriod: 0.95 });
    for (var i = 0; i < SITES.length; i++) {
      var s = SITES[i];
      var p = xzf(s.lng, s.lat);
      var d0 = Math.hypot(p[0], p[1]);
      if (d0 > 32000) continue;
      if (d0 > 12000 && String(s.code) !== String(window.CODE || '')) continue;
      var B = new Buf(), roofs = [], seats = [];
      s._seat = seats;
      try {
        if (s.stone) {
          var info0 = stoneHall(B, { x: p[0] + s.stone.x, z: p[1] + s.stone.z, w: s.stone.w, d: s.stone.d,
            yaw: s.stone.front * Math.PI / 180 });
          seats.push({ i: 0, part: 'stone', floor: +info0.baseTop.toFixed(2), top: +info0.topY.toFixed(2),
            terrMin: +info0.hmin.toFixed(2), terrMax: +info0.hmax.toFixed(2), embed: info0.embed });
          var yawS = s.stone.front * Math.PI / 180, ca = Math.cos(yawS), sa = Math.sin(yawS);
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (sg) {
            var px = sg[0] * (s.stone.w / 2 + 2), pz = sg[1] * (s.stone.d / 2 + 2);
            solid.push([p[0] + s.stone.x + px * ca + pz * sa, p[1] + s.stone.z - px * sa + pz * ca]);
          });
        } else {
          for (var k = 0; k < s.parts.length; k++) {
            var pt = s.parts[k];
            var info = hanok(B, roofs, {
              x: p[0] + pt.x, z: p[1] + pt.z, w: pt.w, d: pt.d, yaw: pt.front * Math.PI / 180,
              kind: pt.kind, storey: pt.storey || 1, base: pt.base, lower: pt.lower, wall: pt.wall,
              bx: pt.bx, bz: pt.bz, col: pt.col, roof: pt.roof, eave2: pt.eave2, ov: pt.ov, rail: pt.rail
            });
            seats.push({ i: k, x: pt.x, z: pt.z, terrMin: +info.hmin.toFixed(2), terrMax: +info.hmax.toFixed(2),
              floor: +info.baseTop.toFixed(2), top: +info.topY.toFixed(2), embed: info.embed });
          }
          var mp = s.parts[0] || { x: 0, z: 0, front: 0 };
          if (s.extra) s.extra(B, roofs, p[0] + (mp.x || 0), p[1] + (mp.z || 0), (mp.front || 0) * Math.PI / 180);
          /* 걷기 충돌 고리: 몸체 발자국(월드 좌표) */
          s.parts.forEach(function (pt2) {
            var yaw2 = pt2.front * Math.PI / 180, c2 = Math.cos(yaw2), s2 = Math.sin(yaw2);
            var ring2 = [];
            [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (sg) {
              var px = sg[0] * (pt2.w / 2 + 0.6), pz = sg[1] * (pt2.d / 2 + 0.6);
              ring2.push([p[0] + pt2.x + px * c2 + pz * s2, p[1] + pt2.z - px * s2 + pz * c2]);
            });
            solid.push(ring2);
          });
        }
      } catch (e) { continue; }
      if (alive && !alive()) return meshes;
      if (B.p.length) {
        var g = B.geometry(window.THREE);
        var m = new window.THREE.Mesh(g, new window.THREE.MeshBasicMaterial({ vertexColors: true, side: window.THREE.DoubleSide }));
        m.name = 'palace_' + s.id;
        m.userData.palace = s.id;
        m.userData.wmSolid = true;          /* 1209_PM_02 걷기 충돌 규칙 */
        m.userData.solidRings = solid;
        add(m); meshes++; tris += B.tris;
      }
      /* 지붕 병합 */
      var rp = [], rn = [], rc = [], ru = [], ri = [], rbase = 0, rok = 0;
      for (var r = 0; r < roofs.length; r++) {
        var rd = roofs[r], opt = { type: rd.type, baseY: rd.baseY };
        for (var kk in rd.opt) if (rd.opt.hasOwnProperty(kk)) opt[kk] = rd.opt[kk];
        var data = window.HanokRoof.buildRoof(rd.ring, opt);
        if (!data || !data.ok) continue;
        for (var q1 = 0; q1 < data.positions.length; q1++) rp.push(data.positions[q1]);
        for (var q2 = 0; q2 < data.normals.length; q2++) rn.push(data.normals[q2]);
        for (var q3 = 0; q3 < data.colors.length; q3++) rc.push(data.colors[q3] * (rd.tint || 1));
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
        rm.name = 'palace_roof_' + s.id;
        rm.userData.palace = s.id;
        rm.userData.wmSolid = true;
        add(rm); meshes++;
      }
    }
    /* 걷기 충돌 등록(모듈이 있을 때만) */
    if (window.WalkMode && typeof window.WalkMode.addObstacles === 'function' && solid.length) {
      try { window.__palaceObstacles = window.WalkMode.addObstacles(solid, { tag: 'palace' }); } catch (e) { window.__palaceObstacles = 0; }
    }
    var t1 = (window.performance && performance.now) ? performance.now() : Date.now();
    window.__palaceSeat = SITES.map(function (s) { return { id: s.id, seat: s._seat || [] }; });
    window.__palaceMs = +(t1 - t0).toFixed(1);
    window.__palaceMeshes = meshes;
    window.__palaceTris = tris;
    window.__palaceSolid = solid.length;
    return meshes;
  };
})();