/* 1205_PM_26 도로 사실감: 차선·중앙선·횡단보도·정지선 절차 생성 + 도로 위를 달리는 차량
   ─────────────────────────────────────────────────────────────────
   ground_m.json.gz 의 도로 중심선(major 21m · road 13m)에서 다음을 만든다.
     · 차선(흰 점선)  : 중심선 좌우로 차로 폭만큼 띄운 점선 (교차로·교량 위는 비운다)
     · 중앙선(노란선): 도로 중심. major 는 이중선, road 는 단선
     · 횡단보도      : 도로가 만나는 지점에서 교차로를 비우고 양방향에 제브라 띠
     · 정지선        : 횡단보도 바깥쪽 한쪽 차로 폭
     · 차량          : 도로 중심선을 따라 양방향으로 달리는 저폴리 차량(InstancedMesh 1회 그리기)
   성능: 표식은 정점색 1개 메시(+1 draw call), 차량은 인스턴스 1개(+1 draw call).
   저사양(LowPower.isLow())이면 메시를 감추고 애니메이션을 멈춘다.
   개인정보·외부 응답: 쓰지 않는다. 이미 화면에 있는 ground_m·bridges_m 데이터만 읽는다.
   PC(vendor/k3d_style.js)와 mobile(mobile/app.html)이 이 파일 하나를 함께 쓴다. */
(function () {
  'use strict';
  if (window.RoadFX) return;
  var T = window.THREE;
  if (!T) return;

  var CFG = {
    dashOn: 10.0, dashPeriod: 22.0, dashW: 0.9,          /* 점선 길이·주기·폭(m) */
    lanesPerDir: { major: 2, road: 2 },                   /* 방향별 차로 수 */
    roadW: { major: 21.0, road: 13.0 },
    paintY: 0.075, carY: 0.10,
    crossDepth: 3.8, crossBar: 0.75, crossGap: 0.75,      /* 제브라 한 칸 폭·간격 */
    stopOffset: 2.5, stopW: 0.55,
    juncR: { major: 13.0, road: 9.0 },                    /* 교차로 비우기 반경 */
    cars: { pc: 700, mo: 400 }, carGapMajor: 45, carGapRoad: 80,
    bridgeY: 0.06
  };
  /* 표면 톤에 맞춘 페인트 색 — major 는 노란 노면, road 는 흰 노면이라 서로 다른 대비를 쓴다 */
  var COL = {
    laneMajor: [0.995, 0.995, 0.975], laneRoad: [0.80, 0.83, 0.88],
    ctrMajor: [0.74, 0.50, 0.03], ctrRoad: [0.93, 0.72, 0.10],
    xwMajor: [0.995, 0.995, 0.975], xwRoad: [0.74, 0.78, 0.85]
  };

  var S = {
    enabled: true, ready: false, variant: 'pc', order: { paint: 10.5, cars: -5.2 },
    paint: null, cars: null, raf: 0, last: 0, routes: [], list: [], scene: null,
    n: { lines: 0, dashes: 0, crosswalks: 0, stops: 0, cars: 0, tris: 0, paintVerts: 0 }
  };

  function hash(a, b) { var v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); }
  function len2(ax, az, bx, bz) { return Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az)); }

  /* ── 폴리라인 유틸 ── */
  function nearest(P, x, z) {
    var best = [1e18, 0, 0];
    for (var i = 0; i < P.length - 1; i++) {
      var a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
      if (L2 <= 1e-9) continue;
      var t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2;
      t = t < 0 ? 0 : (t > 1 ? 1 : t);
      var d = len2(x, z, a[0] + t * dx, a[1] + t * dz);
      if (d < best[0]) best = [d, i, t];
    }
    return best;
  }

  /* 교차로 후보: 도로선 끝점이 다른 선에 닿는 곳 + 선끼리 실제로 지나는 곳 */
  function junctions(lines) {
    var pts = [], i, j;
    for (i = 0; i < lines.length; i++) {
      var ends = [lines[i].P[0], lines[i].P[lines[i].P.length - 1]];
      for (var e = 0; e < 2; e++) {
        for (j = 0; j < lines.length; j++) {
          if (j === i) continue;
          if (nearest(lines[j].P, ends[e][0], ends[e][1])[0] < 7.0) { pts.push([ends[e][0], ends[e][1]]); break; }
        }
      }
    }
    var cell = 48, grid = {}, segs = [], k;
    for (i = 0; i < lines.length; i++) {
      var P = lines[i].P;
      for (k = 0; k < P.length - 1; k++) {
        if (P[k][0] !== P[k + 1][0] || P[k][1] !== P[k + 1][1]) segs.push([P[k], P[k + 1], i]);
      }
    }
    function gk(cx, cz) { return cx + ':' + cz; }
    for (i = 0; i < segs.length; i++) {
      var a = segs[i][0], b = segs[i][1];
      var x0 = Math.floor(Math.min(a[0], b[0]) / cell), x1 = Math.floor(Math.max(a[0], b[0]) / cell);
      var z0 = Math.floor(Math.min(a[1], b[1]) / cell), z1 = Math.floor(Math.max(a[1], b[1]) / cell);
      for (var cx = x0; cx <= x1; cx++) for (var cz = z0; cz <= z1; cz++) {
        var key = gk(cx, cz); (grid[key] || (grid[key] = [])).push(i);
      }
    }
    var seen = {};
    for (var key2 in grid) {
      var lst = grid[key2];
      for (i = 0; i < lst.length; i++) for (k = i + 1; k < lst.length; k++) {
        var sa = lst[i], sb = lst[k], sk;
        if (sa > sb) { sk = sa; sa = sb; sb = sk; }
        var hk = sa + ',' + sb;
        if (seen[hk]) continue; seen[hk] = 1;
        var A = segs[sa], B = segs[sb];
        if (A[2] === B[2]) continue;
        var ax = A[0][0], az = A[0][1], bx = A[1][0], bz = A[1][1];
        var cx2 = B[0][0], cz2 = B[0][1], dx2 = B[1][0], dz2 = B[1][1];
        var den = (bx - ax) * (dz2 - cz2) - (bz - az) * (dx2 - cx2);
        if (Math.abs(den) < 1e-9) continue;
        var t = ((cx2 - ax) * (dz2 - cz2) - (cz2 - az) * (dx2 - cx2)) / den;
        var u = ((cx2 - ax) * (bz - az) - (cz2 - az) * (bx - ax)) / den;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) pts.push([ax + t * (bx - ax), az + t * (bz - az)]);
      }
    }
    /* 26m 이내 후보를 하나의 교차로로 묶는다 */
    var cl = [];
    for (i = 0; i < pts.length; i++) {
      var best = null, bd = 1e18;
      for (j = 0; j < cl.length; j++) {
        var dd = (cl[j].x - pts[i][0]) * (cl[j].x - pts[i][0]) + (cl[j].z - pts[i][1]) * (cl[j].z - pts[i][1]);
        if (dd < bd) { bd = dd; best = cl[j]; }
      }
      if (best && bd < 26 * 26) {
        best.x = (best.x * best.n + pts[i][0]) / (best.n + 1);
        best.z = (best.z * best.n + pts[i][1]) / (best.n + 1);
        best.n++;
      } else cl.push({ x: pts[i][0], z: pts[i][1], n: 1 });
    }
    /* 각 교차로에 걸린 도로(팔)를 모은다 */
    var out = [];
    for (i = 0; i < cl.length; i++) {
      var c = cl[i], arms = [];
      for (j = 0; j < lines.length; j++) {
        var q = nearest(lines[j].P, c.x, c.z);
        if (q[0] < 6.0) {
          var A2 = lines[j].P[q[1]], B2 = lines[j].P[q[1] + 1];
          var vx = B2[0] - A2[0], vz = B2[1] - A2[1], vl = Math.sqrt(vx * vx + vz * vz) || 1;
          arms.push({
            li: j, kind: lines[j].kind, ux: vx / vl, uz: vz / vl,
            px: A2[0] + q[2] * vx, pz: A2[1] + q[2] * vz,
            rem0: q[2] * vl, rem1: (1 - q[2]) * vl
          });
        }
      }
      if (arms.length >= 2) {
        var mw = 0;
        for (j = 0; j < arms.length; j++) mw = Math.max(mw, CFG.roadW[arms[j].kind] || 7);
        c.arms = arms; c.R = mw / 2 + 2.2; out.push(c);
      }
    }
    return out;
  }

  /* ── 표식 정점 모으기 ── */
  function Painter() { this.pos = []; this.col = []; }
  Painter.prototype.tri = function (a, b, c, col) {
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (var i = 0; i < 3; i++) this.col.push(col[0], col[1], col[2]);
  };
  /* 진행방향 u·횡방향 n 기준 사각형 */
  Painter.prototype.quad = function (x, z, ux, uz, nx, nz, s0, s1, o0, o1, y, col) {
    var a = [x + ux * s0 + nx * o0, y, z + uz * s0 + nz * o0];
    var b = [x + ux * s1 + nx * o0, y, z + uz * s1 + nz * o0];
    var c = [x + ux * s1 + nx * o1, y, z + uz * s1 + nz * o1];
    var d = [x + ux * s0 + nx * o1, y, z + uz * s0 + nz * o1];
    this.tri(a, b, c, col); this.tri(a, c, d, col);
  };

  function buildPaint(lines, junc, bridges) {
    var pt = new Painter(), i, k, y = CFG.paintY;
    var jgrid = {}, cell = 40;
    function jk(x, z) { return Math.floor(x / cell) + ':' + Math.floor(z / cell); }
    for (i = 0; i < junc.length; i++) {
      var c = junc[i];
      var jcx = Math.floor(c.x / cell), jcz = Math.floor(c.z / cell);
      for (var dx = -1; dx <= 1; dx++) for (var dz = -1; dz <= 1; dz++) {
        var key = (jcx + dx) + ':' + (jcz + dz);
        (jgrid[key] || (jgrid[key] = [])).push(c);
      }
    }
    function inJunc(x, z, pad) {
      var lst = jgrid[jk(x, z)];
      if (!lst) return false;
      for (var q = 0; q < lst.length; q++) {
        var c2 = lst[q], R2 = c2.R + (pad || 0);
        if ((c2.x - x) * (c2.x - x) + (c2.z - z) * (c2.z - z) < R2 * R2) return true;
      }
      return false;
    }
    /* 교량 위(물 위)는 상판이 따로 그려지므로 노면 표식을 그리지 않는다 */
    var bgrid = {}, bcell = 30, bsegs = [];
    for (i = 0; i < (bridges || []).length; i++) {
      var L = bridges[i] && bridges[i].line; if (!L || L.length < 2) continue;
      var Q = [];
      for (k = 0; k < L.length; k++) Q.push([L[k][0], -L[k][1], L[k][2] || 0]);
      bsegs.push(Q);
    }
    function bkey(x, z) { return Math.floor(x / bcell) + ':' + Math.floor(z / bcell); }
    for (i = 0; i < bsegs.length; i++) {
      for (k = 0; k < bsegs[i].length - 1; k++) {
        if (bsegs[i][k][2] < 0.6) continue;
        var m0 = bsegs[i][k], m1 = bsegs[i][k + 1];
        for (var gx = Math.floor(Math.min(m0[0], m1[0]) / bcell); gx <= Math.floor(Math.max(m0[0], m1[0]) / bcell); gx++)
          for (var gz = Math.floor(Math.min(m0[1], m1[1]) / bcell); gz <= Math.floor(Math.max(m0[1], m1[1]) / bcell); gz++) {
            var kk = gx + ':' + gz; (bgrid[kk] || (bgrid[kk] = [])).push([m0, m1]);
          }
      }
    }
    function onBridge(x, z) {
      var lst = bgrid[bkey(x, z)]; if (!lst) return false;
      for (var q = 0; q < lst.length; q++) {
        var a = lst[q][0], b = lst[q][1], vx = b[0] - a[0], vz = b[1] - a[1];
        var l2 = vx * vx + vz * vz; if (l2 < 1e-6) continue;
        var t = ((x - a[0]) * vx + (z - a[1]) * vz) / l2; t = t < 0 ? 0 : (t > 1 ? 1 : t);
        if (len2(x, z, a[0] + t * vx, a[1] + t * vz) < 16) return true;
      }
      return false;
    }

    for (i = 0; i < lines.length; i++) {
      var P = lines[i].P, kind = lines[i].kind, w = CFG.roadW[kind] || 7;
      var npd = CFG.lanesPerDir[kind] || 1, half = w / 2 - 0.7, lw = half / npd;
      var offs = [], sgn, n;
      for (sgn = -1; sgn <= 1; sgn += 2) for (n = 1; n < npd; n++) offs.push(sgn * n * lw * 0.94);
      var ccol = kind === 'major' ? COL.ctrMajor : COL.ctrRoad;
      var lcol = kind === 'major' ? COL.laneMajor : COL.laneRoad;
      var ctroff = kind === 'major' ? [-0.62, 0.62] : [0];
      var acc = 0, prev = P[0];
      for (k = 0; k < P.length - 1; k++) {
        var a2 = P[k], b2 = P[k + 1], dx2 = b2[0] - a2[0], dz2 = b2[1] - a2[1];
        var L2 = Math.sqrt(dx2 * dx2 + dz2 * dz2);
        if (L2 < 1e-6) continue;
        var ux = dx2 / L2, uz = dz2 / L2, nx = -uz, nz = ux;
        /* 중앙선 — 교차로·교량 구간만 끊고 나머지는 한 번에 그린다 */
        for (var ci = 0; ci < ctroff.length; ci++) {
          var o = ctroff[ci];
          var cuts = [];
          var nearJ = [], seenJ = {};
          for (var ss = 0; ss <= L2; ss += 20) {
            var jl = jgrid[jk(a2[0] + ux * ss, a2[1] + uz * ss)] || [];
            for (var ju = 0; ju < jl.length; ju++) {
              var jid = jl[ju].x * 1e4 + jl[ju].z;
              if (!seenJ[jid]) { seenJ[jid] = 1; nearJ.push(jl[ju]); }
            }
          }
          for (var ji = 0; ji < nearJ.length; ji++) {
            var jc2 = nearJ[ji], R2 = jc2.R + 0.6;
            var tx = (jc2.x - (a2[0] + nx * o)) * ux + (jc2.z - (a2[1] + nz * o)) * uz;
            tx = tx < 0 ? 0 : (tx > L2 ? L2 : tx);
            var dxq = a2[0] + nx * o + ux * tx - jc2.x, dzq = a2[1] + nz * o + uz * tx - jc2.z;
            if (dxq * dxq + dzq * dzq < R2 * R2) cuts.push([Math.max(0, tx - R2), Math.min(L2, tx + R2)]);
          }
          cuts.sort(function (p1, p2) { return p1[0] - p2[0]; });
          var cur = 0;
          for (var ci2 = 0; ci2 <= cuts.length; ci2++) {
            var end = ci2 < cuts.length ? cuts[ci2][0] : L2;
            if (end > cur + 0.4) {
              var chk = a2[0] + nx * o + ux * (cur + end) / 2, chz = a2[1] + nz * o + uz * (cur + end) / 2;
              if (!onBridge(chk, chz))
                pt.quad(a2[0] + nx * o, a2[1] + nz * o, ux, uz, nx, nz, cur, end, -0.30, 0.30, y, ccol);
            }
            if (ci2 < cuts.length) cur = Math.max(cur, cuts[ci2][1]);
          }
        }
        /* 차선 점선 */
        for (var oi = 0; oi < offs.length; oi++) {
          var off = offs[oi], s = 0;
          while (s < L2) {
            var g = (acc + s) % CFG.dashPeriod;
            if (g < CFG.dashOn) {
              var ln = Math.min(CFG.dashOn - g, L2 - s);
              var cx3 = a2[0] + ux * (s + ln / 2) + nx * off, cz3 = a2[1] + uz * (s + ln / 2) + nz * off;
              if (!inJunc(cx3, cz3, 2.0) && !onBridge(cx3, cz3))
                pt.quad(a2[0] + nx * off, a2[1] + nz * off, ux, uz, nx, nz, s, s + ln, -CFG.dashW / 2, CFG.dashW / 2, y, lcol);
              s += ln;
            } else s += CFG.dashPeriod - g;
          }
        }
        acc += L2;
      }
    }

    /* 횡단보도·정지선 */
    var xwCount = 0;
    var placed = [];
    for (i = 0; i < junc.length; i++) {
      var jc = junc[i], mw = 0, q2;
      if (jc.arms.length < 3) continue;            /* 도로가 꺾이는 모서리는 교차로가 아니다 */
      for (q2 = 0; q2 < jc.arms.length; q2++) mw = Math.max(mw, CFG.roadW[jc.arms[q2].kind] || 7);
      for (q2 = 0; q2 < jc.arms.length; q2++) {
        var arm = jc.arms[q2];
        for (var s2 = -1; s2 <= 1; s2 += 2) {
          var rem = s2 < 0 ? arm.rem0 : arm.rem1;
          if (rem < 6.0) continue;
          /* 교차로 중심에서 이 팔을 따라 나가며, 다른 팔의 노면 폭 밖으로 완전히 벗어나는 첫 지점을 찾는다 */
          var x3 = 0, z3 = 0, found = 1;
          for (var st = 4.0; st <= Math.min(rem, 42); st += 1.0) {
            x3 = arm.px + arm.ux * st * s2; z3 = arm.pz + arm.uz * st * s2;
            found = 1;
            for (var q3 = 0; q3 < jc.arms.length; q3++) {
              if (q3 === q2) continue;
              var armB = jc.arms[q3];
              var dB = Math.abs((x3 - armB.px) * (-armB.uz) + (z3 - armB.pz) * armB.ux);
              if (dB < (CFG.roadW[armB.kind] || 7) / 2 + 2.0) { found = 0; break; }
            }
            if (found) break;
          }
          if (!found) continue;
          var dup = false;
          for (var d = 0; d < placed.length; d++) {
            if ((placed[d][0] - x3) * (placed[d][0] - x3) + (placed[d][1] - z3) * (placed[d][1] - z3) < 16 * 16) { dup = true; break; }
          }
          if (dup) continue;
          placed.push([x3, z3]);
          var w2 = CFG.roadW[arm.kind] || 7, ux2 = arm.ux, uz2 = arm.uz, nx2 = -uz2, nz2 = ux2;
          var xcol = arm.kind === 'major' ? COL.xwMajor : COL.xwRoad;
          var bars = Math.max(3, Math.floor((w2 - 1.2) / (CFG.crossBar + CFG.crossGap)));
          var halfD = CFG.crossDepth / 2;
          for (var bi = 0; bi < bars; bi++) {
            var o2 = -w2 / 2 + CFG.crossBar / 2 + 0.6 + bi * (CFG.crossBar + CFG.crossGap);
            if (Math.abs(o2) > w2 / 2 - 0.5) continue;
            pt.quad(x3, z3, ux2, uz2, nx2, nz2, -halfD, halfD,
              o2 - CFG.crossBar / 2, o2 + CFG.crossBar / 2, y, xcol);
          }
          /* 정지선: 횡단보도 바깥쪽, 한 방향 차로 폭만큼 */
          var so = CFG.stopOffset;
          pt.quad(x3, z3, ux2, uz2, nx2, nz2, halfD + so - CFG.stopW / 2, halfD + so + CFG.stopW / 2,
            0.6, w2 / 2 - 0.7, y, xcol);
          xwCount++;
          S.n.stops++;
        }
      }
    }
    S.n.crosswalks = xwCount;
    return pt;
  }

  /* ── 차량 ── */
  function carGeometry() {
    var pos = [], col = [];
    function box(cx, cy, cz, sx, sy, sz, c) {
      var x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
      var faces = [
        [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], 1.00],   /* 위 */
        [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0.86],   /* 앞뒤·옆 */
        [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0.86],
        [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], 0.78],
        [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 0.78],
        [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0.55]
      ];
      for (var f = 0; f < faces.length; f++) {
        var q = faces[f], k = q[4];
        var tri = [[0, 1, 2], [0, 2, 3]];
        for (var t = 0; t < 2; t++) for (var v = 0; v < 3; v++) {
          var p = q[tri[t][v]];
          pos.push(p[0], p[1], p[2]);
          col.push(c[0] * k, c[1] * k, c[2] * k);
        }
      }
    }
    box(0, 0.72, 0, 4.3, 0.62, 1.82, [1, 1, 1]);       /* 차체 */
    box(-0.15, 1.30, 0, 2.15, 0.58, 1.62, [1, 1, 1]);  /* 캐빈 */
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3));
    return g;
  }

  /* 같은 도로를 여러 OSM way가 조금씩 다른 위치로 그리고 있다. 겹치는 선을 그대로 두면
     차선이 여러 겹으로 깔려 지저분해지므로, 더 긴 선에 붙어 있는 짧은 중복 선은 그리지 않는다. */
  function pruneParallel(lines) {
    var order = lines.map(function (l, i) { return i; });
    order.sort(function (a, b) { return lines[b].len - lines[a].len; });
    var cell = 16, grid = {}, keep = [];
    function hit(x, z, r) {
      var cx = Math.floor(x / cell), cz = Math.floor(z / cell);
      for (var ax = -1; ax <= 1; ax++) for (var az = -1; az <= 1; az++) {
        var lst = grid[(cx + ax) + ':' + (cz + az)];
        if (!lst) continue;
        for (var q = 0; q < lst.length; q++) {
          var dx = lst[q][0] - x, dz = lst[q][1] - z;
          if (dx * dx + dz * dz < r * r) return true;
        }
      }
      return false;
    }
    for (var oi = 0; oi < order.length; oi++) {
      var ln = lines[order[oi]], P = ln.P, w = CFG.roadW[ln.kind] || 7;
      var thr = Math.min(15, w * 0.52), samples = 0, dup = 0, pts = [];
      for (var i = 0; i < P.length - 1; i++) {
        var segL = len2(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]);
        if (segL < 1e-6) continue;
        for (var s = 0; s < segL; s += 12) {
          var t = s / segL;
          var x = P[i][0] + (P[i + 1][0] - P[i][0]) * t, z = P[i][1] + (P[i + 1][1] - P[i][1]) * t;
          samples++;
          if (hit(x, z, thr)) dup++; else pts.push([x, z]);
        }
      }
      if (!samples) continue;
      if (dup / samples > 0.5) continue;      /* 이미 그린 더 긴 선과 겹친다 → 생략 */
      keep.push(ln);
      for (var q2 = 0; q2 < pts.length; q2++) {
        var key = Math.floor(pts[q2][0] / cell) + ':' + Math.floor(pts[q2][1] / cell);
        (grid[key] || (grid[key] = [])).push(pts[q2]);
      }
    }
    return keep;
  }

  function routesOf(lines) {
    var out = [], i, k;
    for (i = 0; i < lines.length; i++) {
      var P = lines[i].P;
      if (P.length < 2) continue;
      var cum = [0], tot = 0;
      for (k = 0; k < P.length - 1; k++) { tot += len2(P[k][0], P[k][1], P[k + 1][0], P[k + 1][1]); cum.push(tot); }
      if (tot < 55) continue;
      out.push({ P: P, cum: cum, len: tot, kind: lines[i].kind });
    }
    return out;
  }

  function buildCars(routes, bridges, cap) {
    var list = [], i, k;
    /* 교량 위 좌표를 찾기 위한 격자 */
    var bgrid = {}, bcell = 40, bsegs = [];
    for (i = 0; i < (bridges || []).length; i++) {
      var L = bridges[i] && bridges[i].line; if (!L || L.length < 2) continue;
      for (k = 0; k < L.length - 1; k++) {
        if (L[k][2] < 0.6) continue;
        bsegs.push([[L[k][0], -L[k][1], L[k][2]], [L[k + 1][0], -L[k + 1][1], L[k + 1][2]]]);
      }
    }
    for (i = 0; i < bsegs.length; i++) {
      var a = bsegs[i][0], b = bsegs[i][1];
      for (var gx = Math.floor(Math.min(a[0], b[0]) / bcell); gx <= Math.floor(Math.max(a[0], b[0]) / bcell); gx++)
        for (var gz = Math.floor(Math.min(a[1], b[1]) / bcell); gz <= Math.floor(Math.max(a[1], b[1]) / bcell); gz++) {
          var kk = gx + ':' + gz; (bgrid[kk] || (bgrid[kk] = [])).push(i);
        }
    }
    function deckY(x, z) {
      var key = Math.floor(x / bcell) + ':' + Math.floor(z / bcell), lst = bgrid[key];
      if (!lst) return 0;
      for (var q = 0; q < lst.length; q++) {
        var sg = bsegs[lst[q]], A = sg[0], B = sg[1];
        var vx = B[0] - A[0], vz = B[1] - A[1], l2 = vx * vx + vz * vz;
        if (l2 < 1e-6) continue;
        var t = ((x - A[0]) * vx + (z - A[1]) * vz) / l2; t = t < 0 ? 0 : (t > 1 ? 1 : t);
        if (len2(x, z, A[0] + t * vx, A[1] + t * vz) < 14) return A[2] + t * (B[2] - A[2]);
      }
      return 0;
    }
    var palette = [[0.93, 0.94, 0.96], [0.36, 0.39, 0.44], [0.72, 0.20, 0.18], [0.20, 0.32, 0.55],
                   [0.88, 0.88, 0.86], [0.15, 0.16, 0.18], [0.85, 0.72, 0.30]];
    var total = 0;
    for (i = 0; i < routes.length && total < cap; i++) {
      var r = routes[i];
      if (r.driving) continue;
      var gap = r.kind === 'major' ? CFG.carGapMajor : CFG.carGapRoad;
      var n = Math.min(8, Math.floor(r.len / gap));
      if (n < 1) { if (r.kind !== 'major') continue; n = 1; }
      var npd = CFG.lanesPerDir[r.kind] || 1, half = (CFG.roadW[r.kind] || 7) / 2 - 0.7, lw = half / npd;
      for (k = 0; k < n && total < cap; k++) {
        var dir = (k % 2 === 0) ? 1 : -1;
        var lane = Math.floor(hash(i * 7 + k, 3.1) * npd);
        var off = dir * Math.min(half - 1.2, (lane + 0.5) * lw);
        var s0 = hash(i * 13 + k, 7.7) * r.len;
        list.push({
          r: r, s: s0, dir: dir, off: off, seg: 0,
          v: (r.kind === 'major' ? 13 : 9) + hash(i + k * 3, 1.7) * 7,
          c: palette[Math.floor(hash(i * 3 + k, 9.2) * palette.length) % palette.length],
          y: 0, deck: -1
        });
        total++;
      }
    }
    return { list: list, deckY: deckY };
  }

  function placeCar(o) {
    var r = o.r, P = r.P, cum = r.cum, s = o.s;
    while (o.seg < cum.length - 2 && cum[o.seg + 1] < s) o.seg++;
    while (o.seg > 0 && cum[o.seg] > s) o.seg--;
    var i = o.seg, a = P[i], b = P[i + 1], segL = cum[i + 1] - cum[i];
    var t = segL > 0 ? (s - cum[i]) / segL : 0;
    var x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    var dx = b[0] - a[0], dz = b[1] - a[1], L = Math.sqrt(dx * dx + dz * dz) || 1;
    var ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
    /* 진행 방향에 맞춰 차로를 고른다: dir=+1 이면 진행방향 오른쪽 차로 */
    var px = x + nx * o.off * o.dir, pz = z + nz * o.off * o.dir;
    /* 차체 길이가 모델 +X 축이므로 진행방향(x,z)에 +X 를 맞춘다: rotation.y=θ 는 +X 를 (cosθ,0,-sinθ)로 보낸다 */
    var yaw = Math.atan2(-dz * o.dir, dx * o.dir);
    var y = (S.ymap ? S.ymap(px, pz) : 0) + (S.deckY ? S.deckY(px, pz) : 0);
    return [px, y + CFG.carY + 0.02, pz, yaw];
  }

  var _o3 = null;
  function step(dt) {
    if (!S.cars || !S.list.length) return;
    var m4 = _o3.matrix;
    for (var i = 0; i < S.list.length; i++) {
      var o = S.list[i];
      o.s += o.dir * o.v * dt;
      if (o.s > o.r.len) { o.s -= o.r.len; o.seg = 0; }
      if (o.s < 0) { o.s += o.r.len; o.seg = o.r.P.length - 2; }
      var p = placeCar(o);
      _o3.position.set(p[0], p[1], p[2]);
      _o3.rotation.set(0, p[3], 0);
      _o3.scale.set(1, 1, 1);
      _o3.updateMatrix();
      S.cars.setMatrixAt(i, m4);
    }
    S.cars.instanceMatrix.needsUpdate = true;
  }

  function loop(ts) {
    if (!S.enabled) { S.raf = 0; return; }
    S.raf = requestAnimationFrame(loop);
    if (!S.last) { S.last = ts; return; }
    var dt = (ts - S.last) / 1000; S.last = ts;
    if (dt > 0.25) dt = 0.25;
    if (dt > 0) step(dt);
  }

  function clear() {
    if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
    [S.paint, S.cars].forEach(function (m) {
      if (!m) return;
      if (m.parent) m.parent.remove(m);
      if (m.geometry) m.geometry.dispose();
      if (m.material) m.material.dispose();
    });
    S.paint = null; S.cars = null; S.list = []; S.routes = []; S.ready = false; S.last = 0;
  }

  function build(opt) {
    opt = opt || {};
    clear();
    if (!opt.layers || !opt.conv) return;
    S.variant = opt.variant === 'mo' ? 'mo' : 'pc';
    var order = opt.order || {};
    var layerKeys = ['major', 'road'], lines = [], i;
    for (i = 0; i < layerKeys.length; i++) {
      var arr = opt.layers[layerKeys[i]] || [];
      for (var q = 0; q < arr.length; q++) {
        var P = opt.conv(arr[q]);
        if (P && P.length >= 2) {
          var tot = 0;
          for (var t = 0; t < P.length - 1; t++) tot += len2(P[t][0], P[t][1], P[t + 1][0], P[t + 1][1]);
          if (tot > 15) lines.push({ P: P, kind: layerKeys[i], len: tot });
        }
      }
    }
    S.n.lines = lines.length;
    var paintLines = pruneParallel(lines);
    S.n.linesKept = paintLines.length;
    var bridges = opt.bridges || [];
    var junc = junctions(lines);
    var pt = buildPaint(paintLines, junc, bridges);
    /* 1205_PM_45: 도로 표식도 지형 고도를 따라간다 */
    var YM = opt.ymap || null;
    if (YM) { for (var pi = 0; pi < pt.pos.length; pi += 3) pt.pos[pi + 1] += YM(pt.pos[pi], pt.pos[pi + 2]); }
    S.n.dashes = Math.round(pt.pos.length / 18);

    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(pt.pos), 3));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(pt.col), 3));
    g.computeBoundingSphere();
    var pm = new T.Mesh(g, new T.MeshBasicMaterial({
      vertexColors: true, side: T.DoubleSide, depthWrite: false,
      transparent: true, opacity: 1, fog: true /* 길(투명 5~10) 위에 그리기 */
    }));
    pm.frustumCulled = false;
    pm.renderOrder = (order.paint != null ? order.paint : S.order.paint);
    pm.name = 'roadfx-paint';
    S.paint = pm;
    S.n.paintVerts = pt.pos.length / 3;
    S.n.tris = Math.round(pt.pos.length / 9);

    /* 차량 */
    var routes = routesOf(paintLines);
    var cap = CFG.cars[S.variant] || CFG.cars.pc;
    var built = buildCars(routes, bridges, cap);
    S.deckY = built.deckY; S.ymap = opt.ymap || null;
    var carCount = built.list.length;
    S.n.cars = carCount;
    if (carCount) {
      var mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: true });
      var im = new T.InstancedMesh(carGeometry(), mat, carCount);
      im.instanceMatrix.setUsage(T.DynamicDrawUsage);
      im.frustumCulled = false;
      im.renderOrder = (order.cars != null ? order.cars : S.order.cars);
      im.name = 'roadfx-cars';
      for (i = 0; i < carCount; i++) im.setColorAt(i, new T.Color(built.list[i].c[0], built.list[i].c[1], built.list[i].c[2]));
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      S.cars = im; S.list = built.list;
      _o3 = new T.Object3D();
      step(0.0001);
    }
    S.ready = true;
    if (!S.enabled) { if (S.paint) S.paint.visible = false; if (S.cars) S.cars.visible = false; }
  }

  function setEnabled(on, silent) {
    S.enabled = !!on;
    if (S.paint) S.paint.visible = S.enabled;
    if (S.cars) S.cars.visible = S.enabled;
    if (!S.enabled) { if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; } S.last = 0; }
    else if (S.ready && !S.raf) S.raf = requestAnimationFrame(loop);
    if (!silent && window.console) { /* 상태만 남긴다 */ }
  }

  /* 무빙·저사양: OS '동작 줄이기'면 차량은 세워 두고 표식만 그린다 */
  var reduced = false;
  try { reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}

  window.RoadFX = {
    build: function (opt) {
      build(opt);
      var sc = (opt && opt.scene) || S.scene || window.scene;
      if (sc) {
        S.scene = sc;
        if (S.paint) sc.add(S.paint);
        if (S.cars) sc.add(S.cars);
      }
      if (S.ready && S.enabled && !reduced && !S.raf) S.raf = requestAnimationFrame(loop);
    },
    setEnabled: setEnabled,
    clear: clear,
    /* 검증용: 애니메이션을 ms만큼 진행시키고 걸린 시간을 돌려준다(화면에는 영향 없음) */
    advance: function (ms) {
      var t0 = (window.performance || Date).now();
      if (S.ready && S.enabled) step(Math.max(0, ms) / 1000);
      return (window.performance || Date).now() - t0;
    },
    stats: function () { return { lines: S.n.lines, dashes: S.n.dashes, crosswalks: S.n.crosswalks, cars: S.n.cars, tris: S.n.tris, enabled: S.enabled, ready: S.ready, reduced: reduced }; },
    CFG: CFG
  };
  window.__roadfx = window.RoadFX;
})();
