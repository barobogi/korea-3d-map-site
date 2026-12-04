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
- **고지 사항**: 본 데이터는 12/6 상용 오픈 라이선스 무결점을 준수하며, 기상청 공공데이터를 기반으로 한 정적 관측 스냅샷입니다.

---

## 4. 공공 개방 데이터 및 건물 높이
- **데이터**: 건물 층수 및 높이 정보, 행정구역 코드 및 공공 문화재/지자체 기본 명칭
- **출처**: 국토교통부 건축물대장 표제부 지상층수 기반 추정 및 공공데이터포털(data.go.kr, 오픈API 15134735)
- **라이선스**: 이용허락범위 제한 없음 (공공데이터포털 오픈API 15134735, 확인일 2026-12-04; 출처 표시는 유지)

---

## 5. 오픈소스 소프트웨어 라이브러리
- **라이브러리**: Three.js (3D WebGL Rendering Engine)
- **저작권**: Copyright (c) 2010-2026 Three.js Authors
- **라이선스**: MIT License
- **안내**: Three.js 소프트웨어는 MIT 라이선스에 따라 자유롭게 사용 및 수정, 배포되며 소프트웨어 사용에 따른 보증은 제공되지 않습니다. 공식 라이선스 원문은 Three.js 공식 저장소를 참조합니다.

---

## 6. 자체 3D 모델 및 코드
- **종로구 및 광진구 랜드마크 모델**: 공개 자료를 바탕으로 근사 제작된 3D 블록 모델입니다.
- **기준일자**: 2026년 11월 30일 (정식 오픈 대비 정본)
