# 전국 OSM 파일에서 사찰·문화유산·명소를 뽑아 첫 화면 검색 색인(data/poi_osm.json)에 덧붙인다 (인자: 사이트 폴더, pbf)
import importlib.util, json, os, re, sys
import osmium

root, pbf = sys.argv[1], sys.argv[2]
spec = importlib.util.spec_from_file_location('rl', os.path.join(root, 'tools', 'build_road_station_labels.py'))
rl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rl)

HIST = {'castle', 'ruins', 'archaeological_site', 'monument', 'fort', 'city_gate', 'tomb', 'palace', 'yes',
        'building', 'temple', 'pagoda', 'citywalls', 'district', 'house', 'manor', 'fortress'}
SPOT = {'attraction', 'museum', 'theme_park', 'zoo', 'aquarium'}
HANGUL = re.compile('[가-힣]')


def kind(t):
    if t.get('amenity') == 'place_of_worship' and t.get('religion') == 'buddhist':
        return '사찰'
    if t.get('historic') in HIST or t.get('heritage'):
        return '문화유산'
    if t.get('tourism') in SPOT:
        return '명소'
    return None


class H(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.out = []

    def add(self, t, lon, lat, osm):
        k = kind(t)
        if not k:
            return
        name = t.get('name:ko') or t.get('name') or ''
        if len(name) < 2 or len(name) > 30 or not HANGUL.search(name):
            return
        alias = t.get('alt_name:ko') or t.get('alt_name') or ''
        self.out.append((name, k, round(lon, 6), round(lat, 6), alias, osm, t.get('name:en') or '',
                         0 if (t.get('wikidata') or t.get('wikipedia') or t.get('heritage')) else 1))

    def node(self, n):
        if len(n.tags):
            self.add(n.tags, n.location.lon, n.location.lat, 'n%d' % n.id)

    def area(self, a):
        if not kind(a.tags):
            return
        pts = [(p.lon, p.lat) for ring in a.outer_rings() for p in ring]
        if pts:
            lon = (min(p[0] for p in pts) + max(p[0] for p in pts)) / 2
            lat = (min(p[1] for p in pts) + max(p[1] for p in pts)) / 2
            self.add(a.tags, lon, lat, ('w%d' if a.from_way() else 'r%d') % a.orig_id())


h = H()
h.apply_file(pbf, locations=True)
rings = rl.load_sgg()
boxes = {c: rl.rings_bbox(r) for c, r in rings.items() if r}
opened = {c for c, r in rl.load_regions().items() if r.get('status') == 'open'}


def region_of(lon, lat):
    for c, b in boxes.items():
        if c in opened and b[0] <= lon <= b[2] and b[1] <= lat <= b[3] and rl.in_rings(lon, lat, rings[c]):
            return c
    return None


path = os.path.join(root, 'data', 'poi_osm.json')
raw = open(path, encoding='utf-8').read()
doc = json.loads(raw)
curated = json.load(open(os.path.join(root, 'data', 'poi_index.json'), encoding='utf-8'))['items']
norm = lambda s: re.sub(r'\s', '', s)
seen = {(x[0], norm(x[1])) for x in doc['items']} | {(x[0], norm(x[2])) for x in curated}
added = {}
# 위키·문화재 표시가 있는 곳을 먼저, 그다음 사찰을 넣어 같은 이름의 지점이 여러 번 들어가지 않게 한다
for name, k, lon, lat, alias, osm, en, minor in sorted(h.out, key=lambda r: (r[7], r[1] != '사찰', r[0], r[5])):
    c = region_of(lon, lat)
    if not c or (c, norm(name)) in seen:
        continue
    seen.add((c, norm(name)))
    if c == '47170' and name == '하회리':
        alias = '하회마을;안동하회마을'
    doc['items'].append([c, name, k, lon, lat, alias, osm, en])
    added[k] = added.get(k, 0) + 1
doc['counts'].update(added)
open(path, 'w', encoding='utf-8', newline='\n').write(json.dumps(doc, ensure_ascii=False, separators=(',', ':')))
print('추가', added, '전체', len(doc['items']), '크기', len(raw.encode()), '->', os.path.getsize(path))
for q in ('통도사', '부석사', '봉정사', '낙산사', '동화사', '직지사', '내소사', '선운사', '대흥사', '하회마을', '양동마을', '첨성대', '수원화성', '화성행궁', '무령왕릉', '광한루'):
    hit = [(x[0], x[1], x[2]) for x in doc['items'] if q in x[1] or q in x[5]]
    print(q, len(hit), hit[:2])
