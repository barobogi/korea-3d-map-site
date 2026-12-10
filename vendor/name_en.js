/* 1206_PM_66 이름표 한영 병기 공용 모듈 (바로보기 4팀 협업 · 쿼카)
   - 목적: 지도 이름표(명소·도로·지하철역·지역 카드)에 영문을 함께 보여 주는 토글.
   - 근거: 국립국어원 「국어의 로마자 표기법」(문화체육관광부 고시 제2014-42호) 규칙 기반 음역과
           행정구역 공식 영문 표기(17 시도·256 시군구) 표, 저장소 안 지역·명소 이름(data/regions.json,
           b/<코드>/block.json, b/11110/layers/i18n.json)을 대조해 만든 정적 사전. 외부 API·응답 저장 없음.
   - 저장: 화면 설정 한 가지(localStorage 'hm_label_en_v1')만. 위치·개인정보는 읽지도 쓰지도 않는다.
   - 배포: 이 파일은 순수 정적 자산이며 네트워크 요청을 만들지 않는다. */
(function () {
  'use strict';
  if (window.NameEN) return;

  var KEY = 'hm_label_en_v1';

  /* ── 17 시도 (data/regions.json 의 province 표기와 같은 키) ─────────────── */
  var SIDO = {
    "서울특별시": "Seoul",
    "부산광역시": "Busan",
    "대구광역시": "Daegu",
    "인천광역시": "Incheon",
    "광주광역시": "Gwangju",
    "대전광역시": "Daejeon",
    "울산광역시": "Ulsan",
    "세종특별자치시": "Sejong",
    "경기도": "Gyeonggi-do",
    "강원특별자치도": "Gangwon-do",
    "충청북도": "Chungcheongbuk-do",
    "충청남도": "Chungcheongnam-do",
    "전북특별자치도": "Jeollabuk-do",
    "전라남도": "Jeollanam-do",
    "경상북도": "Gyeongsangbuk-do",
    "경상남도": "Gyeongsangnam-do",
    "제주특별자치도": "Jeju-do",
    "전남광주통합특별시": "Jeonnam-Gwangju Special City"
  };

  /* ── 256 시군구 공식 영문명 (행정구역 코드 → 영문) ───────────────────────── */
  var SGG = {
    "11110": "Jongno-gu", "11140": "Jung-gu", "11170": "Yongsan-gu", "11200": "Seongdong-gu",
    "11215": "Gwangjin-gu", "11230": "Dongdaemun-gu", "11260": "Jungnang-gu", "11290": "Seongbuk-gu",
    "11305": "Gangbuk-gu", "11320": "Dobong-gu", "11350": "Nowon-gu", "11380": "Eunpyeong-gu",
    "11410": "Seodaemun-gu", "11440": "Mapo-gu", "11470": "Yangcheon-gu", "11500": "Gangseo-gu",
    "11530": "Guro-gu", "11545": "Geumcheon-gu", "11560": "Yeongdeungpo-gu", "11590": "Dongjak-gu",
    "11620": "Gwanak-gu", "11650": "Seocho-gu", "11680": "Gangnam-gu", "11710": "Songpa-gu",
    "11740": "Gangdong-gu", "12110": "Mokpo-si", "12130": "Yeosu-si", "12150": "Suncheon-si",
    "12170": "Naju-si", "12190": "Gwangyang-si", "12210": "Dong-gu", "12240": "Seo-gu",
    "12270": "Nam-gu", "12300": "Buk-gu", "12330": "Gwangsan-gu", "12710": "Damyang-gun",
    "12720": "Gokseong-gun", "12730": "Gurye-gun", "12740": "Goheung-gun", "12750": "Boseong-gun",
    "12760": "Hwasun-gun", "12770": "Jangheung-gun", "12780": "Gangjin-gun", "12790": "Haenam-gun",
    "12800": "Yeongam-gun", "12810": "Muan-gun", "12820": "Hampyeong-gun", "12830": "Yeonggwang-gun",
    "12840": "Jangseong-gun", "12850": "Wando-gun", "12860": "Jindo-gun", "12870": "Sinan-gun",
    "26110": "Jung-gu", "26140": "Seo-gu", "26170": "Dong-gu", "26200": "Yeongdo-gu",
    "26230": "Busanjin-gu", "26260": "Dongnae-gu", "26290": "Nam-gu", "26320": "Buk-gu",
    "26350": "Haeundae-gu", "26380": "Saha-gu", "26410": "Geumjeong-gu", "26440": "Gangseo-gu",
    "26470": "Yeonje-gu", "26500": "Suyeong-gu", "26530": "Sasang-gu", "26710": "Gijang-gun",
    "27110": "Jung-gu", "27140": "Dong-gu", "27170": "Seo-gu", "27200": "Nam-gu",
    "27230": "Buk-gu", "27260": "Suseong-gu", "27290": "Dalseo-gu", "27710": "Dalseong-gun",
    "27720": "Gunwi-gun", "28125": "Jemulpo-gu", "28155": "Yeongjong-gu", "28177": "Michuhol-gu",
    "28185": "Yeonsu-gu", "28200": "Namdong-gu", "28237": "Bupyeong-gu", "28245": "Gyeyang-gu",
    "28275": "Seohae-gu", "28290": "Geomdan-gu", "28710": "Ganghwa-gun", "28720": "Ongjin-gun",
    "30110": "Dong-gu", "30140": "Jung-gu", "30170": "Seo-gu", "30200": "Yuseong-gu",
    "30230": "Daedeok-gu", "31110": "Jung-gu", "31140": "Nam-gu", "31170": "Dong-gu",
    "31200": "Buk-gu", "31710": "Ulju-gun", "36110": "Sejong-si", "41111": "Suwon-si Jangan-gu",
    "41113": "Suwon-si Gwonseon-gu", "41115": "Suwon-si Paldal-gu", "41117": "Suwon-si Yeongtong-gu", "41131": "Seongnam-si Sujeong-gu",
    "41133": "Seongnam-si Jungwon-gu", "41135": "Seongnam-si Bundang-gu", "41150": "Uijeongbu-si", "41171": "Anyang-si Manan-gu",
    "41173": "Anyang-si Dongan-gu", "41192": "Bucheon-si Wonmi-gu", "41194": "Bucheon-si Sosa-gu", "41196": "Bucheon-si Ojeong-gu",
    "41210": "Gwangmyeong-si", "41220": "Pyeongtaek-si", "41250": "Dongducheon-si", "41271": "Ansan-si Sangnok-gu",
    "41273": "Ansan-si Danwon-gu", "41281": "Goyang-si Deogyang-gu", "41285": "Goyang-si Ilsandong-gu", "41287": "Goyang-si Ilsanseo-gu",
    "41290": "Gwacheon-si", "41310": "Guri-si", "41360": "Namyangju-si", "41370": "Osan-si",
    "41390": "Siheung-si", "41410": "Gunpo-si", "41430": "Uiwang-si", "41450": "Hanam-si",
    "41461": "Yongin-si Cheoin-gu", "41463": "Yongin-si Giheung-gu", "41465": "Yongin-si Suji-gu", "41480": "Paju-si",
    "41500": "Icheon-si", "41550": "Anseong-si", "41570": "Gimpo-si", "41591": "Hwaseong-si Manse-gu",
    "41593": "Hwaseong-si Hyohaeng-gu", "41595": "Hwaseong-si Byeongjeom-gu", "41597": "Hwaseong-si Dongtan-gu", "41610": "Gwangju-si",
    "41630": "Yangju-si", "41650": "Pocheon-si", "41670": "Yeoju-si", "41800": "Yeoncheon-gun",
    "41820": "Gapyeong-gun", "41830": "Yangpyeong-gun", "43111": "Cheongju-si Sangdang-gu", "43112": "Cheongju-si Seowon-gu",
    "43113": "Cheongju-si Heungdeok-gu", "43114": "Cheongju-si Cheongwon-gu", "43130": "Chungju-si", "43150": "Jecheon-si",
    "43720": "Boeun-gun", "43730": "Okcheon-gun", "43740": "Yeongdong-gun", "43745": "Jeungpyeong-gun",
    "43750": "Jincheon-gun", "43760": "Goesan-gun", "43770": "Eumseong-gun", "43800": "Danyang-gun",
    "44131": "Cheonan-si Dongnam-gu", "44133": "Cheonan-si Seobuk-gu", "44150": "Gongju-si", "44180": "Boryeong-si",
    "44200": "Asan-si", "44210": "Seosan-si", "44230": "Nonsan-si", "44250": "Gyeryong-si",
    "44270": "Dangjin-si", "44710": "Geumsan-gun", "44760": "Buyeo-gun", "44770": "Seocheon-gun",
    "44790": "Cheongyang-gun", "44800": "Hongseong-gun", "44810": "Yesan-gun", "44825": "Taean-gun",
    "47111": "Pohang-si Nam-gu", "47113": "Pohang-si Buk-gu", "47130": "Gyeongju-si", "47150": "Gimcheon-si",
    "47170": "Andong-si", "47190": "Gumi-si", "47210": "Yeongju-si", "47230": "Yeongcheon-si",
    "47250": "Sangju-si", "47280": "Mungyeong-si", "47290": "Gyeongsan-si", "47730": "Uiseong-gun",
    "47750": "Cheongsong-gun", "47760": "Yeongyang-gun", "47770": "Yeongdeok-gun", "47820": "Cheongdo-gun",
    "47830": "Goryeong-gun", "47840": "Seongju-gun", "47850": "Chilgok-gun", "47900": "Yecheon-gun",
    "47920": "Bonghwa-gun", "47930": "Uljin-gun", "47940": "Ulleung-gun", "48121": "Changwon-si Uichang-gu",
    "48123": "Changwon-si Seongsan-gu", "48125": "Changwon-si Masanhappo-gu", "48127": "Changwon-si Masanhoewon-gu", "48129": "Changwon-si Jinhae-gu",
    "48170": "Jinju-si", "48220": "Tongyeong-si", "48240": "Sacheon-si", "48250": "Gimhae-si",
    "48270": "Miryang-si", "48310": "Geoje-si", "48330": "Yangsan-si", "48720": "Uiryeong-gun",
    "48730": "Haman-gun", "48740": "Changnyeong-gun", "48820": "Goseong-gun", "48840": "Namhae-gun",
    "48850": "Hadong-gun", "48860": "Sancheong-gun", "48870": "Hamyang-gun", "48880": "Geochang-gun",
    "48890": "Hapcheon-gun", "50110": "Jeju-si", "50130": "Seogwipo-si", "51110": "Chuncheon-si",
    "51130": "Wonju-si", "51150": "Gangneung-si", "51170": "Donghae-si", "51190": "Taebaek-si",
    "51210": "Sokcho-si", "51230": "Samcheok-si", "51720": "Hongcheon-gun", "51730": "Hoengseong-gun",
    "51750": "Yeongwol-gun", "51760": "Pyeongchang-gun", "51770": "Jeongseon-gun", "51780": "Cheorwon-gun",
    "51790": "Hwacheon-gun", "51800": "Yanggu-gun", "51810": "Inje-gun", "51820": "Goseong-gun",
    "51830": "Yangyang-gun", "52111": "Jeonju-si Wansan-gu", "52113": "Jeonju-si Deokjin-gu", "52130": "Gunsan-si",
    "52140": "Iksan-si", "52180": "Jeongeup-si", "52190": "Namwon-si", "52210": "Gimje-si",
    "52710": "Wanju-gun", "52720": "Jinan-gun", "52730": "Muju-gun", "52740": "Jangsu-gun",
    "52750": "Imsil-gun", "52770": "Sunchang-gun", "52790": "Gochang-gun", "52800": "Buan-gun"
  };

  /* ── 지명 어휘 사전: 완전 일치 우선 ─────────────────────────────────────── */
  var DICT = {
    /* 궁궐·문화유산 */
    '경복궁': 'Gyeongbokgung', '창덕궁': 'Changdeokgung', '창경궁': 'Changgyeonggung',
    '덕수궁': 'Deoksugung', '경희궁': 'Gyeonghuigung', '종묘': 'Jongmyo', '사직단': 'Sajikdan',
    '근정전': 'Geunjeongjeon Hall', '경회루': 'Gyeonghoeru Pavilion', '향원정': 'Hyangwonjeong Pavilion',
    '취향교': 'Chwihyanggyo Bridge', '인정전': 'Injeongjeon Hall', '낙선재': 'Nakseonjae',
    '영녕전': 'Yeongnyeongjeon', '부용정': 'Buyongjeong Pavilion', '주합루': 'Juhamnu Pavilion',
    '광화문': 'Gwanghwamun', '흥인지문': 'Heunginjimun', '숭례문': 'Sungnyemun', '남대문': 'Namdaemun',
    '동대문': 'Dongdaemun', '한양도성': 'Hanyang City Wall', '수성동계곡': 'Suseongdong Valley',
    '기린교': 'Girin Bridge', '치마바위': 'Chima Rock', '범바위': 'Beom Rock', '백악마루': 'Baegakmaru',
    '청와대': 'Cheong Wa Dae', '본관': 'Main Hall', '영빈관': 'Yeongbingwan',
    '백인제가옥': 'Baek Inje House', '박노수가옥': 'Park No-su House', '이상의집': 'Yi Sang House',
    '조계사': 'Jogyesa', '대웅전': 'Daeungjeon Hall', '탑골공원': 'Tapgol Park',
    '원각사지십층석탑': 'Wongaksa Pagoda', '광장시장': 'Gwangjang Market', '통인시장': 'Tongin Market',
    '세운상가': 'Sewoon Plaza', '세종문화회관': 'Sejong Center', '마로니에공원': 'Marronnier Park',
    '아르코예술극장': 'Arko Arts Theater', '낙산공원': 'Naksan Park', '낙산': 'Naksan',
    '인왕산': 'Inwangsan', '북악산': 'Bugaksan', '부아암': 'Buaam', '팔각정': 'Palgakjeong Pavilion',
    '미로골목': 'Maze Alley', '쌈지길': 'Ssamziegil', '피맛골': 'Pimatgol', '서순라길': 'Seosunra-gil',
    '북촌한옥마을': 'Bukchon Hanok Village', '북촌': 'Bukchon', '서촌': 'Seochon', '인사동': 'Insa-dong',
    '익선동': 'Ikseondong', '삼청동': 'Samcheong-dong', '가회동': 'Gahoe-dong', '계동': 'Gyedong',
    '대학로': 'Daehangno', '청계천': 'Cheonggyecheon', '청계광장': 'Cheonggye Plaza',
    '광화문광장': 'Gwanghwamun Square', '종로': 'Jongno', '을지로': 'Euljiro', '세종대로': 'Sejong-daero',
    '한옥': 'Hanok', '한옥마을': 'Hanok Village', '성곽': 'Fortress Wall', '월대': 'Woldae',
    '해태상': 'Haetae Statue', '동상': 'Statue', '충무공이순신동상': 'Admiral Yi Sun-sin Statue',
    '세종대왕동상': 'King Sejong Statue', '자하문로': 'Jahamun-ro', '종로대로': 'Jongno-daero',
    '따릉이': 'Ttareungyi', '광장': 'Plaza', '광화문월대': 'Gwanghwamun Woldae',
    /* 서울·수도권 */
    '남산': 'Namsan', '남산서울타워': 'N Seoul Tower', 'N서울타워': 'N Seoul Tower',
    '한강': 'Hangang', '한강공원': 'Hangang Park', '여의도': 'Yeouido', '잠실': 'Jamsil',
    '롯데월드타워': 'Lotte World Tower', '롯데월드': 'Lotte World', '63빌딩': '63 Building',
    '경의선숲길': 'Gyeongui Line Forest Park', '홍대': 'Hongdae', '신촌': 'Sinchon',
    '이태원': 'Itaewon', '강남': 'Gangnam', '압구정': 'Apgujeong', '성수동': 'Seongsu-dong',
    /* 부산·울산·경남 */
    '해운대': 'Haeundae', '해운대해수욕장': 'Haeundae Beach', '송정': 'Songjeong',
    '송정해수욕장': 'Songjeong Beach', '광안리': 'Gwangalli', '광안대교': 'Gwangan Bridge',
    '달맞이길': 'Dalmaji-gil', '동백섬': 'Dongbaekseom', '동백공원': 'Dongbaek Park',
    '옥녀봉': 'Ongnyeobong', '센텀': 'Centum', '센텀시티': 'Centum City', '벡스코': 'BEXCO',
    '부산시립미술관': 'Busan Museum of Art', '씨라이프': 'SEA LIFE', '아쿠아리움': 'Aquarium',
    '신해운대': 'Sinhaeundae', '재송': 'Jaesong', '반여': 'Banyeo', '석대': 'Seokdae',
    '장산': 'Jangsan', '중동': 'Jung-dong', '영산대': 'Youngsan University',
    '태종대': 'Taejongdae', '감천문화마을': 'Gamcheon Culture Village',
    '흰여울문화마을': 'Huinnyeoul Culture Village', '이기대': 'Igidae', '오륙도': 'Oryukdo',
    '부산항': 'Busan Port', '달맞이': 'Dalmaji', '광안': 'Gwangalli',
    /* 제주 */
    '한라산': 'Hallasan', '한라산국립공원': 'Hallasan National Park',
    '성산일출봉': 'Seongsan Ilchulbong', '만장굴': 'Manjanggul Cave', '김녕': 'Gimnyeong',
    '협재': 'Hyeopjae', '우도': 'Udo', '섭지코지': 'Seopjikoji', '중문': 'Jungmun',
    '주상절리': 'Jusangjeolli Cliff', '사려니숲길': 'Saryeoni Forest Path',
    '제주목관아': 'Jeju Mokgwana', '제주러브랜드': 'Jeju Loveland', '러브랜드': 'Loveland',
    '넥슨컴퓨터박물관': 'Nexon Computer Museum', '메이즈랜드': 'Maze Land',
    '제주민속자연사박물관': 'Jeju Folklore & Natural History Museum',
    '제주해녀박물관': 'Jeju Haenyeo Museum', '제주도립미술관': 'Jeju Museum of Art',
    '국립제주박물관': 'National Jeju Museum', '아르떼뮤지엄': 'ARTE MUSEUM',
    '도깨비도로': 'Dokkaebi Road', '에코랜드': 'Eco Land', '한림공원': 'Hallim Park',
    '평화공원': 'Peace Park', '제주': 'Jeju', '서귀포': 'Seogwipo', '서귀포시': 'Seogwipo-si',
    '제주시': 'Jeju-si', '제주도': 'Jeju Island', '제주국제공항': 'Jeju International Airport',
    /* 강원·충청·전라·경북 */
    '설악산': 'Seoraksan', '설악산국립공원': 'Seoraksan National Park', '오대산': 'Odaesan',
    '태백산': 'Taebaeksan', '소백산': 'Sobaeksan', '월악산': 'Woraksan', '속리산': 'Songnisan',
    '대둔산': 'Daedunsan', '내장산': 'Naejangsan', '지리산': 'Jirisan', '덕유산': 'Deogyusan',
    '무등산': 'Mudeungsan', '가야산': 'Gayasan', '팔공산': 'Palgongsan', '금강산': 'Geumgangsan',
    '경주': 'Gyeongju', '불국사': 'Bulguksa', '석굴암': 'Seokguram', '첨성대': 'Cheomseongdae',
    '대릉원': 'Daereungwon', '동궁과월지': 'Donggung Palace & Wolji Pond', '안압지': 'Anapji Pond',
    '공산성': 'Gongsanseong', '무령왕릉': 'Tomb of King Muryeong', '부소산성': 'Busosanseong',
    '전주한옥마을': 'Jeonju Hanok Village', '전주': 'Jeonju', '경기전': 'Gyeonggijeon',
    '오죽헌': 'Ojukheon', '낙산사': 'Naksansa', '경포대': 'Gyeongpodae', '정동진': 'Jeongdongjin',
    '대관령': 'Daegwallyeong', '알펜시아': 'Alpensia', '용평': 'Yongpyong', '평창': 'Pyeongchang',
    '단양': 'Danyang', '도담삼봉': 'Dodamsambong', '고수동굴': 'Gosu Cave',
    '보은': 'Boeun', '법주사': 'Beopjusa', '속초': 'Sokcho', '강릉': 'Gangneung',
    '동해': 'Donghae', '삼척': 'Samcheok', '울릉도': 'Ulleungdo', '독도': 'Dokdo',
    /* 시설·일반 어휘 */
    '시청': 'City Hall', '구청': 'District Office', '주민센터': 'Community Center',
    '경찰서': 'Police Station', '소방서': 'Fire Station', '우체국': 'Post Office',
    '도서관': 'Library', '학교': 'School', '대학교': 'University', '대학': 'University',
    '병원': 'Hospital', '의원': 'Clinic', '약국': 'Pharmacy', '은행': 'Bank',
    '호텔': 'Hotel', '리조트': 'Resort', '타워': 'Tower', '빌딩': 'Building',
    '역': 'Station', '공항': 'Airport', '터미널': 'Terminal', '항구': 'Port', '항': 'Port',
    '시장': 'Market', '전통시장': 'Traditional Market', '상가': 'Arcade', '쇼핑몰': 'Shopping Mall',
    '공원': 'Park', '수목원': 'Arboretum', '식물원': 'Botanical Garden', '동물원': 'Zoo',
    '놀이공원': 'Theme Park', '테마파크': 'Theme Park', '유원지': 'Amusement Park',
    '해수욕장': 'Beach', '해변': 'Beach', '해안': 'Coast', '계곡': 'Valley', '폭포': 'Waterfall',
    '저수지': 'Reservoir', '호수': 'Lake', '동굴': 'Cave', '봉우리': 'Peak', '능선': 'Ridge',
    '전망대': 'Observatory', '등대': 'Lighthouse', '광장': 'Plaza', '거리': 'Street',
    '마을': 'Village', '골목': 'Alley', '숲': 'Forest', '숲길': 'Forest Path', '정원': 'Garden',
    '성당': 'Cathedral', '교회': 'Church', '사찰': 'Temple', '암자': 'Hermitage',
    '향교': 'Confucian School', '서원': 'Seowon', '종가': 'Head House', '고택': 'Historic House',
    '박물관': 'Museum', '미술관': 'Art Museum', '기념관': 'Memorial Hall', '전시관': 'Exhibition Hall',
    '과학관': 'Science Museum', '체험관': 'Experience Center', '문화관': 'Culture Center',
    '회관': 'Hall', '극장': 'Theater', '시어터': 'Theater', '아트홀': 'Art Hall',
    '갤러리': 'Gallery', '공연장': 'Performance Hall', '스튜디오': 'Studio',
    '경기장': 'Stadium', '야구장': 'Baseball Stadium', '체육관': 'Gymnasium', '운동장': 'Sports Field',
    '수영장': 'Swimming Pool', '테니스장': 'Tennis Court', '축구장': 'Football Field',
    '대교': 'Bridge', '다리': 'Bridge', '교량': 'Bridge', '터널': 'Tunnel', '나들목': 'Interchange',
    '정자': 'Pavilion', '누각': 'Pavilion', '석탑': 'Stone Pagoda', '탑': 'Pagoda',
    '기념비': 'Monument', '성문': 'Gate', '문': 'Gate', '궁': 'Palace', '능': 'Royal Tomb',
    '왕릉': 'Royal Tomb', '묘': 'Tomb', '사당': 'Shrine', '단': 'Altar',
    '센터': 'Center', '연구소': 'Research Institute', '본부': 'Headquarters', '사옥': 'Office Building',
    '아파트': 'Apartment', '주차장': 'Parking Lot', '지하철': 'Subway', '버스': 'Bus',
    '정류장': 'Bus Stop', '출입구': 'Entrance', '광장': 'Plaza', '분수': 'Fountain',
    '전망': 'View', '조망': 'View', '뷰': 'View', '전망대': 'Observatory', '스카이워크': 'Skywalk',
    '도로': 'Road', '입구': 'Entrance', '출구': 'Exit', '주변': 'Area', '일대': 'Area',
    '엽전도시락': 'Yeopjeon Lunchbox', '가맹점': 'Partner Store',
    /* 조합용 접두·수식 어휘 */
    '국립': 'National', '시립': 'Municipal', '도립': 'Provincial', '구립': 'District',
    '공립': 'Public', '사립': 'Private', '한국': 'Korea', '대한': 'Korea', '서울': 'Seoul',
    '부산': 'Busan', '인천': 'Incheon', '대구': 'Daegu', '광주': 'Gwangju', '대전': 'Daejeon',
    '울산': 'Ulsan', '세종': 'Sejong', '경기': 'Gyeonggi', '강원': 'Gangwon', '충북': 'Chungbuk',
    '충남': 'Chungnam', '전북': 'Jeonbuk', '전남': 'Jeonnam', '경북': 'Gyeongbuk',
    '경남': 'Gyeongnam', '평화': 'Peace', '통일': 'Unification', '민속': 'Folklore',
    '자연사': 'Natural History', '자연': 'Nature', '역사': 'History', '문화': 'Culture',
    '예술': 'Art', '과학': 'Science', '전통': 'Traditional', '현대': 'Contemporary',
    '어린이': 'Children\'s', '청소년': 'Youth', '여성': 'Women\'s', '시민': 'Citizen',
    '중앙': 'Central', '동부': 'East', '서부': 'West', '남부': 'South', '북부': 'North',
    '신도시': 'New Town', '구도심': 'Old Town', '해녀': 'Haenyeo', '사진': 'Photography',
    '조각': 'Sculpture', '컴퓨터': 'Computer', '신비': 'Mystery', '테마': 'Theme',
    '월드': 'World', '랜드': 'Land', '파크': 'Park', '팜': 'Farm', '가든': 'Garden',
    '뮤지엄': 'Museum', '아트': 'Art', '메이즈': 'Maze', '미로': 'Maze', '착시': 'Trick Art',
    '스포츠': 'Sports', '웰빙': 'Wellbeing', '힐링': 'Healing', '생태': 'Eco',
    '가로등': 'Streetlight', '야간': 'Night', '조명': 'Lighting', '스마트': 'Smart',
    '옛': 'Old', '흔적': 'Traces', '오버레이': 'Overlay', '골목길': 'Alley',
    '출구': 'Exit', '입구': 'Entrance', '광장시장': 'Gwangjang Market', '먹거리': 'Food',
    '아케이드': 'Arcade', '쇼윈도': 'Shop Window', '귀금속': 'Jewelry', '가구': 'Furniture',
    '정류장': 'Bus Stop', '환승': 'Transfer', '노선': 'Line', '선로': 'Track',
    '산책로': 'Trail', '둘레길': 'Trail', '탐방로': 'Trail', '자전거길': 'Bike Path',
    '수변': 'Waterside', '하천': 'Stream', '개울': 'Stream', '물길': 'Waterway',
    '분수': 'Fountain', '징검다리': 'Stepping Stones', '석교': 'Stone Bridge',
    '성곽길': 'Fortress Trail', '잔디': 'Lawn', '언덕': 'Hill', '마당': 'Yard',
    '본관': 'Main Hall', '별관': 'Annex', '신관': 'New Wing', '구관': 'Old Wing',
    '전시': 'Exhibition', '공연': 'Performance', '체험': 'Experience', '교육': 'Education',
    '기념품': 'Souvenir', '카페': 'Cafe', '식당': 'Restaurant', '전망': 'View',
    '밀집': 'Dense', '대극장': 'Grand Theater', '소극장': 'Small Theater', '티켓부스': 'Ticket Booth',
    '파사드': 'Facade', '나선램프': 'Spiral Ramp', '십층석탑': 'Ten-story Stone Pagoda',
    '석탑': 'Stone Pagoda', '하부': 'Lower', '상부': 'Upper', '필로티': 'Pilotis', '도로': 'Road',
    '돌담길': 'Stone Wall Road', '시점': 'Start Point', '조명맵': 'Lighting Map',
    '아스팔트': 'Asphalt', '전용차로': 'Bus Lane', '중앙버스전용차로': 'Central Bus Lane',
    '간선버스': 'Trunk Bus', '모빌리티': 'Mobility', '허브': 'Hub', '복개구간': 'Covered Section',
    '유로': 'Waterway', '상류': 'Upstream', '합류부': 'Confluence', '역사복원': 'Restored',
    '벽천분수': 'Wall Fountain', '캐노피': 'Canopy', '공중보행데크': 'Elevated Walkway',
    '단면': 'Cross-section', '음각': 'Engraved', '수로': 'Channel', '종합': 'Overview',
    '조망대': 'Observatory', '전망대': 'Observatory', '성곽조망대': 'Fortress Viewpoint',
    '잔디언덕': 'Lawn Hill', '열주': 'Colonnade', '대극장': 'Grand Theater',
    '발굴유구': 'Excavated Remains', '터': 'Site', '의정부지': 'Uijeongbu Site',
    '이상': 'Yi Sang', '박노수': 'Park No-su', '집': 'House', '가옥': 'House',
    '충무공': 'Admiral', '이순신': 'Yi Sun-sin', '세종대왕': 'King Sejong', '동상': 'Statue',
    '진신사리탑': 'Sarira Pagoda', '팔각정': 'Octagonal Pavilion', '돌아와요부산항에': 'Come Back to Busan Port',
    '농산물시장': 'Agricultural Market', '대우건설': 'Daewoo E&C', '거제동': 'Geoje-dong',
    '마린': 'Marine', '솔거': 'Solgeo', '토라': 'Tora', '벡스코': 'BEXCO',
    '수변': 'Waterside', '호수공원': 'Lake Park', '근린공원': 'Neighborhood Park',
    '어린이공원': 'Children\'s Park', '체육공원': 'Sports Park', '문화공원': 'Culture Park',
    '역사공원': 'History Park', '기념공원': 'Memorial Park', '시민공원': 'Citizens\' Park',
    '국립공원': 'National Park', '도립공원': 'Provincial Park', '군립공원': 'County Park',
    '올림픽공원': 'Olympic Park', '월드컵공원': 'World Cup Park', '보라매공원': 'Boramae Park',
    '남산공원': 'Namsan Park', '효창공원': 'Hyochang Park', '서울숲': 'Seoul Forest',
    '반포한강공원': 'Banpo Hangang Park', '여의도한강공원': 'Yeouido Hangang Park',
    '뚝섬한강공원': 'Ttukseom Hangang Park', '잠실한강공원': 'Jamsil Hangang Park'
  };

  /* ── 사전에 없는 이름의 꼬리말: 영문 단어로 붙이거나(-없음) 로마자로 이어 붙인다 ── */
  var SUF = [
    ['국립공원', 'National Park'], ['도립공원', 'Provincial Park'], ['군립공원', 'County Park'],
    ['전통시장', 'Traditional Market'], ['해수욕장', 'Beach'], ['놀이공원', 'Theme Park'],
    ['테마파크', 'Theme Park'], ['야구장', 'Baseball Stadium'], ['체육관', 'Gymnasium'],
    ['수목원', 'Arboretum'], ['식물원', 'Botanical Garden'], ['동물원', 'Zoo'],
    ['아쿠아리움', 'Aquarium'], ['전망대', 'Observatory'], ['등대', 'Lighthouse'],
    ['박물관', 'Museum'], ['미술관', 'Art Museum'], ['기념관', 'Memorial Hall'],
    ['전시관', 'Exhibition Hall'], ['과학관', 'Science Museum'], ['체험관', 'Experience Center'],
    ['도서관', 'Library'], ['대학교', 'University'], ['초등학교', 'Elementary School'],
    ['중학교', 'Middle School'], ['고등학교', 'High School'], ['경찰서', 'Police Station'],
    ['소방서', 'Fire Station'], ['우체국', 'Post Office'], ['주민센터', 'Community Center'],
    ['터미널', 'Terminal'], ['공항', 'Airport'], ['항구', 'Port'], ['공원', 'Park'],
    ['시장', 'Market'], ['상가', 'Arcade'], ['성당', 'Cathedral'], ['교회', 'Church'],
    ['사찰', 'Temple'], ['향교', 'Confucian School'], ['서원', 'Seowon'], ['고택', 'Historic House'],
    ['한옥마을', 'Hanok Village'], ['마을', 'Village'], ['골목', 'Alley'], ['거리', 'Street'],
    ['광장', 'Plaza'], ['계곡', 'Valley'], ['폭포', 'Waterfall'], ['저수지', 'Reservoir'],
    ['호수', 'Lake'], ['동굴', 'Cave'], ['대교', 'Bridge'], ['다리', 'Bridge'],
    ['교량', 'Bridge'], ['터널', 'Tunnel'], ['경기장', 'Stadium'], ['운동장', 'Sports Field'],
    ['회관', 'Hall'], ['극장', 'Theater'], ['아트홀', 'Art Hall'], ['갤러리', 'Gallery'],
    ['센터', 'Center'], ['리조트', 'Resort'], ['호텔', 'Hotel'], ['유원지', 'Amusement Park'],
    ['시청', 'City Hall'], ['구청', 'District Office'], ['병원', 'Hospital'],
    ['전망', 'View'], ['숲길', 'Forest Path'], ['숲', 'Forest'], ['정원', 'Garden'],
    /* 지형·지명 꼬리는 로마자 표기 규칙이 이미 정확히 처리한다(한라산→Hallasan, 경복궁→Gyeongbokgung).
       영문 낱말로 바꾸는 편이 자연스러운 것만 남긴다. */
    ['역', 'Station'], ['항구', 'Port'], ['항', 'Port']
  ].sort(function (a, b) { return b[0].length - a[0].length; });

  /* ── 로마자 표기(개정) 자모 표 ─────────────────────────────────────────── */
  var CHO = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
  var JUNG = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
  var JONG = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
  var JK = { 1: 1, 2: 1, 3: 1, 9: 1, 24: 1 }, JT = { 7: 1, 19: 1, 20: 1, 22: 1, 23: 1, 25: 1, 27: 1 }, JP = { 17: 1, 18: 1, 26: 1 };

  function dec(ch) {
    var c = ch.charCodeAt(0);
    if (c < 0xac00 || c > 0xd7a3) return null;
    var i = c - 0xac00;
    return [Math.floor(i / 588), Math.floor((i % 588) / 28), i % 28];
  }
  function isHangul(ch) { var c = ch.charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3; }
  function hasHangul(s) { return /[\uac00-\ud7a3]/.test(s); }
  function hasLatin(s) { return /[A-Za-z]/.test(s); }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  /* 한글 낱말 → 로마자 (연음·비음화·유음화 근사 규칙) */
  function roman(word) {
    var out = '', syl = [], i, ch;
    for (i = 0; i < word.length; i++) { ch = word.charAt(i); syl.push(dec(ch) || ch); }
    for (i = 0; i < syl.length; i++) {
      var d = syl[i];
      if (typeof d === 'string') { out += d; continue; }
      var cho = d[0], jung = d[1], jong = d[2], ons = CHO[cho];
      if (i > 0 && typeof syl[i - 1] !== 'string') {
        var pj = syl[i - 1][2];
        if (pj && (cho === 2 || cho === 6)) {
          if (JK[pj]) ons = 'ng';
          else if (JT[pj]) ons = 'n';
          else if (JP[pj]) ons = 'm';
          if (ons !== CHO[cho] && out.slice(-1) === JONG[pj]) out = out.slice(0, -1);
        } else if (pj && cho === 5) {
          if (JK[pj]) { ons = 'ngn'; if (out.slice(-1) === 'k') out = out.slice(0, -1); }
          else if (JT[pj]) { ons = 'nn'; if (out.slice(-1) === 't') out = out.slice(0, -1); }
          else if (JP[pj]) { ons = 'mn'; if (out.slice(-1) === 'p') out = out.slice(0, -1); }
          else if (pj === 4) { ons = 'll'; if (out.slice(-1) === 'n') out = out.slice(0, -1); }
          else if (pj === 8 || pj === 15) { ons = 'll'; if (out.slice(-1) === 'l') out = out.slice(0, -1); }
          else if (pj === 6) { ons = 'nn'; if (out.slice(-1) === 'n') out = out.slice(0, -1); }
        } else if (pj && pj === 8 && (cho === 0 || cho === 1 || cho === 3 || cho === 7 || cho === 10 || cho === 11 || cho === 12 || cho === 13 || cho === 14 || cho === 16 || cho === 17 || cho === 20 || cho === 21 || cho === 22)) {
          ons = 'l' + CHO[cho];
        }
      }
      out += ons + JUNG[jung] + (jong ? JONG[jong] : '');
    }
    return out;
  }

  /* 한글 덩어리 → 영문 (사전 → 꼬리말 → 로마자) */
  function compose(s, depth) {
    if (!s) return '';
    if (DICT[s]) return DICT[s];
    if (s.length > 1 && s.charAt(s.length - 1) === '의') return compose(s.slice(0, -1), depth);
    if (/\s/.test(s)) return s.split(/\s+/).filter(function (x) { return x; }).map(function (x) { return compose(x, depth); }).join(' ');
    if (depth > 3) return cap(roman(s));
    var i;
    for (i = 0; i < SUF.length; i++) {
      var k = SUF[i][0];
      if (s.length > k.length && s.slice(-k.length) === k) {
        var base = s.slice(0, -k.length);
        if (!hasHangul(base)) return base + ' ' + SUF[i][1];
        var b = compose(base, depth + 1);
        var v = SUF[i][1];
        if (/^[a-z]/.test(v)) return b + v;          /* 로마자 이어 붙이기 */
        return b + ' ' + v;
      }
    }
    /* 사전 낱말 여러 개로 이루어진 이름: 긴 낱말부터 끊어 읽는다 */
    var out = [], buf = '';
    var j = 0;
    while (j < s.length) {
      var hit = null, L;
      for (L = Math.min(6, s.length - j); L >= 1; L--) {
        var ch = s.substr(j, L);
        if (DICT[ch]) { hit = ch; break; }
      }
      if (hit) {
        if (buf) { out.push(cap(roman(buf))); buf = ''; }
        out.push(DICT[hit]); j += hit.length;
      } else { buf += s.charAt(j); j++; }
    }
    if (buf) out.push(cap(roman(buf)));
    return out.join(' ').trim();
  }

  /* 영문이 섞인 이름: 라틴 구간은 그대로, 한글 구간은 compose */
  function mixed(s) {
    var re = /([\uac00-\ud7a3]+)|([A-Za-z][A-Za-z0-9'&\-\.]*)|(\d+)|([^A-Za-z0-9\uac00-\ud7a3]+)/g, m, out = [];
    while ((m = re.exec(s))) {
      if (m[1]) out.push(compose(m[1], 0));
      else if (m[2]) out.push(m[2]);
      else if (m[3]) out.push(m[3]);
      else if (/[&]/.test(m[4])) out.push('&');
    }
    return out.join(' ').replace(/\s+/g, ' ').trim();
  }

  /* 이름 한 조각 → 영문. 괄호 설명(국보·보물·사적 등)은 뒤에 붙인다. */
  var PAREN = { '국보': 'National Treasure', '보물': 'Treasure', '사적': 'Historic Site',
    '명승': 'Scenic Site', '천연기념물': 'Natural Monument', '민속문화재': 'Folk Heritage',
    '유네스코세계유산': 'UNESCO World Heritage', '세계유산': 'World Heritage',
    '정문': 'Main Gate', '후문': 'Rear Gate', '구간': 'Section', '일대': 'Area' };

  function tokenEN(tok) {
    var t = tok.trim().replace(/^[·,\-&]+|[·,\-&]+$/g, '').replace(/([0-9]+)호선/g, 'Line $1');
    if (t.length > 1 && t.charAt(t.length - 1) === '의') t = t.slice(0, -1);
    if (!t) return '';
    if (DICT[t]) return DICT[t];
    if (hasLatin(t) && !hasHangul(t)) return t;
    if (hasLatin(t)) return mixed(t);
    return compose(t, 0);
  }

  var DROP = { '의': 1, '및': 1, '앞': 1, '옆': 1, '안': 1, '일대': 1, '인근': 1, '부근': 1, '내': 1, '외': 1, '일원': 1 };
  function phraseEN(s) {
    if (!s) return '';
    var tags = [], main = s.replace(/[0-9]+번지/g, ' ').replace(/[\(\（]([^\)\）]*)[\)\）]/g, function (m, p) { tags.push(p); return ' '; });
    main = main.replace(/([0-9][0-9,.]*)\s*(개|곳|동|명|대|층|호|번)/g, '$1')
      .replace(/([0-9]+)\s*차선/g, '$1-lane');
    var parts = main.split(/\s*[·&\/,;]\s*|\s+및\s+/).map(function (x) { return x.trim(); })
      .filter(function (x) { return x && !DROP[x]; });
    var out = parts.map(tokenEN).filter(function (x) { return x; });
    tags.forEach(function (tg) {
      String(tg).split(/[\/·,]/).forEach(function (one) {
        var k = one.replace(/\s|의|및|제\d+호|제\d+급|구간|일대|앞|입구|지하|[0-9]+m|튜브/g, '');
        if (!k) return;
        var v = PAREN[k] || (hasHangul(k) ? compose(k, 0) : '');
        if (v) out.push(v);
      });
    });
    return out.join(' ');
  }

  function dedupe(s) {
    var w = s.split(' '), out = [];
    for (var i = 0; i < w.length; i++) {
      if (i && w[i] && w[i].toLowerCase() === w[i - 1].toLowerCase()) continue;
      out.push(w[i]);
    }
    return out.join(' ');
  }

  function titleCase(s) {
    return s.split(/\s+/).map(function (w) {
      if (!w) return w;
      if (/^(of|the|and|in|at|on|for|to)$/i.test(w)) return w.toLowerCase();
      return w.charAt(0).toUpperCase() + w.slice(1);
    }).join(' ');
  }

  var CACHE = {};

  /* 일반 이름 → 영문 (없으면 '') */
  function label(ko) {
    if (!ko) return '';
    if (CACHE[ko] != null) return CACHE[ko];
    var out = phraseEN(String(ko));
    out = titleCase(dedupe(out.replace(/\s+/g, ' ').trim()));
    CACHE[ko] = out;
    return out;
  }

  /* 도로명 → 영문 (…대로 → -daero, …로 → -ro, …길 → -gil) */
  var ROAD = { '종로': 'Jongno', '을지로': 'Euljiro', '퇴계로': 'Toegye-ro', '충무로': 'Chungmu-ro',
    '남대문로': 'Namdaemun-ro', '동대문로': 'Dongdaemun-ro', '세종대로': 'Sejong-daero',
    '율곡로': 'Yulgok-ro', '사직로': 'Sajik-ro', '창경궁로': 'Changgyeonggung-ro',
    '삼청로': 'Samcheong-ro', '북촌로': 'Bukchon-ro', '자하문로': 'Jahamun-ro',
    '종로대로': 'Jongno-daero', '한강대로': 'Hangang-daero', '강남대로': 'Gangnam-daero' };
  function road(name) {
    if (!name) return '';
    if (ROAD[name]) return ROAD[name];
    var m;
    if (/[A-Za-z]/.test(name) && !hasHangul(name)) return name;
    m = /^(.+?)(대로|로|길|거리|교|다리)$/.exec(name);
    if (m) {
      var stem = compose(m[1], 0), tail = m[2];
      if (tail === '대로') return stem + '-daero';
      if (tail === '로') return stem + '-ro';
      if (tail === '길') return stem + '-gil';
      if (tail === '거리') return stem + ' Street';
      if (tail === '교' || tail === '다리') return stem + ' Bridge';
    }
    return label(name);
  }
  function exit(name) {
    var m = /^(.*?)\s*(\d+)\s*번\s*출구$/.exec(String(name || ''));
    if (!m) return '';
    return station(m[1]) + ' Exit ' + m[2];
  }
  function station(name) {
    if (!name) return '';
    if (/역$/.test(name)) return road(name.replace(/역$/, '')) + ' Station';
    return label(name);
  }

  /* 화면 폭에 맞춘 영문 줄임 (낱말 경계) */
  function trim(s, max) {
    max = max || 30;
    if (!s || s.length <= max) return s || '';
    var w = s.split(' '), out = '';
    for (var i = 0; i < w.length; i++) {
      var n = out ? out + ' ' + w[i] : w[i];
      if (n.length > max && out) break;
      out = n;
    }
    return out.replace(/[\s,\-·&]+$/, '') + '…';
  }

  /* ── 켜기/끄기 상태 ───────────────────────────────────────────────────── */
  var on = false;
  try {
    var saved = localStorage.getItem(KEY);
    if (saved === '1') on = true;
    else if (saved === '0') on = false;
  } catch (e) {}
  try {
    var q = new URLSearchParams(location.search).get('en');
    if (q === '1' || q === 'on') on = true;
    else if (q === '0' || q === 'off') on = false;
  } catch (e) {}

  var listeners = [];
  function emit() {
    try { window.dispatchEvent(new CustomEvent('nameen-change', { detail: { on: on } })); } catch (e) {}
    listeners.forEach(function (f) { try { f(on); } catch (e) {} });
  }
  function set(v) {
    v = !!v;
    if (v === on) return on;
    on = v;
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {}
    emit();
    return on;
  }
  function toggle() { return set(!on); }

  window.NameEN = {
    on: function () { return on; },
    set: set,
    toggle: toggle,
    onChange: function (f) { if (typeof f === 'function') listeners.push(f); },
    /* 데이터 */
    sido: function (province) {
      if (!province) return '';
      if (SIDO[province]) return SIDO[province];
      var base = String(province).replace(/(특별자치시|특별자치도|광역시|특별시|도|시)$/, '');
      return SIDO[base] || label(base);
    },
    region: function (code) { return SGG[String(code)] || ''; },
    regionEn: function (code, koName) { return SGG[String(code)] || (koName ? label(koName) : ''); },
    label: label,
    road: road,
    station: station,
    exit: exit,
    trim: trim,
    roman: function (w) { return cap(roman(String(w))); },
    /* 진단용 */
    stats: function () {
      var k = Object.keys(SGG).length;
      return { districts: k, provinces: Object.keys(SIDO).length, words: Object.keys(DICT).length, on: on };
    }
  };
})();
