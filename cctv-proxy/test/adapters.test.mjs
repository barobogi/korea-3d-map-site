/* 1205_PM_31 — 플랫폼 어댑터 라우팅 스모크 테스트
 * Cloudflare Workers / Vercel Edge 어댑터가 공용 core 를 제대로 부르는지만 확인한다(모의 fetch).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../cloudflare/worker.js';
import vercelHandler from '../vercel/cctv.js';

const BBOX = 'minX=126.96000&maxX=126.99000&minY=37.56000&maxY=37.59000';
const PAYLOAD = {
  response: { body: { items: { item: [
    { coordx: '126.9769', coordy: '37.5759', cctvname: '광화문', cctvformat: 'HLS', cctvurl: 'https://cctv.its.go.kr/live/1.m3u8' }
  ] } } }
};

function stubFetch() {
  const orig = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return { ok: true, status: 200, json: async () => PAYLOAD };
  };
  return { calls, restore() { globalThis.fetch = orig; } };
}

test('Cloudflare Worker: /cctv 라우팅 · core 호출 · CORS', async () => {
  const s = stubFetch();
  try {
    const res = await worker.fetch(new Request('https://k3d-cctv-proxy.example.workers.dev/cctv?' + BBOX), { ITS_API_KEY: 'CFKEY' });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    const body = await res.json();
    assert.equal(body.count, 1);
    assert.equal(s.calls.length, 1);
    assert.match(s.calls[0], /cctvType=4/);
    assert.match(s.calls[0], /apiKey=CFKEY/);

    const nf = await worker.fetch(new Request('https://k3d-cctv-proxy.example.workers.dev/other'), { ITS_API_KEY: 'CFKEY' });
    assert.equal(nf.status, 404);
  } finally { s.restore(); }
});

test('Vercel Edge: /api/cctv 라우팅 · core 호출', async () => {
  const s = stubFetch();
  const had = Object.prototype.hasOwnProperty.call(process.env, 'ITS_API_KEY');
  const prev = process.env.ITS_API_KEY;
  process.env.ITS_API_KEY = 'VKEY';
  try {
    const res = await vercelHandler(new Request('https://k3d.example.vercel.app/api/cctv?' + BBOX));
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.match(s.calls[0], /apiKey=VKEY/);

    const nf = await vercelHandler(new Request('https://k3d.example.vercel.app/api/other'));
    assert.equal(nf.status, 404);
  } finally {
    if (had) process.env.ITS_API_KEY = prev; else delete process.env.ITS_API_KEY;
    s.restore();
  }
});
