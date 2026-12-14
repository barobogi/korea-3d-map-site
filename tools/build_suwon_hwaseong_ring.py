#!/usr/bin/env python3
"""수원화성 성곽 링 설정(SUWON.ring) 생성기 — 1213_PM_03.

OSM 의 `barrier=city_wall` 실측 선형 5구간을 받아 단순화하고, vendor/heritage_models.js
안의 SUWON.ring 배열에 그대로 붙일 수 있는 JS 텍스트로 찍는다.

쓰는 때
  · 1213_PO_01 확정 좌표가 와서 문 위치가 50m 넘게 바뀔 때(링 점을 다시 만들어야 한다)
  · OSM 성곽 선형이 갱신됐을 때

사용
  python3 tools/build_suwon_hwaseong_ring.py            # 표준 출력으로 JS 배열
  python3 tools/build_suwon_hwaseong_ring.py out.txt     # 파일로 저장

결과는 `/* OSM … */ ring: [ … ]` 의 대괄호 안에 그대로 넣는다.
좌표만 몇 m 옮기는 경우에는 이 스크립트가 필요 없다 — SUWON.sites[].lon/lat 만 바꾸면
링이 ringRef 와의 차이만큼 따라 움직인다(vendor/heritage_models.js buildSuwonRing 참고).

License: 성곽 선형 © OpenStreetMap contributors (ODbL 1.0).
"""
import json
import math
import sys
import urllib.parse
import urllib.request

BBOX = "37.268,127.000,37.298,127.040"          # 수원화성 일대
WAY_IDS = [477619509, 477619512, 477729484, 477630804, 477630800]   # 링 순서
TOL_M = 2.0                                      # 단순화 허용 오차(m)
ENDPOINT = 'https://overpass-api.de/api/interpreter'


def fetch():
    q = f"""[out:json][timeout:90];
(
  way["barrier"="city_wall"]({BBOX});
  way["historic"="citywalls"]({BBOX});
);
out tags geom;"""
    data = urllib.parse.urlencode({'data': q}).encode()
    req = urllib.request.Request(ENDPOINT, data=data, headers={'User-Agent': 'korea-3d-map-site/1.0'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)


def dist(a, b):
    lat = (a['lat'] + b['lat']) / 2
    dx = (b['lon'] - a['lon']) * 111320 * math.cos(math.radians(lat))
    dy = (b['lat'] - a['lat']) * 110574
    return math.hypot(dx, dy)


def simplify(pts, tol):
    if len(pts) < 3:
        return pts
    keep = {0, len(pts) - 1}
    stack = [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop()
        if j <= i + 1:
            continue
        ax, ay = pts[i]['lon'], pts[i]['lat']
        bx, by = pts[j]['lon'], pts[j]['lat']
        cos = math.cos(math.radians((ay + by) / 2))
        vx, vy = (bx - ax) * 111320 * cos, (by - ay) * 110574
        L = math.hypot(vx, vy) or 1
        best, bi = -1, None
        for k in range(i + 1, j):
            px, py = (pts[k]['lon'] - ax) * 111320 * cos, (pts[k]['lat'] - ay) * 110574
            d = abs(px * vy - py * vx) / L
            if d > best:
                best, bi = d, k
        if best > tol:
            keep.add(bi)
            stack.append((i, bi))
            stack.append((bi, j))
    return [pts[k] for k in sorted(keep)]


def main():
    j = fetch()
    ways = {e['id']: e for e in j.get('elements', []) if e.get('type') == 'way'}
    missing = [w for w in WAY_IDS if w not in ways]
    if missing:
        sys.exit(f"OSM 응답에 구간이 없다: {missing} (선형이 바뀌었으면 WAY_IDS 를 갱신한다)")
    out, total = [], 0.0
    for wid in WAY_IDS:
        pts = ways[wid]['geometry']
        total += sum(dist(pts[k], pts[k + 1]) for k in range(len(pts) - 1))
        out.append(simplify(pts, TOL_M))
    lines = []
    for run in out:
        chunks = [run[i:i + 6] for i in range(0, len(run), 6)]
        body = ',\n        '.join(','.join("[%.5f,%.5f]" % (p['lon'], p['lat']) for p in c) for c in chunks)
        lines.append("      [\n        " + body + "\n      ]")
    js = ",\n".join(lines)
    sys.stderr.write("구간 %d · 점 %d · 길이 %.0fm\n" % (len(out), sum(len(r) for r in out), total))
    if len(sys.argv) > 1:
        open(sys.argv[1], 'w').write(js)
    else:
        print(js)


if __name__ == '__main__':
    main()
