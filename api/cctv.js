/* 1205_PM_31 — Vercel Edge Function 진입점 (무료 Hobby 플랜)
 *
 * 저장소에서는 배포하지 않는다. Vercel 에 이 저장소를 연결하면 이 파일이 /api/cctv 로 잡힌다.
 * 실제 처리 코드는 cctv-proxy/vercel/cctv.js (공용 로직은 cctv-proxy/core.js) 에 있다.
 * 키는 Vercel 환경변수 ITS_API_KEY 로만 넣는다(코드·깃에 적지 않음).
 */
export { default, config } from '../cctv-proxy/vercel/cctv.js';
