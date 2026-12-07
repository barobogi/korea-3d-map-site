#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""첫 화면 대표 명소 이름표 사전 생성기 (1206_PM_71/PM_77).

b/{code}/block.json(현행 이름 데이터)에서 지역별 '첫 화면 대표 명소' 후보를 골라
data/firstview_labels.json 을 만든다. 안티의 12/7 12:00 이름 데이터가 오면

  (1) b/{code}/block.json 을 새 데이터로 바꾸고 이 스크립트를 다시 실행하거나,
  (2) data/firstview_labels.json 의 regions[*].items[*].display / parent 만 교체

하면 코드 수정 없이 이름이 바뀐다. 런타임(mobile/app.html)은 이 JSON 이 없거나
해당 지역 항목이 없으면 block.json 기반 휴리스틱으로 자동 대체한다.

사용: python3 tools/build_firstview_labels.py [--out data/firstview_labels.json]
"""
import json, glob, os, re, math, argparse, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ── 우선순위 분류 ────────────────────────────────────────────────────────────
STATION = re.compile(r'지하철역|철도역|도시철도|환승역|기차역|교통/역|교통/지하철|광역환승')
PUBLIC = re.compile(r'공공|행정|청사|구청|시청|법원|검찰|도서관|학교|대학교|캠퍼스|경기장|체육|'
                    r'수영장|빙상|시장|상권|쇼핑|아울렛|백화점|마트|병원|보건|복지|우체국|'
                    r'터미널|주민센터|의료|법조|컨벤션|공단|물류|항만|산업|주차')
# 이름표로 쓰지 않는 대상(가로 시설·상점·상세 부속물 등)
JUNK = re.compile(r'가로등|아스팔트|오버레이|단면|필로티|쇼윈도|캐노피|복개|허브|가맹점|티켓부스|'
                  r'조명맵|IoT|스마트|횡단보도|육교|지하보도|방음벽|가드레일|맨홀|배수|주차장|'
                  r'버스정류장|안내판|표지|흔적|공사|아파트|도로|유로|카페|놀이터|어린이공원|'
                  r'근린공원|체육공원|펜션|모텔|식당|맛집|노래방|PC방|편의점|삼거리|사거리|입구$|'
                  r'감시카메라|CCTV|보호구역|경로당|마을회관|기지국|송전탑|태양광|공사장|'
                  r'Cafe|Restaurant|Pension|Motel|Hotel')
# 이름표로는 너무 일반적인 지물 — 대표 명소로 쓰지 않는다(다른 후보가 없을 때만 최후순위)
GENERIC = re.compile(r'^(전망대|충혼탑|현충탑|위령탑|기념탑|삼층석탑|오층석탑|석탑|석불좌상|석불|정자|'
                     r'봉수대|이정표|정상석|비각|비|고개|쉼터|공원|광장|마을)$')

FAME = [
    ('국보', 60), ('보물', 45), ('유네스코', 40), ('세계유산', 40), ('사적', 35),
    ('명승', 30), ('천연기념물', 30),
]
FAME_CAT = [
    (re.compile(r'역사|유적|문화유산|사찰|고분|성곽|왕릉|서원|향교|궁|국家유산|국가유산'), 25),
    (re.compile(r'관광|명소|랜드마크|테마파크|전망'), 10),
]
FAME_NAME = re.compile(r'서원|향교|사찰|박물관|미술관|공원|해변|해수욕장|계곡|폭포|전망대|대교|광장|'
                       r'시장|마을|유적|성|릉|탑|문|궁|정|사')

BASE = {1: 100, 2: 40, 3: 15}

# 지역별 최소 보장 개수(대표 명소 슬롯). 기본 3, 경주 5.
LABEL_MIN = {'47130': 5}

# ── 검수 지역 수동 지정(현행 block.json 의 no 기준) ──────────────────────────
# 불국사·경복궁처럼 현장 부속물이 많은 곳은 대표성 있는 단위로 직접 고른다.
# (안티 12/7 이름 데이터 교체 시 이 목록의 display/parent 만 갈아끼우면 된다)
CURATED = {
    '47130': [  # 경주: 대릉원~황룡사~월정교 역사유적지구 (약 1.9km)
        (1, '대릉원 황남대총', 1, ''),
        (20, '대릉원 천마총', 1, '대릉원'),
        (22, '황룡사지', 1, ''),
        (7, '동궁과 월지', 1, ''),
        (26, '월정교', 1, ''),
        (16, '국립경주박물관', 2, ''),
    ],
    '47111': [  # 포항 남구: 구룡포 (약 1.1km)
        (5, '구룡포 주상절리', 1, ''),
        (21, '구룡포 과메기문화관', 2, '구룡포'),
        (22, '구룡포 근대역사관', 2, '구룡포'),
    ],
    '47170': [  # 안동: 원도심 (약 1.3km)
        (15, '임청각', 1, ''),
        (2, '법흥사지 칠층전탑', 1, '법흥사지'),
        (4, '태사묘', 1, ''),
        (28, '안동전통문화콘텐츠박물관', 2, ''),
    ],
    '12150': [  # 순천: 순천만 국가정원 일대 (약 2.2km)
        (8, '순천만국가정원', 1, ''),
        (24, '순천만습지', 1, ''),
        (15, '순천만국가정원 역사관', 2, ''),
        (7, '순천역', 3, ''),
    ],
    '51210': [  # 속초: 동명동~청초호 (약 1.8km)
        (6, '속초아이 (해상케이블카)', 1, ''),
        (30, '갯배선착장', 1, ''),
        (22, '청초정 정자', 2, ''),
    ],
    '50110': [  # 제주시: 원도심 (약 2.4km)
        (4, '제주목관아', 1, ''),
        (8, '제주민속자연사박물관', 2, ''),
        (6, '국립제주박물관', 2, ''),
    ],
    '11110': [  # 종로: 경복궁~창덕궁~종묘 (약 1.6km)
        (6, '경복궁 근정전', 1, '경복궁'),
        (8, '경복궁 광화문', 1, '경복궁'),
        (14, '창덕궁 인정전', 1, '창덕궁'),
        (17, '종묘 정전', 1, '종묘'),
    ],
    '11680': [  # 강남: 삼성동~선릉 (약 1.3km)
        (1, '봉은사', 1, ''),
        (2, '코엑스 아쿠아리움', 2, ''),
        (27, '선정릉', 1, ''),
    ],
    '12790': [  # 해남: 우항리 공룡박물관 일대 (약 0.8km)
        (18, '해남공룡박물관', 1, ''),
        (16, '해남공룡박물관 조각류공룡관', 2, '해남공룡박물관'),
        (12, '해남공룡박물관 익룡·조류관', 2, '해남공룡박물관'),
    ],
    '52210': [  # 김제: 벽골제 (약 2.6km)
        (1, '벽골제', 1, ''),
        (3, '벽골제 농경문화박물관', 2, '벽골제'),
        (19, '아리랑문학마을', 1, ''),
    ],
}


def tier_of(name, cat):
    if STATION.search(cat) or (re.search(r'역$', name.strip()) and len(name.strip()) <= 6):
        return 3
    if PUBLIC.search(cat):
        return 2
    return 1


def score_of(name, cat, tier):
    s = BASE[tier]
    for w, p in FAME:
        if w in name:
            s += p
    for rx, p in FAME_CAT:
        if rx.search(cat):
            s += p
    if FAME_NAME.search(name):
        s += 15
    s += max(0, 12 - len(name))  # 짧고 정돈된 이름 선호
    if GENERIC.match(name):
        s -= 70
    if not re.search(r'[가-힣]', name):
        s -= 25  # 외국어 이름은 대표 명소로 우선하지 않는다
    return s


def km(a, b):
    return math.hypot((a[0] - b[0]) * 88.3, (a[1] - b[1]) * 111.0)


def build_region(code, d):
    center = d.get('center') or [0, 0]
    cands = []
    for b in d.get('blocks', []):
        nm = (b.get('name') or '').strip()
        cat = b.get('category') or ''
        if not nm or not b.get('coords'):
            continue
        if JUNK.search(nm) or len(nm) > 28:
            continue
        t = tier_of(nm, cat)
        cands.append({'no': b.get('no'), 'name': nm, 'cat': cat, 'c': b['coords'],
                      't': t, 's': score_of(nm, cat, t)})
    if not cands:
        return None
    k = LABEL_MIN.get(code, 3)
    cur = CURATED.get(code)
    if cur:
        raw = {b.get('no'): b for b in d.get('blocks', [])}
        items, used = [], set()
        for no, disp, tier, parent in cur:
            b = raw.get(no)
            if not b or not b.get('coords'):
                continue
            items.append({'no': no, 'display': disp, 'tier': tier,
                          'parent': parent, 'c': b['coords']})
            used.add(no)
        if len(items) < k:
            rest = [c for c in cands if c['no'] not in used]
            items += [{'no': c['no'], 'display': c['name'], 'tier': c['t'],
                       'parent': '', 'c': c['c']} for c in
                      sorted(rest, key=lambda x: -x['s'])[:k - len(items)]]
    else:
        anchor = max(cands, key=lambda x: (x['s'], -km(x['c'], center)))
        sel = [anchor]
        pool = [c for c in cands if c is not anchor]
        while len(sel) < k and pool:
            cx = sum(s['c'][0] for s in sel) / len(sel)
            cz = sum(s['c'][1] for s in sel) / len(sel)
            best = None
            for x in pool:
                dd = km(x['c'], (cx, cz))
                if dd > 8:
                    continue
                v = x['s'] - 8 * dd
                if best is None or v > best[0]:
                    best = (v, x)
            if best is None:
                break
            sel.append(best[1])
            pool.remove(best[1])
        if len(sel) < k:  # 반경 8km 안에 모자라면 가장 가까운 것으로 채운다
            rest = sorted(pool, key=lambda x: min(km(x['c'], s['c']) for s in sel))
            sel += rest[:k - len(sel)]
        # 같은 곳을 두 이름으로 뽑지 않는다(예: '공산성'과 '공주 공산성')
        dedup = []
        for x in sel:
            dup = False
            for y in dedup:
                if (x['name'] in y['name'] or y['name'] in x['name']) and km(x['c'], y['c']) < 3:
                    dup = True
                    break
                if km(x['c'], y['c']) < 0.04:
                    dup = True
                    break
            if not dup:
                dedup.append(x)
        sel = dedup
        items = [{'no': x['no'], 'display': x['name'], 'tier': x['t'], 'parent': '', 'c': x['c']}
                 for x in sel]
    # 최소 보장 개수를 못 채우면 남은 후보에서 점수 순으로 채운다(일반 지물 포함)
    if len(items) < k:
        have = {it['no'] for it in items}
        rest = sorted([c for c in cands if c['no'] not in have], key=lambda x: -x['s'])
        for c in rest[:k - len(items)]:
            items.append({'no': c['no'], 'display': c['name'], 'tier': c['t'],
                          'parent': '', 'c': c['c']})
    # 소속 표기: 부모가 지정된 이름표는 '부모 이름'으로 표기(예: '대릉원 천마총')
    out_items = []
    for i, it in enumerate(items):
        disp = it['display']
        if it.get('parent') and it['parent'] not in disp:
            disp = f"{it['parent']} {disp}"
        out_items.append({'no': it['no'], 'display': disp, 'tier': it['tier'],
                          'rank': i + 1, 'parent': it.get('parent', '')})
    return {'name': d.get('name', ''), 'label_min': k, 'items': out_items}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(ROOT, 'data', 'firstview_labels.json'))
    a = ap.parse_args()
    regions = {}
    for f in sorted(glob.glob(os.path.join(ROOT, 'b', '*', 'block.json'))):
        code = os.path.basename(os.path.dirname(f))
        d = json.load(open(f, encoding='utf-8'))
        r = build_region(code, d)
        if r:
            regions[code] = r
    doc = {
        'v': 1,
        'generated': datetime.date.today().isoformat(),
        'source': 'b/{code}/block.json (main@737f59a, 2026-12-06)',
        'swap_points': [
            'regions.{code}.items[].display  — 이름표에 찍히는 문자열(소속 표기 포함)',
            'regions.{code}.items[].parent   — 소속(상위 명소) 이름',
            'regions.{code}.label_min        — 지역별 첫 화면 최소 이름표 수',
        ],
        'limits': {
            'phone_max': 6, 'wide_max': 10, 'station_max': 2,
            'label_min_px': 26, 'gap_x': 6, 'gap_y': 8,
        },
        'category_tier': {'1': '대표 관광지', '2': '공공·문화시설', '3': '역·교통'},
        'regions': regions,
    }
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    with open(a.out, 'w', encoding='utf-8') as fp:
        json.dump(doc, fp, ensure_ascii=False, separators=(',', ':'))
    n = len(regions)
    print(f'wrote {a.out}: {n} regions, {os.path.getsize(a.out)/1024:.0f}KB')
    short = [c for c, r in regions.items() if len(r['items']) < r['label_min']]
    print('regions under label_min:', short[:10], len(short))


if __name__ == '__main__':
    main()
