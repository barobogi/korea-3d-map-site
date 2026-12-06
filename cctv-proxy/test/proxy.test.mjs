/* 1205_PM_31 — 중계 코드 단위 테스트 (외부 네트워크 없이 모의 fetch 로만 돌린다)
 *   node --test cctv-proxy/test/
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  handleCctvRequest, parseBbox, buildItsUrl, normalizeItems, extractItems,
  checkRateLimit, ITS_ENDPOINT, CACHE_SECONDS
} from '../core.js';

const BBOX = 'minX=126.96000&maxX=126.99000&minY=37.56000&maxY=37.59000';
const KEY = 'TESTKEY-do-not-leak';

function req(qs = BBOX, init = {}) {
  return new Request('https://proxy.example/cctv?' + qs, init);
}

function itsPayload() {
  return {
    response: {
      header: { resultCode: '00', resultMsg: 'OK' },
      body: {
        items: {
          item: [
            { coordx: '126.9769', coordy: '37.5759', cctvname: '광화문 사거리', cctvformat: 'HLS', cctvurl: 'https://cctv.its.go.kr/live/1.m3u8', cctvtype: '4' },
            { coordx: '126.9882', coordy: '37.5709', cctvname: '종로2가', cctvformat: 'HLS', cctvurl: 'https://cctv.its.go.kr/live/2.m3u8' },
            { coordx: '126.9775', coordy: '37.5718', cctvname: '정부서울청사', cctvformat: 'HLS', cctvurl: 'http://insecure.example/x.m3u8' },
            { coordx: '999', coordy: '999', cctvname: '좌표오류', cctvformat: 'HLS', cctvurl: 'https://cctv.its.go.kr/live/3.m3u8' },
            { coordx: '126.9800', coordy: '37.5700', cctvname: '주소없음', cctvformat: 'HLS' }
          ]
        }
      }
    }
  };
}

function mockFetch(payload, opts = {}) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url: String(url), init });
    if (opts.throw) throw new Error('boom ' + url);
    return {
      ok: opts.ok !== false,
      status: opts.status || 200,
      json: async () => {
        if (opts.badJson) throw new Error('not json');
        return payload;
      }
    };
  };
  impl.calls = calls;
  return impl;
}

test('정상 응답: CORS 헤더 + 화이트리스트 필드 + 키 미노출', async () => {
  const f = mockFetch(itsPayload());
  const res = await handleCctvRequest(req(), { ITS_API_KEY: KEY }, { fetchImpl: f, now: 1764969600000 });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.match(res.headers.get('cache-control'), new RegExp(`max-age=${CACHE_SECONDS}`));
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');

  const text = await res.text();
  assert.ok(!text.includes(KEY), '본문에 API 키가 없어야 한다');
  const body = JSON.parse(text);
  assert.equal(body.ok, true);
  assert.equal(body.count, 2, 'https 가 아닌 주소·범위 밖 좌표·주소 없는 항목은 버린다');
  for (const c of body.cameras) {
    assert.deepEqual(Object.keys(c).sort(), ['format', 'id', 'lat', 'lon', 'name', 'url']);
  }
  assert.equal(body.cameras[0].name, '광화문 사거리');
  assert.equal(body.cameras[0].format, 'HLS');
  /* 다른 필드(cctvtype 등)와 좌표 원문 문자열은 내보내지 않는다 */
  assert.ok(!text.includes('cctvtype'));
});

test('ITS 호출: cctvType=4 · getType=json · 바운딩 박스 · 키는 서버 환경값에서', async () => {
  const f = mockFetch(itsPayload());
  await handleCctvRequest(req(), { ITS_API_KEY: KEY }, { fetchImpl: f });
  assert.equal(f.calls.length, 1);
  const u = new URL(f.calls[0].url);
  assert.equal(u.origin + u.pathname, ITS_ENDPOINT);
  assert.equal(u.searchParams.get('cctvType'), '4');
  assert.equal(u.searchParams.get('getType'), 'json');
  assert.equal(u.searchParams.get('type'), 'all');
  assert.equal(u.searchParams.get('apiKey'), KEY);
  assert.equal(u.searchParams.get('minX'), '126.96');
  assert.equal(u.searchParams.get('maxX'), '126.99');
  assert.equal(u.searchParams.get('minY'), '37.56');
  assert.equal(u.searchParams.get('maxY'), '37.59');
});

test('키가 없으면 503 · ITS 를 부르지 않는다', async () => {
  const f = mockFetch(itsPayload());
  const res = await handleCctvRequest(req(), {}, { fetchImpl: f });
  assert.equal(res.status, 503);
  assert.equal(f.calls.length, 0);
  const b = await res.json();
  assert.equal(b.error, 'not_configured');
});

test('바운딩 박스 검증: 누락·역전·범위 밖·너무 넓음 → 400', async () => {
  const bad = [
    'minX=126.9&maxX=126.99&minY=37.5',
    'minX=126.99&maxX=126.96&minY=37.56&maxY=37.59',
    'minX=100.0&maxX=100.1&minY=37.56&maxY=37.59',
    'minX=126.0&maxX=127.0&minY=37.0&maxY=38.0',
    'minX=abc&maxX=126.99&minY=37.56&maxY=37.59'
  ];
  const f = mockFetch(itsPayload());
  for (const qs of bad) {
    const res = await handleCctvRequest(req(qs), { ITS_API_KEY: KEY }, { fetchImpl: f });
    assert.equal(res.status, 400, qs);
    assert.ok(['bad_bbox', 'out_of_korea', 'bbox_too_large'].includes((await res.json()).error));
  }
  assert.equal(f.calls.length, 0, '검증에 걸리면 ITS 를 부르지 않는다');
});

test('OPTIONS 프리플라이트 204 · POST 405', async () => {
  const o = await handleCctvRequest(req(BBOX, { method: 'OPTIONS' }), { ITS_API_KEY: KEY }, { fetchImpl: mockFetch(itsPayload()) });
  assert.equal(o.status, 204);
  assert.equal(o.headers.get('access-control-allow-origin'), '*');
  assert.match(o.headers.get('access-control-allow-methods'), /GET/);

  const p = await handleCctvRequest(req(BBOX, { method: 'POST' }), { ITS_API_KEY: KEY }, { fetchImpl: mockFetch(itsPayload()) });
  assert.equal(p.status, 405);
});

test('ITS 오류·비정상 JSON 은 502, 연결 실패는 504 — 키가 새지 않는다', async () => {
  const r500 = await handleCctvRequest(req(), { ITS_API_KEY: KEY }, { fetchImpl: mockFetch(itsPayload(), { ok: false, status: 500 }) });
  assert.equal(r500.status, 502);
  assert.ok(!(await r500.text()).includes(KEY));

  const rj = await handleCctvRequest(req(), { ITS_API_KEY: KEY }, { fetchImpl: mockFetch(null, { badJson: true }) });
  assert.equal(rj.status, 502);

  const rt = await handleCctvRequest(req(), { ITS_API_KEY: KEY }, { fetchImpl: mockFetch(null, { throw: true }) });
  assert.equal(rt.status, 504);
  assert.ok(!(await rt.text()).includes(KEY));
});

test('레이트 리밋: 한도(30회/분)를 넘으면 429 + Retry-After', async () => {
  const f = mockFetch(itsPayload());
  const h = { 'x-forwarded-for': '203.0.113.9' };
  let last;
  for (let i = 0; i < 31; i++) {
    last = await handleCctvRequest(new Request('https://proxy.example/cctv?' + BBOX, { headers: h }), { ITS_API_KEY: KEY }, { fetchImpl: f, now: 1764969600000 + i });
  }
  assert.equal(last.status, 429);
  assert.ok(Number(last.headers.get('retry-after')) > 0);
  /* 다른 IP 는 영향 없음 */
  const other = await handleCctvRequest(new Request('https://proxy.example/cctv?' + BBOX, { headers: { 'x-forwarded-for': '203.0.113.10' } }), { ITS_API_KEY: KEY }, { fetchImpl: f, now: 1764969600100 });
  assert.equal(other.status, 200);
});

test('정제: 제어문자·과도한 이름 길이 정리, 단일 항목 응답도 처리', async () => {
  const items = await normalizeItems([{ coordx: '126.1', coordy: '37.1', cctvname: 'A\u0007B<script>', cctvurl: 'https://x/y.m3u8' }]);
  assert.equal(items.length, 1);
  assert.equal(items[0].name, 'A B<script>');   /* 제어문자는 공백으로 바꾸고 앞뒤는 자른다 */
  assert.ok(items[0].name.length <= 60);

  const single = extractItems({ response: { body: { items: { item: { coordx: '126.1', coordy: '37.1', cctvurl: 'https://x/y.m3u8' } } } } });
  assert.equal(single.length, 1);

  const arr = extractItems({ cameras: [{ lon: 126.1, lat: 37.1, url: 'https://x/y.m3u8' }] });
  assert.equal(arr.length, 1);
});

test('parseBbox 단위 동작', () => {
  const ok = parseBbox(new URLSearchParams(BBOX));
  assert.equal(ok.ok, true);
  assert.equal(ok.bbox.minX, 126.96);
  assert.equal(parseBbox(new URLSearchParams('')).ok, false);
});

test('buildItsUrl 은 키·파라미터를 인코딩해 만든다', () => {
  const u = new URL(buildItsUrl({ minX: 126.96, maxX: 126.99, minY: 37.56, maxY: 37.59 }, 'k e/y'));
  assert.equal(u.searchParams.get('apiKey'), 'k e/y');
  assert.equal(u.searchParams.get('cctvType'), '4');
});

test('checkRateLimit 은 창이 지나면 다시 허용한다', () => {
  const t0 = 1764969600000;
  let r;
  for (let i = 0; i < 31; i++) r = checkRateLimit('unit-x-' + t0, t0 + i);
  assert.equal(r.ok, false);
  const again = checkRateLimit('unit-x-' + t0, t0 + 61000);
  assert.equal(again.ok, true);
});
