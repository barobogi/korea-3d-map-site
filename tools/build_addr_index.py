#!/usr/bin/env python3
"""1221_PM_02 주소 검색 색인(data/addr_index.json) 생성기.

입력
  1) b/*/block.json   — 시군구별 명소 블록 50개의 address(도로명+건물번호) → 출처 'b'
  2) --osm addr_*.json — OpenStreetMap(ODbL 1.0) 건물 주소 태그(addr:street/addr:housenumber)
                         시군구 표본 5곳(30230·28245·11350·11545·48850)에만 보강 → 출처 'o'
     ※ 원본 OSM 응답은 저장소에 넣지 않고, 주소·좌표만 뽑아 색인에 담습니다.
  3) (운영 확장) --juso <도로명주소 건물 DB 파일> 을 지원하도록 함수만 분리해 두었습니다.

색인 형식 (v1)
  { "v":1, "updated":"YYYY-MM-DD",
    "fields":["region","num","sub","name","kind","lon","lat","no","src"],
    "roads": { "<도로명(공백제거)>": [ [region, num, sub, name, kind, lon, lat, no, src], ... ] } }
  - region: 5자리 시군구 코드, num/sub: 건물번호(본번/부번, 문자열), no: 명소 블록 번호(건물 전용이면 0)
  - src: 'b' = block.json 명소, 'o' = OSM 건물 주소
"""
import argparse, glob, json, os, re, sys

ROAD_RE = re.compile(r'([가-힣A-Za-z][가-힣A-Za-z0-9·]*?(?:대로|로|길))\s*(?:지하\s*)?(\d+)(?:\s*-\s*(\d+))?')
TRAIL_RE = re.compile(r'\s*\(.*\)\s*$')

BUILDING_KIND = {
    'retail': '판매시설', 'commercial': '상업시설', 'apartments': '공동주택', 'residential': '주택',
    'house': '주택', 'detached': '주택', 'terrace': '주택', 'dormitory': '숙박시설',
    'industrial': '공업시설', 'warehouse': '창고', 'office': '업무시설', 'hotel': '숙박시설',
    'school': '교육시설', 'university': '교육시설', 'college': '교육시설', 'kindergarten': '교육시설',
    'hospital': '의료시설', 'public': '공공시설', 'civic': '공공시설', 'government': '공공시설',
    'train_station': '철도역', 'transportation': '교통시설', 'parking': '주차장',
    'supermarket': '판매시설', 'kiosk': '판매시설', 'yes': '건물',
}
AMENITY_KIND = {
    'townhall': '행정복지센터', 'hospital': '병원', 'clinic': '의료시설', 'school': '교육시설',
    'university': '교육시설', 'library': '도서관', 'police': '공공시설', 'fire_station': '공공시설',
    'post_office': '공공시설', 'bank': '업무시설', 'pharmacy': '의료시설', 'marketplace': '시장',
    'bus_station': '교통시설', 'ferry_terminal': '교통시설', 'community_centre': '공공시설',
    'kindergarten': '교육시설', 'place_of_worship': '종교시설', 'cinema': '문화시설',
    'theatre': '문화시설', 'museum': '문화시설', 'restaurant': '음식점', 'cafe': '음식점',
}
SHOP_KIND = {
    'department_store': '백화점·마트', 'supermarket': '백화점·마트', 'convenience': '편의점',
    'mall': '판매시설', 'clothes': '판매시설', 'furniture': '판매시설', 'electronics': '판매시설',
    'doityourself': '판매시설', 'hardware': '판매시설', 'mobile_phone': '판매시설',
    'car': '판매시설', 'car_repair': '정비시설', 'bakery': '음식점', 'butcher': '판매시설',
    'beauty': '서비스시설', 'hairdresser': '서비스시설', 'laundry': '서비스시설', 'optician': '판매시설',
}
TOURISM_KIND = {'hotel': '숙박시설', 'motel': '숙박시설', 'guest_house': '숙박시설', 'attraction': '관광시설', 'museum': '문화시설', 'gallery': '문화시설'}
LEISURE_KIND = {'park': '공원', 'garden': '공원', 'sports_centre': '체육시설', 'fitness_centre': '체육시설', 'swimming_pool': '체육시설', 'playground': '공원'}
RAILWAY_KIND = {'station': '철도역', 'subway_entrance': '지하철출입구', 'halt': '철도역', 'tram_stop': '철도역'}


def norm_road(s):
    return re.sub(r'\s+', '', str(s or '')).lower()


def parse_address(addr):
    """block.json address에서 도로명·본번·부번을 뽑는다. 못 뽑으면 None."""
    a = TRAIL_RE.sub('', str(addr or '')).strip()
    m = ROAD_RE.search(a)
    if not m:
        return None
    road, num, sub = m.group(1), m.group(2), m.group(3) or ''
    # 도로명 뒤에 남는 숫자(예: '세종대로 99')를 제대로 잡았는지: 매치 끝이 주소 끝 부근이어야 한다
    tail = a[m.end():].strip()
    if tail and not re.fullmatch(r'[()\s0-9가-힣\-]*', tail):
        return None
    return norm_road(road), str(int(num)), (str(int(sub)) if sub else '')


def block_entries(root):
    out = []
    for f in sorted(glob.glob(os.path.join(root, 'b', '*', 'block.json'))):
        code = os.path.basename(os.path.dirname(f))
        d = json.load(open(f, encoding='utf-8'))
        for b in d.get('blocks') or []:
            p = parse_address(b.get('address'))
            c = b.get('coords') or []
            if not p or len(c) != 2:
                continue
            road, num, sub = p
            out.append({'region': code, 'road': road, 'num': num, 'sub': sub,
                        'name': b.get('name') or '', 'kind': b.get('category') or '',
                        'lon': round(float(c[0]), 5), 'lat': round(float(c[1]), 5),
                        'no': int(b.get('no') or 0), 'src': 'b'})
    return out


def osm_kind(t):
    if t.get('railway') in RAILWAY_KIND:
        return RAILWAY_KIND[t['railway']]
    if t.get('amenity') in AMENITY_KIND:
        return AMENITY_KIND[t['amenity']]
    if t.get('shop') in SHOP_KIND:
        return SHOP_KIND[t['shop']]
    if t.get('tourism') in TOURISM_KIND:
        return TOURISM_KIND[t['tourism']]
    if t.get('leisure') in LEISURE_KIND:
        return LEISURE_KIND[t['leisure']]
    bld = t.get('building')
    if bld in BUILDING_KIND:
        return BUILDING_KIND[bld]
    if bld:
        return '건물'
    if t.get('office'):
        return '업무시설'
    if t.get('craft'):
        return '서비스시설'
    if t.get('healthcare'):
        return '의료시설'
    if t.get('historic'):
        return '역사시설'
    return '건물'


def load_osm(files, region_names):
    """시군구별 OSM addr 응답 → (road,num,sub) 단위로 합친 건물 주소 목록."""
    merged = {}
    for f in files:
        code = os.path.basename(f).replace('addr_', '').replace('.json', '')
        want = region_names.get(code)
        if not want:
            continue
        for e in json.load(open(f, encoding='utf-8')).get('elements', []):
            t = e.get('tags') or {}
            street = t.get('addr:street')
            hn = str(t.get('addr:housenumber') or '').strip()
            if not street or not re.fullmatch(r'\d+(?:-\d+)?', hn):
                continue
            d = t.get('addr:district') or t.get('addr:county') or t.get('addr:city') or ''
            if want not in d:
                continue
            c = e.get('center') or {'lon': e.get('lon'), 'lat': e.get('lat')}
            if c.get('lon') is None or c.get('lat') is None:
                continue
            num, sub = hn.split('-', 1) if '-' in hn else (hn, '')
            key = (code, norm_road(street), str(int(num)), (str(int(sub)) if sub else ''))
            m = merged.setdefault(key, {'region': code, 'road': norm_road(street), 'num': key[2], 'sub': key[3],
                                        'names': [], 'kinds': [], 'w_names': [], 'w_kinds': [],
                                        'pts': [], 'is_way': False})
            isway = e.get('type') in ('way', 'relation')
            if isway:
                m['is_way'] = True
                m['pts'] = [(c['lon'], c['lat'])]  # 건물 폴리곤 중심을 우선
            elif not m['pts']:
                m['pts'].append((c['lon'], c['lat']))
            nm = t.get('name') or t.get('name:ko') or ''
            k = osm_kind(t)
            if isway:
                if nm and nm not in m['w_names']:
                    m['w_names'].append(nm)
                if k and k not in m['w_kinds']:
                    m['w_kinds'].append(k)
            else:
                if nm and nm not in m['names'] and not t.get('addr:unit'):
                    m['names'].append(nm)
                if k and k not in m['kinds']:
                    m['kinds'].append(k)
    out = []
    for m in merged.values():
        lon = sum(p[0] for p in m['pts']) / len(m['pts'])
        lat = sum(p[1] for p in m['pts']) / len(m['pts'])
        # 건물(way/relation) 태그의 이름·분류를 우선하고, 없으면 같은 주소의 점(node) 이름을 쓴다
        kinds = m['w_kinds'] + m['kinds']
        kind = kinds[0] if kinds else '건물'
        for k in kinds:
            if k != '건물':
                kind = k
                break
        names = m['w_names'] + m['names']
        name = names[0] if names else ''
        out.append({'region': m['region'], 'road': m['road'], 'num': m['num'], 'sub': m['sub'],
                    'name': name, 'kind': kind, 'lon': round(lon, 5), 'lat': round(lat, 5), 'no': 0, 'src': 'o'})
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--root', default='.', help='korea-3d-map-site 루트')
    ap.add_argument('--osm', nargs='*', default=[], help='OSM addr 응답 json 파일들(표본 시군구)')
    ap.add_argument('--out', default='data/addr_index.json')
    ap.add_argument('--updated', default='2026-12-21')
    a = ap.parse_args()
    regs = json.load(open(os.path.join(a.root, 'data', 'regions.json'), encoding='utf-8'))['regions']
    region_names = {r['code']: r['name'] for r in regs}
    bl = block_entries(a.root)
    om = load_osm(a.osm, region_names)
    have = {(x['region'], x['road'], x['num'], x['sub']) for x in bl}
    rows = list(bl) + [x for x in om if (x['region'], x['road'], x['num'], x['sub']) not in have]
    roads = {}
    for x in rows:
        roads.setdefault(x['road'], []).append([x['region'], x['num'], x['sub'], x['name'], x['kind'],
                                                 x['lon'], x['lat'], x['no'], x['src']])
    def nkey(it):
        return (it[0], int(it[1]), int(it[2]) if it[2] else 0, it[7] != 0)
    for k in roads:
        roads[k].sort(key=nkey)
    idx = {'v': 1, 'updated': a.updated,
           'source': '명소 주소: b/*/block.json 256개 시군구 / 건물 주소: © OpenStreetMap contributors (ODbL 1.0) addr 태그 표본(30230·28245·11350·11545·48850)',
           'fields': ['region', 'num', 'sub', 'name', 'kind', 'lon', 'lat', 'no', 'src'],
           'roads': dict(sorted(roads.items()))}
    outp = os.path.join(a.root, a.out)
    os.makedirs(os.path.dirname(outp), exist_ok=True)
    json.dump(idx, open(outp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    nb = sum(1 for x in rows if x['src'] == 'b')
    no = sum(1 for x in rows if x['src'] == 'o')
    print(f'roads={len(roads)} entries={len(rows)} (block={nb}, osm={no}) size={os.path.getsize(outp)}')


if __name__ == '__main__':
    main()
