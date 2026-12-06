/* 1205_PM_31 — Netlify Functions(v2) 어댑터 (무료 티어)
 *
 * netlify.toml 이 없어도 netlify/functions 폴더의 v2 함수는 /api/cctv 로 잡힌다(config.path).
 *   Netlify 사이트 → Site configuration → Environment variables 에 ITS_API_KEY 추가
 *
 * 호출: GET https://<사이트>.netlify.app/api/cctv?minX=126.96&maxX=126.99&minY=37.56&maxY=37.59
 */
import { handleCctvRequest } from '../../cctv-proxy/core.js';

export default async (request, context) => {
  const url = new URL(request.url);
  if (url.pathname !== '/api/cctv' && url.pathname !== '/api/cctv/') {
    return new Response(JSON.stringify({ ok: false, error: 'not_found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }
  const key = (typeof Netlify !== 'undefined' && Netlify.env) ? Netlify.env.get('ITS_API_KEY') : undefined;
  return handleCctvRequest(request, { ITS_API_KEY: key });
};

export const config = { path: '/api/cctv' };
