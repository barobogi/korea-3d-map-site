# 출처 및 오픈소스 라이선스 고지 (Attribution)

본 프로젝트(대한민국 3D 지도)에서 활용된 데이터, 지형 고도 및 오픈소스 라이브러리의 공식 출처와 라이선스 고지 내역입니다.

---

## 1. 지리 데이터 및 선형
- **데이터**: 도로, 건물 외곽선, 하천, 행정구역 선형 데이터
- **제공처**: [OpenStreetMap](https://www.openstreetmap.org/) contributors
- **라이선스**: [Open Database License (ODbL) v1.0](https://opendatacommons.org/licenses/odbl/1-0/)
- **고지 사항**:
  - 본 서비스의 지도 선형 및 지리 정보는 OpenStreetMap 데이터베이스를 기반으로 가공되었습니다.
  - ODbL 4.4 및 4.5 규정에 따라, 가공된 파생 데이터베이스의 공개 및 출처 표시 의무를 준수합니다.
- **산책로·둔치·운동장·벤치 레이어 (1205_PM_39)**: 하천변 보행로·공원 내부 길·운동장(트랙·코트)·벤치의 위치와 형태는 OpenStreetMap contributors 의 ODbL 1.0 데이터를 가공한 것입니다(highway=footway/path/cycleway, leisure=pitch/track, amenity=bench).
- **주요 도로명·지하철역 이름표 (1205_PM_25)**: Overpass API로 추출한 OSM `highway=motorway|trunk|primary|secondary` 도로명·대표 라벨 좌표·방향과 `railway=station` 지하철역 좌표·노선 표기. 원천 표기: “© OpenStreetMap contributors, ODbL 1.0”. 화면 좌하단 배지·정보 탭·지역 페이지 출처 바에 표기하며, 이름표 데이터는 `b/<지역코드>/road_labels.json.gz`(ODbL)로 배포합니다.
- **검색 색인 — 지하철역·청사·터미널·대학·대형병원 (1206_PM_51)**: `data/poi_osm.json`
  - **데이터**: Overpass API로 2026-12-06 추출한 OSM 지하철역·철도역(`railway=station`, `station=subway|light_rail|monorail`), 시청·구청·군청·도청(`amenity=townhall`·`office=government`), 버스터미널(`amenity=bus_station`), 대학(`amenity=university|college`), 대형병원(`amenity=hospital` 중 응급실 운영 또는 대학병원·의료원 등 대형 종합병원)의 이름·좌표·영문명(`name:en`).
  - **제공처·라이선스**: © OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). 추출 원본과 가공 결과(위 파일)는 같은 라이선스로 제공하며, 시군구 배정에 OSM 행정구역 경계(`admin_level=6·7`)를 사용했습니다. ODbL 4.4·4.5에 따라 출처를 표시하고 파생 데이터베이스를 공개합니다. 검색 별칭 표(`vendor/searchmatch.js`)는 저장명을 다른 호칭으로 이어 주는 자체 목록입니다.


---

## 2. 지형 고도 (Terrain Elevation)
- **데이터**: 지형 3D DEM (Digital Elevation Model) 및 타일 고도
- **출처**: Copernicus DEM GLO-30 (European Space Agency) 및 AWS Terrain Tiles
- **Copernicus DEM 표기(라이선스 제6조 원문)**: © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. 본 서비스 지형은 이 데이터로 가공한 파생물입니다(produced using Copernicus WorldDEM-30).
- **면책**: The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
- **AWS Terrain Tiles**: AWS에서 배포되는 Mapzen Terrain Tiles 데이터셋이며, 조립 원천에 대한 필수 표기는 tilezen/joerd 문서(https://github.com/tilezen/joerd/blob/master/docs/attribution.md)를 따릅니다.
- **AWS Terrain Tiles — 한국 지역에 해당하는 원천의 필수 표기(원문 그대로)**:
  - `Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration`
  - `United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.`
  - 한국 지역 판정 근거: joerd 원천 커버리지 문서상 GMTED2010은 전 지구 육지, SRTM은 고위도 제외 전 지구 육지 30m, ETOPO1은 전 지구 해역이며, 지역 한정 원천(EU-DEM 등)은 유럽 국가 목록만 기재되어 한국을 포함하지 않습니다.
- **고지 사항**: 오픈 데이터셋 기반의 순수 지형 고도 격자 데이터입니다.

---

## 3. 기상 관측 표본 (Weather Snapshot)
- **데이터**: 지역별 기상 코드 및 기온 스냅샷
- **출처**: 기상청 단기예보 오픈데이터포털(data.go.kr) API 표본 스냅샷
- **라이선스**: 공공누리(KOGL) 제1유형 (출처표시 · 상업적 이용 가능)
- **고지 사항**: 본 데이터는 기상청 공공데이터(공공누리 제1유형)를 기반으로 한 정적 관측 스냅샷입니다.

---

## 4. 공공 개방 데이터 및 건물 높이
- **데이터**: 건물 층수 및 높이 정보, 행정구역 코드 및 공공 문화재/지자체 기본 명칭
- **출처**: 국토교통부 건축물대장 표제부 지상층수 기반 추정 및 공공데이터포털(data.go.kr, 오픈API 15134735)
- **라이선스**: 이용허락범위 제한 없음 (공공데이터포털 오픈API 15134735, 확인일 2026-12-04; 출처 표시는 유지)

---

## 5. 오픈소스 소프트웨어 라이브러리
- **라이브러리**: Three.js (3D WebGL Rendering Engine)
- **저작권**: Copyright 2010-2023 Three.js Authors (배포본 `vendor/three.min.js` 머리말 기준)
- **라이선스**: MIT License
- **안내**: Three.js 소프트웨어는 MIT 라이선스에 따라 자유롭게 사용 및 수정, 배포되며 소프트웨어 사용에 따른 보증은 제공되지 않습니다. 라이선스 전문(저작권 표시와 허가 고지)은 [`vendor/three.LICENSE.txt`](vendor/three.LICENSE.txt)에 함께 둡니다.

---


## 5-1. gzip 대체 해제기 (vendor/gzinflate.js)
- **파일**: `vendor/gzinflate.js` — gzip(RFC 1952)·deflate(RFC 1951) 순수 JavaScript 해제기
- **저작권**: Copyright (c) 2026 barobogi / korea-3d-map-site contributors
- **라이선스**: MIT License (외부 라이브러리 코드를 포함하지 않은 자체 구현이며, 저장소에 직접 동봉합니다. 외부 CDN을 사용하지 않습니다.)
- **용도**: `DecompressionStream` 이 없는 브라우저(iOS 16.4 미만 Safari, 구형 Android WebView 등)에서 `b/<코드>/tiles_1000m/*.json.gz` 등 지도 데이터를 열기 위한 대체 해제 (1205_PM_23)
- **MIT License 전문**:

```
MIT License

Copyright (c) 2026 barobogi / korea-3d-map-site contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---
## 교통 표지 데이터 (b/*/transit.json.gz)

- **데이터**: 지하철역 출입구(`railway=subway_entrance`, 출구 번호 `ref`), 지하철역(`railway=station`·`public_transport=station`), 버스정류장(`highway=bus_stop`·`public_transport=platform`) 좌표·이름
- **제공처**: [OpenStreetMap](https://www.openstreetmap.org/) contributors
- **라이선스**: [Open Database License (ODbL) v1.0](https://opendatacommons.org/licenses/odbl/1-0/)
- **수집**: Overpass API에서 2026-12-05 추출, `tools/build_transit.py`로 재현 가능(원자료 캐시는 저장소에 올리지 않음). 좌표는 소수점 6자리, 이름은 OSM `name`·`ref`·`route_ref` 태그를 그대로 씁니다.
- **고지 사항**: 화면(모바일 지도 하단·정보 탭, PC 지역 페이지 출처 바)과 각 데이터 파일의 `src`·`attribution` 필드에 OpenStreetMap contributors (ODbL 1.0)을 표기합니다. 파생 데이터베이스인 `transit.json.gz`는 동일 라이선스(ODbL 1.0)로 공개합니다.


## 6. 자체 3D 모델 및 코드
- **랜드마크 모델·지역 명소 블록**: 공개 자료를 바탕으로 근사 제작한 3D 모델입니다(항목별 근거는 아래 해당 절 참조).
- **기준일자**: 2026년 11월 30일 (정식 오픈 대비 정본)


## 대표 랜드마크 저폴리 모형 (models/*.glb)

자체 절차적 생성(외부 모델·도면 복제 없음). 좌표·외곽·방위는 © OpenStreetMap contributors (ODbL 1.0), 지정정보·규모는 아래 공개 자료를 참고했습니다.

- 경복궁 근정전: 지정정보·규모(정면 5칸·측면 5칸·중층·팔작지붕) (국가유산청 공공저작물(공공누리 제1유형, 출처표시)) https://www.heritage.go.kr/heri/cul/culSelectDetail.do?ccbaAsno=0002230000000&ccbaCpno=1111102230000&pageNo=1_1_1_1&sngl=N; 좌표·발자국 실측(centroid 37.578547,126.976991 / 32.1×23.5m) (OpenStreetMap ODbL 1.0) https://www.openstreetmap.org/way/170199428; 높이 22m(보도) (언론사 저작권(사실 인용)) https://newsteacher.chosun.com/site/data/html_dir/2019/08/18/2019081801885.html
- 광화문: 규모(정면 3칸·측면 2칸·중층·우진각) 및 홍예 제원 (한국학중앙연구원 백과(사실 인용)) https://encykorea.aks.ac.kr/Article/E0002439; 높이 19m(육축 7m+문루 12m) (언론사 저작권(사실 인용)) https://www.mk.co.kr/news/culture/4655960; 문루 실측 23.81×7.33m·높이 18.45m (언론사 저작권(사실 인용)) https://www.hankookilbo.com/news/article/200602270183901910; 육축 너비 46.6m / 문루 23.7m, 전체 20m (언론사 저작권(사실 인용)) https://www.nocutnews.co.kr/news/730963; 좌표·발자국 (OpenStreetMap ODbL 1.0) https://www.openstreetmap.org/way/170199440
- 남산서울타워 (N서울타워): 높이 236.7m·해발 480m·주소 (서울특별시 공식 관광정보(사실 인용)) https://korean.visitseoul.net/attractions/%EB%82%A8%EC%82%B0%EC%84%9C%EC%9A%B8%ED%83%80%EC%9B%8C/KOP000036; 높이 236.7m 교차 확인 (서울특별시 미디어허브(사실 인용)) https://mediahub.seoul.go.kr/archives/1210540
- 롯데월드타워: 높이 555m·123층·연면적 (롯데CM 공식 사업개요(사실 인용)) https://www.lottecm.com/ko/build/lotte-world-tower.html; 층별 용도(117~123F 서울스카이 등) (롯데물산 공식(사실 인용)) https://www.lottepnd.com/ko/tower/lotteWorldTower.do; 좌표·타워 평면 실측 (OpenStreetMap ODbL 1.0) https://www.openstreetmap.org/way/914963586
- 수원 화성 팔달문: 지정정보·규모(정면 5칸·측면 2칸·중층·우진각), 옹성 높이 약 5m(수치는 아래 페이지에서 확인되지 않음) (국가유산청 공공저작물(공공누리 제1유형, 출처표시)) https://digital.khs.go.kr/heri/heriDetail.do?ctptNo=1123104020000&ctptUid=13898859669702200336; 문루 높이 9m·너비 25m (위키백과(사실 인용)) https://ko.wikipedia.org/wiki/%ED%8C%94%EB%8B%AC%EB%AC%B8; 좌표·발자국 (OpenStreetMap ODbL 1.0) https://www.openstreetmap.org/way/1024560873
- 불국사 (대웅전·청운교/백운교): 대웅전 규모(정면 5칸·측면 5칸·다포계 팔작지붕)·보물 제1744호 (불국사 공식 안내(사실 인용)) http://www.bulguksa.or.kr/bbs/content.php?co_id=etc; 보물 지정정보 (국가유산청 공공저작물(공공누리 제1유형, 출처표시)) https://www.heritage.go.kr/heri/cul/culSelectDetail.do?ccbaCpno=1123717440000; 청운교 높이 3.82m·국보 제23호 (경상북도 지정문화재 안내(공공저작물)) https://www.gb.go.kr/Main/open_contents/section/archive/page.do?mnu_uid=5104&cmd=2&id=000010; 폭은 약 5.1m(자료에 따라 5.14m·5.16m), 계단 수는 자료에 따라 33단 또는 34단 (한국민족문화대백과(사실 인용)) https://encykorea.aks.ac.kr/Article/E0024948; 좌표·발자국 (OpenStreetMap ODbL 1.0) https://www.openstreetmap.org/way/244539247
- 경주 첨성대: 높이 9,070mm·지정정보(국보 제31호) (국가유산청 공공저작물(공공누리 제1유형, 출처표시)) https://digital.khs.go.kr/heri/heriDetail.do?ctptNo=1113700310000&ctptUid=13898859665995200028; 높이 9.17m·아랫지름 5.17m·지대석 5.35m(아랫지름·지대석 수치는 아래 페이지에서 확인되지 않음) (경주시 공식 관광자원(사실 인용)) https://www.gyeongju.go.kr/gyeongjuimage/page.do?cmd=2&con_uid=625&mnu_uid=2414; 좌표·발자국 (OpenStreetMap ODbL 1.0) https://www.openstreetmap.org/way/382132601
- 광안대교: 총연장 7,420m·폭 18~25m (한국학중앙연구원 향토문화대전(사실 인용)) https://www.grandculture.net/busan/toc/GC04213714; 전체 7.42km·현수교 구간 900m (부산광역시보(공공저작물)) https://www.busan.go.kr/news/snsbusan01/view?dataNo=40917; 주탑 높이 116m·주경간 500m (위키백과(부산시설공단 제원 인용)) https://en.wikipedia.org/wiki/Gwangan_Bridge; 주탑 2기 좌표(교량 축 실측) (OpenStreetMap ODbL 1.0) https://www.openstreetmap.org/way/382760140
- 해운대 마린시티 (두산위브더제니스 3개동): 80층·300m·주거타워 3개동·위치 (두산건설 공식(사실 인용)) https://www.doosanenc.com/bsns/mastr/haeundaeInfo.do; 3개동 층수·높이·발자국 실측(A 80F/300m, B 75F/284m, C 70F/268m) (OpenStreetMap ODbL 1.0) https://www.openstreetmap.org/way/469893059
- 성산일출봉: 높이 179m·길이 693m·둘레 2,927m·분화구 450×350m·깊이 89m (한국학중앙연구원 백과(사실 인용)) https://encykorea.aks.ac.kr/Article/E0047331; 천연기념물 제420호 지정정보 (국가유산청 공공저작물(공공누리 제1유형, 출처표시)) https://digital.khs.go.kr/heri/heriDetail.do?ctptNo=1363904200000&ctptUid=13898859739727806267; 좌표(정상부) (OpenStreetMap ODbL 1.0) https://www.openstreetmap.org/node/330006952


## 지역 명소 블록 (blocks3d/*)

3AI Labs 제작 팀(피망 4총사)의 자체 저폴리 모형입니다. 실제 건축 도면이 아닌 연출 모형이며 좌표는 각 블록 명세를 따릅니다.

### 랜드마크 2차 9종 (1205_PM_09)

송도 포스코타워, 대구 83타워, 대전 한빛탑, 알펜시아 스키점프대, 이응다리, 진남관, 풍남문, 울산대교, 겨레의 집: 자체 절차적 생성(외부 모델·도면 복제 없음). 좌표·방위는 © OpenStreetMap contributors (ODbL 1.0).

## 교량 데이터 (b/*/bridges_m.json.gz)

© OpenStreetMap contributors (ODbL 1.0). bridge=yes 도로를 상판·교각으로 가공 (1205_PM_15).

## 지면 폴리곤 레이어 (b/*/ground_m.json.gz)

© OpenStreetMap contributors (ODbL 1.0). 토지이용(landuse)·녹지(green)·수면(water)·하천(stream)·모래(sand)·숲(forest) 면과 도로 링(major·road·minor·svc)로 가공한 지면 폴리곤 레이어입니다(256개 지역 전체, 경주시는 1206_PO_08 확장판). 파일 내 `source` 필드에 원천 표기가 들어갑니다.

## 명소 상세 정보·신규 장소 등록 (block.json·data/poi_index.json)

- **명소 이름·주소·설명·분류**: 한국관광공사 공식 관광정보 visitkorea(공공누리(KOGL), 출처 표시), 국가유산포털·시·군·구 공식 사이트 등 공공 기관 자료(공공저작물 또는 사실 인용), 위키백과(CC BY-SA, 보조 출처) — 라이선스: https://creativecommons.org/licenses/by-sa/4.0/deed.ko. 개별 명소의 근거 URL은 신규 장소 등록 자료(1206_PO_31)의 근거 표를 따릅니다.
- **명소 좌표(POI)**: © OpenStreetMap contributors (ODbL 1.0) — 지도에 없던 장소 보강 등록분(1206_PO_29)은 OSM 개체(node/way) 좌표를 그대로 사용합니다.

---

## 7. HLS 재생기 라이브러리 (vendor/hls.light.min.js)
- **라이브러리**: hls.js — HLS(HTTP Live Streaming) 재생기, light 빌드 (`hls.light.min.js`)
- **버전**: 1.7.4 (npm `hls.js@1.7.4`, `dist/hls.light.min.js`)
- **저작권**: Copyright (c) 2017 Dailymotion (http://www.dailymotion.com)
- **라이선스**: Apache License, Version 2.0 (전문: `vendor/hls.LICENSE.txt`, https://www.apache.org/licenses/LICENSE-2.0)
- **동봉 파일 SHA-256**: `482cccb3a224554f64d8c2cf0d335dba4a3819bdb726afbfddfe15de4c277d82` (388,933 bytes)
- **원본 무결성(SRI)**: `sha512-3GlxGdPvT2YHvQYOt+yOzT/DEior/qJVNIylHA77kgeoBTdQQqi70GwefNEUmHQeNGyjC8U62+bruqW/Tpm+tg==` (npm tarball)
- **변경 여부**: 없음(빌드 산출물을 그대로 동봉). 외부 CDN에서 불러오지 않고 이 저장소의 `vendor/`에서만 읽는다.
- **쓰임**: `vendor/cctv_player.js` 가 ITS 교통 CCTV 의 HLS(.m3u8) 영상을 재생할 때 사용한다. Safari 처럼 HLS 를 기본 지원하는 브라우저는 라이브러리 없이 `<video>` 로 재생한다.

## 8. ITS 교통 CCTV 영상·정보 (1205_PM_31)
- **데이터·영상**: 국가교통정보센터(ITS) `cctvInfo` 오픈API — `cctvType=4`(HTTPS HLS)
- **출처**: https://openapi.its.go.kr / https://www.its.go.kr
- **고지**: CCTV 목록과 영상은 ITS 실시간 자료를 중계 서버(`cctv-proxy/`, 배포하지 않음)를 통해 표시합니다. 영상 저작권·이용 조건은 ITS 및 원 관할기관의 정책을 따릅니다.
- **키**: 오픈API 인증키는 서버의 비밀 환경값(`ITS_API_KEY`)으로만 쓰며 저장소·브라우저에 두지 않습니다.

## 9. 테스트용 CCTV 샘플 (cctv/samples/)
- `demo.m3u8`·`seg000.ts`~`seg005.ts`: ffmpeg `testsrc2` 로 만든 자체 생성 시험 영상(H.264, 6초). 실제 도로 영상이 아니며 중계·재생 동작 확인용입니다.
- `cctvInfo.mock.json`: 모의 응답(실제 ITS 자료 아님).
