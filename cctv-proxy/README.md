# ITS 교통 CCTV 중계 (cctv-proxy) — 1205_PM_31

지도 화면의 **CCTV 레이어**(`vendor/cctv.js`)가 영상 주소를 받아 오는 중계 서버 코드입니다.
**이 저장소에서는 배포하지 않습니다.** 코드·설정·설명만 두고, 운영자가 자기 무료 티어 계정에 올려 씁니다.

## 왜 중계가 필요한가

2026-12-05 실측:

| 항목 | 사실 |
| --- | --- |
| ITS `cctvInfo` 응답 필드 | `coordx`·`coordy`·`cctvname`·`cctvformat`(HLS)·`cctvurl` |
| `cctvType=4` | HTTPS 스트림 |
| `cctvurl` | 호출할 때마다 바뀜(만료되는 주소) |
| API 응답 CORS | 없음 → 브라우저가 직접 못 읽음 |
| 영상 스트림 CORS | 허용 → 재생은 브라우저가 직접 함 |

그래서 **키를 쥔 서버가 목록만 중계**하고, 영상은 브라우저가 `cctvurl` 로 바로 받습니다.
키는 서버의 비밀 환경값(`ITS_API_KEY`)에만 있고 브라우저로 내려가지 않습니다. **키를 사용자에게 요청하지 않습니다.**

## 무엇이 들어 있나

```
cctv-proxy/
  core.js                    공용 로직(검증·ITS 호출·정제·CORS·레이트 리밋) — 플랫폼 무관
  cloudflare/worker.js       Cloudflare Workers 어댑터
  cloudflare/wrangler.toml   배포 설정(비밀값 없음)
  test/proxy.test.mjs        단위 테스트(모의 fetch, 네트워크 불필요)
api/cctv.js                  Vercel Edge Function 어댑터
netlify/functions/cctv.mjs   Netlify Functions v2 어댑터
```

## API

```
GET /cctv?minX=126.96000&maxX=126.99000&minY=37.56000&maxY=37.59000
```

- `minX`/`maxX` 경도, `minY`/`maxY` 위도. 네 값 모두 필수.
- 검증: 숫자 형식, `min < max`, 대한민국 범위(경도 123.5~132.5, 위도 32.5~39.5), 한 변 0.5° 이하.
- 응답(200):

```json
{
  "ok": true,
  "source": "ITS cctvInfo (cctvType=4)",
  "bbox": { "minX": 126.96, "maxX": 126.99, "minY": 37.56, "maxY": 37.59 },
  "count": 2,
  "updatedAt": "2026-12-06T00:00:00.000Z",
  "cameras": [
    { "id": "its-3f2a…", "name": "광화문 사거리", "lon": 126.9769, "lat": 37.5759, "format": "HLS", "url": "https://…/x.m3u8" }
  ]
}
```

- 오류: `400`(bad_bbox·out_of_korea·bbox_too_large), `405`, `429`(+`Retry-After`), `502`·`504`(ITS 오류·무응답), `503`(키 미설정).
- 헤더: `Access-Control-Allow-Origin: *`, `Cache-Control: public, max-age=15, s-maxage=30`, 오류는 `no-store`.
- 내보내는 필드는 `id·name·lon·lat·format·url` 여섯 개뿐입니다(ITS 원문의 나머지 필드는 버립니다).

## 배포 (운영자가 직접)

### Cloudflare Workers (무료 10만 요청/일)

```bash
cd cctv-proxy/cloudflare
npx wrangler deploy
npx wrangler secret put ITS_API_KEY      # 프롬프트에 키를 붙여 넣는다(파일·깃에 남기지 않음)
```

배포 뒤 지도 쪽 설정:

```js
// 어느 페이지에서든 cctv.js 가 읽기 전에 넣으면 된다(예: 공용 머리말 스크립트)
window.K3D_CCTV = { proxy: 'https://k3d-cctv-proxy.<계정>.workers.dev/cctv' };
```

### Vercel (Hobby)

1. 프로젝트 Settings → Environment Variables 에 `ITS_API_KEY` 추가.
2. 저장소 루트의 `api/cctv.js` 가 그대로 `/api/cctv` 로 배포된다.
3. `window.K3D_CCTV = { proxy: 'https://<프로젝트>.vercel.app/api/cctv' }`

### Netlify

1. Site configuration → Environment variables 에 `ITS_API_KEY` 추가.
2. `netlify/functions/cctv.mjs` 가 `/api/cctv` 로 잡힌다(`export const config = { path: '/api/cctv' }`).
3. `window.K3D_CCTV = { proxy: 'https://<사이트>.netlify.app/api/cctv' }`

## 운영 주의

- **키**: 비밀 환경값으로만. 코드·`wrangler.toml`·응답·로그 어디에도 남기지 않는다. 저장소에 커밋하지 않는다.
- **캐시**: 15초. `cctvurl` 이 호출마다 바뀌므로 길게 잡으면 만료 주소가 나간다.
- **레이트 리밋**: 인스턴스 메모리 기준 30회/분/IP. 서버리스는 인스턴스마다 따로 세므로 완전한 방어가 아니다.
  더 조이려면 Cloudflare 는 KV/Durable Object, Vercel 은 Upstash Redis 같은 무료 티어 저장소로 옮긴다.
- **비용**: 위 세 플랫폼 모두 무료 티어로 충분한 규모(지도 1회 열람당 1회, 15초 캐시)다.
- **영상 주소 만료**: 재생 중 오류가 나면 지도(`vendor/cctv.js`)가 그 카메라 주변만 다시 조회해 새 `cctvurl` 로 재시도한다.

## 테스트

```bash
cd cctv-proxy && node --test test/          # 또는 npm test
```

모의 `fetch` 로만 돌며 실제 ITS 를 부르지 않는다. 확인 항목:

1. 정상 응답의 CORS 헤더·화이트리스트 필드·**키 미노출**
2. ITS 호출에 `cctvType=4`·`getType=json`·바운딩 박스·서버 키가 들어가는지
3. 키 미설정 시 503(ITS 호출 없음)
4. 바운딩 박스 누락·역전·대한민국 밖·0.5° 초과 → 400
5. OPTIONS 204 / POST 405
6. ITS 5xx → 502, 연결 실패 → 504(키 미노출)
7. 레이트 리밋 31번째 → 429 + `Retry-After`, 다른 IP 는 통과
8. 이름 제어문자 정리·단일 항목 응답 처리
