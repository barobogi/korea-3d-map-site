/* 1205_PM_31 — ITS 교통 CCTV(cctvInfo) 중계 공용 로직
 *
 * 플랫폼에 붙이지 않는 순수 로직만 둔다(Cloudflare Workers·Vercel Edge·Netlify Functions 가 함께 import).
 *  - 브라우저는 ITS 를 직접 부르지 못한다: ITS 응답에 CORS 헤더가 없고, API 키를 브라우저에 둘 수 없다.
 *  - 그래서 이 중계가 ① 키를 붙여 ITS 를 호출하고 ② 필요한 필드만 정제해 ③ CORS 헤더와 함께 돌려준다.
 *  - 키는 코드·응답 어디에도 남기지 않는다. 오류 메시지에도 넣지 않는다.
 *
 * ITS cctvInfo 실측 사실(2026-12-05):
 *  - 필드: coordx·coordy·cctvname·cctvformat(HLS)·cctvurl, cctvType=4 는 https, cctvurl 은 호출마다 바뀐다.
 *  - cctvType=4(HTTPS 스트림) + getType=json 으로 부른다.
 */
export const ITS_ENDPOINT = 'https://openapi.its.go.kr:9443/cctvInfo';

/* 대한민국 범위 — 이 밖의 요청은 ITS 를 부르지 않는다(중계 서버 오남용 방지) */
export const KOREA_BOUNDS = { minLon: 123.5, maxLon: 132.5, minLat: 32.5, maxLat: 39.5 };
export const MAX_SPAN_DEG = 0.5;      /* 한 번에 0.5°(약 55km) 넘게 요청하지 않는다 */
export const CACHE_SECONDS = 15;
export const RATE_LIMIT = { windowMs: 60000, max: 30 };

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Accept, Content-Type',
  'Access-Control-Max-Age': '600'
};

export function corsHeaders(extra) {
  const h = Object.assign({}, CORS);
  if (extra) for (const k of Object.keys(extra)) h[k] = extra[k];
  return h;
}

export function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders(Object.assign({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': status === 200 ? `public, max-age=${CACHE_SECONDS}, s-maxage=${CACHE_SECONDS * 2}` : 'no-store',
      'X-Content-Type-Options': 'nosniff'
    }, extraHeaders))
  });
}

function errorResponse(code, message, status) {
  return jsonResponse({ ok: false, error: code, message }, status);
}

/* ── 요청 검증 ─────────────────────────────────────────────────────── */
export function parseBbox(searchParams) {
  const names = ['minX', 'maxX', 'minY', 'maxY'];
  const out = {};
  for (const n of names) {
    const raw = searchParams.get(n);
    if (raw === null || raw === '' || !/^-?\d{1,3}(\.\d{1,8})?$/.test(raw.trim())) {
      return { ok: false, error: 'bad_bbox', message: `missing or malformed ${n}` };
    }
    const v = Number(raw);
    if (!Number.isFinite(v)) return { ok: false, error: 'bad_bbox', message: `missing or malformed ${n}` };
    out[n] = v;
  }
  if (!(out.minX < out.maxX) || !(out.minY < out.maxY)) {
    return { ok: false, error: 'bad_bbox', message: 'min must be smaller than max' };
  }
  if (out.minX < KOREA_BOUNDS.minLon || out.maxX > KOREA_BOUNDS.maxLon ||
      out.minY < KOREA_BOUNDS.minLat || out.maxY > KOREA_BOUNDS.maxLat) {
    return { ok: false, error: 'out_of_korea', message: 'bbox outside Korea service area' };
  }
  if (out.maxX - out.minX > MAX_SPAN_DEG || out.maxY - out.minY > MAX_SPAN_DEG) {
    return { ok: false, error: 'bbox_too_large', message: `bbox span must be <= ${MAX_SPAN_DEG} degrees` };
  }
  return { ok: true, bbox: out };
}

export function buildItsUrl(bbox, apiKey) {
  const u = new URL(ITS_ENDPOINT);
  u.searchParams.set('apiKey', apiKey);
  u.searchParams.set('type', 'all');
  u.searchParams.set('cctvType', '4');           /* 4 = HTTPS HLS 스트림 */
  u.searchParams.set('getType', 'json');
  u.searchParams.set('minX', String(bbox.minX));
  u.searchParams.set('maxX', String(bbox.maxX));
  u.searchParams.set('minY', String(bbox.minY));
  u.searchParams.set('maxY', String(bbox.maxY));
  return u.toString();
}

/* ── 응답 정제 ─────────────────────────────────────────────────────── */
function asArray(v) {
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

function cleanText(s, max) {
  return String(s == null ? '' : s)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, max);
}

function toNum(v) {
  const n = Number.parseFloat(v);
  return Number.isFinite(n) ? n : NaN;
}

async function sha1Hex(s) {
  const data = new TextEncoder().encode(s);
  const digest = await crypto.subtle.digest('SHA-1', data);
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 12);
}

/* ITS 응답 모양이 조금씩 달라도(camelCase·대문자·배열/단일 항목) 받아 준다. */
export function extractItems(payload) {
  if (!payload || typeof payload !== 'object') return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.cameras)) return payload.cameras;
  const body = payload.body || (payload.response && payload.response.body) || payload;
  const items = body.items || body.item || (payload.response && payload.response.items);
  if (!items) return [];
  const inner = items.item || items.items || items;
  return asArray(inner);
}

/* 필요한 필드만 남긴다 — ITS 원문에는 다른 필드도 있으나 내보내지 않는다. */
export async function normalizeItems(items) {
  const cameras = [];
  for (const raw of asArray(items)) {
    if (!raw || typeof raw !== 'object') continue;
    const lon = toNum(raw.coordx != null ? raw.coordx : raw.lon);
    const lat = toNum(raw.coordy != null ? raw.coordy : raw.lat);
    const url = cleanText(raw.cctvurl != null ? raw.cctvurl : raw.url, 512);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    if (!/^https:\/\//i.test(url)) continue;                     /* https 스트림만 */
    if (lon < KOREA_BOUNDS.minLon || lon > KOREA_BOUNDS.maxLon) continue;
    if (lat < KOREA_BOUNDS.minLat || lat > KOREA_BOUNDS.maxLat) continue;
    const name = cleanText(raw.cctvname != null ? raw.cctvname : raw.name, 60) || 'CCTV';
    const format = cleanText(raw.cctvformat != null ? raw.cctvformat : raw.format, 12) || 'HLS';
    const id = 'its-' + await sha1Hex(name + '|' + lon.toFixed(5) + '|' + lat.toFixed(5));
    cameras.push({ id, name, lon: Number(lon.toFixed(6)), lat: Number(lat.toFixed(6)), format, url });
  }
  return cameras;
}

/* ── 레이트 리밋(인스턴스 단위 메모리) ───────────────────────────────
   서버리스는 인스턴스마다 따로 세므로 완전한 방어가 아니다. 무료 티어 오남용을 줄이는 용도이며,
   더 엄격히 막으려면 플랫폼의 KV/Durable Object 로 옮기면 된다(README 참고). */
const hits = new Map();
export function checkRateLimit(key, now = Date.now()) {
  const k = key || 'anon';
  const rec = hits.get(k);
  if (!rec || now - rec.start > RATE_LIMIT.windowMs) {
    hits.set(k, { start: now, n: 1 });
    if (hits.size > 5000) hits.clear();
    return { ok: true, remaining: RATE_LIMIT.max - 1 };
  }
  rec.n += 1;
  if (rec.n > RATE_LIMIT.max) return { ok: false, remaining: 0, retryAfter: Math.ceil((rec.start + RATE_LIMIT.windowMs - now) / 1000) };
  return { ok: true, remaining: RATE_LIMIT.max - rec.n };
}

/* ── 실제 요청 처리 ────────────────────────────────────────────────── */
export function clientKey(request) {
  const h = request.headers || {};
  return (h.get && (h.get('cf-connecting-ip') || h.get('x-forwarded-for') || h.get('x-real-ip'))) || 'anon';
}

export async function handleCctvRequest(request, env, deps = {}) {
  const fetchImpl = deps.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
  const now = deps.now || Date.now();
  const method = (request.method || 'GET').toUpperCase();

  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders() });
  if (method !== 'GET') return errorResponse('method_not_allowed', 'GET only', 405);

  const apiKey = env && env.ITS_API_KEY;
  if (!apiKey) return errorResponse('not_configured', 'server has no ITS_API_KEY secret', 503);

  const url = new URL(request.url);
  const parsed = parseBbox(url.searchParams);
  if (!parsed.ok) return errorResponse(parsed.error, parsed.message, 400);

  const rl = checkRateLimit(clientKey(request), now);
  if (!rl.ok) {
    const r = errorResponse('rate_limited', 'too many requests', 429);
    r.headers.set('Retry-After', String(rl.retryAfter || 60));
    return r;
  }

  const upstream = buildItsUrl(parsed.bbox, apiKey);
  const ac = new AbortController();
  const timer = setTimeout(() => { try { ac.abort(); } catch (e) {} }, deps.timeoutMs || 5000);
  let res;
  try {
    res = await fetchImpl(upstream, { signal: ac.signal, headers: { Accept: 'application/json' } });
  } catch (e) {
    clearTimeout(timer);
    /* 원인 문자열에 URL(키 포함)이 섞일 수 있으므로 그대로 내보내지 않는다 */
    return errorResponse('upstream_unreachable', 'ITS did not respond', 504);
  }
  clearTimeout(timer);

  if (!res || !res.ok) return errorResponse('upstream_error', 'ITS returned an error', 502);

  let payload;
  try { payload = await res.json(); }
  catch (e) { return errorResponse('upstream_bad_json', 'ITS returned non-JSON', 502); }

  const cameras = await normalizeItems(extractItems(payload));
  return jsonResponse({
    ok: true,
    source: 'ITS cctvInfo (cctvType=4)',
    bbox: parsed.bbox,
    count: cameras.length,
    updatedAt: new Date(now).toISOString(),
    cameras
  }, 200);
}
