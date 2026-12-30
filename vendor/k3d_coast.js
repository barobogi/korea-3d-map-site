/* ── 1208_PM_02 해안 지역 바다·해안선 표현 개선 (보완판) ─────────────────────────
   대상 5곳: 26350 부산 해운대 · 28185 인천 연수 · 51150 강원 강릉 ·
             12130 전남 여수 · 50110 제주 제주시
   ① 바다(면적 1km² 이상 water 폴리곤)를 내륙 수면과 분리해 더 깊은 물빛으로 그리고,
      프래그먼트에서만 잔물결 명암을 더한다(정점 증가 없음).
   ② 바다는 지역 공통 수면 높이(0m ASL)에 평면으로 놓는다 — 지형을 따라 올라가지 않으므로
      방파제·매립지·부두처럼 수면보다 높은 땅은 지형이 수면을 가려 물에 잠기지 않는다.
   ③ 해안에서 지형 격자가 바다 쪽으로 솟아 수면을 덮던 문제만 없앤다 —
      도로·건물·녹지가 있는 땅(마스크)은 절대 내리지 않고, 나머지 바다 폴리곤 안 지형만 내린다.
   ④ 행정·데이터 경계에서 잘려 바다 한가운데 모래색 지면이 비치던 변을 잇되,
      그 변을 따라가며 땅(도로·녹지·건물지)이 나오면 잇지 않는다(항만 안쪽 침수 방지).
   쓰는 데이터는 기존 ground_m.json.gz 의 water/landuse/forest/green/sand/도로뿐이다.
   출처·라이선스 표기 변경 없음(OpenStreetMap ODbL 그대로). */
(function () {
  'use strict';
  var SEA = { '26350': 1, '28185': 1, '51150': 1, '12130': 1, '50110': 1, '51210': 1, '48220': 1, '47111': 1, '50130': 1, '51170': 1, '51230': 1, '28710': 1, '48310': 1, '12850': 1, '47930': 1, '47770': 1 };
  var SEA_MIN_AREA = 1e6;      /* 바다로 볼 최소 면적(m²) */
  var SKIRT = 600;             /* 잘린 바다 변을 잇는 거리(m) */
  var SURF = 0.35;             /* 수면 높이 = 0m ASL + 이 값(물결 판이 지형과 겹치지 않게) */
  var BED_DROP = 1.0;          /* 바다 폴리곤 안 지형을 수면 아래로 내리는 깊이(m) */
  var ROAD_KEYS = ['major', 'road', 'minor', 'svc'];
  var LAND_KEYS = ['landuse', 'forest', 'green', 'sand'];

  function area(q) { var s = 0, n = q.length; for (var i = 0; i < n; i++) { var a = q[i], b = q[(i + 1) % n]; s += a.x * b.y - b.x * a.y; } return s * 0.5; }

  /* ── 폴리곤 격자: 물가 변의 육지/바다 판정과 지형 평탄화 대상 판정에 쓴다 ── */
  function makeGrid(rings, R) {
    R = R || 100;
    if (!rings.length) return null;
    var minx = 1e18, maxx = -1e18, minz = 1e18, maxz = -1e18, i, j;
    for (i = 0; i < rings.length; i++) for (j = 0; j < rings[i].length; j++) {
      var p = rings[i][j];
      if (p.x < minx) minx = p.x; if (p.x > maxx) maxx = p.x;
      if (p.y < minz) minz = p.y; if (p.y > maxz) maxz = p.y;
    }
    var W = Math.max(1, Math.ceil((maxx - minx) / R) + 1), H = Math.max(1, Math.ceil((maxz - minz) / R) + 1);
    if (W * H > 12000000) return null;
    var g = new Uint8Array(W * H);
    for (i = 0; i < rings.length; i++) {
      var q = rings[i], n = q.length, ys = 1e18, ye = -1e18;
      for (j = 0; j < n; j++) { ys = Math.min(ys, q[j].y); ye = Math.max(ye, q[j].y); }
      var r0 = Math.max(0, Math.floor((ys - minz) / R)), r1 = Math.min(H - 1, Math.ceil((ye - minz) / R));
      var xs = [];
      for (var r = r0; r <= r1; r++) {
        var zc = minz + (r + 0.5) * R; xs.length = 0;
        for (j = 0; j < n; j++) {
          var a = q[j], b = q[(j + 1) % n];
          if ((a.y <= zc && b.y > zc) || (b.y <= zc && a.y > zc)) xs.push(a.x + (zc - a.y) / (b.y - a.y) * (b.x - a.x));
        }
        if (xs.length < 2) continue;
        xs.sort(function (p, q2) { return p - q2; });
        for (var k = 0; k + 1 < xs.length; k += 2) {
          var c0 = Math.max(0, Math.round((xs[k] - minx) / R)), c1 = Math.min(W - 1, Math.round((xs[k + 1] - minx) / R));
          for (var c = c0; c <= c1; c++) g[r * W + c] = 1;
        }
      }
    }
    return {
      hit: function (x, z) {
        var c = Math.round((x - minx) / R), r = Math.round((z - minz) / R);
        if (c < 0 || r < 0 || c >= W || r >= H) return 0; return g[r * W + c];
      }
    };
  }

  /* ── 도로 격자(20m): 방파제·부두·매립지 위 도로를 '땅'으로 인정하는 마스크 ──
     ground_m 의 도로 레이어는 중심선이므로 폭(≈30m)보다 넉넉한 반경으로 칠한다. */
  function roadGrid(G, P, rings, R, rad) {
    R = R || 20; rad = rad == null ? 34 : rad;
    var minx = 1e18, maxx = -1e18, minz = 1e18, maxz = -1e18, i, j;
    for (i = 0; i < rings.length; i++) for (j = 0; j < rings[i].length; j++) {
      var p = rings[i][j];
      if (p.x < minx) minx = p.x; if (p.x > maxx) maxx = p.x;
      if (p.y < minz) minz = p.y; if (p.y > maxz) maxz = p.y;
    }
    minx -= SKIRT * 2; maxx += SKIRT * 2; minz -= SKIRT * 2; maxz += SKIRT * 2;
    var W = Math.max(1, Math.ceil((maxx - minx) / R) + 1), H = Math.max(1, Math.ceil((maxz - minz) / R) + 1);
    if (W * H > 30000000) return null;
    var g = new Uint8Array(W * H);
    var rc = Math.ceil(rad / R);
    for (var ki = 0; ki < ROAD_KEYS.length; ki++) {
      var arr = G[ROAD_KEYS[ki]] || [];
      for (var ai = 0; ai < arr.length; ai++) {
        var raw = P(arr[ai]);
        for (var s = 0; s + 1 < raw.length; s++) {
          var ax = raw[s][0], az = raw[s][1], bx = raw[s + 1][0], bz = raw[s + 1][1];
          var c0 = Math.max(0, Math.round((Math.min(ax, bx) - rad - minx) / R)), c1 = Math.min(W - 1, Math.round((Math.max(ax, bx) + rad - minx) / R));
          var r0 = Math.max(0, Math.round((Math.min(az, bz) - rad - minz) / R)), r1 = Math.min(H - 1, Math.round((Math.max(az, bz) + rad - minz) / R));
          var dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
          for (var r = r0; r <= r1; r++) {
            var zc = minz + r * R;
            for (var c = c0; c <= c1; c++) {
              var xc = minx + c * R, t = L2 > 0 ? ((xc - ax) * dx + (zc - az) * dz) / L2 : 0;
              t = t < 0 ? 0 : (t > 1 ? 1 : t);
              var ex = ax + t * dx - xc, ez = az + t * dz - zc;
              if (ex * ex + ez * ez <= rad * rad) g[r * W + c] = 1;
            }
          }
        }
      }
    }
    return {
      hit: function (x, z) {
        var c = Math.round((x - minx) / R), r = Math.round((z - minz) / R);
        if (c < 0 || r < 0 || c >= W || r >= H) return 0; return g[r * W + c];
      }
    };
  }

  function landGrid(G, P) {
    var polys = [], i, j;
    for (i = 0; i < LAND_KEYS.length; i++) {
      var arr = G[LAND_KEYS[i]] || [];
      for (j = 0; j < arr.length; j++) {
        var raw = P(arr[j]), q = [], k2;
        for (k2 = 0; k2 < raw.length; k2++) q.push({ x: raw[k2][0], y: raw[k2][1] });
        if (q.length > 3) polys.push(q);
      }
    }
    return makeGrid(polys, 100);
  }

  function buildWater(rings, scene, order, yAt, tint, colHex, mat) {
    var pos = [], col = [], c = new THREE.Color(colHex);
    rings.forEach(function (q) {
      var v = q.map(function (t) { return new THREE.Vector2(t.x, t.y); }), F = [];
      try { F = THREE.ShapeUtils.triangulateShape(v, []); } catch (e) { F = []; }
      F.forEach(function (t) {
        for (var k = 0; k < 3; k++) {
          var p = v[t[k]], y = (typeof yAt === 'function') ? yAt(p.x, p.y) : yAt;
          pos.push(p.x, y, p.y);
          var tc = tint ? tint3(tint, colHex, p.x, p.y, colHex === 0x9cc9ec ? 1.0 : 0.86) : null;
          if (tc) col.push(tc[0], tc[1], tc[2]); else col.push(c.r, c.g, c.b);
        }
      });
    });
    if (!pos.length) return null;
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    var m = new THREE.Mesh(g, mat);
    m.renderOrder = order; m.frustumCulled = false;
    scene.add(m); (window.__coastMeshes = window.__coastMeshes || []).push(m);
    return m;
  }

  function addPlanar(pos, col, scene, order, tint, colHex) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
      color: 0xffffff, vertexColors: true, side: THREE.DoubleSide, depthWrite: false, transparent: false
    }));
    m.renderOrder = order; m.frustumCulled = false;
    scene.add(m); (window.__coastMeshes = window.__coastMeshes || []).push(m);
    return m;
  }

  /* 지형 음영을 물빛에 그대로 곱하면 밝은 물색이 1.0으로 잘려 하얗게 뜬다.
     바다는 음영 반영을 0.86으로 눌러 깊은 물빛을 유지한다. */
  function tint3(tint, hex, x, z, k) {
    k = k == null ? 0.86 : k;
    var t = tint ? tint(hex, x, z) : null;
    if (t) return [Math.min(1, t[0] * k), Math.min(1, t[1] * k), Math.min(1, t[2] * k)];
    var c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k];
  }

  /* 바다 메시 재질: 정점 증가 없이 프래그먼트에서만 잔물결 명암 */
  var waveMats = [];
  function seaMaterial() {
    var mat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide, depthWrite: false });
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uCTime = { value: 0 };
      sh.vertexShader = 'varying vec2 vCxz;varying float vCd;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n  vec4 cw=modelMatrix*vec4(position,1.0);vCxz=cw.xz;vec4 cmv=modelViewMatrix*vec4(position,1.0);vCd=-cmv.z;');
      sh.fragmentShader = 'uniform float uCTime;varying vec2 vCxz;varying float vCd;\n' + sh.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\n{float t=uCTime;float w1=sin(vCxz.x*0.017+t*0.36)+sin(vCxz.y*0.021-t*0.31);' +
        'float w2=sin((vCxz.x*0.7+vCxz.y*0.7)*0.047+t*0.75);float near=1.0-smoothstep(900.0,2800.0,vCd);' +
        'diffuseColor.rgb*=1.0+(0.055*w1+0.035*w2)*near;}');
      mat.userData.sh = sh; waveMats.push(mat);
    };
    return mat;
  }

  /* 지형 메시는 페이지가 저사양 전환·지역 변경 때 다시 만든다. 같은 장면에 남은 지형 메시를
     모두 찾아 함께 내려야, 나중에 만들어진 옛 메시가 물 위를 덮지 않는다. */
  function findTerrains(scene) {
    var list = [];
    function add(m) { if (m && m.geometry && m.geometry.getAttribute && m.geometry.getAttribute('position') && list.indexOf(m) < 0) list.push(m); }
    add(window.TERRAIN_MESH);
    scene.traverse(function (o) {
      if (o.isMesh && o.geometry && o.geometry.getAttribute && o.geometry.getAttribute('position') &&
          (o.name === 'terrain' || Math.abs(o.renderOrder + 19.4) < 0.01)) add(o);
    });
    return list;
  }

  /* 시그니처 블록(3D 모형)은 놓일 때의 지형 높이에 세워진다. 그 아래 지형을 내리면
     모형이 물 위에 뜨므로, 블록 주변 지형은 원래 높이로 되돌린다. */
  function blockPoints(scene) {
    var pts = [];
    scene.traverse(function (o) {
      if (o.isMesh && o.material && o.material.map && Math.abs(o.renderOrder) < 1 && o.position) pts.push([o.position.x, o.position.z]);
    });
    return pts;
  }
  function nearBlock(pts, x, z, r) {
    for (var i = 0; i < pts.length; i++) {
      var dx = pts[i][0] - x, dz = pts[i][1] - z;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  /* 지형 격자(200m)가 해안에서 바다 쪽으로 솟아 수면을 덮던 문제를 없앤다:
     바다 폴리곤 안 지형 정점을 수면 아래로 내리되, 도로·건물지·녹지가 있는 정점은 내리지 않는다. */
  function flattenSeaBed(scene, rings, seaH, hard) {
    var g = makeGrid(rings, 100);
    if (!g) return 0;
    var tms = findTerrains(scene);
    if (!tms.length) return 0;
    var blocks = blockPoints(scene);
    var cnt = 0, keep = 0, restore = 0;
    tms.forEach(function (tm) {
      var pa = tm.geometry.getAttribute('position');
      if (!pa) return;
      if (!pa.__origY) { var a = new Float32Array(pa.count); for (var q = 0; q < pa.count; q++) a[q] = pa.getY(q); pa.__origY = a; }
      var orig = pa.__origY, i, x, y, z;
      for (i = 0; i < pa.count; i++) {
        x = pa.getX(i); z = pa.getZ(i); y = pa.getY(i);
        if (!g.hit(x, z)) continue;
        /* 블록 모형 아래 땅은 원래 높이로 되돌린다(모형이 물에 뜨지 않게) */
        if (blocks.length && nearBlock(blocks, x, z, 90)) {
          if (Math.abs(y - orig[i]) > 0.01) { pa.setY(i, orig[i]); restore++; }
          continue;
        }
        if (y <= seaH - BED_DROP) continue;
        /* 지형 정점 자체가 수면보다 2m 넘게 높으면 실제 땅(구릉·시가지)이다 — 그대로 둔다 */
        if (y > seaH + 2.0) { keep++; continue; }
        if (hard && hard(x, z)) { keep++; continue; }   /* 도로·건물지·녹지: 손대지 않는다 */
        pa.setY(i, seaH - BED_DROP); cnt++;
      }
      if (cnt || restore) {
        pa.needsUpdate = true;
        try { tm.geometry.computeVertexNormals(); tm.geometry.computeBoundingSphere(); } catch (e) { }
      }
    });
    window.__coastBedKeep = keep;
    window.__coastBedRestore = (window.__coastBedRestore || 0) + restore;
    return cnt;
  }

  window.K3DCoast = {
    has: function (c) { return !!SEA[String(c)]; },
    h: null,
    /* o={scene, G, P, h, tint, code, waterOrder, landOrder, waterMesh, seaHex, yOff, seaH} */
    add: function (o) {
      if (!SEA[String(o.code)]) return null;
      window.K3DCoast.h = o.h;
      var P = o.P, G = o.G || {}, scene = o.scene, tint = o.tint;
      var t0 = performance.now(), rings = [], small = [], i;
      function ring(a) {
        var raw = P(a), q = [], i;
        for (i = 0; i < raw.length; i++) q.push({ x: raw[i][0], y: raw[i][1] });
        if (q.length > 1 && q[0].x === q[q.length - 1].x && q[0].y === q[q.length - 1].y) q.pop();
        return q;
      }
      (G.water || []).forEach(function (a) {
        var q = ring(a);
        if (q.length < 3) return;
        if (Math.abs(area(q)) >= SEA_MIN_AREA) rings.push(q); else small.push(q);
      });
      if (!rings.length) return null;
      if (o.waterMesh) o.waterMesh.visible = false;
      /* 지역을 바꾸면 이전 지역의 바다 메시를 먼저 걷어낸다 */
      if (window.__coastMeshes) {
        window.__coastMeshes.forEach(function (m) {
          if (m.parent) m.parent.remove(m);
          if (m.geometry) m.geometry.dispose();
          if (m.material && m.material.dispose) m.material.dispose();
        });
      }
      window.__coastMeshes = [];
      var land = landGrid(G, P);
      var road = roadGrid(G, P, rings);
      var seaHex = o.seaHex || 0x86bfe2;
      var yOff = o.yOff == null ? 0.05 : o.yOff;

      /* 수면 높이: 지역 공통 0m ASL(지형 격자의 base 역수). 못 받으면 바다 폴리곤 정점 고도의
         낮은 쪽 값을 쓴다(먼바다 0m에 끌리지 않게 10퍼센타일). */
      var seaH;
      if (o.seaH != null && isFinite(o.seaH)) seaH = o.seaH;
      else {
        var hs = [];
        rings.forEach(function (q) { for (var t = 0; t < q.length; t += Math.max(1, Math.floor(q.length / 60))) hs.push(window.K3DCoast.h(q[t].x, q[t].y)); });
        hs.sort(function (a, b) { return a - b; });
        seaH = hs.length ? hs[Math.floor(hs.length * 0.1)] : 0;
      }
      var seaY = seaH + (o.seaOff == null ? SURF : o.seaOff);

      /* 표고 판정은 수면(0m ASL) 기준 상대값으로 한다 — 지형 격자 밖의 h=0 을 육지로 오인하지 않게 */

      /* 땅(도로·건물지·녹지·표고 1.5m 초과) 판정 */
      function hard(x, z) {
        if (land && land.hit(x, z)) return true;     /* 녹지·나대지·모래 */
        if (road && road.hit(x, z)) return true;     /* 도로(방파제·부두 길 포함) */
        return false;
      }

      /* ① 바다 메시 — 수면 높이 평면 + 물결 */
      var seaMat = seaMaterial();
      var seaMesh = buildWater(rings, scene, o.waterOrder, function (x, z) { return window.K3DCoast.h(x, z) + yOff; }, tint, seaHex, seaMat);
      /* ② 바다 폴리곤 안 지형 내리기(도로·건물지·녹지는 보존) */
      var flat = flattenSeaBed(scene, rings, seaH, hard);
      /* 저사양 전환·지역 변경으로 지형 메시가 다시 만들어질 수 있어 몇 번 더 맞춘다(같은 값은 건너뜀) */
      [500, 1500, 3000, 5000, 9000, 13000].forEach(function (ms) {
        setTimeout(function () {
          var f2 = flattenSeaBed(scene, rings, seaH, hard);
          if (f2) { window.__coast.bedVerts = (window.__coast.bedVerts || 0) + f2; }
        }, ms);
      });
      if (small.length) buildWater(small, scene, o.waterOrder, function (x, z) { return window.K3DCoast.h(x, z) + yOff; }, tint, 0x9cc9ec, new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide, depthWrite: false }));

      /* ③ 해안선 띠 + ④ 잘린 변 잇기(잇는 자리에 땅이 있으면 잇지 않는다) */
      var spos = [], scol = [];
      var nEdgeLand = 0, nEdgeOpen = 0, nEdgeSkip = 0;
      rings.forEach(function (q) {
        var n = q.length, A = area(q), sg = A >= 0 ? 1 : -1;
        if (n > 6) {
          var plus = 0, minus = 0, step = Math.max(1, Math.floor(n / 24)), k3;
          for (k3 = 0; k3 < n; k3 += step) {
            var a0 = q[k3], b0 = q[(k3 + 1) % n];
            var dx0 = b0.x - a0.x, dz0 = b0.y - a0.y, L0 = Math.hypot(dx0, dz0) || 1;
            var ux0 = sg * (dz0 / L0), uz0 = sg * (-dx0 / L0);
            var mx0 = (a0.x + b0.x) / 2, mz0 = (a0.y + b0.y) / 2;
            if (hard(mx0 + ux0 * 80, mz0 + uz0 * 80)) plus++;
            if (hard(mx0 - ux0 * 80, mz0 - uz0 * 80)) minus++;
          }
          if (minus > plus) sg = -sg;
        }
        var nx = [], nz = [], mit = [];
        for (i = 0; i < n; i++) {
          var p0 = q[i], p1 = q[(i + 1) % n];
          var dx = p1.x - p0.x, dz = p1.y - p0.y, L = Math.hypot(dx, dz) || 1;
          nx.push(sg * (dz / L)); nz.push(sg * (-dx / L));
        }
        for (i = 0; i < n; i++) {
          var j = (i - 1 + n) % n;
          var ex = nx[j] + nx[i], ez = nz[j] + nz[i], el = Math.hypot(ex, ez) || 1;
          var mx = ex / el, mz = ez / el, k2 = 1 / Math.max(0.55, mx * nx[i] + mz * nz[i]);
          mit.push([mx * Math.min(1.6, k2), mz * Math.min(1.6, k2)]);
        }
        for (i = 0; i < n; i++) {
          var a = q[i], b = q[(i + 1) % n];
          var ux = nx[i], uz = nz[i];
          var mxx = (a.x + b.x) / 2, mzz = (a.y + b.y) / 2;
          var isLand = false;
          var DS = [25, 70, 150, 320];
          for (var di = 0; di < DS.length && !isLand; di++) {
            var sx = mxx + ux * DS[di], szz = mzz + uz * DS[di];
            if (land && land.hit(sx, szz)) isLand = true;
          }
          if (isLand) { nEdgeLand++; continue; }
          nEdgeOpen++;
          var oa = mit[i], ob = mit[(i + 1) % n];
          var q0 = [a.x + oa[0] * SKIRT, a.y + oa[1] * SKIRT], q1 = [b.x + ob[0] * SKIRT, b.y + ob[1] * SKIRT];
          /* (땅 위를 덮는지는 아래 삼각형별 지형 높이 검사로 판단한다) */
          /* 잇는 판이 실제 지형 위에 놓일 때, 지형이 수면보다 0.5m 넘게 높으면(땅) 그리지 않는다 */
          function dry(px, pz) { return window.K3DCoast.h(px, pz) > seaH + 0.6; }
          var cx1 = (a.x + b.x + q1[0]) / 3, cz1 = (a.y + b.y + q1[1]) / 3;
          var cx2 = (a.x + q1[0] + q0[0]) / 3, cz2 = (a.y + q1[1] + q0[1]) / 3;
          var triA = !(dry(a.x, a.y) || dry(b.x, b.y) || dry(q1[0], q1[1]) || dry(cx1, cz1));
          var triB = !(dry(a.x, a.y) || dry(q1[0], q1[1]) || dry(q0[0], q0[1]) || dry(cx2, cz2));
          if (!triA && !triB) { nEdgeSkip++; continue; }
          var sk = tint3(tint, seaHex, a.x, a.y);
          var yA = window.K3DCoast.h(a.x, a.y) + yOff - 0.02, yB = window.K3DCoast.h(b.x, b.y) + yOff - 0.02;
          var yQ1 = window.K3DCoast.h(q1[0], q1[1]) + yOff - 0.02, yQ0 = window.K3DCoast.h(q0[0], q0[1]) + yOff - 0.02;
          if (triA) { spos.push(a.x, yA, a.y, b.x, yB, b.y, q1[0], yQ1, q1[1]); for (var v1 = 0; v1 < 3; v1++) scol.push(sk[0], sk[1], sk[2]); }
          if (triB) { spos.push(a.x, yA, a.y, q1[0], yQ1, q1[1], q0[0], yQ0, q0[1]); for (var v2 = 0; v2 < 3; v2++) scol.push(sk[0], sk[1], sk[2]); }
        }
      });
      var skirtMesh = spos.length ? addPlanar(spos, scol, scene, (o.landOrder == null ? o.waterOrder - 5 : o.landOrder) - 0.2, tint, seaHex) : null;

      window.__coast = {
        code: String(o.code), seaPolys: rings.length, inlandPolys: small.length,
        edgeLand: nEdgeLand, edgeOpen: nEdgeOpen, edgeSkipped: nEdgeSkip, skirtVerts: spos.length / 3,
        bedVerts: flat, bedKeep: window.__coastBedKeep || 0,
        seaH: Math.round(seaH * 100) / 100,
        seaTris: seaMesh ? seaMesh.geometry.getAttribute('position').count / 3 : 0,
        ms: Math.round(performance.now() - t0)
      };
      return window.__coast;
    },
    /* 시간대(낮·노을·밤)·저사양 연동 */
    tick: function (t) {
      for (var i = 0; i < waveMats.length; i++) {
        var sh = waveMats[i].userData.sh; if (sh) sh.uniforms.uCTime.value = t;
      }
    }
  };

  var reduce = false;
  try { reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { }
  if (!reduce) (function tk() { window.K3DCoast.tick(performance.now() * 0.001); requestAnimationFrame(tk); })();
})();
