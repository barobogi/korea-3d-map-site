/* 1205_PM_31 — Vercel Edge Function 본체 (무료 Hobby 플랜)
 * 저장소 루트의 api/cctv.js 가 이 파일을 그대로 다시 내보낸다(Vercel 은 api/ 아래 경로를 함수로 잡는다).
 *   Vercel 프로젝트 → Settings → Environment Variables 에 ITS_API_KEY 추가(Production/Preview)
 *   저장소를 연결하면 /api/cctv 로 배포된다.
 *
 * 호출: GET https://<프로젝트>.vercel.app/api/cctv?minX=126.96&maxX=126.99&minY=37.56&maxY=37.59
 */
import { handleCctvRequest } from '../core.js';

export const config = { runtime: 'edge' };

export default function handler(request) {
  const url = new URL(request.url);
  if (url.pathname !== '/api/cctv' && url.pathname !== '/api/cctv/') {
    return new Response(JSON.stringify({ ok: false, error: 'not_found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }
  return handleCctvRequest(request, { ITS_API_KEY: process.env.ITS_API_KEY });
}
