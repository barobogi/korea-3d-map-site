/*!
 * heritage_sites.js — 산업유산·석탑·고분 모형 3곳 (1213_PM_05 비비)
 *
 *   · 수원역 급수탑(41113)    철도 급수탑 2기 — 콘크리트조 18.1m(광궤) + 적벽돌조 7.9m(협궤)
 *   · 울진 구산리 삼층석탑(47930) 통일신라 삼층석탑 — 2층 기단·3층 탑신·옥개석 5단 받침·노반
 *   · 함안 마갑총(48730)      가야 덧널무덤 보존 구역 — 잔디 단·기념비·안내판·보호 철책
 *
 * 무엇을 하나
 *   기존 지도(`korea-3d-map-site`)의 랜드마크(`models/*.glb`)·블록(`blocks3d/<코드>/`)·문화재 모형
 *   (`vendor/heritage_models.js`, `vendor/heritage_palace.js`)과 같은 좌표계(x=동, z=남, y=위 m)에서
 *   세 지점의 실루엣을 **코드로 계산한 저폴리 모형**으로 세운다. 외부 모델·사진·텍스처는 쓰지 않는다.
 *
 * 지도 규칙(기존 방식과 동일)
 *   · 모형 자리의 상자 건물은 숨긴다 → window.HERITAGE_CLEAR 에 자리·반경을 넣고 lmHit 체인에 덧붙인다.
 *   · 옛 블록 모형은 blocks3d.js 의 clearHit 이 같은 목록을 읽어 건너뛴다.
 *   · 걷기 충돌: 몸체에 userData.wmSolid=true, 발자국 고리를 WalkMode.addObstacles 에 넘긴다.
 *   · 지형 안착: 발자국 네 귀퉁이+중심의 지형 높이를 재서 가장 낮은 지점 아래에서 시작하고,
 *     가장 높은 지점 위로는 구조물이 뜨지 않게 받침을 올린다(경사면 파묻힘/뜸 방지).
 *   · 시인성: 3.5~18m 크기의 대상은 기본 시선거리 360m 에서 몇 px 로 줄어든다. 이 세 지점만
 *     window.lmZoom 체인에서 권장 시선거리(수원 170m·울진 55m·함안 70m, 360m 대비 0.15~0.47)를
 *     돌려준다. 다른 지점의 배율은 그대로 둔다.
 *
 * 치수·형식 근거(공개 자료)
 *   · 수원역 급수탑: 국가등록문화유산 제780호(2020-05-04). 철근콘크리트조 1기 26㎡·높이 18.1m,
 *     적벽조 1기 26㎡·높이 7.9m 가 같은 부지에 나란히 선다. 적벽돌탑은 국내 유일의 협궤선
 *     증기기관차용 급수탑이며, 한쪽 벽에 오르는 받침대가 있다. 두 탑의 배치·평면은 OSM
 *     way/804811093(핀)·way/804811094(44m 남서) 실측(ODbL 1.0)을 따랐다.
 *   · 울진 구산리 삼층석탑: 보물(1968-12-19 지정, 2021 재지정). 현 높이 3.49m(백과 3.24m).
 *     2층 기단 — 하층 면석 4매·탱주 1주, 갑석 상면 경사, 상층 갑석에 부연·호각형 2단 굄.
 *     탑신은 3층, 옥개석 받침 5단, 처마 수평·전각 반전, 3층 옥개석에 지름 23.5cm 찰주공.
 *     상륜부는 노반만 남았다. 1층 옥신 남면에 44×28cm 이중융기선 문비.
 *   · 함안 마갑총: 사적 '함안 말이산 고분군' 안의 덧널무덤(1992 국립창원문화재연구소 발굴).
 *     봉분은 남아 있지 않고, 묘광 8.9×2.8×1.1m·덧널 6.0×2.3m, 주축 방향 북동. 지금은 해동아파트
 *     주차장 자리에 무덤 부분에 단을 마련해 잔디를 심어 보존하고, 보호 철책·안내판·기념비가 있다.
 *     → 봉분고를 지어내지 않고 '보존 단 + 기념비 + 안내판 + 철책'으로 세운다(단 높이·돔은 추정).
 *
 * License: 코드·지오메트리 자체 제작. 외부 모델·사진·텍스처 0건.
 *          좌표·치수 근거: 국가유산청 국가유산포털, 한국민족문화대백과, 디지털함안문화대전, OSM ODbL 1.0.
 */
(function () {
  if (window.HERITAGE_SITES) return;
  'use strict';

  /* ── 색 (지도 낮 팔레트) ─────────────────────────────────────────────── */
  function srgb(h) {
    var r = ((h >> 16) & 255) / 255, g = ((h >> 8) & 255) / 255, b = (h & 255) / 255;
    function lin(v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return [lin(r), lin(g), lin(b)];
  }
  var C = {
    concrete: srgb(0x9c9c95), concreteD: srgb(0x8a8a84), concreteL: srgb(0xaeaea6),
    brick: srgb(0xa05f45), brickD: srgb(0x8a513b), brickL: srgb(0xb17457),
    granite: srgb(0xb2ac9d), graniteD: srgb(0x968f80), graniteL: srgb(0xc6c0b1),
    dark: srgb(0x3b3d3f), iron: srgb(0x51574f), green: srgb(0x5d8a6b),
    turf: srgb(0x8dae67), turfD: srgb(0x7c9d5a), earth: srgb(0xbfa982),
    panel: srgb(0x7d8a7c), white: srgb(0xe9e6dd), steel: srgb(0x6b7076)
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
  /* 회전 사각기둥: (cx,cz) 중심, y0~y1, 폭 w(X)·깊이 d(Z), yaw(라디안) */
  Buf.prototype.box = function (cx, cz, w, d, y0, y1, yaw, col) {
    if (y1 - y0 < 0.01 || w <= 0 || d <= 0) return;
    var ca = Math.cos(yaw || 0), sa = Math.sin(yaw || 0);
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
  /* 원기둥·원뿔대: (cx,cz) 중심, 아래 r0·위 r1, y0~y1, seg 각. top=true 면 윗면도 채운다 */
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
        this.tri(ct, V(r1, c0, y1), V(r1, c1, y1), opt.topCol || col, 1.0);
      }
    }
  };
  /* 다각기둥(8각 등) — cyl 과 같은 규약, seg=8 이면 팔각 기둥 */
  Buf.prototype.geometry = function (THREE) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.computeVertexNormals();
    return g;
  };

  /* ── 지형 ─────────────────────────────────────────────────────────────── */
  function terr(x, z) {
    try {
      if (window.Terrain3D && window.Terrain3D.isReady && !window.Terrain3D.isReady()) return 0;
      if (window.Terrain3D && window.Terrain3D.meshH) return window.Terrain3D.meshH(x, z) || 0;
      if (window.Terrain3D && window.Terrain3D.h) return window.Terrain3D.h(x, z) || 0;
    } catch (e) { }
    return 0;
  }
  /* 발자국(중심 + 폭·깊이·yaw)의 지형 최저·최고 */
  function spanY(cx, cz, w, d, yaw) {
    var ca = Math.cos(yaw || 0), sa = Math.sin(yaw || 0), lo = 1e9, hi = -1e9, i;
    var S = [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]];
    for (i = 0; i < S.length; i++) {
      var px = S[i][0] * w / 2, pz = S[i][1] * d / 2;
      var y = terr(cx + px * ca + pz * sa, cz - px * sa + pz * ca);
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
  function circleRing(cx, cz, r, seg) {
    var a = [];
    for (var i = 0; i < seg; i++) a.push([cx + Math.cos(Math.PI * 2 * i / seg) * r, cz + Math.sin(Math.PI * 2 * i / seg) * r]);
    return a;
  }

  /* ── 대상 3곳 ─────────────────────────────────────────────────────────── */
  var SITES = [
    /* 수원역 급수탑은 한 자리에 두 기(적벽돌·콘크리트)라 지형이 따로 앉도록 두 항목으로 둔다 */
    { code: '41113', id: 'suwon-station-water-tower', name: '수원역 급수탑(적벽돌)', kind: 'brick',
      lng: 127.002898, lat: 37.262487, r: 16, zoomR: 22, viewM: 230, src: 'record' },
    { code: '41113', id: 'suwon-station-water-tower-concrete', name: '수원역 급수탑(콘크리트)', kind: 'concrete',
      lng: 127.0026694, lat: 37.2621330, r: 12, zoomR: 0, viewM: 230, src: 'record' },
    { code: '47930', id: 'uljin-gusanri-pagoda', name: '울진 구산리 삼층석탑', kind: 'pagoda',
      lng: 129.347086, lat: 36.929409, r: 10, zoomR: 8, viewM: 55, src: 'record' },
    { code: '48730', id: 'haman-magapchong', name: '함안 마갑총', kind: 'mound',
      lng: 128.403119, lat: 35.276285, r: 16, zoomR: 9, viewM: 70, src: 'record' }
  ];
  window.HERITAGE_SITES = SITES;

  /* ── 1. 수원역 급수탑 ────────────────────────────────────────────────────
   * 적벽돌탑(높이 7.9m, 지름 5.76m=26㎡)은 핀 자리, 콘크리트탑(높이 18.1m)은 44m 남서
   * (OSM way/804811094 중심). 두 탑 사이는 잔디·산책로다. */
  function buildBrickTower(B, p, s) {
    var cx = p[0], cz = p[1], seg = 20;
    var y0 = (terr(cx, cz) || 0) - 0.35;
    B.cyl(cx, cz, 3.30, 3.22, y0, y0 + 0.65, seg, C.graniteD, { topCol: C.graniteD });      /* 기단 */
    B.cyl(cx, cz, 2.94, 2.88, y0 + 0.65, y0 + 4.55, seg, C.brick);                           /* 아래통 */
    B.cyl(cx, cz, 3.08, 3.16, y0 + 4.55, y0 + 4.78, seg, C.brickD);                          /* 코니스 1단 */
    B.cyl(cx, cz, 3.16, 3.16, y0 + 4.78, y0 + 5.00, seg, C.brickD);                          /*        2단 */
    B.cyl(cx, cz, 3.14, 3.04, y0 + 5.00, y0 + 5.22, seg, C.brickD);                          /*        3단 */
    B.cyl(cx, cz, 2.76, 2.80, y0 + 5.22, y0 + 7.50, seg, C.brick);                           /* 탱크부 */
    B.cyl(cx, cz, 2.98, 2.98, y0 + 7.50, y0 + 7.72, seg, C.brickL);                          /* 상단 코니스 */
    B.cyl(cx, cz, 2.76, 2.76, y0 + 7.72, y0 + 7.82, seg, C.brickD, { topCol: C.brickD });    /* 덮개 */
    /* 통풍구·출입문 */
    B.box(cx + 0.10, cz + 2.845, 0.62, 0.05, y0 + 2.55, y0 + 3.05, 0, C.dark);
    B.box(cx - 0.35, cz + 2.885, 0.98, 0.05, y0 + 0.65, y0 + 2.40, 0, C.dark);
    /* 한쪽 벽에 오르는 받침대(계단) — 적벽돌탑의 특징 */
    B.box(cx + 2.55, cz + 0.35, 1.05, 1.55, y0, y0 + 0.95, 0, C.brickD);
    B.box(cx + 2.36, cz + 0.35, 0.72, 1.35, y0 + 0.95, y0 + 1.55, 0, C.brickD);
    return { rings: [circleRing(cx, cz, 3.35, 12)], top: 7.8, probes: [[cx, cz]] };
  }

  /* 철근콘크리트 급수탑(광궤, 높이 18.1m) — 적벽돌탑에서 44m 남서(OSM way/804811094) */
  function buildConcreteTower(B, p, s) {
    var cx = p[0], cz = p[1], seg = 8, i;             /* 팔각(면이 보이게 22.5° 돌린다) */
    var yaw = Math.PI / 8;
    var y0 = (terr(cx, cz) || 0) - 0.35;
    B.cyl(cx, cz, 2.98, 2.62, y0, y0 + 1.50, seg, C.concreteD, { yaw: yaw });                /* 기부 플레어 */
    B.cyl(cx, cz, 2.52, 2.04, y0 + 1.50, y0 + 13.65, seg, C.concrete, { yaw: yaw });         /* 팔각 탑신 */
    B.cyl(cx, cz, 2.04, 2.76, y0 + 13.65, y0 + 14.20, seg, C.concreteD, { yaw: yaw });       /* 코벨 */
    B.cyl(cx, cz, 2.78, 2.98, y0 + 14.20, y0 + 17.65, seg, C.concreteD);                     /* 탱크 */
    B.cyl(cx, cz, 3.01, 3.01, y0 + 17.65, y0 + 17.90, seg, C.concreteL);                     /* 상단 띠 */
    B.cyl(cx, cz, 2.92, 2.92, y0 + 17.90, y0 + 18.02, seg, C.concreteD, { topCol: C.concreteD }); /* 지붕 */
    B.box(cx, cz, 0.66, 0.66, y0 + 18.02, y0 + 18.16, 0, C.iron);                             /* 점검구 */
    /* 난간: 기둥 14 + 위 띠 */
    var N = 14, rr = 2.97;
    for (i = 0; i < N; i++) {
      var a = Math.PI * 2 * i / N, px = cx + Math.cos(a) * rr, pz = cz + Math.sin(a) * rr;
      B.box(px, pz, 0.07, 0.07, y0 + 18.02, y0 + 18.45, a, C.green);
      var a2 = Math.PI * 2 * (i + 1) / N;
      var qx = cx + Math.cos(a2) * rr, qz = cz + Math.sin(a2) * rr;
      var L = Math.hypot(qx - px, qz - pz), ang = Math.atan2(-(qz - pz), qx - px);
      B.box((px + qx) / 2, (pz + qz) / 2, L, 0.05, y0 + 18.39, y0 + 18.45, ang, C.green);
    }
    /* 사다리(남쪽 면) */
    B.box(cx - 0.34, cz + 2.40, 0.06, 0.06, y0 + 0.9, y0 + 13.7, 0, C.steel);
    B.box(cx + 0.34, cz + 2.40, 0.06, 0.06, y0 + 0.9, y0 + 13.7, 0, C.steel);
    for (i = 0; i < 18; i++) {
      B.box(cx, cz + 2.40, 0.72, 0.05, y0 + 1.3 + i * 0.68, y0 + 1.35 + i * 0.68, 0, C.steel);
    }
    /* 출입문 */
    B.box(cx, cz + 2.46, 1.00, 0.16, y0 + 0.40, y0 + 2.35, 0, C.dark);
    return { rings: [circleRing(cx, cz, 3.20, 12)], top: 18.1, probes: [[cx, cz]] };
  }

  /* ── 2. 울진 구산리 삼층석탑 ─────────────────────────────────────────────
   * 높이 3.49m. 지대석 → 2층 기단 → 3층 탑신·옥개 → 노반. 옥개 받침 5단, 전각 반전. */
  function buildPagoda(B, p, s) {
    var cx = p[0], cz = p[1], yaw = Math.PI * 0.11, rings = [];
    var sp = spanY(cx, cz, 1.8, 1.8, yaw), gmin = sp[0];
    var y = gmin - 0.12;                       /* 지대석 아래를 조금 묻는다 */
    function step(w, h, col) { B.box(cx, cz, w, w, y, y + h, yaw, col); y += h; }
    function slope(wb, wt, h, col) {           /* 위가 좁아지는 돌(갑석 윗면 경사) */
      var ca = Math.cos(yaw), sa = Math.sin(yaw);
      function P(px, pz, yy) { return [cx + px * ca + pz * sa, yy, cz - px * sa + pz * ca]; }
      var hb = wb / 2, ht = wt / 2;
      var b = [P(-hb, -hb, y), P(hb, -hb, y), P(hb, hb, y), P(-hb, hb, y)];
      var t = [P(-ht, -ht, y + h), P(ht, -ht, y + h), P(ht, ht, y + h), P(-ht, ht, y + h)];
      B.quad(b[3], b[2], t[2], t[3], col); B.quad(b[1], b[0], t[0], t[1], col);
      B.quad(b[2], b[1], t[1], t[2], col); B.quad(b[0], b[3], t[3], t[0], col);
      B.quad(t[0], t[1], t[2], t[3], col);
      y += h;
    }
    /* 우주(모서리)·탱주(가운데)를 돌 표면에 얇게 새긴다. y0~y0+h 는 그 돌의 높이 구간이다. */
    function pillars(y0, w, h, corner, mid, col) {
      var t = 0.06, o = w / 2 - 0.012, y1 = y0 + h - 0.015;
      if (corner) {
        [[-o, -o], [o, -o], [o, o], [-o, o]].forEach(function (q) {
          var ca = Math.cos(yaw), sa = Math.sin(yaw);
          B.box(cx + q[0] * ca + q[1] * sa, cz - q[0] * sa + q[1] * ca, t, t, y0 + 0.015, y1, yaw, col);
        });
      }
      if (mid) {
        var q2 = [0, w / 2 - 0.012], ca2 = Math.cos(yaw), sa2 = Math.sin(yaw);
        B.box(cx + q2[0] * ca2 + q2[1] * sa2, cz - q2[0] * sa2 + q2[1] * ca2, t, t, y0 + 0.015, y1, yaw, col);
        B.box(cx - q2[1] * sa2, cz - q2[1] * ca2, t, t, y0 + 0.015, y1, yaw, col);
      }
    }
    function okgae(w, eaveW, hTotal, col) {
      /* 받침 5단: 아래(넓다) → 위(좁다). 옥개석 전체 두께를 hTotal 로 고정한다. */
      var ww = w, i, hUnder = hTotal * 0.52, unit = hUnder / 3.60;
      for (i = 0; i < 5; i++) {
        var hh = unit * (0.90 - i * 0.105);
        B.box(cx, cz, ww, ww, y, y + hh, yaw, i % 2 ? C.graniteD : C.granite);
        y += hh; ww -= (w - eaveW * 0.62) * 0.06;
      }
      /* 처마판: 네 귀퉁이를 살짝 들어 올린다(전각 반전) */
      var ca = Math.cos(yaw), sa = Math.sin(yaw);
      function P(px, pz, yy) { return [cx + px * ca + pz * sa, yy, cz - px * sa + pz * ca]; }
      var hb = eaveW / 2, up = hTotal * 0.10, ib = eaveW * 0.46;
      var e = [P(-hb, -hb, y + up), P(hb, -hb, y + up), P(hb, hb, y + up), P(-hb, hb, y + up)];
      var b = [P(-hb, -hb, y), P(hb, -hb, y), P(hb, hb, y), P(-hb, hb, y)];
      var eIv = [P(-ib, -ib, y + up), P(ib, -ib, y + up), P(ib, ib, y + up), P(-ib, ib, y + up)];
      /* 처마 옆면 */
      for (i = 0; i < 4; i++) B.quad(b[(i + 1) % 4], b[i], e[i], e[(i + 1) % 4], col, 0.9);
      /* 처마 윗면(테두리 띄) */
      for (i = 0; i < 4; i++) B.quad(e[i], e[(i + 1) % 4], eIv[(i + 1) % 4], eIv[i], col, 0.95);
      /* 낙수면: 처마 안쪽에서 탑신굄까지 좁아지며 오른다 */
      var hRoof = hTotal * 0.38, tq = eaveW * 0.21;
      var t = [P(-tq, -tq, y + up + hRoof), P(tq, -tq, y + up + hRoof),
        P(tq, tq, y + up + hRoof), P(-tq, tq, y + up + hRoof)];
      for (i = 0; i < 4; i++) B.quad(eIv[i], eIv[(i + 1) % 4], t[(i + 1) % 4], t[i], col, 1.02);
      B.quad(t[0], t[1], t[2], t[3], C.graniteL);
      y += up + hRoof;
    }

    step(1.62, 0.14, C.graniteD);                       /* 지대석 */
    var ya = y; step(1.06, 0.34, C.granite); pillars(ya, 1.06, 0.34, true, true, C.graniteD);   /* 하층 면석 */
    slope(1.42, 1.30, 0.20, C.granite);                 /* 하층 갑석 */
    ya = y; step(0.88, 0.26, C.granite); pillars(ya, 0.88, 0.26, true, true, C.graniteD);       /* 상층 면석 */
    slope(1.18, 1.10, 0.15, C.granite);                 /* 상층 갑석 */
    ya = y; step(0.76, 0.42, C.granite); pillars(ya, 0.76, 0.42, true, false, C.graniteD);      /* 1층 탑신 */
    /* 1층 옥신 남면 문비(44×28cm 이중융기선) */
    (function () {
      var ca = Math.cos(yaw), sa = Math.sin(yaw), v = 0.76 / 2 + 0.02;
      var bx = cx + v * sa, bz = cz + v * ca;
      B.box(bx, bz, 0.30, 0.03, y - 0.44, y - 0.04, yaw, C.graniteD);
    })();
    okgae(0.76, 1.24, 0.44, C.granite);                  /* 1층 옥개 */
    ya = y; step(0.60, 0.30, C.granite); pillars(ya, 0.60, 0.30, true, false, C.graniteD);      /* 2층 탑신 */
    okgae(0.60, 1.02, 0.38, C.granite);                  /* 2층 옥개 */
    ya = y; step(0.48, 0.24, C.granite); pillars(ya, 0.48, 0.24, true, false, C.graniteD);      /* 3층 탑신 */
    okgae(0.48, 0.86, 0.34, C.granite);                  /* 3층 옥개 */
    /* 상륜 노반(찰주공만 남은 상태) */
    B.box(cx, cz, 0.40, 0.40, y, y + 0.16, yaw, C.graniteL);
    B.box(cx, cz, 0.34, 0.34, y + 0.16, y + 0.24, yaw, C.granite);
    B.cyl(cx, cz, 0.12, 0.10, y + 0.24, y + 0.28, 10, C.graniteD, { yaw: yaw });
    y += 0.28;
    rings.push(foot(cx, cz, 1.7, 1.7, yaw, 0.3));
    /* 실제로 만든 높이(지대석 위)를 재서 돌려준다 — 검증표에 그대로 적는다 */
    return { rings: rings, top: +(y - (gmin - 0.12)).toFixed(2), base: gmin, probes: [[cx, cz]] };
  }

  /* ── 3. 함안 마갑총 ─────────────────────────────────────────────────────
   * 봉분은 남아 있지 않다. 보존 단(잔디) + 기념비 + 안내판 + 보호 철책으로 세운다.
   * 묘광 8.9×2.8m·주축 북동 → 단을 장축 북동(45°)으로 놓는다. */
  function buildMound(B, p, s) {
    var cx = p[0], cz = p[1], yaw = Math.PI / 4, rings = [];
    var sp = spanY(cx, cz, 11.4, 5.6, yaw), gmin = sp[0];
    var gy = terr(cx, cz) || gmin;
    var top = gy + 0.42;                     /* 보존 단 높이(추정) */
    var i, N = 28;

    /* 단: 아래가 넓은 타원대(경사면) + 윗면 */
    (function () {
      var ca = Math.cos(yaw), sa = Math.sin(yaw);
      function E(ax, az, r, a, y) {
        var ex = Math.cos(a) * r, ez = Math.sin(a) * r;
        return [cx + ex * ca + ez * sa, y, cz - ex * sa + ez * ca];
      }
      var rx0 = 6.1, rz0 = 3.0, rx1 = 5.5, rz1 = 2.6;
      for (i = 0; i < N; i++) {
        var a0 = Math.PI * 2 * i / N, a1 = Math.PI * 2 * (i + 1) / N;
        var b0 = [cx + Math.cos(a0) * rx0 * ca + Math.sin(a0) * rz0 * sa, gmin - 0.55, cz - Math.cos(a0) * rx0 * sa + Math.sin(a0) * rz0 * ca];
        var b1 = [cx + Math.cos(a1) * rx0 * ca + Math.sin(a1) * rz0 * sa, gmin - 0.55, cz - Math.cos(a1) * rx0 * sa + Math.sin(a1) * rz0 * ca];
        var t0 = [cx + Math.cos(a0) * rx1 * ca + Math.sin(a0) * rz1 * sa, top, cz - Math.cos(a0) * rx1 * sa + Math.sin(a0) * rz1 * ca];
        var t1 = [cx + Math.cos(a1) * rx1 * ca + Math.sin(a1) * rz1 * sa, top, cz - Math.cos(a1) * rx1 * sa + Math.sin(a1) * rz1 * ca];
        B.quad(b0, b1, t1, t0, C.turfD);                        /* 잔디 경사면 */
        B.tri([cx, top + 0.34, cz], t0, t1, C.turf, 0.98);       /* 도톰한 잔디 윗면(복원 봉분 높이는 추정) */
      }
      rings.push(circleRing(cx, cz, 6.4, 14));
    })();

    /* 보호 철책: 단 둘레에 기둥 + 두 줄 가로대 */
    (function () {
      var ca = Math.cos(yaw), sa = Math.sin(yaw), rx = 5.24, rz = 2.34, M = 16, prev = null;
      for (i = 0; i <= M; i++) {
        var a = Math.PI * 2 * i / M;
        var px = cx + Math.cos(a) * rx * ca + Math.sin(a) * rz * sa;
        var pz = cz - Math.cos(a) * rx * sa + Math.sin(a) * rz * ca;
        B.box(px, pz, 0.07, 0.07, top - 0.02, top + 0.84, yaw, C.iron);
        if (prev) {
          var dx = px - prev[0], dz = pz - prev[1], L = Math.hypot(dx, dz) || 0.1;
          var ang = Math.atan2(-dz, dx);
          B.box((px + prev[0]) / 2, (pz + prev[1]) / 2, L, 0.05, top + 0.56, top + 0.62, ang, C.iron);
          B.box((px + prev[0]) / 2, (pz + prev[1]) / 2, L, 0.05, top + 0.22, top + 0.28, ang, C.iron);
        }
        prev = [px, pz];
      }
    })();

    /* 기념비: 단 남서쪽, 검정 화강암 비 + 받침 */
    (function () {
      var ca = Math.cos(yaw), sa = Math.sin(yaw);
      var u = -4.3, v = 1.55;
      var bx = cx + u * ca + v * sa, bz = cz - u * sa + v * ca;
      B.box(bx, bz, 1.55, 0.72, top - 0.02, top + 0.20, yaw, C.graniteD);
      B.box(bx, bz, 1.10, 0.34, top + 0.20, top + 2.05, yaw, C.dark);
      B.box(bx, bz, 1.22, 0.42, top + 2.05, top + 2.16, yaw, C.dark);
      B.box(bx, bz, 0.86, 0.36, top + 0.95, top + 1.55, yaw, srgb(0x4b4d50));   /* 명문면 */
    })();

    /* 안내판: 단 동북쪽 입구, 두 기둥 + 기울인 판 */
    (function () {
      var ca = Math.cos(yaw), sa = Math.sin(yaw);
      var u = 4.6, v = -1.75;
      var bx = cx + u * ca + v * sa, bz = cz - u * sa + v * ca;
      B.box(bx - 0.66, bz, 0.09, 0.09, gy - 0.05, gy + 1.42, yaw, C.steel);
      B.box(bx + 0.66, bz, 0.09, 0.09, gy - 0.05, gy + 1.42, yaw, C.steel);
      B.box(bx, bz, 1.60, 0.10, gy + 1.06, gy + 1.92, yaw, C.panel);
      B.box(bx, bz + 0.06, 1.46, 0.04, gy + 1.12, gy + 1.86, yaw, C.white);
    })();
    return { rings: rings, top: 2.6, base: gy, probes: [[cx, cz]] };
  }

  var BUILD = { brick: buildBrickTower, concrete: buildConcreteTower, pagoda: buildPagoda, mound: buildMound };

  /* ── 숨김 판정(모형 자리의 상자 건물·옛 블록) ───────────────────────────── */
  try {
    window.HERITAGE_CLEAR = (window.HERITAGE_CLEAR || []).concat(SITES.map(function (s) {
      return { code: s.code, id: s.id, lng: s.lng, lat: s.lat, r: s.r, src: 'heritage_sites' };
    }));
  } catch (e) { }
  window.heritageSitePointHit = function (lng, lat) {
    for (var i = 0; i < SITES.length; i++) {
      var s = SITES[i];
      var dx = (lng - s.lng) * 88800, dz = -(lat - s.lat) * 111000;
      if (dx * dx + dz * dz < s.r * s.r) return true;
    }
    return false;
  };
  var baseLmHit = window.lmHit;
  window.lmHit = function (ring) {
    if (baseLmHit && baseLmHit(ring)) return true;
    var lon = 0, lat = 0, i;
    for (i = 0; i < ring.length; i++) { lon += ring[i][0]; lat += ring[i][1]; }
    return window.heritageSitePointHit(lon / ring.length, lat / ring.length);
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

  /* ── 지형이 확정된 뒤 다시 앉히기 ───────────────────────────────────────
     타일이 더 받아지면 Terrain3D.meshH 값이 바뀐다(수원 실측 −6.34 → −5.66).
     세 지점의 확인점 평균 높이가 0.10m 넘게 달라지면 메시 전체를 그만큼 옮긴다. */
  function probeY(probes) {
    var sum = 0, n = 0;
    for (var i = 0; i < probes.length; i++) { sum += terr(probes[i][0], probes[i][1]); n++; }
    return n ? sum / n : 0;
  }
  function reseatNow() {
    var list = (window.RESEAT_SITES || []).filter(function (r) { return r.mesh && r.mesh.parent; });
    window.RESEAT_SITES = list;
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (!r.mesh || !r.mesh.parent) continue;
      var g = probeY(r.probes);
      if (Math.abs(g - r.g0) > 0.10) { r.mesh.position.y += (g - r.g0); r.g0 = g; }
    }
    window.__heReseat = list.map(function (r) { return { id: r.id, y: +r.g0.toFixed(2) }; });
  }
  function scheduleReseat(list) {
    [2200, 4200, 7500].forEach(function (ms) {
      setTimeout(function () {
        try { if (window.Terrain3D && window.Terrain3D.isReady && !window.Terrain3D.isReady()) return; reseatNow(); } catch (e) { }
      }, ms);
    });
  }

  /* ── 장면에 세우기 ────────────────────────────────────────────────────── */
  window.addHeritageSites = function (base, clon, clat, xzf, add, alive) {
    if (!window.THREE || !xzf) return 0;
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    var meshes = 0, tris = 0, solid = [], used = [];
    for (var i = 0; i < SITES.length; i++) {
      var s = SITES[i];
      var p = xzf(s.lng, s.lat);
      /* 이 지역 페이지면 거리와 무관하게 세우고, 다른 지역 페이지에서는 12km 안일 때만 세운다
         (함안군처럼 핀이 지역 중심에서 14km 떨어진 곳도 있다) */
      var d0 = Math.hypot(p[0], p[1]);
      var pageCode = window.CODE || ((location.pathname.match(/\/b\/(\d{5})\//) || [])[1] || '');
      if (d0 > 22000) continue;
      if (String(s.code) !== String(pageCode) && d0 > 12000) continue;
      var B = new Buf(), info;
      try { info = BUILD[s.kind](B, p, s); } catch (e) { continue; }
      if (alive && !alive()) return meshes;
      if (!B.p.length) continue;
      var m = new window.THREE.Mesh(B.geometry(window.THREE),
        new window.THREE.MeshBasicMaterial({ vertexColors: true, side: window.THREE.DoubleSide }));
      m.name = 'heritage_site_' + s.id;
      m.userData.heritageSite = s.id;
      m.userData.wmSolid = true;
      add(m); meshes++; tris += B.tris;
      (info.rings || []).forEach(function (r) { solid.push(r); });
      used.push({ id: s.id, code: s.code, tris: B.tris, top: info.top });
      (window.RESEAT_SITES = window.RESEAT_SITES || []).push(
        { id: s.id, mesh: m, probes: info.probes || [[p[0], p[1]]], g0: probeY(info.probes || [[p[0], p[1]]]) });
    }
    /* 1209_PM_06 계열과 같은 문제: 지역 타일이 더 받아지면 지형 메시 높이가 0.5~1.5m 달라진다.
       모형은 로딩 중(거친 지형)에 서므로, 지형이 확정된 뒤 한 번 더 앉힌다(뜸·묻힘 방지). */
    if (window.RESEAT_SITES === undefined) window.RESEAT_SITES = [];
    var placed = window.RESEAT_SITES;
    if (window.WalkMode && typeof window.WalkMode.addObstacles === 'function' && solid.length) {
      try { window.__heritageSiteObstacles = window.WalkMode.addObstacles(solid, { tag: 'heritage_site' }); }
      catch (e) { window.__heritageSiteObstacles = 0; }
    }
    var t1 = (window.performance && performance.now) ? performance.now() : Date.now();
    window.__heMeshes = meshes; window.__heTris = tris; window.__heMs = +(t1 - t0).toFixed(1);
    window.__heSites = used;
    scheduleReseat(placed);
    return meshes;
  };

  return { version: '1.0.0' };
})();
