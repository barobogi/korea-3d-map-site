/* 1206_PM_73 전국 명소 목록 규칙 (자동 생성 — apply_pm73_rules.py)
 *  R1 역 수 상한 / R2 대표 명소 우선(T1 관광지·문화재·자연 > T2 공공·문화·상권 > T3 역)
 *  기준: 만복 지시 2026-12-06 #7452724653 · #7454656107 ('대표 관광지 > 공공시설 > 역')
 *  같은 등급 안에서는 원래 순서를 그대로 둔다(안티 12/7 12:00 경주 정리 결과 보존).
 *  파라미터는 window.PM73.config 로 바꿀 수 있다.
 */
(function (g) {
  'use strict';
  var CONFIG = {
    "ver": "1206_PM_73-v1",
    "topN": 20,
    "stationTopCap": 2,
    "stationRatio": 0.1,
    "stationMin": 2,
    "mode": "tier",
    "canonicalByPrefix": {
        "관광": "관광/랜드마크",
        "명소": "관광/랜드마크",
        "여가": "관광/랜드마크",
        "테마파크": "관광/랜드마크",
        "초고층": "관광/랜드마크",
        "역사": "역사/문화재",
        "문화유산": "역사/문화재",
        "역사문화유산": "역사/문화재",
        "역사기념물": "역사/문화재",
        "고분군": "역사/문화재",
        "유적": "역사/문화재",
        "고대토성": "역사/문화재",
        "전통": "역사/문화재",
        "전통문화": "역사/문화재",
        "자연": "자연/명소",
        "산": "자연/명소",
        "수변": "자연/명소",
        "등산로": "자연/명소",
        "공원": "공원/휴양",
        "문화공원": "공원/휴양",
        "수상공원": "공원/휴양",
        "수변공원": "공원/휴양",
        "문화": "문화/시설",
        "미술관": "문화/시설",
        "역사박물관": "문화/시설",
        "복합문화공간": "문화/시설",
        "문화예술": "문화/시설",
        "전시컨벤션": "문화/시설",
        "공공": "공공/행정",
        "공공청사": "공공/행정",
        "공공행정청사": "공공/행정",
        "행정": "공공/행정",
        "법조": "공공/행정",
        "의료": "공공/행정",
        "교육": "교육/체육",
        "체육": "교육/체육",
        "체육관": "교육/체육",
        "경기장": "교육/체육",
        "야구장": "교육/체육",
        "수영장": "교육/체육",
        "과학": "교육/체육",
        "청소년": "교육/체육",
        "체험": "교육/체육",
        "글로벌캠퍼스": "교육/체육",
        "국제학교": "교육/체육",
        "상권": "상권/시장",
        "상업": "상권/시장",
        "시장": "상권/시장",
        "전통시장": "상권/시장",
        "도매시장": "상권/시장",
        "거리": "상권/시장",
        "복합쇼핑": "상권/시장",
        "마을": "마을/주거",
        "도시": "마을/주거",
        "교통": "교통/시설",
        "교량": "교통/시설",
        "터널": "교통/시설",
        "항만": "교통/시설",
        "스마트항만": "교통/시설",
        "광역환승": "교통/역",
        "기념": "기타/기념",
        "기념조형": "기타/기념",
        "호텔": "기타/기념",
        "산업": "기타/기념",
        "바이오의약": "기타/기념"
    },
    "exactCanonical": {
        "공원/국립공원": "자연/명소",
        "문화/사찰": "역사/문화재",
        "문화/근대건축": "역사/문화재",
        "문화/한옥마을": "역사/문화재",
        "역사/폐역": "교통/역",
        "교통/역": "교통/역",
        "교통/지하철역": "교통/역",
        "교통/철도역": "교통/역",
        "교통/도시철도": "교통/역",
        "교통/도시철도역": "교통/역",
        "교통/환승역": "교통/역",
        "교통/경전철": "교통/역",
        "광역환승/도시철도": "교통/역",
        "등산로/주거": "자연/명소"
    },
    "tierByCanonical": {
        "관광/랜드마크": 1,
        "역사/문화재": 1,
        "자연/명소": 1,
        "공원/휴양": 2,
        "문화/시설": 2,
        "공공/행정": 2,
        "교육/체육": 2,
        "상권/시장": 2,
        "마을/주거": 2,
        "교통/시설": 2,
        "기타/기념": 2,
        "교통/역": 3
    },
    "stationCats": [
        "교통/역",
        "교통/지하철역",
        "교통/철도역",
        "교통/도시철도",
        "교통/도시철도역",
        "교통/환승역",
        "교통/경전철",
        "광역환승/도시철도",
        "역사/폐역"
    ],
    "stationNameExclude": [
        "역사",
        "지역",
        "영역",
        "구역",
        "무역",
        "번역",
        "수역",
        "해역",
        "전역",
        "면역",
        "예역",
        "광역",
        "묘역",
        "폐역",
        "역전",
        "역곡"
    ]
};
  function catOf(x) { return String((x && (x.cat || x.category)) || ''); }
  function nameOf(x) { return String((x && x.name) || ''); }
  function canonical(c) {
    if (Object.prototype.hasOwnProperty.call(CONFIG.exactCanonical, c)) return CONFIG.exactCanonical[c];
    var head = c.split('/')[0];
    return CONFIG.canonicalByPrefix[head] || '기타/기념';
  }
  function tier(x) { return CONFIG.tierByCanonical[canonical(catOf(x))] || 2; }
  function isStation(x) {
    var c = String(catOf(x)).trim(), n = nameOf(x).trim();
    if (CONFIG.stationCats.indexOf(c) >= 0) return true;
    if (!/역$/.test(n)) return false;
    for (var i = 0; i < CONFIG.stationNameExclude.length; i++) {
      if (n.slice(-CONFIG.stationNameExclude[i].length) === CONFIG.stationNameExclude[i]) return false;
    }
    return true;
  }
  function keyOf(x) { return CONFIG.mode === 'demote' ? (isStation(x) ? 3 : 1) : tier(x); }
  function order(list) {
    var arr = (list || []).slice(), i, out;
    var idx = arr.map(function (x, k) { return { x: x, k: k }; });
    idx.sort(function (a, b) {
      var d = keyOf(a.x) - keyOf(b.x);
      return d !== 0 ? d : a.k - b.k;
    });
    out = idx.map(function (o) { return o.x; });
    var topN = Math.min(CONFIG.topN, out.length);
    var cap = Math.max(CONFIG.stationMin, CONFIG.stationTopCap, Math.round(out.length * CONFIG.stationRatio));
    var win = out.slice(0, topN), stc = win.filter(isStation);
    if (stc.length > cap) {
      var drop = stc.slice(cap), dropSet = [];
      drop.forEach(function (b) { dropSet.push(b); });
      var head = [], tail = [];
      out.forEach(function (b) { (dropSet.indexOf(b) >= 0 ? tail : head).push(b); });
      out = head.concat(tail);
    }
    return out;
  }
  function stations(list) { return (list || []).filter(isStation).length; }
  g.PM73 = {
    ver: CONFIG.ver, config: CONFIG, order: order, tier: tier,
    isStation: isStation, canonical: canonical, stations: stations
  };

  /* PC 지역 페이지(b/{code}/index.html): 목록을 그리는 renderBlockList 를 같은 규칙으로 감싼다.
     목록 번호(.block-no)는 표시 순번으로 다시 매기고, 내부 id·지도 핀은 기존 block.no 를 그대로 쓴다. */
  function renumber() {
    var el = document.getElementById('blockList');
    if (!el) return;
    var items = el.querySelectorAll('.block-item');
    for (var i = 0; i < items.length; i++) {
      var no = items[i].querySelector('.block-no');
      if (no) no.textContent = String(i + 1);
      var al = items[i].getAttribute('aria-label');
      if (al) items[i].setAttribute('aria-label', al.replace(/^\d+번/, (i + 1) + '번'));
    }
  }
  function wrap() {
    if (typeof g.renderBlockList !== 'function' || g.renderBlockList.__pm73) return;
    var orig = g.renderBlockList;
    var wrapped = function (list) {
      if (list == null) return orig.apply(this, arguments);   /* 인자 없이 부르는 페이지는 그대로 둔다 */
      orig(order(list)); renumber();
    };
    wrapped.__pm73 = true;
    g.renderBlockList = wrapped;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wrap);
  else wrap();
})(window);
