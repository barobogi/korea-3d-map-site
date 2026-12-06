/* 1205_PM_31 — Cloudflare Workers 어댑터 (무료 티어)
 *
 * 배포 예 (이 저장소에서는 배포하지 않는다 — 코드만 둔다):
 *   cd cctv-proxy/cloudflare
 *   npx wrangler deploy
 *   npx wrangler secret put ITS_API_KEY     # 키는 비밀값으로만 넣는다(파일·깃에 남기지 않음)
 *
 * 호출: GET https://<worker>.<계정>.workers.dev/cctv?minX=126.96&maxX=126.99&minY=37.56&maxY=37.59
 */
import { handleCctvRequest, jsonResponse } from '../core.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== '/' && url.pathname !== '/cctv') {
      return jsonResponse({ ok: false, error: 'not_found' }, 404);
    }
    return handleCctvRequest(request, env);
  }
};
