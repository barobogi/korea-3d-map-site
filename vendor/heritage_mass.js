/*!
 * heritage_mass.js — 개략 매스 3곳 (1213_PM_05 쿼카)
 *
 *   · 부산시민회관(26170)            대극장 매스 + 소극장동 + 캐노피 판 + 곡선 기둥 열주
 *   · 목동운동장 메인 스타디움(11470) 부지 판 + 필드·트랙 판 + 관중석 링 매스 + 본관 지붕 + 조명탑 4기
 *   · 한국민속촌(41463)              대표 권역 부지 판 + 전통 가옥 3동(기와 2·초가 1) 매스
 *
 * 무엇을 하나
 *   기존 지도(`korea-3d-map-site`)의 랜드마크(`models/*.glb`)·블록(`blocks3d/<코드>/`)·문화재 모형
 *   (`vendor/heritage_models.js`·`heritage_palace.js`·`heritage_sites.js`)과 같은 좌표계
 *   (x=동, z=남, y=위 m)에서 세 지점의 **개략 매스**(1단계: 부지 판 + 매스 1~3기)를 세운다.
 *   외부 모델·사진·텍스처는 쓰지 않고 코드로 계산한 저폴리 지오메트리만 쓴다.
 *
 * 지도 규칙(기존 방식과 동일)
 *   · 모형 자리의 상자 건물은 숨긴다 → window.HERITAGE_CLEAR 에 자리·반경을 넣고 lmHit 체인에
 *     판정을 덧붙인다. 이 세 곳은 건물이 촘촘한 자리(특히 민속촌)라 원(반경) 대신 **외곽선 안쪽 판정**을 쓴다.
 *   · 옛 블록 모형은 blocks3d.js 의 clearHit 이 HERITAGE_CLEAR 를 읽어 건너뛴다.
 *   · 걷기 충돌: 몸체에 userData.wmSolid=true, 발자국 고리를 WalkMode.addObstacles 에 넘긴다.
 *   · 지형 안착: 발자국 여러 점의 지형 높이를 재서 가장 낮은 지점에 앉히고, 지역 타일이 더 받아져
 *     지형 메시 높이가 바뀌면 2.2·4.2·7.5초에 다시 앉힌다(heritage_sites.js 와 같은 방식).
 *   · 시인성: 이 세 지점만 window.lmZoom 체인에서 권장 시선거리를 돌려준다(부산 250m·목동 340m·민속촌 150m).
 *     다른 253개 지역·26개 랜드마크의 배율은 그대로 둔다.
 *
 * 치수·형식 근거(공개 자료)
 *   · 부산시민회관: 1970-09 착공, 1973-08 준공, 1973-10-10 개관(우리나라 최초의 공공 전문공연장).
 *     대지 7,696.9㎡·연면적 14,929㎡·철근콘크리트 슬라브조·지하1층/지상4층.
 *     대극장 1,606석(1층 1,062·2층 544·장애인 18 별도), 소극장 335~407석, 전시실(한슬갤러리) 432㎡.
 *     외부 기둥을 바다와 강강술래에서 착상한 **곡선**으로 설계했다. 부지·외곽선은 OSM way/498993949
 *     (면적 5,231㎡, 최장변 73.4m)를 그대로 쓴다. 출처: 부산문화회관·부산역사문화대전·주간경향.
 *   · 목동운동장 메인 스타디움: 1987-12-09 착공, 1989-11-14 준공·개장. 필드 105×68m, 트랙 400m×8레인
 *     (우레탄), 좌석 15,511석(2019년 이전 20,236석)·수용 25,000명, 경기장 면적 13,455㎡·건축 연면적
 *     22,124㎡, 조명탑 4기·전광판. 외곽선은 OSM way/617588525(170.5×210.3m), 필드는 way/258132935
 *     (106.9×66.4m, 북축 8.4° 기움), 본관 지붕은 way/634687472(39.8×114.1m)를 따른다.
 *     출처: 서울특별시체육시설관리사업소, 한국민족문화대백과, 중앙일보 1989-11-15.
 *   · 한국민속촌: 1973-08-05 착공, 1974-10-03 개관. 부지 약 30만평(0.99㎢), 전통가옥 270여 동
 *     (기와집 132동·초가집 143동), 건축 면적 29,000㎡, 관아·양반가(99칸)·서원·한약방·서당·대장간 등.
 *     대표 권역 3동의 자리·크기는 OSM way/539045340(181㎡)·way/766903739(86㎡)·way/766903738(63㎡)를
 *     따른다. 각 동의 이름(어느 집인지)은 공개 자료로 확인하지 못해 붙이지 않았다.
 *     출처: 한국민속촌 소개·국가기록원·한국민족문화대백과.
 *
 * License: 코드·지오메트리 자체 제작. 외부 모델·사진·텍스처 0건.
 *          좌표·치수 근거: OSM ODbL 1.0, 국가유산청·지자체·공공기관 공개 자료.
 */
(function () {
  if (window.HERITAGE_MASS) return;
  'use strict';

  /* ── 색 (지도 낮 팔레트) ─────────────────────────────────────────────── */
  function srgb(h) {
    var r = ((h >> 16) & 255) / 255, g = ((h >> 8) & 255) / 255, b = (h & 255) / 255;
    function lin(v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return [lin(r), lin(g), lin(b)];
  }
  var C = {
    conc: srgb(0xdfd8c9), concD: srgb(0xc6bfb0), concL: srgb(0xefe9dc), pave: srgb(0xe3ddcf),
    stone: srgb(0xbdb7a8), wall: srgb(0xece7da), glass: srgb(0x74949f), glassD: srgb(0x54737f),
    steel: srgb(0x787d82), steelD: srgb(0x5e6368), dark: srgb(0x3f4245),
    roofTile: srgb(0x70737a), roofTileD: srgb(0x5b5e65), wood: srgb(0x8d6c4d),
    thatch: srgb(0xc4a76c), thatchD: srgb(0xab8d57), plaster: srgb(0xe6e1d4),
    turf: srgb(0x7aa55f), turfD: srgb(0x6a9452), track: srgb(0xad6550), trackD: srgb(0x985542),
    earth: srgb(0xc2b291), earthD: srgb(0xab9a7c), green: srgb(0x5d8a6b), white: srgb(0xece9e1),
    seat: srgb(0x6286a3), seatD: srgb(0x53738d), yard: srgb(0xd8cfb6)
  };
  var SUN = (function () { var v = [-0.42, 0.82, 0.42], n = Math.hypot(v[0], v[1], v[2]); return [v[0] / n, v[1] / n, v[2] / n]; })();

  /* ── 정점 버퍼(면 법선 음영을 정점 색으로 굽는다) ───────────────────── */
  function Buf() { this.p = []; this.c = []; this.tris = 0; }
  Buf.prototype.tri = function (a, b, c, col, shade) {
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    var L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    var lit = 0.72 + 0.34 * Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]);
    if (ny < -0.35) lit *= 0.86;
    if (shade !== undefined) lit *= shade;
    var r = Math.min(1, col[0] * lit), g = Math.min(1, col[1] * lit), bl = Math.min(1, col[2] * lit);
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.c.push(r, g, bl, r, g, bl, r, g, bl);
    this.tris++;
  };
  Buf.prototype.quad = function (a, b, c, d, col, shade) {
    this.tri(a, b, c, col, shade); this.tri(a, c, d, col, shade);
  };
  /* 법선의 y 성분이 +가 되게 감는다(위에서 보는 면: 지붕·판·경사면) */
  Buf.prototype.upTri = function (a, b, c, col, shade) {
    var ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    if (ny < 0) this.tri(a, c, b, col, shade); else this.tri(a, b, c, col, shade);
  };
  Buf.prototype.upQuad = function (a, b, c, d, col, shade) {
    this.upTri(a, b, c, col, shade); this.upTri(a, c, d, col, shade);
  };
  /* 법선이 (ox,oz) 바깥을 향하게 감는다(벽면) */
  Buf.prototype.outQuad = function (a, b, c, d, ox, oz, col, shade) {
    var ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - a[0], vz = c[2] - a[2];
    var nx = uz * vx - ux * vz, nz = ux * vz - uz * vx;   /* (uy=0) */
    var px = (a[0] + b[0] + c[0] + d[0]) / 4 - ox, pz = (a[2] + b[2] + c[2] + d[2]) / 4 - oz;
    if (nx * px + nz * pz < 0) { this.quad(d, c, b, a, col, shade); return; }
    this.quad(a, b, c, d, col, shade);
  };
  /* 회전 사각기둥: (cx,cz) 중심, 폭 w(X)·깊이 d(Z), y0~y1, yaw(라디안) */
  Buf.prototype.box = function (cx, cz, w, d, y0, y1, yaw, col) {
    if (y1 - y0 < 0.005 || w <= 0 || d <= 0) return;
    var ca = Math.cos(yaw || 0), sa = Math.sin(yaw || 0);
    function P(px, pz, y) { return [cx + px * ca + pz * sa, y, cz - px * sa + pz * ca]; }
    var hw = w / 2, hd = d / 2;
    var b0 = P(-hw, -hd, y0), b1 = P(hw, -hd, y0), b2 = P(hw, hd, y0), b3 = P(-hw, hd, y0);
    var t0 = P(-hw, -hd, y1), t1 = P(hw, -hd, y1), t2 = P(hw, hd, y1), t3 = P(-hw, hd, y1);
    this.quad(b3, b2, t2, t3, col);
    this.quad(b1, b0, t0, t1, col);
    this.quad(b2, b1, t1, t2, col);
    this.quad(b0, b3, t3, t0, col);
    this.upQuad(t0, t1, t2, t3, col);
  };
  /* 원기둥·원뿔대 */
  Buf.prototype.cyl = function (cx, cz, r0, r1, y0, y1, seg, col, opt) {
    opt = opt || {};
    var cap = opt.cap !== false, yaw = opt.yaw || 0, shade = opt.shade || 1, i;
    function V(r, a, y) { return [cx + Math.cos(a + yaw) * r, y, cz + Math.sin(a + yaw) * r]; }
    for (i = 0; i < seg; i++) {
      var a0 = Math.PI * 2 * i / seg, a1 = Math.PI * 2 * (i + 1) / seg;
      var b0 = V(r0, a0, y0), b1 = V(r0, a1, y0), t0 = V(r1, a0, y1), t1 = V(r1, a1, y1);
      var sh = shade * (0.97 + 0.03 * (i % 2));
      this.quad(b1, b0, t0, t1, col, sh);
    }
    if (cap && r1 > 0.01) {
      var ct = [cx, y1, cz];
      for (i = 0; i < seg; i++) {
        var c0 = Math.PI * 2 * i / seg, c1 = Math.PI * 2 * (i + 1) / seg;
        this.upTri(ct, V(r1, c0, y1), V(r1, c1, y1), opt.topCol || col, 1.0);
      }
    }
  };
  Buf.prototype.geometry = function (THREE) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.computeVertexNormals();
    return g;
  };

  /* ── 다각형 도구 ─────────────────────────────────────────────────────── */
  function _inTri(p, a, b, c) {
    var d1 = (p[0] - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (p[1] - b[1]);
    var d2 = (p[0] - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (p[1] - c[1]);
    var d3 = (p[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (p[1] - a[1]);
    var neg = (d1 < 0) || (d2 < 0) || (d3 < 0), pos = (d1 > 0) || (d2 > 0) || (d3 > 0);
    return !(neg && pos);
  }
  /* 단순 다각형을 삼각형으로 쪼갠다(귀 자르기). 볼록·오목 모두 처리한다. */
  function earClip(ring) {
    var n = ring.length, V = [], i, A = 0, out = [];
    if (n < 3) return out;
    for (i = 0; i < n; i++) V.push(i);
    for (i = 0; i < n; i++) { var a = ring[i], b = ring[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; }
    if (A < 0) V.reverse();
    var guard = 0;
    while (V.length > 3 && guard++ < 4 * n) {
      var cut = false;
      for (i = 0; i < V.length; i++) {
        var i0 = V[(i + V.length - 1) % V.length], i1 = V[i], i2 = V[(i + 1) % V.length];
        var p0 = ring[i0], p1 = ring[i1], p2 = ring[i2];
        var cross = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
        if (cross <= 0) continue;
        var ok = true, j;
        for (j = 0; j < V.length; j++) {
          if (V[j] === i0 || V[j] === i1 || V[j] === i2) continue;
          if (_inTri(ring[V[j]], p0, p1, p2)) { ok = false; break; }
        }
        if (!ok) continue;
        out.push([p0, p1, p2]); V.splice(i, 1); cut = true; break;
      }
      if (!cut) break;
    }
    if (V.length === 3) out.push([ring[V[0]], ring[V[1]], ring[V[2]]]);
    return out;
  }
  /* 외곽선을 y0~y1 로 밀어 올린 기둥(위면 + 옆면). 옆면 법선은 중심에서 바깥으로 향하게 한다. */
  Buf.prototype.prism = function (ring, y0, y1, topCol, wallCol) {
    var i, t = earClip(ring), cx = 0, cz = 0;
    for (i = 0; i < ring.length; i++) { cx += ring[i][0]; cz += ring[i][1]; }
    cx /= ring.length; cz /= ring.length;
    for (i = 0; i < t.length; i++) {
      var a = t[i][0], b = t[i][1], c = t[i][2];
      this.upTri([a[0], y1, a[1]], [b[0], y1, b[1]], [c[0], y1, c[1]], topCol || wallCol);
    }
    for (i = 0; i < ring.length; i++) {
      var p = ring[i], q = ring[(i + 1) % ring.length];
      this.outQuad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], cx, cz, wallCol || topCol);
    }
  };
  function centerOf(ring) {
    var x = 0, z = 0, i;
    for (i = 0; i < ring.length; i++) { x += ring[i][0]; z += ring[i][1]; }
    return [x / ring.length, z / ring.length];
  }
  function pointInRing(x, z, ring) {
    var inside = false, i, j;
    for (i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
      if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) inside = !inside;
    }
    return inside;
  }

  /* ── 지형 ─────────────────────────────────────────────────────────────── */
  function terr(x, z) {
    try {
      if (window.Terrain3D && window.Terrain3D.isReady && !window.Terrain3D.isReady()) return 0;
      if (window.Terrain3D && window.Terrain3D.meshH) return window.Terrain3D.meshH(x, z) || 0;
      if (window.Terrain3D && window.Terrain3D.h) return window.Terrain3D.h(x, z) || 0;
    } catch (e) { }
    return 0;
  }
  function ringSpan(ring) {
    var lo = 1e9, hi = -1e9, i;
    for (i = 0; i < ring.length; i++) {
      var y = terr(ring[i][0], ring[i][1]);
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    }
    return [lo, hi];
  }
  function foot(cx, cz, w, d, yaw, pad) {
    var ca = Math.cos(yaw || 0), sa = Math.sin(yaw || 0), r = [];
    pad = pad || 0;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (s) {
      var px = s[0] * (w / 2 + pad), pz = s[1] * (d / 2 + pad);
      r.push([cx + px * ca + pz * sa, cz - px * sa + pz * ca]);
    });
    return r;
  }
  function ringArea(ring) {
    var A = 0, i;
    for (i = 0; i < ring.length; i++) { var a = ring[i], b = ring[(i + 1) % ring.length]; A += a[0] * b[1] - b[0] * a[1]; }
    return Math.abs(A) / 2;
  }

  /* ── 대상 3곳 ─────────────────────────────────────────────────────────── */
  var SITES = [
    { code: '26170', id: 'busan-citizen-hall', name: '부산시민회관', kind: 'hall',
      lng: 129.065231, lat: 35.138915, r: 58, zoomR: 90, viewM: 250, src: 'mass',
      clears: [[0, 0, 58]] },
    { code: '11470', id: 'mokdong-main-stadium', name: '목동운동장 메인 스타디움', kind: 'stadium',
      lng: 126.883058, lat: 37.530504, r: 104, zoomR: 150, viewM: 340, src: 'mass',
      clears: [[0, 0, 104]] },
    { code: '41463', id: 'korean-folk-village', name: '한국민속촌 대표 권역', kind: 'folk',
      lng: 127.120685, lat: 37.259223, r: 12, zoomR: 60, viewM: 150, src: 'mass',
      clears: [[-28.8, -7.0, 11], [-0.1, -22.3, 8], [-13.6, -24.6, 7]] }
  ];
  SITES.forEach(function (s) { s.kx = 111000 * Math.cos(s.lat * Math.PI / 180); });
  window.HERITAGE_MASS = SITES;

  /* ── 1. 부산시민회관 ────────────────────────────────────────────────────
   * 외곽선(OSM way/498993949, 5,231㎡)을 그대로 부지 판으로 쓰고,
   * 대극장 매스(지상 4층 17.5m — 층고는 추정) + 남쪽 소극장동(2층 9.5m) + 캐노피 판 + 곡선 기둥 열주.
   * 남서쪽 긴 변(73.4m)이 자성로 쪽 정면이다(도로 위치는 OSM 자성로133번길·141번길). */
  var BUSAN_OUTLINE = [[-47.3, 9.3], [-34.1, 53.8], [36.3, 33.0], [35.7, 30.9], [47.4, 27.4], [36.1, -10.5], [31.9, -9.3], [27.9, -22.7], [32.1, -24.0], [25.8, -45.4], [22.6, -51.0], [21.7, -53.8], [16.3, -52.2], [17.1, -49.4], [11.7, -47.8], [14.8, -37.5], [-14.6, -28.8], [-7.4, -4.5], [-12.6, -3.0], [-12.0, -1.1]];
  var BUSAN_MAIN = [[-47.3, 9.3], [-34.1, 53.8], [36.3, 33.0], [35.7, 30.9], [47.4, 27.4], [36.1, -10.5], [31.9, -9.3], [27.9, -22.7], [32.1, -24.0], [-14.6, -28.8], [-7.4, -4.5], [-12.6, -3.0], [-12.0, -1.1]];
  var BUSAN_WING = [[32.1, -24.0], [25.8, -45.4], [22.6, -51.0], [21.7, -53.8], [16.3, -52.2], [17.1, -49.4], [11.7, -47.8], [14.8, -37.5], [-14.6, -28.8]];

  function buildHall(B, p, s) {
    var ox = p[0], oz = p[1], i;
    function R(ring) { return ring.map(function (q) { return [ox + q[0], oz + q[1]]; }); }
    var outline = R(BUSAN_OUTLINE), main = R(BUSAN_MAIN), wing = R(BUSAN_WING);
    var g0 = terr(ox + 12.5, oz - 14.3);          /* 건물 중심의 지형 높이에 맞춘다(대지가 평평하다) */
    var base = g0 - 0.35;
    var pad = base + 0.55;

    /* ① 부지 판(건물 외곽선 = 포장 대지). 지형 기복을 덮도록 아래로 1.6m 더 내린다. */
    B.prism(outline, base - 1.6, pad, C.pave, C.concD);
    /* ② 정면 계단(남서 긴 변) */
    (function () {
      var yaw = Math.PI / 180 * 16.5;
      for (i = 0; i < 3; i++) B.box(ox + 2.0, oz + 46.0 - i * 1.5, 22 - i * 0.4, 1.6, base - 0.05, pad + 0.16 * (i + 1), yaw, C.stone);
    })();

    /* ③ 대극장 매스(지상 4층) + 층 띠 + 파라펫 */
    B.prism(main, pad, pad + 17.5, C.concL, C.conc);
    (function () {
      var c = centerOf(main);
      function shrink(f) { return main.map(function (q) { return [c[0] + (q[0] - c[0]) * f, c[1] + (q[1] - c[1]) * f]; }); }
      B.prism(shrink(1.006), pad + 8.4, pad + 9.1, C.concD, C.concD);
      B.prism(shrink(1.004), pad + 0.35, pad + 1.1, C.concD, C.concD);
      B.prism(shrink(1.008), pad + 17.5, pad + 18.3, C.concD, C.concD);
    })();
    /* ④ 남쪽 소극장동(2층) */
    B.prism(wing, pad, pad + 9.5, C.concL, C.concD);
    B.prism(wing, pad + 9.5, pad + 10.1, C.concD, C.concD);

    /* ⑤ 곡선 기둥 열주 + 유리 정면 + 캐노피 판 (남서 긴 변) */
    (function () {
      var ax = ox - 34.1, az = oz + 53.8, bx = ox + 36.3, bz = oz + 33.0;
      var dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
      var nx = -uz, nz = ux;                      /* 바깥 법선(남서) */
      var yaw = Math.atan2(-uz, ux);
      var N = 9, k;
      B.box((ax + bx) / 2 + nx * 0.28, (az + bz) / 2 + nz * 0.28, L * 0.70, 0.5, pad + 1.1, pad + 11.6, yaw, C.glass);
      B.box((ax + bx) / 2 + nx * 0.34, (az + bz) / 2 + nz * 0.34, L * 0.70, 0.44, pad + 1.1, pad + 2.4, yaw, C.glassD);
      for (k = 0; k < N; k++) {
        var t = (k + 0.5) / N, px = ax + dx * t + nx * 1.45, pz = az + dz * t + nz * 1.45;
        B.cyl(px, pz, 0.55, 0.46, pad + 0.1, pad + 12.2, 8, C.wall, { topCol: C.wall });
      }
      var mx = (ax + bx) / 2 + nx * 2.9, mz = (az + bz) / 2 + nz * 2.9;
      B.box(mx, mz, L * 0.78, 7.0, pad + 6.3, pad + 7.0, yaw, C.concD);
      B.box(mx, mz, L * 0.78 + 0.7, 7.4, pad + 7.0, pad + 7.16, yaw, C.concL);
      /* 캐노피 지지 기둥 4기 */
      for (k = 0; k < 4; k++) {
        var t2 = (k + 0.5) / 4, qx = ax + dx * t2 + nx * 5.9, qz = az + dz * t2 + nz * 5.9;
        B.cyl(qx, qz, 0.30, 0.26, pad + 0.1, pad + 6.3, 6, C.concD);
      }
    })();

    /* ⑥ 옥상 설비 + 부속 매스 */
    B.box(ox + 8, oz + 8, 9, 7, pad + 18.3, pad + 21.0, 0.28, C.concD);
    B.box(ox - 12, oz + 14, 6, 5, pad + 18.3, pad + 19.9, 0.28, C.concD);
    B.box(ox + 30, oz - 6, 12, 9, pad, pad + 4.2, 0.28, C.concL);
    B.box(ox + 30, oz - 6, 12.4, 9.4, pad + 4.2, pad + 4.6, 0.28, C.concD);

    return {
      rings: [outline, foot(ox + 8, oz + 8, 9, 7, 0.28, 0.4)],
      top: +(pad + 21.0 - g0).toFixed(1), base: g0,
      probes: [[ox, oz], [ox + 30, oz - 20], [ox - 30, oz + 30], [ox, oz + 40]]
    };
  }

  /* ── 2. 목동운동장 메인 스타디움 ─────────────────────────────────────────
   * 외곽선(OSM way/617588525, 170.5×210.3m)을 부지 판으로, 그 안에
   * 필드(105×68m, way/258132935 기움 8.4°) + 400m 8레인 트랙 판 + 관중석 링 매스 +
   * 본관 지붕(way/634687472) + 조명탑 4기 + 전광판을 세운다. */
  var MOKDONG_OUTER = [[-61.7, -67.3], [-54.9, -77.8], [-45.7, -87.6], [-31.2, -98.4], [-7.0, -105.2], [15.6, -104.2], [33.4, -99.8], [48.8, -92.0], [62.4, -80.1], [69.8, -66.6], [75.2, -46.2], [83.4, -46.8], [85.2, -13.5], [80.8, 30.4], [70.8, 62.5], [62.8, 60.1], [56.2, 71.8], [45.0, 83.0], [33.5, 91.8], [20.4, 98.8], [5.7, 104.5], [-13.0, 105.1], [-31.6, 101.2], [-48.0, 89.6], [-61.2, 74.7], [-67.5, 59.7], [-74.0, 44.0], [-83.8, 43.6], [-85.2, 3.0], [-80.9, -33.2], [-69.8, -69.6]];
  var MOKDONG_ROOF = [[-69.8, -69.6], [-61.7, -67.3], [-45.5, -62.7], [-54.3, -37.6], [-59.5, 1.1], [-60.0, 44.5], [-74.0, 44.0], [-83.8, 43.6], [-85.2, 3.0], [-80.9, -33.2]];
  var FC = [-1.7, -0.7];          /* 필드 중심(OSM way/258132935) */
  var FYAW = -0.1465;             /* 필드 기움(북축 8.4°) */

  function buildStadium(B, p, s) {
    var ox = p[0], oz = p[1], i;
    var cx = ox + FC[0], cz = oz + FC[1];
    function R(ring) { return ring.map(function (q) { return [ox + q[0], oz + q[1]]; }); }
    var outer = R(MOKDONG_OUTER), roof = R(MOKDONG_ROOF);
    var g0 = terr(cx, cz);                         /* 필드 중심의 지형 높이에 경기장 바닥을 맞춘다 */
    var y0 = g0 - 0.45;

    /* ① 부지 판(지형 기복을 덮도록 아래로 2.2m 더 내린다) */
    B.prism(outer, y0 - 2.2, y0 + 0.30, C.conc, C.concD);

    var ca = Math.cos(FYAW), sa = Math.sin(FYAW);
    function FW(dw, du) { return [cx + dw * ca + du * sa, cz - dw * sa + du * ca]; }

    /* ② 필드(105×68m) + 하프라인 */
    B.box(cx, cz, 66.4, 106.9, y0 + 0.30, y0 + 0.42, FYAW, C.turf);
    B.box(cx, cz, 66.0, 0.5, y0 + 0.42, y0 + 0.44, FYAW, C.white);

    var seg = 44, inner = [], outR = [], inB = [];
    for (i = 0; i < seg; i++) {
      var a = Math.PI * 2 * i / seg, c = Math.cos(a), sn = Math.sin(a);
      inner.push(FW(c * 36.5, sn * 78.7));
      outR.push(FW(c * 46.26, sn * 88.46));
      inB.push(FW(c * 56.0, sn * 96.0));
    }
    /* ③ 400m 8레인 트랙 판 */
    for (i = 0; i < seg; i++) {
      var j = (i + 1) % seg;
      B.upQuad([inner[i][0], y0 + 0.44, inner[i][1]], [inner[j][0], y0 + 0.44, inner[j][1]],
               [outR[j][0], y0 + 0.44, outR[j][1]], [outR[i][0], y0 + 0.44, outR[i][1]],
               i % 2 ? C.track : C.trackD);
    }
    /* ④ 트랙 바깥 콘크리트 애프런 */
    for (i = 0; i < seg; i++) {
      var k = (i + 1) % seg;
      B.upQuad([outR[i][0], y0 + 0.34, outR[i][1]], [outR[k][0], y0 + 0.34, outR[k][1]],
               [inB[k][0], y0 + 0.38, inB[k][1]], [inB[i][0], y0 + 0.38, inB[i][1]], C.pave);
    }
    /* ⑤ 관중석 링 매스 — 외곽선(31점)과 같은 각도로 안쪽 고리를 만들어 2단 경사로 올린다 */
    var innerSeat = [], midSeat = [], topSeat = [];
    for (i = 0; i < outer.length; i++) {
      var dx = outer[i][0] - cx, dz = outer[i][1] - cz;
      var du = dx * sa + dz * ca;
      var dw = dx * ca - dz * sa;
      var ang = Math.atan2(du / 96.0, dw / 56.0);
      var ip = FW(Math.cos(ang) * 56.0, Math.sin(ang) * 96.0);
      var tp2 = FW(dw * 0.962, du * 0.962), tx = tp2[0], tz = tp2[1];
      innerSeat.push(ip);
      midSeat.push([ip[0] + (tx - ip[0]) * 0.46, ip[1] + (tz - ip[1]) * 0.46]);
      topSeat.push([tx, tz]);
    }
    for (i = 0; i < outer.length; i++) {
      var n2 = (i + 1) % outer.length;
      B.outQuad([innerSeat[i][0], y0 + 0.38, innerSeat[i][1]], [innerSeat[n2][0], y0 + 0.38, innerSeat[n2][1]],
                [innerSeat[n2][0], y0 + 1.30, innerSeat[n2][1]], [innerSeat[i][0], y0 + 1.30, innerSeat[i][1]], cx, cz, C.concD);
      B.upQuad([innerSeat[i][0], y0 + 1.30, innerSeat[i][1]], [innerSeat[n2][0], y0 + 1.30, innerSeat[n2][1]],
               [midSeat[n2][0], y0 + 5.10, midSeat[n2][1]], [midSeat[i][0], y0 + 5.10, midSeat[i][1]],
               i % 2 ? C.seat : C.seatD);
      B.upQuad([midSeat[i][0], y0 + 5.10, midSeat[i][1]], [midSeat[n2][0], y0 + 5.10, midSeat[n2][1]],
               [topSeat[n2][0], y0 + 8.60, topSeat[n2][1]], [topSeat[i][0], y0 + 8.60, topSeat[i][1]],
               i % 2 ? C.seat : C.seatD);
      B.outQuad([topSeat[i][0], y0 + 8.60, topSeat[i][1]], [topSeat[n2][0], y0 + 8.60, topSeat[n2][1]],
                [outer[n2][0], y0 + 2.20, outer[n2][1]], [outer[i][0], y0 + 2.20, outer[i][1]], cx, cz, C.conc);
      B.outQuad([outer[i][0], y0 + 2.20, outer[i][1]], [outer[n2][0], y0 + 2.20, outer[n2][1]],
                [outer[n2][0], y0 + 0.30, outer[n2][1]], [outer[i][0], y0 + 0.30, outer[i][1]], cx, cz, C.concD);
    }

    /* ⑥ 본관 지붕(서쪽) + 기둥 */
    B.prism(roof, y0 + 13.4, y0 + 14.6, C.steel, C.steelD);
    for (i = 0; i < 6; i++) {
      var t = (i + 0.5) / 6;
      B.cyl(ox - 66.0, oz - 58 + t * 100, 0.55, 0.45, y0 + 8.6, y0 + 13.4, 6, C.steelD);
    }

    /* ⑦ 조명탑 4기(모서리) — 높이는 추정(42m 기둥 + 4m 등기구) */
    var FL = [[-70, -92], [70, -92], [-70, 92], [70, 92]];
    for (i = 0; i < FL.length; i++) {
      var fx = ox + FL[i][0], fz = oz + FL[i][1];
      var gy = terr(fx, fz) || g0;
      B.cyl(fx, fz, 1.35, 0.75, gy - 0.3, gy + 42.0, 6, C.steel);
      B.box(fx, fz, 9.0, 1.2, gy + 42.0, gy + 46.0, FL[i][0] < 0 ? 0.6 : -0.6, C.steelD);
      B.box(fx, fz, 8.2, 0.5, gy + 46.0, gy + 46.9, FL[i][0] < 0 ? 0.6 : -0.6, C.white);
    }

    /* ⑧ 전광판(남단) */
    B.box(ox - 2, oz + 88, 1.4, 1.4, y0 + 8.6, y0 + 13.0, 0, C.steelD);
    B.box(ox + 10, oz + 88, 1.4, 1.4, y0 + 8.6, y0 + 13.0, 0, C.steelD);
    B.box(ox + 4, oz + 88, 22.0, 1.2, y0 + 13.0, y0 + 21.0, 0, C.dark);
    B.box(ox + 4, oz + 87.2, 20.4, 0.4, y0 + 13.6, y0 + 20.4, 0, C.green);

    return {
      rings: [outer, foot(ox - 70, oz - 92, 3, 3, 0), foot(ox + 70, oz - 92, 3, 3, 0),
              foot(ox - 70, oz + 92, 3, 3, 0), foot(ox + 70, oz + 92, 3, 3, 0)],
      top: +(y0 + 46.9 - g0).toFixed(1), base: g0,
      probes: [[ox, oz], [ox - 60, oz], [ox + 60, oz], [ox, oz - 80], [ox, oz + 80]]
    };
  }

  /* ── 3. 한국민속촌 대표 권역 ─────────────────────────────────────────────
   * 핀 자리에 실제로 있는 전통 가옥 3동 자리(OSM way/539045340·766903739·766903738)에
   * 기와집 2동·초가집 1동 매스를 세우고, 그 아래에 부지 판을 깐다. 나머지 상자 건물은 그대로 둔다.
   * 어느 집인지(당호)는 공개 자료로 확인하지 못해 이름을 붙이지 않았다. */
  var FOLK_PAD = [[-41, -33], [10, -33], [10, 7], [-41, 7]];
  var FOLK_HOUSES = [
    { id: 'folk-house-a', ring: [[-27.9, -16.2], [-25.8, -11.4], [-33.1, -8.3], [-30.2, -1.4], [-22.5, -4.6], [-20.2, 0.9], [-32.3, 5.9], [-39.6, -11.3]], kind: 'giwa', w: 15.0, d: 11.0, yaw: 0.62, hWall: 2.9, hRidge: 6.6, area: 181 },
    { id: 'folk-house-b', ring: [[-5.1, -25.5], [2.1, -14.1], [7.5, -17.4], [0.2, -28.9]], kind: 'giwa', w: 9.6, d: 13.6, yaw: -1.008, hWall: 2.7, hRidge: 6.2, area: 86 },
    { id: 'folk-house-c', ring: [[-18.5, -25.8], [-17.1, -20.3], [-6.3, -22.9], [-7.6, -28.4]], kind: 'choga', w: 9.0, d: 12.6, yaw: -0.16, hWall: 2.3, hRidge: 4.7, area: 63 }
  ];

  /* 한옥 지붕(팔작지붕 근사): 처마판 → 네 면 경사 → 용마루. 초가는 조금 더 두툼하고 색이 다르다. */
  function hanokRoof(B, cx, cz, w, d, yaw, yEave, yRidge, col, colEave) {
    var ca = Math.cos(yaw), sa = Math.sin(yaw);
    function P(px, pz, y) { return [cx + px * ca + pz * sa, y, cz - px * sa + pz * ca]; }
    var hw = w / 2, hd = d / 2;
    var ex = hw * 1.20, ez = hd * 1.18;           /* 처마 내밀기 */
    var rx = hw * 0.54, rz = hd * 0.54;           /* 용마루 */
    var over = 0.30;
    var e = [P(-ex, -ez, yEave + over), P(ex, -ez, yEave + over), P(ex, ez, yEave + over), P(-ex, ez, yEave + over)];
    var e0 = [P(-ex, -ez, yEave - 0.16), P(ex, -ez, yEave - 0.16), P(ex, ez, yEave - 0.16), P(-ex, ez, yEave - 0.16)];
    var r0 = [P(-rx, -rz * 0.12, yRidge), P(rx, -rz * 0.12, yRidge), P(rx, rz * 0.12, yRidge), P(-rx, rz * 0.12, yRidge)];
    var i;
    for (i = 0; i < 4; i++) B.outQuad(e0[i], e0[(i + 1) % 4], e[(i + 1) % 4], e[i], cx, cz, colEave, 0.92);
    B.upQuad(e[0], e[1], r0[1], r0[0], col, 1.02);
    B.upQuad(e[1], e[2], r0[2], r0[1], col, 0.96);
    B.upQuad(e[2], e[3], r0[3], r0[2], col, 1.02);
    B.upQuad(e[3], e[0], r0[0], r0[3], col, 0.96);
    B.box(cx, cz, rx * 2 + 0.3, 0.55, yRidge - 0.10, yRidge + 0.34, yaw, colEave);
  }

  function buildFolk(B, p, s) {
    var ox = p[0], oz = p[1], i;
    var pad = FOLK_PAD.map(function (q) { return [ox + q[0], oz + q[1]]; });
    var houseRings = [];
    var g0 = terr(ox - 14, oz - 12);               /* 권역 중심의 지형 높이에 마당을 맞춘다 */
    var base = g0 - 0.30;

    /* ① 부지 판(대표 권역 마당) — 지형 기복을 덮도록 아래로 1.2m 더 내린다 */
    B.prism(pad, base - 1.2, base + 0.34, C.yard, C.earthD);
    B.box(ox - 14, oz - 12, 3.2, 34, base + 0.34, base + 0.40, 0.16, C.earthD);

    /* ② 가옥 3동 */
    for (i = 0; i < FOLK_HOUSES.length; i++) {
      var hs = FOLK_HOUSES[i];
      var ring = hs.ring.map(function (q) { return [ox + q[0], oz + q[1]]; });
      var c = centerOf(hs.ring);
      var cx = ox + c[0], cz = oz + c[1];
      var gy = (function () { var lo = 1e9; ring.forEach(function (q) { var y = terr(q[0], q[1]); if (y < lo) lo = y; }); return lo; })();
      var y0 = Math.max(base + 0.30, gy - 0.15);
      houseRings.push(foot(cx, cz, hs.w + 0.3, hs.d + 0.3, hs.yaw, 0.2));
      B.prism(ring, y0, y0 + 0.55, C.stone, C.stone);                    /* 기단 */
      var wallTop = y0 + 0.55 + hs.hWall;
      B.box(cx, cz, hs.w, hs.d, y0 + 0.55, wallTop, hs.yaw, C.plaster);   /* 벽체 */
      B.box(cx, cz, hs.w + 0.14, hs.d + 0.14, y0 + 0.55, y0 + 1.05, hs.yaw, C.wood);
      B.box(cx - hs.w * 0.22, cz + hs.d * 0.505, hs.w * 0.26, 0.12, y0 + 0.55, wallTop - 0.35, hs.yaw, C.wood);
      B.box(cx + hs.w * 0.24, cz + hs.d * 0.505, hs.w * 0.30, 0.12, y0 + 1.35, wallTop - 0.55, hs.yaw, C.white);
      if (hs.kind === 'giwa') {
        hanokRoof(B, cx, cz, hs.w, hs.d, hs.yaw, wallTop + 0.10, wallTop + hs.hRidge - hs.hWall, C.roofTile, C.roofTileD);
        B.box(cx + hs.w * 0.40, cz - hs.d * 0.40, 0.85, 0.85, y0 + 0.55, wallTop + 1.5, hs.yaw, C.stone);
      } else {
        hanokRoof(B, cx, cz, hs.w * 1.02, hs.d * 1.02, hs.yaw, wallTop + 0.10, wallTop + hs.hRidge - hs.hWall, C.thatch, C.thatchD);
      }
    }
    /* ③ 돌담(대표 권역 둘레) */
    (function () {
      var seg = [[-38.5, -30.5], [-4.0, -30.5], [-4.0, -27.5], [7.5, -27.5], [7.5, 4.5], [-38.5, 4.5]];
      for (var k = 0; k < seg.length - 1; k++) {
        var a = seg[k], b = seg[k + 1];
        var mx = ox + (a[0] + b[0]) / 2, mz = oz + (a[1] + b[1]) / 2;
        var dx2 = b[0] - a[0], dz2 = b[1] - a[1], L = Math.hypot(dx2, dz2) || 1;
        B.box(mx, mz, L, 0.7, base + 0.30, base + 1.15, Math.atan2(-dz2, dx2), C.stone);
        B.box(mx, mz, L, 0.78, base + 1.15, base + 1.28, Math.atan2(-dz2, dx2), C.concD);
      }
    })();

    return {
      rings: houseRings, top: +(base - g0 + 8.0).toFixed(1), base: g0,
      probes: [[ox, oz], [ox - 20, oz - 20], [ox + 10, oz + 5], [ox - 10, oz + 8]]
    };
  }

  var BUILD = { hall: buildHall, stadium: buildStadium, folk: buildFolk };

  /* ── 숨김 판정(모형 자리의 상자 건물·옛 블록) ───────────────────────────── */
  /* 이 세 곳은 원(반경) 대신 외곽선 판정을 쓴다 — 민속촌은 가옥 간격이 10m 라
     원으로 지우면 이웃 집까지 지워진다. */
  function busanHit(x, z) { return pointInRing(x, z, BUSAN_OUTLINE); }
  function mokdongHit(x, z) { return pointInRing(x, z, MOKDONG_OUTER); }
  function folkHit(x, z) {
    for (var i = 0; i < FOLK_HOUSES.length; i++) if (pointInRing(x, z, FOLK_HOUSES[i].ring)) return true;
    return false;
  }
  var HIT = { hall: busanHit, stadium: mokdongHit, folk: folkHit };

  try {
    var cl = [];
    SITES.forEach(function (s) {
      (s.clears || [[0, 0, s.r]]).forEach(function (q, k) {
        cl.push({ code: s.code, id: s.id + (k ? '-' + k : ''), lng: s.lng + q[0] / s.kx, lat: s.lat - q[1] / 111000, r: q[2], src: 'heritage_mass' });
      });
    });
    window.HERITAGE_CLEAR = (window.HERITAGE_CLEAR || []).concat(cl);
  } catch (e) { }

  var baseLmHit = window.lmHit;
  window.lmHit = function (ring) {
    if (baseLmHit && baseLmHit(ring)) return true;
    if (!ring || !ring.length) return false;
    var lon = 0, lat = 0, i;
    for (i = 0; i < ring.length; i++) { lon += ring[i][0]; lat += ring[i][1]; }
    lon /= ring.length; lat /= ring.length;
    for (i = 0; i < SITES.length; i++) {
      var s = SITES[i];
      var sx = (lon - s.lng) * s.kx, sz = -(lat - s.lat) * 111000;
      if (sx * sx + sz * sz > (s.r * 2.2) * (s.r * 2.2)) continue;
      if (HIT[s.kind] && HIT[s.kind](sx, sz)) return true;
    }
    return false;
  };

  /* ── 시선거리: 이 3곳만 권장 거리로 당긴다(다른 지점 배율은 그대로) ─────── */
  var baseLmZoom = window.lmZoom;
  window.lmZoom = function (lon, lat) {
    var k = baseLmZoom ? baseLmZoom(lon, lat) : 1;
    for (var i = 0; i < SITES.length; i++) {
      var s = SITES[i];
      var dx = (lon - s.lng) * 88800, dz = (lat - s.lat) * 111000;
      if (s.zoomR > 0 && dx * dx + dz * dz < s.zoomR * s.zoomR) {
        var zk = Math.min(1, Math.max(0.12, s.viewM / 360));
        if (zk < k) k = zk;
      }
    }
    return k;
  };

  /* ── 지형이 확정된 뒤 다시 앉히기 ─────────────────────────────────────── */
  function probeY(probes) {
    var sum = 0, n = 0;
    for (var i = 0; i < probes.length; i++) { sum += terr(probes[i][0], probes[i][1]); n++; }
    return n ? sum / n : 0;
  }
  var PLACED = [];
  function reseatNow() {
    for (var i = 0; i < PLACED.length; i++) {
      var r = PLACED[i];
      if (!r.mesh || !r.mesh.parent) continue;
      var g = probeY(r.probes);
      if (Math.abs(g - r.g0) > 0.10) { r.mesh.position.y += (g - r.g0); r.g0 = g; }
    }
    window.__hmReseat = PLACED.map(function (r) {
      return { id: r.id, build: +r.gBuild.toFixed(2), now: +r.g0.toFixed(2),
               dy: +(r.mesh.position.y || 0).toFixed(2),
               err: +(Math.abs(r.gBuild + (r.mesh.position.y || 0) - r.g0)).toFixed(2) };
    });
  }
  function scheduleReseat() {
    [2200, 4200, 7500].forEach(function (ms) {
      setTimeout(function () {
        try { if (window.Terrain3D && window.Terrain3D.isReady && !window.Terrain3D.isReady()) return; reseatNow(); } catch (e) { }
      }, ms);
    });
  }

  /* ── 장면에 세우기 ────────────────────────────────────────────────────── */
  window.addHeritageMass = function (base, clon, clat, xzf, add, alive) {
    if (!window.THREE || !xzf) return 0;
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    var meshes = 0, tris = 0, solid = [], used = [];
    var pageCode = window.CODE || ((location.pathname.match(/\/b\/(\d{5})\//) || [])[1] || '');
    for (var i = 0; i < SITES.length; i++) {
      var s = SITES[i];
      var p = xzf(s.lng, s.lat);
      var d0 = Math.hypot(p[0], p[1]);
      if (d0 > 22000) continue;
      if (String(s.code) !== String(pageCode) && d0 > 12000) continue;
      var B = new Buf(), info;
      try { info = BUILD[s.kind](B, p, s); } catch (e) { continue; }
      if (alive && !alive()) return meshes;
      if (!B.p.length) continue;
      var m = new window.THREE.Mesh(B.geometry(window.THREE),
        new window.THREE.MeshBasicMaterial({ vertexColors: true, side: window.THREE.DoubleSide }));
      m.name = 'heritage_mass_' + s.id;
      m.userData.heritageMass = s.id;
      m.userData.wmSolid = true;
      add(m); meshes++; tris += B.tris;
      (info.rings || []).forEach(function (r) { solid.push(r); });
      used.push({ id: s.id, code: s.code, tris: B.tris, top: info.top });
      var pr = info.probes || [[p[0], p[1]]];
      PLACED.push({ id: s.id, mesh: m, probes: pr, g0: probeY(pr), gBuild: probeY(pr) });
    }
    if (window.WalkMode && typeof window.WalkMode.addObstacles === 'function' && solid.length) {
      try { window.__hmObstacles = window.WalkMode.addObstacles(solid, { tag: 'heritage_mass' }); }
      catch (e) { window.__hmObstacles = 0; }
    }
    var t1 = (window.performance && performance.now) ? performance.now() : Date.now();
    window.__hmMeshes = meshes; window.__hmTris = tris; window.__hmMs = +(t1 - t0).toFixed(1);
    window.__hmSites = used;
    scheduleReseat();
    return meshes;
  };

  return { version: '1.0.0' };
})();
