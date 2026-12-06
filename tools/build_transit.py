#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""1205_PM_38 지하철역 출입구·역명 표지와 버스정류장 — 재현 가능한 데이터 빌드.

OpenStreetMap Overpass API(ODbL 1.0)에서 지역(시·군·구) bbox 안의
  · 지하철역 출입구  railway=subway_entrance
  · 지하철역        railway=station & station=subway / public_transport=station & subway=yes
  · 버스정류장      highway=bus_stop / public_transport=platform & bus=yes
를 뽑아 b/<코드>/transit.json.gz 로 저장하고 data/transit_regions.json 목록을 갱신한다.

사용:
  python3 tools/build_transit.py --preset metro            # 7대 특·광역시 72개 시·군·구
  python3 tools/build_transit.py --regions 11140 11110     # 지정 지역
  python3 tools/build_transit.py --regions 11140 --from-raw   # 캐시만으로 재생성(네트워크 없음)

원자료 캐시: build_cache/transit_raw/<코드>.json (재현·감사용, 저장소에는 올리지 않는다)
출력 gzip 은 mtime=0 으로 고정해 같은 원자료면 바이트가 같다.
"""
import argparse, gzip, json, math, os, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'build_cache', 'transit_raw')
ENDPOINT = 'https://overpass-api.de/api/interpreter'
UA = 'korea-3d-map-site/1205_PM_38 (transit layer build; contact removed@example.invalid)'
SRC = '© OpenStreetMap contributors, ODbL 1.0'
SRC_URL = 'https://www.openstreetmap.org/copyright'

METRO_PROVINCES = ['서울특별시', '부산광역시', '대구광역시', '인천광역시',
                   '대전광역시', '울산광역시', '세종특별자치시']


def load_regions():
    with open(os.path.join(ROOT, 'data', 'regions.json'), encoding='utf-8') as f:
        return {r['code']: r for r in json.load(f)['regions']}


def region_bbox(code, reg):
    """타일 매니페스트의 bbox 합집합. 없으면 center+타일 수로 추정."""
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
    return [lon - r / math.cos(math.radians(lat)), lat - r, lon + r / math.cos(math.radians(lat)), lat + r], 'estimate'


def overpass(bbox, tries=4):
    s, w, n, e = bbox[1], bbox[0], bbox[3], bbox[2]
    bb = '%.6f,%.6f,%.6f,%.6f' % (s, w, n, e)
    q = '''[out:json][timeout:180];
(
 node["railway"="subway_entrance"](%(bb)s);
 node["railway"="station"]["station"="subway"](%(bb)s);
 node["public_transport"="station"]["subway"="yes"](%(bb)s);
 node["highway"="bus_stop"](%(bb)s);
 node["public_transport"="platform"]["bus"="yes"](%(bb)s);
);
out tags center;''' % {'bb': bb}
    body = ('data=' + urllib.parse.quote(q)).encode()
    for t in range(tries):
        try:
            req = urllib.request.Request(ENDPOINT, data=body, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=240) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as ex:
            if ex.code in (429, 500, 502, 503, 504):
                time.sleep(15 * (t + 1)); continue
            raise
        except Exception:
            if t == tries - 1:
                raise
            time.sleep(5 * (t + 1))
    raise RuntimeError('overpass failed')


def clean_name(v, limit=40):
    if not v:
        return ''
    return ' '.join(str(v).split())[:limit]


def norm_station(name):
    name = clean_name(name)
    if not name:
        return ''
    if name.endswith('역') and len(name) > 1:
        return name
    return name + '역'


def haversine_m(lon1, lat1, lon2, lat2):
    dx = (lon2 - lon1) * 111320 * math.cos(math.radians((lat1 + lat2) / 2))
    dy = (lat2 - lat1) * 111000
    return math.hypot(dx, dy)


def parse(raw, code):
    stations, ents, buses = [], [], []
    for el in raw.get('elements', []):
        if el.get('type') != 'node' or 'lat' not in el:
            continue
        tg = el.get('tags') or {}
        lat, lon = el['lat'], el['lon']
        if tg.get('railway') == 'subway_entrance':
            ents.append({'lon': lon, 'lat': lat, 'ref': clean_name(tg.get('ref'), 8),
                         'name': clean_name(tg.get('name'), 40), 'id': el['id']})
        elif (tg.get('railway') == 'station' and tg.get('station') == 'subway') or \
             (tg.get('public_transport') == 'station' and tg.get('subway') == 'yes'):
            # 환승역은 노드가 여러 개일 수 있다 → 이름 기준 중복 제거
            stations.append({'lon': lon, 'lat': lat, 'name': norm_station(tg.get('name')),
                             'id': el['id']})
        elif tg.get('highway') == 'bus_stop' or (tg.get('public_transport') == 'platform' and tg.get('bus') == 'yes'):
            buses.append({'lon': lon, 'lat': lat, 'name': clean_name(tg.get('name')),
                          'routes': clean_name(tg.get('route_ref'), 60), 'id': el['id']})
    # 역 이름 중복 제거(같은 이름 250m 이내)
    uniq = []
    for s in sorted(stations, key=lambda x: (x['name'], x['lat'], x['lon'])):
        if not s['name']:
            continue
        if any(u['name'] == s['name'] and haversine_m(u['lon'], u['lat'], s['lon'], s['lat']) < 400 for u in uniq):
            continue
        uniq.append(s)
    stations = uniq
    # 출구 → 가까운 역(500m) 이름 부여
    for e in ents:
        best, bd = None, 1e9
        for s in stations:
            d = haversine_m(e['lon'], e['lat'], s['lon'], s['lat'])
            if d < bd:
                best, bd = s, d
        e['station'] = best['name'] if best and bd <= 500 else e['name']
        e['station_m'] = round(bd, 1) if best else None
    # 지하철 출입구 바로 앞 '○○역 ○번출구' 버스정류장 이름은 출구 표지와 겹치므로 정리(50m 이내)
    def near_exit(b):
        for e in ents:
            if haversine_m(e['lon'], e['lat'], b['lon'], b['lat']) < 50 and ('출구' in b['name'] or '출입구' in b['name']):
                return True
        return False
    buses = [b for b in buses if not near_exit(b)]
    # 같은 이름·25m 이내 버스정류장(노드+플랫폼 중복) 제거
    buses.sort(key=lambda x: (x['name'], x['lat'], x['lon']))
    ub = []
    for b in buses:
        dup = False
        for u in ub:
            if u['name'] == b['name'] and haversine_m(u['lon'], u['lat'], b['lon'], b['lat']) < 25:
                if len(b['routes']) > len(u['routes']):
                    u['routes'] = b['routes']
                dup = True
                break
        if not dup:
            ub.append(b)
    buses = ub
    r6 = lambda v: round(v, 6)
    out = {
        'v': 1,
        'region': code,
        'src': SRC,
        'src_url': SRC_URL,
        'attribution': '지하철역 출입구·역명 표지·버스정류장 데이터: OpenStreetMap contributors (ODbL 1.0)',
        'stations': [[r6(s['lon']), r6(s['lat']), s['name']] for s in stations],
        'entrances': [[r6(e['lon']), r6(e['lat']), e['ref'], e['station']] for e in ents],
        'buses': [[r6(b['lon']), r6(b['lat']), b['name'], b['routes']] for b in buses],
    }
    stat = {'stations': len(out['stations']), 'entrances': len(out['entrances']),
            'buses': len(out['buses']),
            'entrances_named': sum(1 for e in out['entrances'] if e[3]),
            'buses_named': sum(1 for b in out['buses'] if b[2])}
    return out, stat


def write_json_gz(path, obj):
    data = json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    with open(path, 'wb') as f:
        g = gzip.GzipFile(filename='', mode='wb', fileobj=f, mtime=0, compresslevel=9)
        g.write(data)
        g.close()
    return len(data)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--regions', nargs='*')
    ap.add_argument('--preset', choices=['metro'])
    ap.add_argument('--from-raw', action='store_true')
    ap.add_argument('--skip-existing', action='store_true')
    ap.add_argument('--index-out', default=None)
    ap.add_argument('--index-only', action='store_true')
    ap.add_argument('--sleep', type=float, default=1.0)
    args = ap.parse_args()
    regs = load_regions()
    codes = list(args.regions or [])
    if args.preset == 'metro':
        codes = [c for c, r in regs.items() if r.get('province') in METRO_PROVINCES]
    # 대표 검증 지역을 먼저
    first = ['11140', '11110', '11680', '26350']
    codes = first + [c for c in dict.fromkeys(codes) if c not in first]
    if not codes:
        ap.error('--regions 또는 --preset 필요')
    if args.index_only:
        index_path = args.index_out or os.path.join(ROOT, 'data', 'transit_regions.json')
        idx = {'v': 1, 'src': SRC, 'src_url': SRC_URL, 'updated': time.strftime('%Y-%m-%d'), 'regions': {}}
        for code, reg in sorted(regs.items()):
            fp = os.path.join(ROOT, 'b', code, 'transit.json.gz')
            if not os.path.exists(fp):
                continue
            with gzip.open(fp, 'rt', encoding='utf-8') as f:
                d = json.load(f)
            idx['regions'][code] = {'n': len(d['entrances']) + len(d['stations']) + len(d['buses']),
                                    'e': len(d['entrances']), 's': len(d['stations']), 'b': len(d['buses']),
                                    'bytes': os.path.getsize(fp)}
        json.dump(idx, open(index_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)
        print('index-only:', len(idx['regions']), 'regions',
              sum(v['e'] for v in idx['regions'].values()), 'entrances',
              sum(v['s'] for v in idx['regions'].values()), 'stations',
              sum(v['b'] for v in idx['regions'].values()), 'bus stops')
        return
    os.makedirs(CACHE, exist_ok=True)
    index_path = args.index_out or os.path.join(ROOT, 'data', 'transit_regions.json')
    index = {'v': 1, 'src': SRC, 'src_url': SRC_URL, 'updated': time.strftime('%Y-%m-%d'), 'regions': {}}
    if os.path.exists(index_path):
        try:
            old = json.load(open(index_path, encoding='utf-8'))
            index['regions'] = old.get('regions', {})
        except Exception:
            pass
    log = []
    for i, code in enumerate(codes, 1):
        reg = regs.get(code)
        if not reg:
            log.append({'code': code, 'error': 'unknown region'}); continue
        if args.skip_existing and os.path.exists(os.path.join(ROOT, 'b', code, 'transit.json.gz')):
            print('skip', code, reg['name'], flush=True); continue
        cache = os.path.join(CACHE, code + '.json')
        bbox, src = region_bbox(code, reg)
        t0 = time.time()
        try:
            if args.from_raw:
                raw = json.load(open(cache, encoding='utf-8'))
                secs = 0
            else:
                raw = overpass(bbox)
                json.dump(raw, open(cache, 'w', encoding='utf-8'), ensure_ascii=False)
                secs = round(time.time() - t0, 1)
        except Exception as ex:
            log.append({'code': code, 'error': str(ex)})
            print('[%d/%d] %s %s ERROR %s' % (i, len(codes), code, reg['name'], ex), flush=True)
            continue
        out, stat = parse(raw, code)
        out['name'] = reg['name']; out['province'] = reg.get('province', '')
        out['bbox'] = [round(v, 6) for v in bbox]; out['bbox_from'] = src
        out['generated'] = time.strftime('%Y-%m-%d')
        path = os.path.join(ROOT, 'b', code, 'transit.json.gz')
        if out['stations'] or out['entrances'] or out['buses']:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            rawlen = write_json_gz(path, out)
        else:
            rawlen = 0
        index['regions'][code] = {'n': stat['entrances'] + stat['stations'] + stat['buses'],
                                  'e': stat['entrances'], 's': stat['stations'], 'b': stat['buses'],
                                  'bytes': os.path.getsize(path) if rawlen else 0}
        log.append(dict(code=code, name=reg['name'], bbox_from=src, secs=secs,
                        json_bytes=rawlen, **stat))
        print('[%d/%d] %s %s %ss E%d S%d B%d %dB' % (
            i, len(codes), code, reg['name'], secs, stat['entrances'], stat['stations'],
            stat['buses'], rawlen), flush=True)
        if not args.from_raw:
            time.sleep(args.sleep)
    json.dump(index, open(index_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)
    os.makedirs(os.path.join(ROOT, 'build_cache'), exist_ok=True)
    json.dump(log, open(os.path.join(ROOT, 'build_cache', 'transit_build_log.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)
    ok = [l for l in log if 'error' not in l]
    print('done: %d/%d regions, %d entrances, %d stations, %d bus stops' % (
        len(ok), len(codes), sum(l['entrances'] for l in ok), sum(l['stations'] for l in ok),
        sum(l['buses'] for l in ok)))


if __name__ == '__main__':
    main()
