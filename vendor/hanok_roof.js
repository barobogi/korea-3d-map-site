/*!
 * hanok_roof.js  —  1205_PM_06 지붕 생성기 + 1205_PM_10 사이트 통합본
 * 한국 전통 지붕 3종(맞배 · 우진각 · 팔작)을 건물 외곽선(footprint)에 맞춰
 * 절차적으로 생성하는 순수 Three.js(또는 무의존) JS 모듈 + 궁·한옥 적용 판별 룰셋.
 *
 * 1205_PM_10 2차 보완 (v1.3.0 → v1.4.0) — 만복 12/5 20:3x 피드백
 *   "패치는 붙지만 눈에 보이는 변화가 거의 없다(경복궁 전각은 상자 그대로, 덕수궁 1~2동,
 *    47130 변화 없음)". 원인은 명소 40m 반경 판정이 궁·한옥마을 안 건물 대부분을 놓친 것.
 *   → OSM 실제 경계 폴리곤(궁 7·문화재 4·한옥마을 7·경주 유적 6, ODbL 1.0)을 내장하고
 *     점-폴리곤 판정으로 바꿨다. 경계 안 건물은 명소 반경 제한 없이 적용하고,
 *     현대식 대형·고층(높이·면적 상한)만 제외한다. 경계 밖은 기존 엄격 규칙 유지.
 *
 * 1205_PM_10 반려 보완 (v1.2.2 → v1.3.0) — 만복 12/5 14:25 피드백 3건
 *   ① 밝기: 지도 낮 색조에 맞춘 밝은 청회색/은회색 기와 (#a8b6c5 계열) + ambient↑
 *      → 휴대폰에서 검은 판처럼 뭉개지지 않는다. PM_05 랜드마크 지붕(청회색)과 같은 톤.
 *   ② 형태: 용마루·내림마루(추녀마루)·처마 끝 띠를 본체 기와보다 밝은 회백으로 분리하고
 *      지붕 물매·앙곡을 키워 375px 화면에서도 지붕 윤곽이 읽히게 했다. 기와골 대비도 조정.
 *   ③ 판별: 명소 반경 55m→40m, 명소 분류가 '골목/거리/상권'이면 근거에서 제외,
 *      과밀 상한 3동 유지·간격 8m 로 조여 확인 오탐 4→0동 (50동→23동).
 *
 * 1205_PM_10 1차 제출 (v1.0.0 → v1.2.2)
 *   - `createRoofLayer()` 추가: 페이지가 모은 외곽선을 한 번에 계획·생성·해제하는 통합 레이어.
 *   - 판별 룰 보강(실데이터 검수 근거):
 *     ① 명소 분류가 유산·전통(역사/문화·전통/*)일 때만 근거로 사용
 *     ② 건물이 아닌 지점·현대 시설 명소(조망·잔디언덕·미술관·매표소 등)는 근거에서 제외
 *     ③ 장변/단변 > 3 인 외곽선(행각·회랑) 제외
 *     ④ 높이 상한 22m → 18m (11140 중명전 옆 20m 상업빌딩 제외)
 *   → 종로·중구·경주 실측: 적용 59→50동, 확인 오탐 15→4동 (25.4%→8.0%)
 *   → 12/5 반려 보완(v1.3.0) 후: 적용 23동, 확인 오탐 0동, 판정보류 0동
 *
 * 대상 페이지: barobogi/korea-3d-map-site `mobile/app.html` + `vendor/k3d_style.js` (main@8acde66 기준)
 *   - 좌표계: x = 동쪽(m), z = 남쪽(m), y = 위(m).  app.html 의
 *     `KX = 111000*cos(lat)`, `KZ = 111000`, `x=(lon-CLON)*KX`, `z=-(lat-CLAT)*KZ` 와 동일.
 *   - 건물은 `b/{지역코드}/tiles_1000m/tile_*.json` 의 GeoJSON Polygon/MultiPolygon
 *     (properties: `h` 높이[m], `s` 출처구분) 이며, app.html 의 `poly()/BLD_FS` 가
 *     바닥 외곽선을 그대로 압출해 상자형 건물을 만든다.
 *   - 이 모듈은 그 상자 위에 얹는 **지붕 메시 데이터**를 만들어 준다(벽은 건드리지 않음).
 *
 * 외부 에셋 · 텍스처 · 데이터: **0건**. 지오메트리는 전부 코드로 계산하고,
 * 기와골/기와행 무늬는 텍스처 파일 없이 프래그먼트 셰이더에서 절차적으로 그린다.
 *
 * License: MIT (저작권자: 1205_PM_06 작업 — barobogi/pimang-sandbox)
 *   - 코드·지오메트리·셰이더: 자체 제작 100%, 외부 라이브러리·모델·사진·폰트 미사용.
 *   - 판별 근거로 쓰는 명소 이름·좌표는 저장소에 이미 들어 있는 공개 데이터
 *     (OpenStreetMap ODbL 1.0 / 건축물대장 표제부, korea-3d-map-site `b/{코드}/block.json`)를
 *     읽기만 하며 새로 만들거나 추정하지 않는다.
 *   - 건물 높이(h)는 타일 데이터 값을 그대로 쓰고, 없거나 이상하면 **지붕을 얹지 않는다**
 *     (높이·명칭 지어내기 금지).
 *
 * ── API ─────────────────────────────────────────────────────────────────────
 *  HanokRoof.VERSION
 *  HanokRoof.ROOF                       // {MATBAE, UJINGAK, PALJAK}
 *  HanokRoof.ROOF_LABEL                 // {matbae:'맞배지붕', ...}
 *  HanokRoof.makeProjection(lon0, lat0) // (lon,lat) -> [x,z]  (app.html 과 동일 식)
 *  HanokRoof.roofParams(type, opt)      // 지붕 치수 기본값(처마 내밀기·물매·앙곡 …)
 *  HanokRoof.buildRoof(ring, opt)       // 외곽선 -> 지붕 메시 데이터(순수 배열, THREE 불필요)
 *        ring : [[x,z], ...] 또는 [{x,z}, ...] (닫힌 고리 중복점 허용), 단위 m
 *        opt  : {type:'paljak'|'ujingak'|'matbae', baseY:숫자, ...roofParams}
 *        ret  : {ok:true, type, positions, normals, colors, tileUv, indices, stats}
 *               {ok:false, error:'ring_too_short'|...}
 *  HanokRoof.buildRoofLonLat(ringLonLat, opt)  // 위경도 고리 + opt.proj 로 변환 후 buildRoof
 *  HanokRoof.toBufferGeometry(THREE, data)     // 위 데이터 -> THREE.BufferGeometry
 *  HanokRoof.createMaterial(THREE, opt)        // 절차적 기와 셰이더(파일 텍스처 없음)
 *  HanokRoof.addToScene(THREE, parent, data, opt) // 메시 만들어 붙이기(편의)
 *  HanokRoof.AREAS                     // 내장 OSM 경계 23곳(궁 7·문화재 4·한옥마을 7·경주 유적 6)
 *  HanokRoof.areaAt(lon, lat)          // 경위도 점이 들어 있는 OSM 경계(가장 작은 것)
 *  HanokRoof.classify(building, ctx)    // 궁·한옥 판별 1건
 *        building : {height, area?, tags?, name?, centroid:[lon,lat]|null, ref?}
 *        ctx      : {landmarks:[{name,category,coords}], proj, frame?, maxLandmarkDist:55,
 *                    maxHeight:22, maxArea:6000, minYear? }
 *  HanokRoof.isKoreanHeritage(building, ctx)   // classify().applies 축약
 *  HanokRoof.pickRoofType(kind, building, ctx) // kind:'palace'|'hanok' -> 지붕 3종 선택
 *  HanokRoof.planRoofs(buildings, ctx)  // 여러 건물 일괄 판별 + 중복/과밀 제한
 *        ret {roofs:[{index,type,kind,confidence,evidence,baseY,height,centroid}], skipped:[…], stats}
 *  HanokRoof.createRoofLayer(THREE, parent, opt) // 페이지 통합용 레이어
 *        opt {proj, landmarks:[{name,category,coords}], fogColor, fogNear, fogFar, lmHit, nearDist}
 *        layer.add(ringLonLat, h) · layer.flush() · layer.destroy() · layer.list()
 *
 * ── 설계 요약 ───────────────────────────────────────────────────────────────
 *  0) (v1.4.0) OSM 경계 폴리곤 안이면 명소 반경·과밀 제한 없이 적용한다. 경계 밖은 아래 규칙.
 *  1) 외곽선을 CCW 로 정리 → 볼록껍질 → 최소면적 외접직사각형(회전 캘리퍼스)으로
 *     용마루 축(u)·폭(v)·길이(L)·너비(W)를 구한다.
 *  2) 외곽선을 처마 내밀기(overhang)만큼 바깥으로 오프셋(mitre)해 **처마 고리**를 만든다.
 *  3) 처마 고리의 각 점을 용마루 선분의 발(foot) 쪽으로 당기며 6단 링(loft)을 쌓아
 *     지붕면을 만든다.  y 는 y(t)=a·t+(1-a)·t^2.6 의 오목 곡선(한국 지붕 물매).
 *  4) 세 지붕은 "용마루 길이"와 "꺾임(tB)"만 다르다:
 *       맞배(matbae)  : 용마루 = 처마 길이 전체, 양 끝은 수직 박공 삼각형.
 *       우진각(ujingak): 용마루 = L−W, 네 면 모두 기울어진 우진각.
 *       팔작(paljak)  : 용마루 = L−W+0.44W, 하부는 우진각으로 오르다 상부에서
 *                       박공면(회벽색)이 서는 팔작 — 궁궐 전각의 기본형.
 *  5) 처마 앙곡(코너 들림), 서까래선 두께(fascia), 용마루 마감(prism)을 덧붙인다.
 *  6) 정점 수는 지붕 1동당 수백 개, 삼각형 200~400개 수준(모바일 예산).
 *     → 궁·한옥으로 확인된 소수 건물에만 적용하므로 지역 전체 부하 증가는 미미하다.
 *
 * 이 파일은 korea-3d-map-site 라이브 저장소에 넣는 patch 가 아니라,
 * pimang-sandbox Draft PR(1205_PM_06)의 산출물이다. (PM_07 통합 로더에서 사용)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HanokRoof = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.4.0';

  var ROOF = { MATBAE: 'matbae', UJINGAK: 'ujingak', PALJAK: 'paljak' };
  var ROOF_LABEL = { matbae: '맞배지붕', ujingak: '우진각지붕', paljak: '팔작지붕' };
  var ROOF_KO_TYPE = { '맞배': 'matbae', '우진각': 'ujingak', '팔작': 'paljak', 'hip': 'ujingak', 'gable': 'matbae', 'hipgable': 'paljak' };

  /* ── 색 ────────────────────────────────────────────────────────────────
   * 지도 낮 팔레트(파스텔 바닥 #e8ebe3·#e3e2da, 크림 벽 #f7f1e8)에 맞춘 **밝은** 기와.
   * PM_05 랜드마크(근정전·광화문 등)가 쓰는 청회색 지붕 톤과 이어지도록 하고,
   * 용마루·내림마루·처마 끝은 기와보다 더 밝은 회백색으로 분리해 형태가 읽히게 한다.
   * (v1.2.2 의 먹빛 #4c5763 은 휴대폰 화면에서 검은 판으로 보였다 → 12/5 만복 반려) */
  var C = {
    tile: [0xa8 / 255, 0xb8 / 255, 0xc9 / 255],       // 궁궐 기와 — 밝은 청회색
    tileHanok: [0xb2 / 255, 0xbc / 255, 0xc6 / 255],  // 한옥 기와 — 밝은 회색
    ridge: [0xdb / 255, 0xe3 / 255, 0xec / 255],      // 용마루·내림마루 — 회백
    ridgeTop: [0xe8 / 255, 0xee / 255, 0xf4 / 255],   // 마루 윗면 하이라이트
    hip: [0xd2 / 255, 0xdb / 255, 0xe6 / 255],        // 내림마루·추녀마루
    fascia: [0xe0 / 255, 0xe5 / 255, 0xea / 255],     // 처마 끝(서까래) 흰 띠
    fasciaEdge: [0x76 / 255, 0x84 / 255, 0x93 / 255], // 처마 밑 그림자선
    pediment: [0xe8 / 255, 0xdf / 255, 0xcc / 255]    // 박공 회벽
  };

  /* ── 작은 수학 도구 ───────────────────────────────────────────────────── */
  function num(v, d) { v = +v; return isFinite(v) ? v : d; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function smoothstep(a, b, x) { var t = clamp((x - a) / (b - a || 1e-9), 0, 1); return t * t * (3 - 2 * t); }
  function dist2(ax, az, bx, bz) { var dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; }

  function normType(t) {
    if (!t) return ROOF.PALJAK;
    var s = String(t).toLowerCase();
    if (ROOF_KO_TYPE[s]) return ROOF_KO_TYPE[s];
    if (s === ROOF.MATBAE || s === ROOF.UJINGAK || s === ROOF.PALJAK) return s;
    return ROOF.PALJAK;
  }

  /** 위경도 -> 로컬 m (app.html 의 xz() 와 동일한 식). */
  function makeProjection(lon0, lat0) {
    var KX = 111000 * Math.cos(lat0 * Math.PI / 180), KZ = 111000;
    return function (lon, lat) { return [(lon - lon0) * KX, -(lat - lat0) * KZ]; };
  }

  function pointOf(p) {
    if (!p) return null;
    if (Array.isArray(p)) { var x = +p[0], z = +p[1]; return (isFinite(x) && isFinite(z)) ? [x, z] : null; }
    if (typeof p === 'object') {
      var px = (p.x !== undefined ? p.x : p[0]);
      var pz = (p.z !== undefined ? p.z : (p.y !== undefined ? p.y : p[1]));
      if (px === undefined || pz === undefined) return null;
      px = +px; pz = +pz;
      return (isFinite(px) && isFinite(pz)) ? [px, pz] : null;
    }
    return null;
  }

  /** 닫힌 고리 정리: 비정상 점 제거, 연속 중복점·되감긴 끝점 제거. */
  function cleanRing(ring) {
    if (!ring || !ring.length) return null;
    var out = [], i, p, q;
    for (i = 0; i < ring.length; i++) {
      p = pointOf(ring[i]);
      if (!p) continue;
      if (out.length) { q = out[out.length - 1]; if (dist2(q[0], q[1], p[0], p[1]) < 1e-8) continue; }
      out.push(p);
    }
    while (out.length > 1) {
      q = out[out.length - 1];
      if (dist2(out[0][0], out[0][1], q[0], q[1]) < 1e-8) out.pop(); else break;
    }
    return out.length >= 3 ? out : null;
  }

  function signedArea(ring) {
    var a = 0, i, p, q;
    for (i = 0; i < ring.length; i++) {
      p = ring[i]; q = ring[(i + 1) % ring.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a / 2;
  }

  function convexHull(pts) {
    if (pts.length <= 3) return pts.slice();
    var p = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function cr(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lo = [], up = [], i;
    for (i = 0; i < p.length; i++) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p[i]) <= 0) lo.pop(); lo.push(p[i]); }
    for (i = p.length - 1; i >= 0; i--) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p[i]) <= 0) up.pop(); up.push(p[i]); }
    lo.pop(); up.pop();
    return lo.concat(up);
  }

  /** 최소면적 외접직사각형(회전 캘리퍼스). ret {cx,cz,ux,uz,L,W} */
  function minAreaRect(hull) {
    var best = null, i, j, n = hull.length;
    if (n < 2) return null;
    for (i = 0; i < n; i++) {
      var p0 = hull[i], p1 = hull[(i + 1) % n];
      var dx = p1[0] - p0[0], dz = p1[1] - p0[1];
      var len = Math.hypot(dx, dz);
      if (len < 1e-9) continue;
      var ux = dx / len, uz = dz / len;          // 축
      var vx = -uz, vz = ux;                     // 직교축
      var minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
      for (j = 0; j < n; j++) {
        var a = hull[j][0] * ux + hull[j][1] * uz;
        var b = hull[j][0] * vx + hull[j][1] * vz;
        if (a < minA) minA = a; if (a > maxA) maxA = a;
        if (b < minB) minB = b; if (b > maxB) maxB = b;
      }
      var L = maxA - minA, W = maxB - minB, area = L * W;
      if (!best || area < best.area - 1e-9) {
        var cA = (minA + maxA) / 2, cB = (minB + maxB) / 2;
        best = { area: area, L: L, W: W, ux: ux, uz: uz, vx: vx, vz: vz,
                 cx: ux * cA + vx * cB, cz: uz * cA + vz * cB };
      }
    }
    return best;
  }

  /** 외곽선을 바깥으로 d 만큼 오프셋(코너 mitre, 길이 3d 제한). */
  function offsetRing(ring, d, ccw) {
    var n = ring.length, out = [], i;
    if (!d) return ring.map(function (p) { return [p[0], p[1]]; });
    var s = ccw ? 1 : -1;
    for (i = 0; i < n; i++) {
      var p0 = ring[(i - 1 + n) % n], p1 = ring[i], p2 = ring[(i + 1) % n];
      var e1x = p1[0] - p0[0], e1z = p1[1] - p0[1];
      var e2x = p2[0] - p1[0], e2z = p2[1] - p1[1];
      var l1 = Math.hypot(e1x, e1z) || 1e-9, l2 = Math.hypot(e2x, e2z) || 1e-9;
      e1x /= l1; e1z /= l1; e2x /= l2; e2z /= l2;
      var n1x = e1z * s, n1z = -e1x * s;
      var n2x = e2z * s, n2z = -e2x * s;
      var bx = n1x + n2x, bz = n1z + n2z, bl = Math.hypot(bx, bz);
      var ox, oz;
      if (bl < 1e-6) { ox = n1x * d; oz = n1z * d; }
      else {
        bx /= bl; bz /= bl;
        var cosh = bx * n1x + bz * n1z;           // cos(θ/2)
        var k = d / Math.max(0.35, cosh);          // 급한 코너에서 최대 3d
        k = Math.min(k, d * 3);
        ox = bx * k; oz = bz * k;
      }
      out.push([p1[0] + ox, p1[1] + oz]);
    }
    return out;
  }

  /* ── 지붕 치수 기본값 ──────────────────────────────────────────────────── */
  function dimsFor(type, L, W, opt) {
    var shortSide = Math.max(2, Math.min(L, W));
    // 처마 내밀기를 줄여 이웃 건물 위로 지붕이 덮이지 않게 한다(최대 1.15m).
    var overhang = num(opt.overhang, clamp(0.05 * shortSide, 0.35, 1.15));
    var rise;
    // 물매를 조금 더 세워 375px 화면에서도 지붕면이 경사로 읽히게 한다.
    if (type === ROOF.MATBAE) rise = clamp(0.36 * shortSide, 1.8, 7.0);
    else if (type === ROOF.UJINGAK) rise = clamp(0.34 * shortSide, 2.0, 7.6);
    else rise = clamp(0.32 * shortSide, 2.0, 8.4);
    rise = num(opt.rise, rise);
    return {
      overhang: overhang,
      rise: rise,
      cornerLift: num(opt.cornerLift, type === ROOF.MATBAE ? 0.14 : 0.46),
      fascia: num(opt.fascia, clamp(0.10 * shortSide, 0.20, 0.50)),
      // 용마루·내림마루를 실루엣으로 읽히게 조금 더 높고 넓게.
      ridgeCapH: num(opt.ridgeCapH, clamp(0.10 * shortSide, 0.42, 1.25)),
      ridgeCapW: num(opt.ridgeCapW, clamp(0.13 * shortSide, 0.55, 1.60)),
      gableFrac: num(opt.gableFrac, 0.5),    // 팔작: 용마루가 되찾는 폭 비율(0=우진각 L−W, 1=맞배 L)
      breakT: num(opt.breakT, 0.62),         // 팔작 꺾임 위치
      profileA: num(opt.profileA, 0.34),     // y(t)=a·t+(1-a)·t^2.6
      profileP: num(opt.profileP, 2.6),
      rings: Math.max(3, Math.round(num(opt.rings, 6)))
    };
  }

  function roofParams(type, opt) {
    opt = opt || {};
    var t = normType(type);
    return dimsFor(t, num(opt.L, 12), num(opt.W, 8), opt);
  }

  /* ── 지붕 생성 ────────────────────────────────────────────────────────── */
  function buildRoof(ringIn, opt) {
    opt = opt || {};
    var type = normType(opt.type);
    var ring = cleanRing(ringIn);
    if (!ring) return { ok: false, error: 'ring_too_short' };

    var A = signedArea(ring);
    if (Math.abs(A) < 4) return { ok: false, error: 'ring_area_too_small' };
    var ccw = A > 0;

    var hull = convexHull(ring);
    var rect = minAreaRect(hull);
    if (!rect) return { ok: false, error: 'footprint_degenerate' };

    // 용마루 축을 항상 L>=W 로 맞춘다.
    var ux = rect.ux, uz = rect.uz, L = rect.L, W = rect.W, cx = rect.cx, cz = rect.cz;
    if (W > L) {
      ux = rect.vx; uz = rect.vz; L = rect.W; W = rect.L; cx = rect.cx; cz = rect.cz;
    }
    if (L < 2.0 || W < 2.0) return { ok: false, error: 'footprint_too_small' };

    var D = dimsFor(type, L, W, opt);
    var baseY = num(opt.baseY, 0);
    var vx = -uz, vz = ux;

    // ── 처마 고리 ────────────────────────────────────────────────
    // 기본(shape:'rect')은 외곽선의 **최소 외접 사각형**을 처마선으로 쓴다.
    //   한국 지붕은 지붕면이 직선이고 네 면을 덮으므로, 마당이 포함된 비정형
    //   필지(L자)에서도 처마선이 접히지 않고 건물을 안정적으로 덮는다.
    //   이 사각형은 외곽선(볼록껍질)에서 계산되므로 크기·방향은 외곽선에 맞는다.
    // 옵션 shape:'outline' 이면 외곽선을 그대로 오프셋해 로프트한다(실험용·비정형 대응).
    var hl = L / 2 + D.overhang, hw = W / 2 + D.overhang;
    var aArr = [], bArr = [], eave = [], i;
    if (opt.shape === 'outline') {
      var ringOff = offsetRing(ring, D.overhang, ccw);
      for (i = 0; i < ringOff.length; i++) {
        aArr.push((ringOff[i][0] - cx) * ux + (ringOff[i][1] - cz) * uz);
        bArr.push((ringOff[i][0] - cx) * vx + (ringOff[i][1] - cz) * vz);
        eave.push([ringOff[i][0], ringOff[i][1]]);
      }
    } else {
      var EG = Math.max(2, Math.round(num(opt.edgeSegs, 5)));
      var cAB = [[hl, hw], [-hl, hw], [-hl, -hw], [hl, -hw]];
      for (var cq = 0; cq < 4; cq++) {
        var pa2 = cAB[cq], pb2 = cAB[(cq + 1) % 4];
        for (var sg = 0; sg < EG; sg++) {
          var fg = sg / EG;
          aArr.push(pa2[0] + (pb2[0] - pa2[0]) * fg);
          bArr.push(pa2[1] + (pb2[1] - pa2[1]) * fg);
        }
      }
      for (i = 0; i < aArr.length; i++) {
        eave.push([cx + ux * aArr[i] + vx * bArr[i], cz + uz * aArr[i] + vz * bArr[i]]);
      }
    }
    var maxA = 0;
    for (i = 0; i < aArr.length; i++) if (Math.abs(aArr[i]) > maxA) maxA = Math.abs(aArr[i]);
    if (maxA < 1.0) return { ok: false, error: 'footprint_too_small' };

    // 처마 높이(앙곡): 외접사각형 네 코너에 가까울수록 살짝 들린다.
    var corners = [[hl, hw], [hl, -hw], [-hl, hw], [-hl, -hw]];
    var eaveY = [], sigma = 0.30 * (W + 2 * D.overhang);
    var liftScale = (type === ROOF.MATBAE ? 0.35 : 1.0) * D.cornerLift;
    for (i = 0; i < eave.length; i++) {
      var best = 0;
      for (var k = 0; k < corners.length; k++) {
        var d2 = dist2(aArr[i], bArr[i], corners[k][0], corners[k][1]);
        var v = Math.exp(-d2 / (sigma * sigma));
        if (v > best) best = v;
      }
      eaveY.push(baseY + liftScale * best);
    }

    // 지붕 종류별 용마루 반길이 상한
    var hipHalf = Math.max(0.6, (L - W) / 2);
    // 용마루 반길이(R).  세 지붕은 "끝단 처리"만 다르다.
    //   맞배  : R = 처마 길이 전체 → 양 끝이 수직 박공면
    //   우진각: R = (L−W)/2 → 네 면이 고르게 기우는 우진각
    //   팔작  : R = (L−W/2)/2, 높이 tB 위에서 끝면이 수직 박공면으로 선다
    var fullHalf;
    if (type === ROOF.MATBAE) fullHalf = maxA;
    else if (type === ROOF.UJINGAK) fullHalf = Math.min(maxA, hipHalf);
    else fullHalf = Math.min(maxA, Math.max(0.6, (L - W * (1 - D.gableFrac)) / 2));

    var ridgeY = baseY + D.rise;
    var tileCol = (type === ROOF.MATBAE ? C.tileHanok : C.tile);
    var seed = Math.abs(Math.sin((cx * 12.9898 + cz * 78.233)) * 43758.5453) % 1;
    var tint = 0.94 + seed * 0.09;

    var pos = [], nor = [], col = [], tuv = [], idx = [];
    var vertCount = 0;

    function vcol(c, jitter) {
      var k2 = jitter || 0;
      return [clamp(c[0] * tint + k2, 0, 1), clamp(c[1] * tint + k2, 0, 1), clamp(c[2] * tint + k2, 0, 1)];
    }
    function pushV(x, y, z, nx, ny, nz, c, u, v) {
      pos.push(x, y, z); nor.push(nx, ny, nz); col.push(c[0], c[1], c[2]); tuv.push(u, v);
      return vertCount++;
    }
    /** 삼각형 1개: 정점 3개(플랫 노멀) + 인덱스. 퇴화 삼각형은 버린다. */
    function tri(p1, p2, p3, c, uv1, uv2, uv3, upward) {
      var e1x = p2[0] - p1[0], e1y = p2[1] - p1[1], e1z = p2[2] - p1[2];
      var e2x = p3[0] - p1[0], e2y = p3[1] - p1[1], e2z = p3[2] - p1[2];
      var nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      var nl = Math.hypot(nx, ny, nz);
      if (nl < 1e-7) return;                                // 퇴화면 제거
      nx /= nl; ny /= nl; nz /= nl;
      if (upward && ny < 0) { nx = -nx; ny = -ny; nz = -nz; }  // 위를 향하도록
      var b = vertCount;
      pushV(p1[0], p1[1], p1[2], nx, ny, nz, c, uv1[0], uv1[1]);
      pushV(p2[0], p2[1], p2[2], nx, ny, nz, c, uv2[0], uv2[1]);
      pushV(p3[0], p3[1], p3[2], nx, ny, nz, c, uv3[0], uv3[1]);
      idx.push(b, b + 1, b + 2);
    }

    // 링 정점: 처마 고리의 각 점을 "용마루 축 좌표(a)와 폭 좌표(b)"로 다룬다.
    //  a(t) = 처마 a → 용마루 끝 a (끝단은 pA 진행으로 당겨짐)
    //  b(t) = 처마 b → 0 (폭 방향 수렴)
    //  맞배: pA=1(처음부터 용마루 선 위) / pB=t → 수직 박공면
    //  우진각: pA=t, pB=t → 매끈한 우진각
    //  팔작: pA=min(1,t/tB) (tB에서 용마루 끝에 도달), pB=smoothstep(tB,1,t)
    //         → tB 위에서 평면 a=±R 안의 수직 박공 삼각면이 선다
    var NR = D.rings, rings = [];
    var ycurve = function (t) { return D.profileA * t + (1 - D.profileA) * Math.pow(t, D.profileP); };
    var isPal = (type === ROOF.PALJAK);
    var tB = isPal ? clamp(D.breakT, 0.30, 0.88) : 1;
    for (var r = 0; r < NR; r++) {
      var t = r / (NR - 1);
      var pA, pB;
      if (type === ROOF.MATBAE) { pA = 1; pB = t; }
      else if (type === ROOF.UJINGAK) { pA = t; pB = t; }
      else { pA = Math.min(1, t / tB); pB = t; }
      var yc = ycurve(t), row = [];
      for (i = 0; i < eave.length; i++) {
        var aT = aArr[i] + (clamp(aArr[i], -fullHalf, fullHalf) - aArr[i]) * pA;
        var bT = bArr[i] * (1 - pB);
        row.push([
          cx + ux * aT + vx * bT,
          eaveY[i] + (ridgeY - eaveY[i]) * yc,
          cz + uz * aT + vz * bT
        ]);
      }
      rings.push(row);
    }
    var R = NR;

    // 처마 고리 둘레 누적 길이(기와골 u 좌표)
    var arc = [0], acc = 0;
    for (i = 0; i < eave.length; i++) {
      var j = (i + 1) % eave.length;
      acc += Math.hypot(eave[j][0] - eave[i][0], eave[j][1] - eave[i][1]);
      arc.push(acc);
    }
    var uAt = [];
    for (i = 0; i < eave.length; i++) uAt.push(arc[i]);

    // 지붕면 로프트
    var slope = [];   // 각 링의 처마로부터 누적 경사거리
    for (r = 0; r < R; r++) {
      var sl = [];
      for (i = 0; i < eave.length; i++) {
        if (r === 0) { sl.push(0); continue; }
        var p0 = rings[r - 1][i], p1 = rings[r][i];
        sl.push(slope[r - 1][i] + Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]));
      }
      slope.push(sl);
    }

    for (r = 0; r < R - 1; r++) {
      for (i = 0; i < eave.length; i++) {
        var j2 = (i + 1) % eave.length;
        var A0 = rings[r][i], B0 = rings[r][j2], A1 = rings[r + 1][i], B1 = rings[r + 1][j2];
        var u0 = uAt[i], u1 = (uAt[j2] > u0 ? uAt[j2] : u0 + 0.01);
        var v0 = slope[r][i], v1 = slope[r + 1][i];
        var v0b = slope[r][j2], v1b = slope[r + 1][j2];
        var c = vcol(tileCol, ((i + r) % 3 - 1) * 0.004);
        // 팔작·맞배: 로프트가 만든 수직 박공면(법선이 거의 수평)은 회벽색으로 칠한다
        if ((isPal || type === ROOF.MATBAE) && (type === ROOF.MATBAE || (r / (R - 1)) > tB) && Math.abs(aArr[i]) > fullHalf * 0.92) {
          var nf = faceNormal(A0, B0, B1);
          if (Math.abs(nf[1]) < 0.25) c = vcol(C.pediment, 0);
        }
        tri(A0, B0, B1, c, [u0, v0], [u1, v0b], [u1, v1b], true);
        tri(A0, B1, A1, c, [u0, v0], [u1, v1b], [u0, v1], true);
      }
    }

    function faceNormal(p1, p2, p3) {
      var e1x = p2[0] - p1[0], e1y = p2[1] - p1[1], e1z = p2[2] - p1[2];
      var e2x = p3[0] - p1[0], e2y = p3[1] - p1[1], e2z = p3[2] - p1[2];
      var nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      var nl = Math.hypot(nx, ny, nz) || 1;
      return [nx / nl, ny / nl, nz / nl];
    }

    // 처마 두께(서까래선) — 처마 고리를 따라 밝은 흰 띠 + 그 아래 얇은 그림자선.
    // 375px 화면에서 지붕 윤곽과 벽면 경계가 또렷이 읽히게 하는 층이다.
    if (opt.fascia !== false) {
      var fh = D.fascia, fc = vcol(C.fascia, 0), fe = vcol(C.fasciaEdge, 0);
      var fhEdge = Math.min(0.14, fh * 0.32), fhBody = Math.max(0.06, fh - fhEdge);
      for (i = 0; i < eave.length; i++) {
        var j3 = (i + 1) % eave.length;
        var T1 = [eave[i][0], eaveY[i] - fhBody, eave[i][1]];
        var T2 = [eave[j3][0], eaveY[j3] - fhBody, eave[j3][1]];
        var E1 = [eave[i][0], eaveY[i] - fh, eave[i][1]];
        var E2 = [eave[j3][0], eaveY[j3] - fh, eave[j3][1]];
        var B1 = [eave[i][0], eaveY[i], eave[i][1]];
        var B2 = [eave[j3][0], eaveY[j3], eave[j3][1]];
        var ua = uAt[i], ub = (uAt[j3] > uAt[i] ? uAt[j3] : uAt[i] + 0.01);
        tri(T1, T2, B2, fc, [ua, 0], [ub, 0], [ub, 1], false);
        tri(T1, B2, B1, fc, [ua, 0], [ub, 1], [ua, 1], false);
        tri(E1, E2, T2, fe, [ua, 0], [ub, 0], [ub, 1], false);
        tri(E1, T2, T1, fe, [ua, 0], [ub, 1], [ua, 1], false);
      }
    }

    // 용마루(마루 prism) — 절대 Y 최고점 유지. 본체 기와보다 밝은 회백 + 윗면 하이라이트.
    if (opt.ridgeCap !== false) {
      var hr = fullHalf, w = D.ridgeCapW / 2, ch = D.ridgeCapH;
      var r0 = [cx - ux * hr, ridgeY + ch, cz - uz * hr];
      var r1 = [cx - ux * hr, ridgeY, cz - uz * hr];
      var r2 = [cx + ux * hr, ridgeY, cz + uz * hr];
      var r3 = [cx + ux * hr, ridgeY + ch, cz + uz * hr];
      var rc = vcol(C.ridge, 0), rt = vcol(C.ridgeTop, 0);
      var off = [[vx * w, vz * w], [-vx * w, -vz * w]];
      for (var s = 0; s < 2; s++) {
        var ox = off[s][0], oz = off[s][1];
        var q0 = [r0[0] + ox, r0[1], r0[2] + oz], q1 = [r1[0] + ox, r1[1], r1[2] + oz];
        var q2 = [r2[0] + ox, r2[1], r2[2] + oz], q3 = [r3[0] + ox, r3[1], r3[2] + oz];
        tri(q0, q1, q2, rc, [0, 0], [1, 0], [1, 1], false);
        tri(q0, q2, q3, rc, [0, 0], [1, 1], [0, 1], false);
      }
      // 위·아래 마감
      var top = [[r0[0] + off[0][0], r0[1], r0[2] + off[0][1]], [r3[0] + off[0][0], r3[1], r3[2] + off[0][1]],
                 [r3[0] + off[1][0], r3[1], r3[2] + off[1][1]], [r0[0] + off[1][0], r0[1], r0[2] + off[1][1]]];
      tri(top[0], top[1], top[2], rt, [0, 0], [1, 0], [1, 1], false);
      tri(top[0], top[2], top[3], rt, [0, 0], [1, 1], [0, 1], false);
      // 마루 끝 막이
      tri([r1[0] + off[0][0], r1[1], r1[2] + off[0][1]], [r2[0] + off[0][0], r2[1], r2[2] + off[0][1]],
          [r3[0] + off[0][0], r3[1], r3[2] + off[0][1]], rc, [0, 0], [1, 0], [.5, 1], false);
      tri([r1[0] + off[1][0], r1[1], r1[2] + off[1][1]], [r3[0] + off[1][0], r3[1], r3[2] + off[1][1]],
          [r2[0] + off[1][0], r2[1], r2[2] + off[1][1]], rc, [0, 0], [.5, 1], [1, 0], false);
      ridgeY += ch;
    }

    // 내림마루·추녀마루 — 용마루 끝에서 처마 네 코너로 내려오는 마루.
    // 기와면 위로 0.10m 띄워 얹은 삼각 프리즘(밝은 회백)으로, 작은 화면에서도"용마루가 흐르는 선"이 보인다.
    if (opt.hipRidge !== false && fullHalf < maxA && (type === ROOF.UJINGAK || type === ROOF.PALJAK)) {
      var Eg = Math.max(1, Math.round(eave.length / 4));
      var ridgeY0 = ridgeY;                       // 용마루 상면(캡 포함) 높이
      var hipCol = vcol(C.hip, 0);
      var hipW = Math.max(0.26, D.ridgeCapW * 0.34), hipH = Math.max(0.14, D.ridgeCapH * 0.48);
      var hipPair = [
        [[cx - ux * fullHalf, ridgeY0, cz - uz * fullHalf], Eg],
        [[cx - ux * fullHalf, ridgeY0, cz - uz * fullHalf], 2 * Eg],
        [[cx + ux * fullHalf, ridgeY0, cz + uz * fullHalf], 0],
        [[cx + ux * fullHalf, ridgeY0, cz + uz * fullHalf], 3 * Eg]
      ];
      for (var hq = 0; hq < hipPair.length; hq++) {
        var hP0 = hipPair[hq][0], hci = hipPair[hq][1] % eave.length;
        var hP1 = [eave[hci][0], eaveY[hci] + 0.06, eave[hci][1]];
        var hdx = hP1[0] - hP0[0], hdz = hP1[2] - hP0[2], hL = Math.hypot(hdx, hdz) || 1;
        var hpx = -hdz / hL * hipW / 2, hpz = hdx / hL * hipW / 2;
        var hb0 = [hP0[0] + hpx, hP0[1], hP0[2] + hpz];
        var hb1 = [hP0[0] - hpx, hP0[1], hP0[2] - hpz];
        var hb2 = [hP1[0] + hpx, hP1[1], hP1[2] + hpz];
        var hb3 = [hP1[0] - hpx, hP1[1], hP1[2] - hpz];
        var ha0 = [hP0[0], hP0[1] + hipH, hP0[2]];
        var ha1 = [hP1[0], hP1[1] + hipH * 0.6, hP1[2]];   // 처마 쪽은 낮아지며 마루가 사라진다
        tri(hb0, hb2, ha1, hipCol, [0, 0], [1, 0], [1, 1], false);
        tri(hb0, ha1, ha0, hipCol, [0, 0], [1, 1], [0, 1], false);
        tri(hb3, ha1, hb2, hipCol, [0, 0], [1, 1], [1, 0], false);
        tri(hb3, ha0, ha1, hipCol, [0, 0], [0, 1], [1, 1], false);
      }
    }

    var minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity, maxy = -Infinity, miny = Infinity;
    for (i = 0; i < pos.length; i += 3) {
      if (pos[i] < minx) minx = pos[i]; if (pos[i] > maxx) maxx = pos[i];
      if (pos[i + 1] < miny) miny = pos[i + 1]; if (pos[i + 1] > maxy) maxy = pos[i + 1];
      if (pos[i + 2] < minz) minz = pos[i + 2]; if (pos[i + 2] > maxz) maxz = pos[i + 2];
    }

    return {
      ok: true,
      type: type,
      label: ROOF_LABEL[type],
      positions: pos,
      normals: nor,
      colors: col,
      tileUv: tuv,
      indices: idx,
      stats: {
        verts: vertCount,
        tris: idx.length / 3,
        baseY: baseY,
        eaveY: baseY,
        ridgeY: baseY + D.rise,
        ridgeHalf: fullHalf,
        ridgeLen: fullHalf * 2,
        rise: D.rise,
        overhang: D.overhang,
        footprint: { L: L, W: W, area: Math.abs(A) },
        rect: { cx: cx, cz: cz, ux: ux, uz: uz, L: L, W: W },
        bbox: { minx: minx, maxx: maxx, miny: miny, maxy: maxy, minz: minz, maxz: maxz },
        rings: R,
        edges: eave.length
      }
    };
  }

  function buildRoofLonLat(ringLonLat, opt) {
    opt = opt || {};
    var proj = opt.proj;
    if (!proj) return { ok: false, error: 'projection_required' };
    var ring = [];
    for (var i = 0; i < ringLonLat.length; i++) {
      var p = ringLonLat[i];
      if (!p) continue;
      var q = proj(p[0], p[1]);
      ring.push(q);
    }
    var o = {};
    for (var k in opt) if (Object.prototype.hasOwnProperty.call(opt, k)) o[k] = opt[k];
    return buildRoof(ring, o);
  }

  /* ── Three.js 접착(선택) ──────────────────────────────────────────────── */
  function toBufferGeometry(THREE, data) {
    if (!THREE || !data || !data.ok) return null;
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(data.positions), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(data.normals), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(data.colors), 3));
    g.setAttribute('tileUv', new THREE.BufferAttribute(new Float32Array(data.tileUv), 2));
    g.setIndex(data.indices);
    g.computeBoundingSphere();
    return g;
  }

  /**
   * 절차적 기와 셰이더. 텍스처 파일 없이 기와골(0.30m 주기)·기와행(0.55m)을
   * 프래그먼트에서 그린다. app.html 의 BLD_FS 와 같은 안개(fogC, 3500~9000m) 규칙.
   */
  function createMaterial(THREE, opt) {
    opt = opt || {};
    var fogC = opt.fogColor === undefined ? 0xdfe9ee : opt.fogColor;
    var fogNear = num(opt.fogNear, 3500), fogFar = num(opt.fogFar, 9000);
    var rib = num(opt.ribPeriod, 0.30), rowP = num(opt.rowPeriod, 0.55);
    var vs = [
      'attribute vec3 color;',
      'attribute vec2 tileUv;',
      'varying vec3 vC;varying vec3 vN;varying vec2 vT;varying float vD;',
      'void main(){vC=color;vN=normal;vT=tileUv;',
      ' vec4 m=modelViewMatrix*vec4(position,1.0);vD=-m.z;',
      ' gl_Position=projectionMatrix*m;}'
    ].join('\n');
    var fs = [
      'precision highp float;',
      'varying vec3 vC;varying vec3 vN;varying vec2 vT;varying float vD;',
      'uniform vec3 fogC;',
      'float band(float x,float a,float b){float w=fwidth(x)+0.0001;return smoothstep(a-w,a+w,x)-smoothstep(b-w,b+w,x);}',
      'void main(){',
      ' vec3 c=vC;',
      ' vec3 nN=normalize(vN);',
      ' float vert=1.0-smoothstep(0.30,0.55,abs(nN.y));',   // 1=수직면(박공·서까래) — 무늬 없이 단색
      ' float u=fract(vT.x/' + rib.toFixed(4) + ');',
      ' float aaU=fwidth(vT.x/' + rib.toFixed(4) + ');',
      ' float aaV=fwidth(vT.y/' + rowP.toFixed(4) + ');',
      ' float fadeU=1.0-smoothstep(0.35,1.10,aaU);',   // 0.30m 기와골이 화면 픽셀보다 작아지면 무늬를 뭉갠다(moire 방지)
      ' float rib1=band(u,0.08,0.56)*fadeU*(1.0-vert);',
      ' float crest=band(u,0.56,0.86)*fadeU*(1.0-vert);',
      ' c*=1.0-0.18*rib1;c*=1.0+0.14*crest;',            // 골→볼록 대비는 살리고 전체는 밝게 유지
      ' float fadeVRow=(1.0-smoothstep(0.35,1.10,aaV));',
      ' float row=band(fract(vT.y/' + rowP.toFixed(4) + '),0.0,0.15)*fadeVRow*(1.0-vert);',
      ' c*=1.0-0.06*row;',
      // 지도 난 반사와 같은 방향(서쪽·남쪽 위) — 밝은 기와가 그늘에서도 검게 죽지 않도록 ambient를 높인다.
      ' vec3 L=normalize(vec3(-0.55,0.55,0.62));',
      ' float d=max(0.0,dot(normalize(vN),L));',
      ' float shade=0.88+0.24*d;',
      ' c*=shade;',
      ' c=mix(c,fogC,smoothstep(' + fogNear.toFixed(1) + ',' + fogFar.toFixed(1) + ',vD));',
      ' gl_FragColor=vec4(min(c,vec3(1.0)),1.0);}'
    ].join('\n');
    return new THREE.ShaderMaterial({
      vertexShader: vs, fragmentShader: fs,
      uniforms: { fogC: { value: new THREE.Color(fogC) } },
      side: THREE.DoubleSide,
      extensions: { derivatives: true }
    });
  }

  function addToScene(THREE, parent, data, opt) {
    opt = opt || {};
    if (!data || !data.ok) return null;
    var g = toBufferGeometry(THREE, data);
    if (!g) return null;
    var mat = opt.material || createMaterial(THREE, opt);
    var mesh = new THREE.Mesh(g, mat);
    mesh.name = opt.name || ('hanok_roof_' + data.type);
    mesh.frustumCulled = true;
    mesh.userData.hanokRoof = { type: data.type, stats: data.stats };
    if (parent) parent.add(mesh);
    return mesh;
  }

  /* ── 페이지 통합 레이어 ─────────────────────────────────────────────────
   * app.html / k3d_style.js 처럼 건물을 병합 버퍼로 그리는 페이지는 건물마다
   *   layer.add(ringLonLat, h)
   * 를 부르고, 타일 로드가 끝나면
   *   layer.flush()
   * 를 부른다. 판정은 planRoofs(=classify) 를 그대로 쓴다.
   * 무거운 외접사각형 계산 전에 명소 nearDist(기본 60m) 밖 건물을 먼저 버려서
   * 지역 전체(1만 동)를 넣어도 판정 비용이 명소 주변 수백 동으로 줄어든다.
   */
  /* ── 1210_PM_06 지붕이 벽에서 떠 보이는 문제 ─────────────────────────────
   * 외접 사각형(minAreaRect) 처마선은 발자국이 사각형에 가까울 때만 건물을 정확히 덮는다.
   * 마당이 있는 ㄷ·ㄱ자 필지나 여러 동이 붙은 필지는 채움률(ringArea/rectArea)이 낮아
   * 지붕면이 마당·이웃 필지 위로 넘어가고, 그 아래에는 벽이 없어 지붕만 공중에 뜬 것으로 보인다.
   * 채움률이 낮은 발자국은 외곽선을 그대로 오프셋한 처마선(shape:'outline')으로 지어 벽 위에 앉힌다. */
  var OUTLINE_FILL = 0.85;   /* 이보다 채움률이 낮으면 외곽선 지붕 */
  function roofShapeFor(local) {
    if (!local || local.length < 4) return 'rect';
    try {
      var cl = cleanRing(local);
      if (!cl) return 'rect';
      var rr = minAreaRect(convexHull(cl));
      if (!rr || !(rr.L > 0) || !(rr.W > 0)) return 'rect';
      var fill = Math.abs(signedArea(cl)) / (rr.L * rr.W);
      return (fill > 0 && fill < OUTLINE_FILL) ? 'outline' : 'rect';
    } catch (e) { return 'rect'; }
  }
  function pointInRing(ring, x, z) {
    var inside = false, n = ring.length;
    for (var i = 0, j = n - 1; i < n; j = i++) {
      var xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
      if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / ((zj - zi) || 1e-9) + xi)) inside = !inside;
    }
    return inside;
  }
  function ringBox(ring) {
    var b = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    for (var i = 0; i < ring.length; i++) {
      var p = ring[i];
      if (p[0] < b.x0) b.x0 = p[0]; if (p[0] > b.x1) b.x1 = p[0];
      if (p[1] < b.z0) b.z0 = p[1]; if (p[1] > b.z1) b.z1 = p[1];
    }
    return b;
  }
  /* 더 높은 발자국에 통째로 들어간 지붕은 '묻힌 지붕'으로 표시한다(그리지 않는다).
   * bbox 선별 후, 꼭짓점이 모두 안쪽이고 윗면이 1m 이상 더 높을 때만 묻힘으로 본다. */
  function markBuriedRoofs(list) {
    var i, j, n = list.length;
    for (i = 0; i < n; i++) list[i].box = ringBox(list[i].local);
    if (n > 4000) return;   /* 1210_PM_06: 동 수가 많은 지역은 flush 비용 보호를 위해 이 단계를 건너뛴다(지붕은 그대로) */
    for (i = 0; i < n; i++) {
      var a = list[i];
      for (j = 0; j < n; j++) {
        if (i === j) continue;
        var b = list[j];
        if (!(b.box.x0 <= a.box.x0 && b.box.x1 >= a.box.x1 && b.box.z0 <= a.box.z0 && b.box.z1 >= a.box.z1)) continue;
        if (!(b.top > a.top + 1.0)) continue;
        var all = true, k;
        for (k = 0; k < a.local.length; k++) { if (!pointInRing(b.local, a.local[k][0], a.local[k][1])) { all = false; break; } }
        if (all) { a.buried = 1; break; }
      }
    }
  }

  function createRoofLayer(THREE, parent, opt) {
    opt = opt || {};
    if (!THREE || !parent) return null;
    var st = {
      rings: [], built: {}, group: new THREE.Group(), material: null,
      plan: null, stats: { added: 0, candidates: 0, applied: 0, byType: {} },
      landmarks: opt.landmarks || [], proj: opt.proj || null,
      nearDist: num(opt.nearDist, 60), lmHit: opt.lmHit || null,
      matOpt: { fogColor: opt.fogColor, fogNear: opt.fogNear, fogFar: opt.fogFar }
    };
    st.group.name = 'hanok_roofs';
    parent.add(st.group);

    st.add = function (ring, h, top) {   /* top: 지형 고도를 더한 건물 윗면(없으면 h) */
      if (!st.proj || !ring || ring.length < 3) return;
      var hh = +h; if (!isFinite(hh) || hh <= 0) return;
      if (st.lmHit && st.lmHit(ring)) return;          // 랜드마크 모형이 대신 서는 자리
      var cen = centroidOf(ring);
      if (!cen) return;
      var x = cen[0], y = cen[1], i;
      var poly = areaAt(x, y);                          // OSM 경계 안이면 바로 후보
      if (!poly) {
        var p = st.proj(x, y);
        var near = Infinity;   // 명소까지 최단거리(없으면 무한) — nearDist 밖이면 버린다
        for (i = 0; i < st.landmarks.length; i++) {
          var lm = st.landmarks[i];
          if (!lm || !lm.coords) continue;
          var q = st.proj(lm.coords[0], lm.coords[1]);
          var d = Math.hypot(p[0] - q[0], p[1] - q[1]);
          if (d < near) near = d;
        }
        if (near > st.nearDist) return;                 // 명소 반경 밖 — 판정 대상 아님(빠른 탈락)
      }
      var tp = +top;
      st.rings.push({ ring: ring, height: hh, top: isFinite(tp) ? tp : hh, poly: poly ? poly.name : null });
    };

    st.flush = function () {
      if (!st.rings.length) return st.stats;
      var plan = planRoofs(st.rings, { proj: st.proj, landmarks: st.landmarks, useAreas: true });
      st.plan = plan;
      if (!st.material) st.material = createMaterial(THREE, st.matOpt);
      /* 지붕 1동 = 메시 1개면 수백~수천 draw call 이 되어 모바일에서 느려진다.
       * 같은 재질이므로 한 번에 병합해 draw call 1개로 그린다(정점 수는 그대로). */
      var P = [], N = [], C = [], U = [], I = [], voff = 0, added = 0, i, j;
      /* 1210_PM_06: 지붕은 건물 외곽선을 따라 얹는다.
       *  ① 발자국이 크게 파인 모양(마당·ㄱ자·여러 동이 붙은 필지)은 외접 사각형 처마선을 쓰면
       *     지붕면이 마당·이웃 필지 위로 넘어가 벽에서 떠 보인다 → 외곽선을 오프셋한 처마선(shape:'outline')으로 짓는다.
       *  ② 더 높은 건물 발자국 안에 통째로 들어간 건물(건물:part 등 겹친 외곽선)은 그 지붕이
       *     큰 건물 속에 묻히므로 짓지 않는다. */
      var todo = [];
      plan.roofs.forEach(function (r) {
        if (st.built[r.index]) return;
        var local = ringToLocal(r.ring, { proj: st.proj });
        var src = st.rings[r.index];   /* 지붕은 지형 고도가 더해진 건물 윗면 위에 얹는다(경사지에서 뜨거나 묻히지 않게) */
        var top = (src && isFinite(src.top)) ? src.top : r.height;
        var shape = roofShapeFor(local);
        todo.push({ r: r, local: local, top: top, shape: shape });
      });
      markBuriedRoofs(todo);
      todo.forEach(function (t) {
        if (t.buried) { st.built[t.r.index] = 1; return; }
        var r = t.r, local = t.local;
        var data = buildRoof(local, { type: r.type, baseY: t.top, shape: t.shape });
        if (!data.ok) return;
        for (i = 0; i < data.positions.length; i++) P.push(data.positions[i]);
        for (i = 0; i < data.normals.length; i++) N.push(data.normals[i]);
        for (i = 0; i < data.colors.length; i++) C.push(data.colors[i]);
        for (i = 0; i < data.tileUv.length; i++) U.push(data.tileUv[i]);
        for (i = 0; i < data.indices.length; i++) I.push(data.indices[i] + voff);
        voff += data.positions.length / 3;
        st.built[r.index] = 1;
        added++;
      });
      if (P.length) {
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
        g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
        g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
        g.setAttribute('tileUv', new THREE.BufferAttribute(new Float32Array(U), 2));
        g.setIndex(I);
        g.computeBoundingSphere();
        var mesh = new THREE.Mesh(g, st.material);
        mesh.name = 'hanok_roofs_merged';
        mesh.userData.hanokRoof = { merged: true, count: added };
        st.group.add(mesh);
      }
      st.stats = { added: added, candidates: st.rings.length, applied: plan.stats.applied, byType: plan.stats.byType, byArea: plan.stats.byArea };
      return st.stats;
    };

    st.list = function () { return st.plan; };

    st.destroy = function () {
      if (st.group) {
        for (var i = st.group.children.length - 1; i >= 0; i--) {
          var m = st.group.children[i];
          if (m.geometry) m.geometry.dispose();
          st.group.remove(m);
        }
        if (parent) parent.remove(st.group);
      }
      if (st.material) { st.material.dispose(); st.material = null; }
      st.rings = []; st.built = {}; st.plan = null;
    };

    return st;
  }

  /* ══════════════════════════════════════════════════════════════════════
   *  궁·한옥 판별 룰셋
   *  - 근거는 두 갈래뿐이다: (1) OSM/데이터 태그, (2) 저장소에 있는 명소(block.json).
   *  - 태그도 명소도 없으면 기본값은 "적용 안 함"(상자 유지). 추측으로 얹지 않는다.
   *  - 높이·명칭을 만들어 내지 않는다: 높이는 입력 h 만 사용, 이름은 판별 근거로만 씀.
   * ══════════════════════════════════════════════════════════════════════ */
  var AREAS = [
    {id:"relation/5501517",name:"경복궁",kind:"palace",area:410415,bbox:[126.973755,37.5758655,126.9800491,37.583667],ring:[[126.979357,37.5782],[126.979425,37.579497],[126.979329,37.5795],[126.979323,37.579686],[126.979443,37.579692],[126.979462,37.579986],[126.979689,37.57998],[126.980017,37.581036],[126.980049,37.58217],[126.979968,37.582615],[126.97978,37.582941],[126.979298,37.583289],[126.976716,37.583667],[126.976127,37.583632],[126.975609,37.583552],[126.973945,37.583226],[126.973936,37.583],[126.973755,37.582912],[126.973834,37.580761],[126.974013,37.578686],[126.974035,37.57869],[126.974111,37.578054],[126.974446,37.576088],[126.974592,37.576006],[126.97664,37.575931],[126.976638,37.575872],[126.976927,37.575866],[126.97699,37.575865],[126.976991,37.575908],[126.978173,37.57593],[126.978861,37.576008],[126.979318,37.576458],[126.979316,37.576564],[126.979266,37.576579],[126.979269,37.576753],[126.979328,37.576771],[126.979348,37.578071],[126.979357,37.5782]]},
    {id:"way/789965985",name:"창덕궁",kind:"palace",area:436821,bbox:[126.9873285,37.5775782,126.9945381,37.5875365],ring:[[126.989819,37.582212],[126.989546,37.581709],[126.989513,37.580906],[126.989391,37.580908],[126.989356,37.57896],[126.989712,37.577801],[126.989821,37.577819],[126.989836,37.577765],[126.990162,37.57782],[126.990144,37.577889],[126.990313,37.57792],[126.990673,37.577588],[126.990932,37.57763],[126.992127,37.578501],[126.992586,37.577772],[126.992744,37.577597],[126.992891,37.577578],[126.993157,37.577807],[126.993431,37.577773],[126.993658,37.577807],[126.993724,37.577945],[126.993931,37.577885],[126.994212,37.578509],[126.994103,37.578539],[126.994094,37.578808],[126.99388,37.578803],[126.993908,37.578855],[126.993832,37.578976],[126.993717,37.579009],[126.993714,37.579048],[126.993509,37.579213],[126.993469,37.579202],[126.993174,37.579397],[126.993149,37.579506],[126.99303,37.57953],[126.993101,37.579786],[126.99318,37.579858],[126.993556,37.580633],[126.993775,37.580871],[126.993746,37.581248],[126.994038,37.581792],[126.993507,37.582563],[126.993395,37.583304],[126.993909,37.583876],[126.994137,37.584509],[126.994096,37.584755],[126.994538,37.584899],[126.994447,37.585051],[126.993936,37.585665],[126.993247,37.586884],[126.992728,37.587067],[126.992367,37.587144],[126.991786,37.586997],[126.991187,37.586957],[126.991074,37.586868],[126.990892,37.586835],[126.990759,37.586777],[126.990522,37.586794],[126.990079,37.586935],[126.989791,37.586924],[126.989784,37.587029],[126.98961,37.587025],[126.989509,37.587196],[126.989475,37.587383],[126.989306,37.587536],[126.989085,37.587438],[126.988715,37.587519],[126.988474,37.587454],[126.988373,37.587331],[126.987815,37.587006],[126.987941,37.586602],[126.987902,37.586098],[126.98805,37.585534],[126.987907,37.585526],[126.987677,37.585208],[126.987577,37.585177],[126.987586,37.584893],[126.987331,37.584819],[126.987329,37.58475],[126.987716,37.583863],[126.988237,37.58371],[126.988913,37.583896],[126.989056,37.584031],[126.989144,37.584068],[126.989424,37.583669],[126.989459,37.582908],[126.989715,37.582624],[126.989819,37.582212]]},
    {id:"way/380863257",name:"창경궁",kind:"palace",area:199291,bbox:[126.9930297,37.5763399,126.9970059,37.584899],ring:[[126.993431,37.577773],[126.993157,37.577807],[126.99306,37.577722],[126.993786,37.577463],[126.996357,37.57634],[126.99681,37.576463],[126.997006,37.577027],[126.996572,37.578485],[126.996484,37.579261],[126.996119,37.581191],[126.996563,37.58146],[126.996424,37.582434],[126.995874,37.583509],[126.995233,37.584111],[126.995273,37.584138],[126.995234,37.584175],[126.995193,37.584148],[126.99482,37.584513],[126.994538,37.584899],[126.994096,37.584755],[126.994137,37.584509],[126.993909,37.583876],[126.993395,37.583304],[126.993507,37.582563],[126.994038,37.581792],[126.993746,37.581248],[126.993775,37.580871],[126.993556,37.580633],[126.99318,37.579858],[126.993101,37.579786],[126.99303,37.57953],[126.993149,37.579506],[126.993174,37.579397],[126.993469,37.579202],[126.993509,37.579213],[126.993714,37.579048],[126.993717,37.579009],[126.993832,37.578976],[126.993908,37.578855],[126.99388,37.578803],[126.994094,37.578808],[126.994103,37.578539],[126.994212,37.578509],[126.993931,37.577885],[126.993724,37.577945],[126.993658,37.577807],[126.993431,37.577773]]},
    {id:"way/26658458",name:"덕수궁",kind:"palace",area:60707,bbox:[126.9732835,37.5648122,126.9768237,37.5674562],ring:[[126.973716,37.565214],[126.973774,37.565086],[126.973959,37.564844],[126.97407,37.564812],[126.975826,37.564968],[126.976545,37.564895],[126.976558,37.564945],[126.976593,37.564939],[126.976634,37.565104],[126.9766,37.565119],[126.976699,37.565104],[126.976824,37.565506],[126.976803,37.566537],[126.975844,37.566532],[126.975201,37.566636],[126.974764,37.566772],[126.974611,37.566935],[126.974264,37.566946],[126.974039,37.567345],[126.973888,37.567455],[126.973357,37.567456],[126.973283,37.567416],[126.973546,37.566529],[126.973522,37.565375],[126.973639,37.565266],[126.973716,37.565214]]},
    {id:"relation/19286505",name:"종묘",kind:"palace",area:183247,bbox:[126.9914455,37.5720104,126.9967015,37.5775194],ring:[[126.992453,37.574063],[126.993009,37.573158],[126.993684,37.572296],[126.993899,37.572102],[126.994159,37.572052],[126.994546,37.572079],[126.994556,37.572045],[126.994718,37.572076],[126.994706,37.572117],[126.994931,37.57215],[126.995507,37.57201],[126.995735,37.572035],[126.996107,37.572138],[126.996313,37.572246],[126.996458,37.572388],[126.996665,37.572685],[126.996702,37.572877],[126.996119,37.574719],[126.995805,37.575186],[126.995748,37.575502],[126.995779,37.575772],[126.995433,37.576662],[126.99526,37.576774],[126.994953,37.576854],[126.99442,37.576861],[126.994108,37.576898],[126.993583,37.577039],[126.993095,37.577235],[126.992945,37.577335],[126.992768,37.577519],[126.992397,37.577301],[126.991741,37.576675],[126.991652,37.576537],[126.991448,37.575963],[126.991445,37.575749],[126.991615,37.575256],[126.992014,37.574585],[126.992453,37.574063]]},
    {id:"way/772880681",name:"경희궁(복원영역)",kind:"palace",area:4847,bbox:[126.968366,37.5702957,126.9713081,37.5709482],ring:[[126.971302,37.57045],[126.971308,37.570306],[126.96884,37.570296],[126.968366,37.570847],[126.968555,37.570948],[126.968971,37.570448],[126.971302,37.57045]]},
    {id:"way/382655135",name:"불국사",kind:"temple",area:68423,bbox:[129.3290274,35.7871102,129.3339671,35.7909157],ring:[[129.332015,35.788125],[129.331971,35.788295],[129.331842,35.788483],[129.331593,35.788653],[129.331385,35.788736],[129.331142,35.788776],[129.33027,35.788604],[129.329786,35.788881],[129.329199,35.788638],[129.329027,35.788871],[129.329601,35.789138],[129.329736,35.789503],[129.330102,35.789699],[129.330544,35.789796],[129.330905,35.78974],[129.331007,35.789777],[129.330989,35.789927],[129.331152,35.789966],[129.331232,35.790075],[129.331084,35.790122],[129.330947,35.790439],[129.331068,35.790565],[129.331201,35.79043],[129.331362,35.790432],[129.331327,35.790703],[129.331545,35.790719],[129.331655,35.790786],[129.331985,35.790879],[129.332252,35.790916],[129.332441,35.790039],[129.332569,35.789991],[129.332664,35.789876],[129.332663,35.789793],[129.332722,35.789775],[129.332979,35.789754],[129.332969,35.789847],[129.333098,35.789873],[129.333214,35.789866],[129.333238,35.789803],[129.33319,35.789728],[129.333061,35.789702],[129.332682,35.789734],[129.332484,35.789709],[129.332262,35.789625],[129.332283,35.789293],[129.3324,35.789017],[129.332573,35.788973],[129.332881,35.789159],[129.333155,35.789273],[129.333583,35.789274],[129.333967,35.788705],[129.333852,35.788439],[129.333656,35.788216],[129.333239,35.788079],[129.332951,35.788041],[129.332865,35.787667],[129.332641,35.787489],[129.332657,35.787197],[129.33215,35.78711],[129.331913,35.787949],[129.332015,35.788125]]},
    {id:"way/479216009",name:"분황사",kind:"temple",area:10721,bbox:[129.2329883,35.8403786,129.2343619,35.8414076],ring:[[129.233127,35.840524],[129.233386,35.840409],[129.234094,35.840379],[129.234362,35.841],[129.234125,35.841408],[129.232988,35.841219],[129.233127,35.840524]]},
    {id:"way/36524723",name:"전주 경기전",kind:"palace",area:45085,bbox:[127.1488544,35.8142089,127.1509716,35.8171337],ring:[[127.149078,35.814209],[127.149461,35.814269],[127.149465,35.814245],[127.149828,35.814287],[127.149834,35.814257],[127.14998,35.814275],[127.149974,35.814305],[127.150865,35.814436],[127.150972,35.814518],[127.150693,35.815751],[127.150634,35.815797],[127.15062,35.815872],[127.150652,35.815935],[127.150388,35.817134],[127.149139,35.816702],[127.148854,35.815562],[127.148869,35.815475],[127.149078,35.814209]]},
    {id:"way/36771648",name:"전주향교",kind:"temple",area:8514,bbox:[127.1563248,35.8121498,127.1575228,35.8133158],ring:[[127.156776,35.813316],[127.156325,35.813067],[127.15646,35.812839],[127.156796,35.812864],[127.156845,35.81215],[127.157523,35.812176],[127.157458,35.813052],[127.157398,35.813125],[127.156776,35.813316]]},
    {id:"way/477218487",name:"경주역사유적 황룡사지구",kind:"heritage",area:424149,bbox:[129.2292671,35.8332048,129.2365603,35.8402043],ring:[[129.229357,35.835943],[129.231266,35.835943],[129.231253,35.834415],[129.230456,35.834432],[129.231744,35.833229],[129.233979,35.833205],[129.23656,35.83333],[129.236259,35.839672],[129.233806,35.840135],[129.232326,35.840204],[129.231789,35.839778],[129.229397,35.839891],[129.229267,35.839721],[129.229357,35.835943]]},
    {id:"way/42437237",name:"경주역사유적 월성지구",kind:"heritage",area:201331,bbox:[129.2182997,35.8292155,129.2288226,35.8338047],ring:[[129.220094,35.831946],[129.21994,35.831746],[129.219581,35.831623],[129.219199,35.831596],[129.218986,35.831431],[129.218964,35.83077],[129.2183,35.830118],[129.218485,35.829667],[129.219104,35.829454],[129.220093,35.829215],[129.22065,35.829215],[129.221067,35.829579],[129.221082,35.829905],[129.221701,35.83077],[129.222335,35.831108],[129.2232,35.831346],[129.224653,35.831534],[129.225225,35.831434],[129.226122,35.831008],[129.226469,35.830657],[129.226463,35.830311],[129.227155,35.830413],[129.228078,35.830701],[129.228481,35.831059],[129.228823,35.831607],[129.22817,35.831998],[129.227513,35.832148],[129.227175,35.832136],[129.226927,35.832243],[129.226792,35.832459],[129.226691,35.832519],[129.226505,35.832577],[129.226258,35.832606],[129.226083,35.832587],[129.22598,35.832635],[129.225762,35.8328],[129.225697,35.83313],[129.225504,35.833299],[129.225152,35.833385],[129.225025,35.833507],[129.225028,35.833585],[129.225138,35.833763],[129.224694,35.833805],[129.224352,35.833723],[129.224027,35.833407],[129.22345,35.833243],[129.223136,35.833196],[129.222163,35.832882],[129.22198,35.83285],[129.221766,35.832911],[129.221672,35.832713],[129.22139,35.832587],[129.220589,35.832437],[129.22038,35.832349],[129.220191,35.832185],[129.220161,35.832105],[129.220094,35.831946]]},
    {id:"way/477256796",name:"경주 오릉",kind:"heritage",area:166281,bbox:[129.2061812,35.8209239,129.2106317,35.8254818],ring:[[129.20619,35.824515],[129.206181,35.823288],[129.206252,35.821056],[129.206431,35.820924],[129.206812,35.820955],[129.208149,35.820937],[129.209238,35.821038],[129.209345,35.821145],[129.209709,35.821133],[129.209763,35.821076],[129.210385,35.82115],[129.210441,35.821185],[129.210498,35.821925],[129.210461,35.821964],[129.210466,35.822132],[129.210605,35.823688],[129.210632,35.824405],[129.210586,35.824717],[129.210171,35.825482],[129.208374,35.824755],[129.207359,35.824515],[129.20619,35.824515]]},
    {id:"way/42435919",name:"경주역사유적지구 대릉원지구",kind:"heritage",area:135020,bbox:[129.209902,35.8347581,129.2161839,35.8402937],ring:[[129.213371,35.840294],[129.210972,35.839663],[129.210964,35.839601],[129.210792,35.83955],[129.210712,35.839591],[129.21002,35.839429],[129.209961,35.839354],[129.209902,35.838588],[129.211632,35.836937],[129.212764,35.835937],[129.213212,35.835702],[129.213397,35.835635],[129.214384,35.835594],[129.214947,35.835507],[129.215717,35.834758],[129.21617,35.83508],[129.216184,35.835179],[129.215673,35.835694],[129.215009,35.836083],[129.214635,35.83635],[129.213982,35.837266],[129.213718,35.837826],[129.213643,35.838069],[129.213568,35.840132],[129.213371,35.840294]]},
    {id:"way/477417220",name:"경주 동궁과 월지",kind:"heritage",area:67988,bbox:[129.2246365,35.8334734,129.2281946,35.8360408],ring:[[129.224726,35.834786],[129.224637,35.834436],[129.226279,35.833473],[129.226835,35.833475],[129.227469,35.833527],[129.228131,35.833498],[129.228195,35.835539],[129.227073,35.835904],[129.226501,35.836034],[129.226177,35.836041],[129.224726,35.834786]]},
    {id:"way/382133881",name:"경주 계림",kind:"heritage",area:32322,bbox:[129.2163994,35.8310807,129.2195324,35.8332381],ring:[[129.219173,35.833238],[129.219516,35.832711],[129.219532,35.832636],[129.219489,35.832542],[129.218935,35.832184],[129.218683,35.831969],[129.218427,35.831691],[129.218095,35.831223],[129.218069,35.831245],[129.217737,35.831081],[129.217538,35.831532],[129.217416,35.831513],[129.217253,35.831962],[129.216464,35.83178],[129.216428,35.831894],[129.216463,35.831953],[129.216399,35.832219],[129.216428,35.832291],[129.216592,35.832369],[129.21677,35.833079],[129.216896,35.83312],[129.217109,35.833106],[129.216963,35.8326],[129.216966,35.832479],[129.217039,35.832366],[129.217358,35.83228],[129.217613,35.832353],[129.217686,35.832439],[129.217719,35.832544],[129.217706,35.832738],[129.21759,35.832942],[129.217643,35.833001],[129.218068,35.833069],[129.218416,35.833007],[129.218589,35.83302],[129.218938,35.83312],[129.219173,35.833238]]},
    {id:"way/976970947",name:"은평한옥마을",kind:"hanok",area:159887,bbox:[126.9364256,37.6367639,126.9417001,37.6437715],ring:[[126.936426,37.639626],[126.938388,37.641717],[126.938731,37.642226],[126.939368,37.643679],[126.939978,37.643771],[126.940181,37.64362],[126.940162,37.643093],[126.940224,37.642957],[126.9402,37.642674],[126.940594,37.642457],[126.940864,37.642397],[126.94124,37.642187],[126.941446,37.641854],[126.941446,37.641498],[126.941672,37.641327],[126.941658,37.64118],[126.9417,37.641027],[126.941015,37.640185],[126.940427,37.639775],[126.940464,37.639531],[126.940273,37.639302],[126.940008,37.639258],[126.939873,37.638868],[126.939848,37.638609],[126.940095,37.638638],[126.940104,37.638472],[126.940329,37.638004],[126.940584,37.637623],[126.940586,37.637007],[126.940319,37.636764],[126.939696,37.637061],[126.939321,37.637325],[126.938956,37.637461],[126.93843,37.637563],[126.938232,37.6374],[126.93805,37.637851],[126.938163,37.638385],[126.938211,37.638835],[126.937717,37.63898],[126.937749,37.639677],[126.938205,37.639643],[126.938344,37.639719],[126.938267,37.639812],[126.937862,37.63994],[126.937471,37.640131],[126.936714,37.639443],[126.936426,37.639626]]},
    {id:"way/980200451",name:"익선동 한옥마을",kind:"hanok",area:17300,bbox:[126.989047,37.5727457,126.9908677,37.574314],ring:[[126.990222,37.574065],[126.990868,37.573145],[126.990797,37.573104],[126.990864,37.572941],[126.990336,37.572746],[126.990131,37.572934],[126.989509,37.57282],[126.989344,37.572828],[126.989348,37.573099],[126.989394,37.573121],[126.989373,37.573275],[126.989345,37.573272],[126.989319,37.573377],[126.989108,37.573349],[126.989047,37.573627],[126.989166,37.573703],[126.989422,37.573724],[126.989366,37.573955],[126.989398,37.574238],[126.99005,37.574314],[126.990222,37.574065]]},
    {id:"way/768416458",name:"동묘한옥밀집구역",kind:"hanok",area:1628,bbox:[127.0186444,37.5717008,127.0191846,37.5723474],ring:[[127.018644,37.572297],[127.018926,37.571701],[127.019084,37.571786],[127.018991,37.571974],[127.019185,37.57203],[127.019052,37.57226],[127.018892,37.572218],[127.018838,37.572347],[127.018644,37.572297]]},
    {id:"way/384282248",name:"송도한옥마을",kind:"hanok",area:11270,bbox:[126.6383855,37.390106,126.6400738,37.3913049],ring:[[126.638385,37.39065],[126.639266,37.390106],[126.639885,37.390622],[126.640022,37.390784],[126.640074,37.39103],[126.639008,37.391305],[126.638541,37.390814],[126.638385,37.39065]]},
    {id:"way/558646576",name:"공주한옥마을",kind:"hanok",area:34133,bbox:[127.1072596,36.4636164,127.1101489,36.4656779],ring:[[127.108737,36.465678],[127.108183,36.465377],[127.107339,36.464995],[127.10726,36.464911],[127.107267,36.4648],[127.10792,36.464198],[127.108812,36.463616],[127.109372,36.463627],[127.10944,36.463662],[127.109401,36.46398],[127.109348,36.464092],[127.109343,36.464225],[127.109379,36.464262],[127.109445,36.464264],[127.10985,36.464074],[127.110006,36.464083],[127.110106,36.464181],[127.110149,36.464624],[127.109631,36.465174],[127.109415,36.465221],[127.109298,36.465288],[127.109188,36.465238],[127.108737,36.465678]]},
    {id:"way/1159972880",name:"유천 한옥마을",kind:"hanok",area:27128,bbox:[127.0230158,35.2129934,127.0257056,35.2144827],ring:[[127.023016,35.213825],[127.023201,35.213541],[127.023246,35.213337],[127.023442,35.213119],[127.02383,35.21303],[127.024536,35.212998],[127.025317,35.212993],[127.025552,35.213088],[127.025706,35.213349],[127.025242,35.214036],[127.024832,35.214483],[127.023951,35.214188],[127.023016,35.213825]]},
    {id:"way/611541494",name:"가회동 백인제가옥",kind:"hanok",area:2331,bbox:[126.9838828,37.5803601,126.9844615,37.5810669],ring:[[126.983984,37.580416],[126.98415,37.58036],[126.984259,37.580577],[126.984318,37.580643],[126.984392,37.580632],[126.984461,37.580723],[126.984461,37.580913],[126.984376,37.580984],[126.984128,37.581067],[126.984105,37.581033],[126.984028,37.581057],[126.983883,37.580684],[126.984052,37.580646],[126.984012,37.580467],[126.983984,37.580416]]},
    {id:"relation/3883981",name:"북촌(가회동 일대)",kind:"hanok_strict",area:532543,bbox:[126.982904,37.576609,126.989808,37.591361],ring:[[126.989049,37.591361],[126.988956,37.590636],[126.988167,37.589995],[126.987216,37.589533],[126.986856,37.589066],[126.986493,37.588802],[126.986009,37.588327],[126.986212,37.587664],[126.986027,37.587453],[126.98616,37.587116],[126.985844,37.586708],[126.98542,37.586546],[126.985318,37.586278],[126.985395,37.586152],[126.985117,37.585995],[126.985077,37.585695],[126.984571,37.585353],[126.984049,37.585112],[126.983812,37.584964],[126.983458,37.584477],[126.983528,37.584258],[126.983784,37.583861],[126.98312,37.583443],[126.982989,37.583303],[126.982927,37.583157],[126.982904,37.58261],[126.983106,37.582079],[126.98336,37.58208],[126.983569,37.581907],[126.983652,37.581927],[126.983842,37.581751],[126.983758,37.581688],[126.98383,37.581599],[126.983973,37.581527],[126.984039,37.581399],[126.98406,37.581168],[126.983984,37.581],[126.983843,37.58103],[126.98373,37.580663],[126.98378,37.580527],[126.984023,37.580377],[126.983864,37.579984],[126.983847,37.579674],[126.98396,37.579612],[126.9838,37.579448],[126.983894,37.57935],[126.984345,37.579033],[126.984225,37.578877],[126.98388,37.578783],[126.984004,37.578422],[126.984186,37.578442],[126.984272,37.578154],[126.984385,37.578048],[126.984613,37.577321],[126.985101,37.577433],[126.98518,37.577392],[126.985485,37.577427],[126.985619,37.576932],[126.985512,37.576889],[126.985641,37.576609],[126.98678,37.577128],[126.98725,37.577317],[126.987887,37.577519],[126.988717,37.577457],[126.989321,37.577494],[126.98921,37.578704],[126.989319,37.580909],[126.989576,37.580903],[126.989512,37.581671],[126.989808,37.582212],[126.989769,37.582501],[126.989443,37.582903],[126.989458,37.583692],[126.98889,37.584816],[126.988987,37.585544],[126.988458,37.585611],[126.988091,37.585509],[126.988027,37.58584],[126.987858,37.586103],[126.987989,37.586688],[126.987649,37.587237],[126.987705,37.58753],[126.98782,37.587864],[126.987727,37.588051],[126.987831,37.588399],[126.987998,37.588549],[126.988017,37.588912],[126.988327,37.589067],[126.988405,37.589307],[126.988644,37.589577],[126.989019,37.589566],[126.989135,37.590503],[126.989108,37.590798],[126.989049,37.591361]]}
  ];

  /* 판별 기준(경계 종류별) — 폴리곤 안 건물은 명소 반경 제한 없이 적용한다.
   * 현대식 대형·고층(높이·면적 상한)만 제외하고 행각·회랑·전각·누각은 포함한다. */
  var AREA_LIMITS = {
    palace:   { maxHeight: 18, maxArea: 900, minArea: 12, minHeight: 3 },
    temple:   { maxHeight: 18, maxArea: 800, minArea: 12, minHeight: 3 },
    heritage: { maxHeight: 16, maxArea: 800, minArea: 12, minHeight: 3 },
    hanok:    { maxHeight: 16, maxArea: 600, minArea: 12, minHeight: 3 },
    hanok_strict: { maxHeight: 10, maxArea: 250, minArea: 12, minHeight: 3 }
  };
  var _areaIdx = null;
  function areaIndex() {
    if (_areaIdx) return _areaIdx;
    _areaIdx = [];
    for (var i = 0; i < AREAS.length; i++) {
      var a = AREAS[i], b = a.bbox;
      _areaIdx.push({ a: a, minx: b[0], miny: b[1], maxx: b[2], maxy: b[3] });
    }
    return _areaIdx;
  }
  /** 경위도 점이 폴리곤 안인가 (ray casting, 고리 끝점 중복 허용) */
  function pointInRing(lon, lat, ring) {
    var inside = false, n = ring.length, j = n - 1;
    for (var i = 0; i < n; i++) {
      var xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / ((yj - yi) || 1e-12) + xi)) inside = !inside;
      j = i;
    }
    return inside;
  }
  /** 경계 안이면 가장 작은(가장 구체적인) 경계를 돌려준다. */
  function areaAt(lon, lat) {
    if (!isFinite(lon) || !isFinite(lat)) return null;
    var idx = areaIndex(), best = null;
    for (var i = 0; i < idx.length; i++) {
      var e = idx[i];
      if (lon < e.minx || lon > e.maxx || lat < e.miny || lat > e.maxy) continue;
      if (!pointInRing(lon, lat, e.a.ring)) continue;
      if (!best || e.a.area < best.area) best = e.a;
    }
    return best;
  }
  /** 경계 종류·면적에 따른 지붕 3종 선택 (이름 태그가 없는 타일 데이터용) */
  function pickAreaType(kind, area) {
    if (kind === 'hanok' || kind === 'hanok_strict') return area >= 180 ? ROOF.PALJAK : (area >= 60 ? ROOF.UJINGAK : ROOF.MATBAE);
    if (kind === 'palace') return area >= 220 ? ROOF.PALJAK : (area >= 70 ? ROOF.UJINGAK : ROOF.MATBAE);
    return area >= 180 ? ROOF.PALJAK : (area >= 70 ? ROOF.UJINGAK : ROOF.MATBAE);
  }

  var RULES = {
    // 궁궐·왕실 유적 (명소 이름/태그)
    palace: /경복궁|창덕궁|창경궁|덕수궁|경희궁|종묘|칠궁|행궁|궁궐|궁역|왕궁/,
    // 한옥·전통가옥·서원·향교·사당·누각
    hanok: /한옥|고택|종택|가옥|서원|향교|사당|정려|별당|초가|너와|누각|정자|성곽|성문|문루/,
    // 궁궐 전각 이름 끝 (근정전·인정전·낙선재·경회루·광화문 …)
    hall: /(전|정|당|재|헌|각)$/,
    gate: /(문|루|각|정)$/,
    // 현대 건물 — 궁·한옥 근처라도 절대 얹지 않는다.
    modern: /아파트|오피스|빌딩|타워|센터|몰|백화점|주차장|공장|창고|아파트|병원|학교|교회|성당|은행|호텔/,
    modernTags: /^(apartments|commercial|office|retail|industrial|warehouse|school|university|college|hospital|hotel|church|cathedral|chapel|mosque|temple|garage|garages|parking|train_station|stadium|sports_hall|government|museum|library|supermarket|mall)$/,
    hanokTags: /^(hanok|traditional_house|house:traditional)$/,
    palaceTags: /^(palace|castle|fort|royal)$/
  };

  var DEFAULT_CTX = {
    maxLandmarkDist: 40,   // 명소 좌표에서 이 거리(m) 안이면 후보 (55→40, 12/5 반려 보완)
    maxHeight: 16,         // 궁궐 전각·한옥 높이 상한(넘으면 현대 건물로 본다) — 단층·2층 범위
    maxArea: 3000,         // 외곽선 면적 상한(m²)
    minArea: 40,           // 외곽선 면적 하한(m²) — ¼·석등 같은 미세 피처 제외
    minHeight: 2.5,
    landmarkSlackPalace: 1.0,  // 12/5 반려 보완: 궁궐도 반경을 넓히지 않는다(55×1.35=74m → 40m)
    maxPerLandmark: 3,     // 명소 1곳당 지붕 최대 3동(과밀 방지)
    minGap: 8,             // 지붕 중심 간 최소 간격(m) — 6→8
    minRectFill: 0.55,     // 외곽선 충전율(면적/외접사각형) — 행각·복합 마당 제외
    /* PM_10 보강 ─────────────────────────────────────────────────────────
     * 타일 데이터에는 건물 이름·용도 태그가 없고 높이(h)·출처(s)만 있어서,
     * 판정 근거는 결국 "저장소 명소(block.json)"의 이름·분류와 외곽선 모양뿐이다.
     * 그래서 근거 쪽(명소)과 모양 쪽(외곽선)을 함께 좁힌다. */
    maxAspect: 3.0,        // 장변/단변 상한 — 행각·회랑(길고 얇은 부속 건물) 제외
    landmarkCategoryOk: /역사|문화|전통|궁|유적|사적/,  // 유산·전통 분류의 명소만 근거로 인정
    landmarkCategoryBad: /골목|거리|상권|파사드/,       // 12/5 반려 보완: 골목·거리·상권(혼재 지구)은 근거에서 제외
    landmarkNameBad: /조망|전망|뷰|잔디|광장|능선|계곡|호수|숲|공원|묘지|주차장|다리|교량|미술관|박물관|기념관|전시관|센터|매표소|안내소|화장실|상가|빌딩|호텔|오피스/ // 건물이 아닌 지점 / 현대 시설 이름
  };

  function ctxOf(ctx) {
    var o = {}, k;
    for (k in DEFAULT_CTX) o[k] = DEFAULT_CTX[k];
    if (ctx) for (k in ctx) if (Object.prototype.hasOwnProperty.call(ctx, k)) o[k] = ctx[k];
    return o;
  }

  /** 이 명소를 판정 근거로 쓸 수 있는가 (유산·전통 분류 + 건물·지구 이름). */
  function landmarkUsable(lm, c) {
    var nm = (lm && lm.name) || '', cat = (lm && lm.category) || '';
    if (c.landmarkNameBad && c.landmarkNameBad.test(nm)) return false;
    if (c.landmarkCategoryOk && !c.landmarkCategoryOk.test(cat)) return false;
    if (c.landmarkCategoryBad && c.landmarkCategoryBad.test(cat)) return false;  // 골목·거리·상권
    return true;
  }

  function landmarkDistance(building, ctx) {
    if (!ctx.landmarks || !ctx.landmarks.length) return null;
    var c = building.centroid;
    if (!c) return null;
    var proj = ctx.proj || function (lon, lat) { return [lon, lat]; };
    var p = proj(c[0], c[1]);
    var best = null;
    for (var i = 0; i < ctx.landmarks.length; i++) {
      var lm = ctx.landmarks[i];
      if (!lm || !lm.coords) continue;
      if (!landmarkUsable(lm, ctx)) continue;
      var q = (ctx.landmarkProj || proj)(lm.coords[0], lm.coords[1]);
      var d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (!best || d < best.distance) best = { distance: d, landmark: lm };
    }
    return best;
  }

  function pickRoofType(kind, building, ctx) {
    var name = (building && building.name) || (building && building.refName) || '';
    if (ctx && ctx.forceType) return normType(ctx.forceType);
    if (kind === 'palace') {
      // 궁궐 전각(전·정·당·재·헌)은 팔작, 문·루·각은 우진각이 기본.
      if (RULES.gate.test(name.trim()) && !/전$/.test(name.trim())) return ROOF.UJINGAK;
      return ROOF.PALJAK;
    }
    // 한옥: 기본 맞배. 규모가 큰 대청·관아·서원 강당은 팔작, 누각·문은 우진각.
    var area = num(building && building.area, 0);
    if (RULES.gate.test(name.trim()) && /(루|문)$/.test(name.trim())) return ROOF.UJINGAK;
    if (area >= 320) return ROOF.PALJAK;
    return ROOF.MATBAE;
  }

  /**
   * 궁·한옥 판별. 반환:
   *  { applies:false, reason, evidence:[…] } 또는
   *  { applies:true, kind:'palace'|'hanok', type:'paljak'|…, confidence:0~1, source, evidence:[…] }
   */
  function classify(building, ctx) {
    var c = ctxOf(ctx);
    var ev = [];
    if (!building) return { applies: false, reason: 'no_building', evidence: ev };

    var h = num(building.height, null);
    if (h === null || h <= 0) return { applies: false, reason: 'no_height', evidence: ['높이(h) 없음 — 지어내지 않고 건너뜀'] };
    if (h > c.maxHeight) return { applies: false, reason: 'too_tall', evidence: ['높이 ' + h.toFixed(1) + 'm > 상한 ' + c.maxHeight + 'm'] };
    if (h < c.minHeight) return { applies: false, reason: 'too_small', evidence: ['높이 ' + h.toFixed(1) + 'm < 하한 ' + c.minHeight + 'm'] };

    var area = num(building.area, building.footprintArea !== undefined ? building.footprintArea : 0);
    /* 0) OSM 경계 폴리곤 안 — 가장 강한 근거(궁·문화재·한옥마을 실제 경계).
     *    반경·과밀 제한을 쓰지 않고, 현대식 대형·고층만 높이/면적 상한으로 제외한다. */
    if (c.useAreas !== false && building.centroid) {
      var poly = areaAt(building.centroid[0], building.centroid[1]);
      if (poly) {
        var AL = AREA_LIMITS[poly.kind] || AREA_LIMITS.hanok;
        if (h > AL.maxHeight) return { applies: false, reason: 'area_too_tall', evidence: ['OSM 경계 「' + poly.name + '」 안이지만 높이 ' + h.toFixed(1) + 'm > 상한 ' + AL.maxHeight + 'm (현대 건물)'] };
        if (h < AL.minHeight) return { applies: false, reason: 'area_too_small', evidence: ['OSM 경계 「' + poly.name + '」 안이지만 높이 ' + h.toFixed(1) + 'm < 하한 ' + AL.minHeight + 'm'] };
        if (area > AL.maxArea) return { applies: false, reason: 'area_too_large', evidence: ['OSM 경계 「' + poly.name + '」 안이지만 면적 ' + Math.round(area) + 'm² > 상한 ' + AL.maxArea + 'm²'] };
        if (area > 0 && area < AL.minArea) return { applies: false, reason: 'area_too_small_footprint', evidence: ['OSM 경계 「' + poly.name + '」 안이지만 면적 ' + Math.round(area) + 'm² < 하한 ' + AL.minArea + 'm²'] };
        ev.push('OSM 경계 「' + poly.name + '」(' + poly.id + ', ' + Math.round(poly.area) + 'm²) 안');
        var kindA = (poly.kind === 'hanok' || poly.kind === 'hanok_strict') ? 'hanok' : 'palace';
        return finish(kindA, 0.97, 'osm_area', ev, building, c, poly.name, 0, pickAreaType(poly.kind, area));
      }
    }

    if (area > c.maxArea) return { applies: false, reason: 'too_large', evidence: ['외곽선 면적 ' + Math.round(area) + 'm² > 상한 ' + c.maxArea + 'm²'] };
    if (building.rectFill !== undefined && building.rectFill !== null && building.rectFill < c.minRectFill) {
      return { applies: false, reason: 'irregular_footprint', evidence: ['외곽선 충전율 ' + Number(building.rectFill).toFixed(2) + ' < ' + c.minRectFill + ' (행각·복합 마당으로 판단)'] };
    }
    if (building.aspect !== undefined && building.aspect !== null && building.aspect > c.maxAspect) {
      return { applies: false, reason: 'elongated_footprint', evidence: ['장변/단변 ' + Number(building.aspect).toFixed(1) + ' > ' + c.maxAspect + ' (행각·회랑으로 판단)'] };
    }
    if (area > 0 && area < c.minArea) {
      return { applies: false, reason: 'too_small_footprint', evidence: ['외곽선 면적 ' + Math.round(area) + 'm² < 하한 ' + c.minArea + 'm²'] };
    }

    var tags = building.tags || {};
    var name = building.name || '';
    var tBuilding = String(tags.building || '').toLowerCase();
    var tHistoric = String(tags.historic || '').toLowerCase();

    // 1) 명시 태그 — 가장 강한 근거
    if (RULES.modernTags.test(tBuilding)) {
      return { applies: false, reason: 'modern_tag', evidence: ['태그 building=' + tBuilding + ' (현대 건물)'] };
    }
    if (RULES.hanokTags.test(tBuilding)) {
      ev.push('태그 building=' + tBuilding);
      return finish('hanok', 0.95, 'tag', ev, building, c);
    }
    if (RULES.palaceTags.test(tHistoric) || RULES.palaceTags.test(tBuilding)) {
      ev.push('태그 ' + (RULES.palaceTags.test(tHistoric) ? 'historic=' + tHistoric : 'building=' + tBuilding));
      return finish('palace', 0.95, 'tag', ev, building, c);
    }

    // 2) 이름 기반(태그가 없을 때) — 명소 이름을 근거로만 쓴다.
    if (name && RULES.modern.test(name)) {
      return { applies: false, reason: 'modern_name', evidence: ['이름 「' + name + '」 현대 건물 패턴'] };
    }
    if (name && RULES.palace.test(name)) { ev.push('이름 「' + name + '」 궁궐'); return finish('palace', 0.8, 'name', ev, building, c); }
    if (name && RULES.hanok.test(name)) { ev.push('이름 「' + name + '」 한옥·전통'); return finish('hanok', 0.75, 'name', ev, building, c); }

    // 3) 저장소 명소(block.json) 근접 — 좌표·이름·분류가 이미 공개 데이터
    var near = landmarkDistance(building, c);
    if (near) {
      var lm = near.landmark, lmName = lm.name || '', lmCat = lm.category || '';
      var lim = RULES.palace.test(lmName) ? c.maxLandmarkDist * c.landmarkSlackPalace : c.maxLandmarkDist;
      if (near.distance <= lim) {
        if (RULES.palace.test(lmName)) {
          ev.push('명소 「' + lmName + '」(' + (lmCat || '분류없음') + ') ' + near.distance.toFixed(0) + 'm');
          if (RULES.modern.test(lmName)) return { applies: false, reason: 'modern_landmark', evidence: ev };
          return finish('palace', 0.7, 'landmark', ev, building, c, lmName, near.distance);
        }
        if (RULES.hanok.test(lmName) || /전통/.test(lmCat)) {
          ev.push('명소 「' + lmName + '」(' + (lmCat || '분류없음') + ') ' + near.distance.toFixed(0) + 'm');
          return finish('hanok', 0.65, 'landmark', ev, building, c, lmName, near.distance);
        }
      } else {
        ev.push('가장 가까운 명소 「' + lmName + '」 ' + near.distance.toFixed(0) + 'm (기준 ' + Math.round(lim) + 'm 밖)');
      }
    }

    return { applies: false, reason: 'no_heritage_evidence', evidence: ev.length ? ev : ['궁·한옥 근거 없음'] };
  }

  function shortName(n) { return String(n || '').replace(/\s*\([^)]*\)\s*$/, '').trim(); }

  function finish(kind, conf, source, ev, building, c, refName, refDist, typeOverride) {
    var nm = shortName(building.name || refName || '');
    var type = typeOverride || pickRoofType(kind, { name: nm, area: building.area }, c);
    ev.push('높이 ' + Number(building.height).toFixed(1) + 'm (타일 데이터 h 그대로)');
    if (building.area) ev.push('외곽선 ' + Math.round(building.area) + 'm²');
    return {
      applies: true, kind: kind, type: type, confidence: conf, source: source,
      evidence: ev, refName: refName || null, refDist: (refDist === undefined ? null : refDist)
    };
  }

  function isKoreanHeritage(building, ctx) { return classify(building, ctx).applies === true; }

  /** 여러 건물 일괄: 판별 → 과밀/중복 제한 → 지붕 계획. */
  function planRoofs(buildings, ctx) {
    var c = ctxOf(ctx);
    var list = buildings || [];
    var cand = [], skipped = [], i;
    for (i = 0; i < list.length; i++) {
      var b = list[i];
      if (!b) { skipped.push({ index: i, reason: 'empty' }); continue; }
      var cen = b.centroid || (b.ring && b.ring.length ? centroidOf(b.ring) : null);
      var local = (b.ring && b.ring.length ? ringToLocal(b.ring, c) : null);
      var area = num(b.area, (local ? areaIn(local) : 0));
      var poly = (c.useAreas !== false && cen) ? areaAt(cen[0], cen[1]) : null;
      var rectFill = null, aspect = null;
      if (!poly && local && local.length >= 3) {   // 폴리곤 안이면 모양 계산을 건너뛴다(비용 절감)
        var cl = cleanRing(local);
        if (!cl) { skipped.push({ index: i, reason: 'bad_ring' }); continue; }   // 중복점만 있는 퇴화 외곽선
        var rr = cl ? minAreaRect(convexHull(cl)) : null;
        if (rr && rr.L > 0 && rr.W > 0) { rectFill = Math.abs(signedArea(cl)) / (rr.L * rr.W); aspect = rr.L / rr.W; }
      }
      var probe = { height: b.height, tags: b.tags, name: b.name, centroid: cen, area: area, rectFill: rectFill, aspect: aspect };
      var r = classify(probe, c);
      if (!r.applies) { skipped.push({ index: i, reason: r.reason, evidence: r.evidence }); continue; }
      cand.push({
        index: i, type: r.type, kind: r.kind, confidence: r.confidence, source: r.source,
        evidence: r.evidence, baseY: num(b.height, 0), height: num(b.height, 0),
        centroid: cen, centroidM: (cen && c.proj ? c.proj(cen[0], cen[1]) : cen),
        ring: b.ring || null, area: area, name: b.name || r.refName || '',
        refName: r.refName || null, refDist: r.refDist, poly: poly ? poly.name : null
      });
    }
    // 신뢰도 → 거리 순
    cand.sort(function (a, b2) {
      if (b2.confidence !== a.confidence) return b2.confidence - a.confidence;
      return num(a.refDist, 1e9) - num(b2.refDist, 1e9);
    });
    var perLm = {}, accepted = [], gap2 = c.minGap * c.minGap, gapArea2 = 1.2 * 1.2;
    for (i = 0; i < cand.length; i++) {
      var e = cand[i], key = e.refName || e.name || '__self__';
      if (!e.poly) {                       // 폴리곤 안 건물은 명소별 상한을 두지 않는다
        perLm[key] = perLm[key] || 0;
        if (perLm[key] >= c.maxPerLandmark) { e.reason = 'density_cap'; skipped.push({ index: e.index, reason: 'density_cap', evidence: ['명소 「' + key + '」 지붕 상한 ' + c.maxPerLandmark + '동'] }); continue; }
      }
      var g2 = e.poly ? gapArea2 : gap2, tooClose = false;
      for (var k = 0; k < accepted.length; k++) {
        var o = accepted[k];
        if (e.centroidM && o.centroidM && dist2(e.centroidM[0], e.centroidM[1], o.centroidM[0], o.centroidM[1]) < g2) { tooClose = true; break; }
      }
      if (tooClose) { skipped.push({ index: e.index, reason: 'overlap', evidence: ['다른 지붕과 1.2m 이내'] }); continue; }
      if (!e.poly) perLm[key]++;
      accepted.push(e);
    }
    var byType = { matbae: 0, ujingak: 0, paljak: 0 }, byArea = {};
    accepted.forEach(function (x) {
      byType[x.type] = (byType[x.type] || 0) + 1;
      var k = x.poly || 'outside'; byArea[k] = (byArea[k] || 0) + 1;
    });
    return {
      roofs: accepted, skipped: skipped,
      stats: { candidates: list.length, classified: cand.length, applied: accepted.length, byType: byType, byArea: byArea }
    };
  }

  function ringToLocal(ring, c) {
    if (!ring || !ring.length) return null;
    var proj = (c && c.proj) || null;
    if (!proj) return ring;
    var out = [];
    for (var i = 0; i < ring.length; i++) { var p = pointOf(ring[i]); if (p) out.push(proj(p[0], p[1])); }
    return out;
  }
  function areaIn(ring) {
    var r = cleanRing(ring);
    return r ? Math.abs(signedArea(r)) : 0;
  }

  /** 외곽선 무게중심(경위도). 첫 점 기준 로컬 미터로 옮겨 계산해
   *  큰 경위도 값에서 생기는 소거 오차를 피한다(작은 건물에서도 정확). */
  function centroidOf(ring) {
    var pts = [], i, p;
    for (i = 0; i < ring.length; i++) { p = pointOf(ring[i]); if (p) pts.push(p); }
    if (pts.length < 3) {
      if (!pts.length) return null;
      var sx = 0, sz = 0;
      for (i = 0; i < pts.length; i++) { sx += pts[i][0]; sz += pts[i][1]; }
      return [sx / pts.length, sz / pts.length];
    }
    var lon0 = pts[0][0], lat0 = pts[0][1];
    var kx = 111000 * Math.cos(lat0 * Math.PI / 180), kz = 111000;
    var a = 0, cx = 0, cy = 0, n = pts.length;
    for (i = 0; i < n; i++) {
      var p1 = pts[i], p2 = pts[(i + 1) % n];
      var x1 = (p1[0] - lon0) * kx, y1 = (p1[1] - lat0) * kz;
      var x2 = (p2[0] - lon0) * kx, y2 = (p2[1] - lat0) * kz;
      var f = x1 * y2 - x2 * y1;
      a += f; cx += (x1 + x2) * f; cy += (y1 + y2) * f;
    }
    if (Math.abs(a) < 1e-6) {   // 퇴화(중복점) — 정점 평균으로 대체
      var ax = 0, ay = 0;
      for (i = 0; i < n; i++) { ax += pts[i][0]; ay += pts[i][1]; }
      return [ax / n, ay / n];
    }
    return [lon0 + (cx / (3 * a)) / kx, lat0 + (cy / (3 * a)) / kz];
  }

  function areaOf(ring) {
    var r = cleanRing(ring);
    return r ? Math.abs(signedArea(r)) : 0;
  }

  return {
    VERSION: VERSION,
    ROOF: ROOF, ROOF_LABEL: ROOF_LABEL, RULES: RULES,
    makeProjection: makeProjection, roofParams: roofParams,
    buildRoof: buildRoof, buildRoofLonLat: buildRoofLonLat,
    toBufferGeometry: toBufferGeometry, createMaterial: createMaterial, addToScene: addToScene,
    createRoofLayer: createRoofLayer,
    classify: classify, isKoreanHeritage: isKoreanHeritage, pickRoofType: pickRoofType,
    planRoofs: planRoofs, centroidOf: centroidOf, areaOf: areaOf,
    AREAS: AREAS, areaAt: areaAt, areaLimits: AREA_LIMITS,
    // 테스트용 내부 함수(공개하되 API 아님)
    _internal: { cleanRing: cleanRing, signedArea: signedArea, convexHull: convexHull, minAreaRect: minAreaRect, offsetRing: offsetRing, dimsFor: dimsFor }
  };
});
