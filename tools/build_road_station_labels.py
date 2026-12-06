#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""1205_PM_25 주요 도로명·지하철역 이름표 — 재현 가능한 데이터 빌드.

OpenStreetMap Overpass API(ODbL 1.0)에서 시·군·구 bbox 안의
  · 주요 도로  highway=motorway|trunk|primary|secondary & name 태그가 있는 way
  · 지하철역  railway=station & station=subway / public_transport=station & subway=yes
  · 노선      route=subway 관계(relation)의 정차역(stop) → 역별 노선 번호·색
를 뽑아, 도로 축을 따라 놓을 대표 라벨 좌표·방향각과 역 좌표를
b/<코드>/road_labels.json.gz 로 저장하고 data/road_labels_regions.json 목록을 갱신한다.

사용:
  python3 tools/build_road_station_labels.py --preset metro          # 서울 25구 + 7대 특·광역시(광주 포함)
  python3 tools/build_road_station_labels.py --regions 11140 11680   # 지정 지역
  python3 tools/build_road_station_labels.py --preset metro --from-raw   # 캐시만으로 재생성(네트워크 없음)

원자료 캐시: build_cache/road_raw/<도시>.json (재현·감사용, 저장소에는 올리지 않는다)
출력 gzip 은 mtime=0 으로 고정해 같은 원자료면 바이트가 같다.
"""
import argparse, gzip, json, math, os, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'build_cache', 'road_raw')
ENDPOINT = 'https://overpass-api.de/api/interpreter'
UA = 'korea-3d-map-site/1205_PM_25 (road+station label build; contact removed@example.invalid)'
SRC = '© OpenStreetMap contributors'
LIC = 'ODbL 1.0'
SRC_URL = 'https://www.openstreetmap.org/copyright'

ROAD_CLASSES = {'motorway': 5.0, 'trunk': 4.2, 'primary': 3.2, 'secondary': 2.2}
CLASS_CAP = {'motorway': 16, 'trunk': 12, 'primary': 8, 'secondary': 5}   # 이름(도로명)당 라벨 수
CLASS_SEP = {'motorway': 700, 'trunk': 650, 'primary': 480, 'secondary': 380}  # 같은 이름 라벨 간 최소 간격(m)
REGION_CAP = 130                                                         # 지역당 도로 라벨 상한


def load_regions():
    with open(os.path.join(ROOT, 'data', 'regions.json'), encoding='utf-8') as f:
        return {r['code']: r for r in json.load(f)['regions']}


def load_sgg():
    """시·군·구 경계 링(대략 100m 해상도) — 이름표를 구역 안으로 한정하는 데 쓴다."""
    try:
        with open(os.path.join(ROOT, 'data', 'sgg.json'), encoding='utf-8') as f:
            return {r['code']: r.get('rings') or [] for r in json.load(f)['regions']}
    except Exception:
        return {}


def rings_bbox(rings):
    xs = [p[0] for ring in rings for p in ring]
    ys = [p[1] for ring in rings for p in ring]
    return [min(xs), min(ys), max(xs), max(ys)]


def in_rings(lon, lat, rings):
    for ring in rings:
        inside = False
        j = len(ring) - 1
        for i in range(len(ring)):
            xi, yi = ring[i][0], ring[i][1]
            xj, yj = ring[j][0], ring[j][1]
            if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi + 1e-12) + xi:
                inside = not inside
            j = i
        if inside:
            return True
    return False


def seg_dist_m(lon, lat, a, b):
    kx = 111320 * math.cos(math.radians(lat))
    ky = 111000.0
    px, py = lon * kx, lat * ky
    ax, ay = a[0] * kx, a[1] * ky
    bx, by = b[0] * kx, b[1] * ky
    dx, dy = bx - ax, by - ay
    L2 = dx * dx + dy * dy
    t = 0.0 if L2 == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / L2))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def ring_dist_m(lon, lat, rings):
    """경계선까지 거리(m). 안쪽이면 0. 경계 링이 100m 해상도라 가장자리 판정에 쓴다."""
    if in_rings(lon, lat, rings):
        return 0.0
    best = 1e18
    for ring in rings:
        for i in range(len(ring)):
            d = seg_dist_m(lon, lat, ring[i], ring[(i + 1) % len(ring)])
            if d < best:
                best = d
    return best


def region_bbox(code, reg, rings=None):
    """구역 경계 링의 bbox. 링이 없으면 타일 매니페스트, 그것도 없으면 center+타일 수 추정."""
    if rings:
        return rings_bbox(rings), 'sgg_rings'
    p = os.path.join(ROOT, 'b', code, 'tiles_1000m', 'tiles_manifest.json.gz')
    if os.path.exists(p):
        with gzip.open(p, 'rt', encoding='utf-8') as f:
            m = json.load(f)
        bb = [t['bbox'] for t in m.get('tiles', []) if t.get('bbox')]
        if bb:
            return [min(b[0] for b in bb), min(b[1] for b in bb),
                    max(b[2] for b in bb), max(b[3] for b in bb)], 'tiles_manifest'
    r = max(1.6, min(9.0, 0.85 * math.sqrt(max(1, reg.get('tiles') or 1)))) / 111.0
    lon, lat = reg['center']
    return [lon - r / math.cos(math.radians(lat)), lat - r,
            lon + r / math.cos(math.radians(lat)), lat + r], 'estimate'


def overpass(q, tries=6):
    body = ('data=' + urllib.parse.quote(q)).encode()
    for t in range(tries):
        try:
            req = urllib.request.Request(ENDPOINT, data=body, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=270) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as ex:
            if ex.code in (429, 500, 502, 503, 504):
                time.sleep(8 + 6 * t); continue
            raise
        except Exception:
            if t == tries - 1:
                raise
            time.sleep(6 + 5 * t)
    raise RuntimeError('overpass failed after %d tries' % tries)


def covers(outer, inner, eps=1e-9):
    return (outer[0] <= inner[0] + eps and outer[1] <= inner[1] + eps and
            outer[2] >= inner[2] - eps and outer[3] >= inner[3] - eps)


def cache_load(fp, bbox):
    """캐시가 요청 bbox 를 덮으면 재사용한다(더 넓게 받아 둔 캐시 포함)."""
    if not os.path.exists(fp):
        return None
    try:
        o = json.load(open(fp, encoding='utf-8'))
    except Exception:
        return None
    if isinstance(o, dict) and 'bbox' in o and 'data' in o:
        return o['data'] if covers(o['bbox'], bbox) else None
    return None


def fetch_city(gkey, bbox, from_raw=False):
    """도시 bbox 한 번에 도로(형상 포함)와 지하철역·노선 관계를 받아 캐시한다."""
    os.makedirs(CACHE, exist_ok=True)
    road_fp = os.path.join(CACHE, gkey + '.roads.json')
    st_fp = os.path.join(CACHE, gkey + '.stations.json')
    s, w, n, e = bbox[1], bbox[0], bbox[3], bbox[2]
    bb = '%.6f,%.6f,%.6f,%.6f' % (s, w, n, e)
    j = cache_load(road_fp, bbox)
    j2 = cache_load(st_fp, bbox)
    if from_raw:
        if j is None or j2 is None:
            raise SystemExit('--from-raw: %s 캐시가 요청 bbox 를 덮지 않습니다' % gkey)
        return j, j2
    if j is None:
        q = '''[out:json][timeout:250];
way["highway"~"^(motorway|trunk|primary|secondary)$"]["name"](%(bb)s);
out tags geom;''' % {'bb': bb}
        t0 = time.time()
        j = overpass(q)
        json.dump({'bbox': bbox, 'data': j}, open(road_fp, 'w', encoding='utf-8'), ensure_ascii=False)
        print('  roads  %s: %d ways (%.1fs)' % (gkey, len(j.get('elements', [])), time.time() - t0), flush=True)
    else:
        print('  roads  %s: cache %d ways' % (gkey, len(j.get('elements', []))), flush=True)
    if j2 is None:
        q = '''[out:json][timeout:250];
(
 node["railway"="station"]["station"="subway"](%(bb)s);
 node["public_transport"="station"]["subway"="yes"](%(bb)s);
)->.st;
.st out tags center;
rel["route"="subway"](%(bb)s)->.r;
.r out body;
node(r.r:"stop")->.s;
.s out tags center;''' % {'bb': bb}
        t0 = time.time()
        j2 = overpass(q)
        json.dump({'bbox': bbox, 'data': j2}, open(st_fp, 'w', encoding='utf-8'), ensure_ascii=False)
        print('  subway %s: %d elements (%.1fs)' % (gkey, len(j2.get('elements', [])), time.time() - t0), flush=True)
    else:
        print('  subway %s: cache %d elements' % (gkey, len(j2.get('elements', []))), flush=True)
    return j, j2


# ── 기하 도우미 ─────────────────────────────────────────────────────────────
def xy(lon, lat, lon0, lat0):
    return ((lon - lon0) * 111320 * math.cos(math.radians(lat0)), (lat - lat0) * 111000)


def clip_seg(p, q, r):
    """선분 p-q 를 사각형 r=[x0,y0,x1,y1] 로 자른다(Liang–Barsky). 반환: (a,b) 또는 None."""
    x0, y0, x1, y1 = r
    dx, dy = q[0] - p[0], q[1] - p[1]
    t0, t1 = 0.0, 1.0
    for pp, qq in ((-dx, p[0] - x0), (dx, x1 - p[0]), (-dy, p[1] - y0), (dy, y1 - p[1])):
        if pp == 0:
            if qq < 0:
                return None
        else:
            t = qq / pp
            if pp < 0:
                if t > t1:
                    return None
                if t > t0:
                    t0 = t
            else:
                if t < t0:
                    return None
                if t < t1:
                    t1 = t
    if t1 - t0 < 1e-9:
        return None
    return ((p[0] + t0 * dx, p[1] + t0 * dy), (p[0] + t1 * dx, p[1] + t1 * dy))


def clip_poly(pts, rect):
    """폴리라인의 사각형 안쪽 조각들을 이어붙인다."""
    runs, cur = [], []
    for i in range(len(pts) - 1):
        seg = clip_seg(pts[i], pts[i + 1], rect)
        if not seg:
            if len(cur) >= 2:
                runs.append(cur)
            cur = []
            continue
        a, b = seg
        if not cur or math.hypot(cur[-1][0] - a[0], cur[-1][1] - a[1]) > 1e-6:
            if len(cur) >= 2:
                runs.append(cur)
            cur = [a]
        cur.append(b)
    if len(cur) >= 2:
        runs.append(cur)
    return runs


def along(pl, s):
    """폴리라인 위 호길이 s 지점의 점."""
    for i in range(len(pl) - 1):
        a, b = pl[i], pl[i + 1]
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        if s <= L or i == len(pl) - 2:
            t = 0 if L == 0 else max(0.0, min(1.0, s / L))
            return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        s -= L
    return pl[-1]


def poly_len(pl):
    return sum(math.hypot(pl[i + 1][0] - pl[i][0], pl[i + 1][1] - pl[i][1]) for i in range(len(pl) - 1))


def best_anchor(pl, half=130.0, step=30.0):
    """폴리라인에서 가장 곧고 긴 구간(±half m)의 중심점·방위각을 고른다."""
    L = poly_len(pl)
    if L < 2 * half:
        half = max(45.0, L / 2)
    best = None
    s = half
    while s <= L - half:
        a = along(pl, s - half)
        b = along(pl, s + half)
        chord = math.hypot(b[0] - a[0], b[1] - a[1])
        # 구간 안 실제 호길이
        arc, prev = 0.0, along(pl, s - half)
        ss = s - half
        while ss < s + half:
            ss2 = min(s + half, ss + 20.0)
            cur = along(pl, ss2)
            arc += math.hypot(cur[0] - prev[0], cur[1] - prev[1])
            prev, ss = cur, ss2
        straight = chord / arc if arc > 0 else 0.0
        score = chord * (straight ** 5)
        if best is None or score > best[0]:
            best = (score, along(pl, s), math.atan2(b[0] - a[0], b[1] - a[1]), straight)
        s += step
    if best is None:
        return None
    _, p, bearing, straight = best
    # 방위각: atan2(dx, dy) → 북쪽 기준 시계방향 (dy 는 북쪽 성분)
    deg = math.degrees(bearing)
    return p, deg, straight


def name_ok(name, cls, L):
    """도로명 이름표로 쓸 만한 이름인지 — 골목·지하차도 조각·터널 구간은 뺀다."""
    if any(k in name for k in ('지하차도', '지하도로', '지하보도', '고가차도')):
        return False
    if name.endswith('길'):
        # '∼길'은 대부분 골목인데 OSM에 secondary 로 잘못 올라온 경우가 있다.
        # 구역 안 길이가 1.5km 이상일 때만(간선 대체 구간) 남긴다.
        return cls != 'secondary' and L >= 1500
    if name.endswith('터널') and cls == 'secondary':
        return False
    return True


SUFFIX_W = {'대로': 0.8, '로': 0.3, '길': -0.6}


def name_weight(name):
    for suf, k in SUFFIX_W.items():
        if name.endswith(suf):
            return k
    return 0.0


def road_candidates(ways, rect_m, lon0, lat0, rings=None):
    """way 목록 → 지역 사각형 안 라벨 후보 [(score, x, y, bearing, name, cls, seg_len)]"""
    idx_by_name = {}
    for w in ways:
        tg = w.get('tags') or {}
        name = (tg.get('name') or '').strip()
        cls = tg.get('highway')
        geom = w.get('geometry') or []
        if not name or cls not in ROAD_CLASSES or len(geom) < 2:
            continue
        pts = [xy(g['lon'], g['lat'], lon0, lat0) for g in geom if g.get('lon') is not None]
        if len(pts) < 2:
            continue
        for run in clip_poly(pts, rect_m):
            L = poly_len(run)
            if L < 160:
                continue
            got = best_anchor(run)
            if not got:
                continue
            p, bearing, straight = got
            if straight < 0.55:          # 급커브 구간엔 이름표를 놓지 않는다
                continue
            if rings:
                lon = lon0 + p[0] / (111320 * math.cos(math.radians(lat0)))
                lat = lat0 + p[1] / 111000
                # 경계 링이 100m 해상도라 경계 바로 밖 400m 까지는 이 구역 것으로 본다
                if not in_rings(lon, lat, rings) and ring_dist_m(lon, lat, rings) > 400:
                    continue
            score = ROAD_CLASSES[cls] * (min(L, 700) / 700.0) * (straight ** 2)
            if not name_ok(name, cls, L):
                continue
            score *= (1.0 + name_weight(name))
            idx_by_name.setdefault(name, []).append((score, p[0], p[1], bearing, name, cls, L))
    return idx_by_name


def pick_road_labels(by_name):
    """도로명별 상한·간격 → 지역 상한 순으로 고른다."""
    picked = []
    for cls in ('motorway', 'trunk', 'primary', 'secondary'):
        items = []
        for name, cands in by_name.items():
            for c in cands:
                if c[5] == cls:
                    items.append(c)
        items.sort(key=lambda c: -c[0])
        per = {}
        for c in items:
            n = c[4]
            if per.get(n, 0) >= CLASS_CAP[cls]:
                continue
            sep = CLASS_SEP[cls]
            if any(p[4] == n and math.hypot(p[1] - c[1], p[2] - c[2]) < sep for p in picked):
                continue
            if any(math.hypot(p[1] - c[1], p[2] - c[2]) < 70 for p in picked):
                continue
            picked.append(c)
            per[n] = per.get(n, 0) + 1
    picked.sort(key=lambda c: -c[0])
    picked = picked[:REGION_CAP]
    picked.sort(key=lambda c: -c[0])
    return picked


# ── 지하철역·노선 ───────────────────────────────────────────────────────────
LINE_PREFIX = ('수도권 전철 ', '서울 지하철 ', '서울 도시철도 ', '서울특별시 도시철도 ',
               '인천 도시철도 ', '부산 도시철도 ', '부산김해경전철 ', '대구 도시철도 ',
               '대전 도시철도 ', '광주 도시철도 ', '수도권 ')


def line_label(tags):
    ref = (tags.get('ref') or '').strip()
    name = (tags.get('name') or '').split(':')[0].strip()
    for p in LINE_PREFIX:
        if name.startswith(p):
            name = name[len(p):].strip()
    if ref and ref.isdigit():
        return ref + '호선'
    if ref and len(ref) <= 6 and not any(ch.isdigit() for ch in ref):
        return ref if ref.endswith('선') else ref + '선'
    if name:
        return name if (name.endswith('선') or '호선' in name) else name + '선'
    return ''


def parse_subway(raw):
    rels, nodes, stations = [], [], []
    for el in raw.get('elements', []):
        if el.get('type') == 'relation':
            rels.append(el)
        elif el.get('type') == 'node':
            nodes.append(el)
    stop_lines = {}
    for r in rels:
        tg = r.get('tags') or {}
        lab = line_label(tg)
        col = (tg.get('colour') or tg.get('color') or '').strip()
        if not lab:
            continue
        for m in r.get('members', []):
            if m.get('type') != 'node':
                continue
            if (m.get('role') or '').startswith('stop'):
                stop_lines.setdefault(m.get('ref'), set()).add((lab, col))
    # 정차 노드 이름 → 노선 목록
    by_name = {}
    for n in nodes:
        if n.get('lat') is None:
            continue
        tg = n.get('tags') or {}
        if tg.get('railway') == 'station' or tg.get('public_transport') == 'station':
            continue
        nm = tg.get('name')
        if nm and n['id'] in stop_lines:
            by_name.setdefault(nm.strip(), set()).update(stop_lines[n['id']])
    # 역 노드(railway=station 등)
    seen = {}
    for n in nodes:
        if n.get('lat') is None:
            continue
        tg = n.get('tags') or {}
        if not (tg.get('railway') == 'station' or tg.get('public_transport') == 'station'):
            continue
        nm = (tg.get('name') or '').strip()
        if not nm:
            continue
        base = nm[:-1] if nm.endswith('역') and len(nm) > 1 else nm
        lines = set(by_name.get(base) or by_name.get(nm) or set())
        seen.setdefault(base, []).append({
            'lon': n['lon'], 'lat': n['lat'], 'name': base,
            'lines': sorted(lines, key=lambda x: x[0]),
            'tags': tg})
    out = []
    for base, items in seen.items():
        items.sort(key=lambda x: -len(x['lines']))
        it = items[0]
        out.append(it)
    return out


def palette_for(lab):
    cols = {'1호선': '#0052A4', '2호선': '#00A84D', '3호선': '#EF7C1C', '4호선': '#00A5DE',
            '5호선': '#996CAC', '6호선': '#CD7C2F', '7호선': '#747F00', '8호선': '#E6186C',
            '9호선': '#BDB092', '경의중앙선': '#77C4A3', '분당선': '#F5A200', '신분당선': '#D4003B',
            '공항철도': '#0065B3', '경춘선': '#178C72', '수인선': '#F5A200', '우이신설선': '#B7C452',
            '서해선': '#81A914', '김포골드라인': '#A17800', '신림선': '#6789CA', '인천1호선': '#7CA8D5',
            '인천2호선': '#ED8B00', '부산1호선': '#F06A00', '부산2호선': '#81BF48', '부산3호선': '#BB8C00',
            '부산4호선': '#217DCB', '대구1호선': '#D93E30', '대구2호선': '#00A84D', '대구3호선': '#F4C51D',
            '대전1호선': '#0075C3', '광주1호선': '#0090D4'}
    return cols.get(lab, '#5b6b7f')


# ── 쓰기 ────────────────────────────────────────────────────────────────────
def write_json_gz(path, obj):
    data = json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        g = gzip.GzipFile(filename='', mode='wb', fileobj=f, mtime=0, compresslevel=9)
        g.write(data)
        g.close()
    return len(data)


GROUPS = [
    # (키, 도시명, 대상 지역코드 판정, bbox 확장 여유 deg)
    ('seoul', '서울특별시', lambda c, r: r.get('province') == '서울특별시', 0.012),
    ('busan', '부산광역시', lambda c, r: r.get('province') == '부산광역시', 0.012),
    ('incheon', '인천광역시', lambda c, r: r.get('province') == '인천광역시', 0.012),
    ('daegu', '대구광역시', lambda c, r: r.get('province') == '대구광역시', 0.012),
    ('daejeon', '대전광역시', lambda c, r: r.get('province') == '대전광역시', 0.012),
    ('ulsan', '울산광역시', lambda c, r: r.get('province') == '울산광역시', 0.012),
    ('gwangju', '광주광역시', lambda c, r: r.get('province') == '전남광주통합특별시'
     and r.get('name') in ('동구', '서구', '남구', '북구', '광산구'), 0.012),
    ('sejong', '세종특별자치시', lambda c, r: r.get('province') == '세종특별자치시', 0.012),
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--regions', nargs='*')
    ap.add_argument('--preset', choices=['metro'])
    ap.add_argument('--from-raw', action='store_true')
    ap.add_argument('--skip-existing', action='store_true')
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--index-only', action='store_true')
    args = ap.parse_args()
    regs = load_regions()
    sgg = load_sgg()
    if args.index_only:
        idx = {'v': 1, 'src': SRC, 'lic': LIC, 'src_url': SRC_URL,
               'updated': time.strftime('%Y-%m-%d'), 'regions': {}}
        tr = ts = tb = 0
        for code in sorted(regs):
            fp = os.path.join(ROOT, 'b', code, 'road_labels.json.gz')
            if not os.path.exists(fp):
                continue
            with gzip.open(fp, 'rt', encoding='utf-8') as f:
                d = json.load(f)
            idx['regions'][code] = {'n': len(d['roads']) + len(d['stations']),
                                    'r': len(d['roads']), 's': len(d['stations']),
                                    'bytes': os.path.getsize(fp)}
            tr += len(d['roads']); ts += len(d['stations']); tb += os.path.getsize(fp)
        json.dump(idx, open(os.path.join(ROOT, 'data', 'road_labels_regions.json'), 'w', encoding='utf-8'),
                  ensure_ascii=False, indent=1, sort_keys=True)
        print('index-only: %d regions, %d road labels, %d stations, %.1f KB' % (
            len(idx['regions']), tr, ts, tb / 1024.0))
        return
    want = set(args.regions or [])
    if args.preset == 'metro':
        for _, _, match, _ in GROUPS:
            for c, r in regs.items():
                if match(c, r):
                    want.add(c)
    if not want:
        ap.error('--regions 또는 --preset 필요')
    boxes = {}
    for c in want:
        rings = sgg.get(c) or []
        boxes[c] = region_bbox(c, regs[c], rings) + (rings,)
    index = {'v': 1, 'src': SRC, 'lic': LIC, 'src_url': SRC_URL,
             'updated': time.strftime('%Y-%m-%d'), 'regions': {}}
    idx_path = os.path.join(ROOT, 'data', 'road_labels_regions.json')
    total = {'roads': 0, 'stations': 0, 'bytes': 0}
    for gkey, gname, match, pad in GROUPS:
        codes = sorted(c for c in want if match(c, regs[c]))
        if not codes:
            continue
        bb = [min(boxes[c][0][0] for c in codes) - pad, min(boxes[c][0][1] for c in codes) - pad,
              max(boxes[c][0][2] for c in codes) + pad, max(boxes[c][0][3] for c in codes) + pad]
        print('[%s] %d개 구역  bbox %.4f,%.4f,%.4f,%.4f' % (gkey, len(codes), *bb), flush=True)
        roads, subway = fetch_city(gkey, bb, args.from_raw)
        stations = parse_subway(subway)
        ways = roads.get('elements', [])
        # 역 → 가까운 구역마다 붙인다(경계 역은 인접 구역에 함께 보여도 된다. 한 지역 화면 안에서는 중복 없음).
        for code in codes:
            reg = regs[code]
            rbb, bsrc, rings = boxes[code]
            lon0, lat0 = (rbb[0] + rbb[2]) / 2, (rbb[1] + rbb[3]) / 2
            x0, y0 = xy(rbb[0], rbb[1], lon0, lat0)
            x1, y1 = xy(rbb[2], rbb[3], lon0, lat0)
            rect = (min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1))
            by_name = road_candidates(ways, rect, lon0, lat0, rings)
            picked = pick_road_labels(by_name)
            # 역: 구역 bbox(200m 여유) 안 + 경계선에서 500m 이내
            st = []
            for s in stations:
                if not (rbb[0] - 0.002 <= s['lon'] <= rbb[2] + 0.002 and rbb[1] - 0.002 <= s['lat'] <= rbb[3] + 0.002):
                    continue
                if rings and not in_rings(s['lon'], s['lat'], rings) and ring_dist_m(s['lon'], s['lat'], rings) > 500:
                    continue
                labs = [l for l, _ in s['lines']][:4]
                cols = [(c or palette_for(l)) for l, c in s['lines']][:4]
                st.append([round(s['lon'], 6), round(s['lat'], 6), s['name'], labs, cols])
            st.sort(key=lambda x: x[2])
            out = {
                'v': 1, 'region': code, 'name': reg['name'], 'province': reg.get('province', ''),
                'src': SRC, 'lic': LIC, 'src_url': SRC_URL,
                'attribution': '주요 도로명·지하철역 이름표: OpenStreetMap contributors (ODbL 1.0)',
                'generated': time.strftime('%Y-%m-%d'),
                'bbox': [round(v, 6) for v in rbb], 'bbox_from': bsrc,
                'roads': [[round(lon0 + p[1] / (111320 * math.cos(math.radians(lat0))), 6),
                           round(lat0 + p[2] / 111000, 6), round(p[3], 1), p[4], p[5], int(p[6])]
                          for p in picked],
                'stations': st,
            }
            if not args.dry_run and (out['roads'] or out['stations']):
                n = write_json_gz(os.path.join(ROOT, 'b', code, 'road_labels.json.gz'), out)
                index['regions'][code] = {'n': len(out['roads']) + len(out['stations']),
                                          'r': len(out['roads']), 's': len(out['stations']),
                                          'bytes': os.path.getsize(os.path.join(ROOT, 'b', code, 'road_labels.json.gz'))}
                total['roads'] += len(out['roads']); total['stations'] += len(out['stations'])
                total['bytes'] += index['regions'][code]['bytes']
                print('  %s %s  도로 %d · 역 %d  %dB' % (code, reg['name'], len(out['roads']), len(st), n), flush=True)
            else:
                print('  %s %s  도로 %d · 역 %d  (dry-run)' % (code, reg['name'], len(out['roads']), len(st)), flush=True)
    if not args.dry_run:
        json.dump(index, open(idx_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)
        print('done: %d regions, %d road labels, %d stations, %.1f KB gz' % (
            len(index['regions']), total['roads'], total['stations'], total['bytes'] / 1024.0))


if __name__ == '__main__':
    main()
