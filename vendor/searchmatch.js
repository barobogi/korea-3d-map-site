/* 1206_PM_51 보완: 검색 이름 매칭 공용 규칙 (PC index.html · 모바일 mobile/app.html 공용)
   1) 공백·문장부호를 지우고 비교한다.          ("남산 타워" = "남산타워", "N 서울타워" = "n서울타워")
   2) 검색어가 저장명을 포함해도 찾는다.        ("서울시청역" ⊇ "서울시청")
      영문 이름은 남는 말이 Station·Terminal·University·Hospital·Exit 일 때만 (오탐 방지)
   3) 대표 별칭·영문 별칭으로 이어 찾는다.      ("남산타워" = "N서울타워", "Seoul City Hall" = "서울시청")
   의존성 없음. window.POI_MATCH 로 노출한다.
   점수: 0 이름 완전일치 · 1 이름이 검색어로 시작 · 2 이름 안에 검색어 · 3·4 검색어가 이름 포함 · 5 별칭 · 9 불일치 */
(function(g){
'use strict';
var STRIP=/[\s\u00a0\u3000\u00b7\u2022\u2027·・.,;:!?"'`^~()\[\]{}<>\/\\|+*=_&%@#$%\-–—]+/g;
var SUF={station:1,stn:1,stationexit:1,terminal:1,univ:1,university:1,hospital:1,exit:1};
var ASCII=/^[a-z0-9 .&'-]+$/;
/* 대표 별칭 표: 왼쪽(검색어)이 나오면 오른쪽(색인에 저장된 이름)으로도 찾는다. */
var ALIAS=[
  ["남산타워", "N서울타워"],
  ["남산서울타워", "N서울타워"],
  ["서울타워", "N서울타워"],
  ["엔서울타워", "N서울타워"],
  ["남산타워전망대", "N서울타워"],
  ["남대문", "숭례문"],
  ["동대문", "흥인지문"],
  ["서울스카이", "롯데월드타워"],
  ["63빌딩", "63스퀘어"],
  ["인천국제공항", "인천공항"],
  ["인천공항터미널", "인천공항"],
  ["경복궁야간개장", "경복궁"],
  ["nseoultower", "N서울타워"],
  ["namsantower", "N서울타워"],
  ["namsan tower", "N서울타워"],
  ["seoultower", "N서울타워"],
  ["ntower", "N서울타워"],
  ["seoulcityhall", "서울특별시청"],
  ["gangnamstation", "강남역"],
  ["seoulstation", "서울역"],
  ["busanstation", "부산역"],
  ["lotteworldtower", "롯데월드타워"],
  ["lotteworld", "롯데월드"],
  ["coex", "코엑스"],
  ["ddp", "동대문디자인플라자"],
  ["dongdaemundesignplaza", "동대문디자인플라자"],
  ["gyeongbokgung", "경복궁"],
  ["gyeongbokgungpalace", "경복궁"],
  ["changdeokgung", "창덕궁"],
  ["deoksugung", "덕수궁"],
  ["jongmyo", "종묘"],
  ["gwanghwamun", "광화문"],
  ["cheonggyecheon", "청계천"],
  ["myeongdong", "명동"],
  ["insadong", "인사동"],
  ["bukchon", "북촌"],
  ["bukchonhanokvillage", "북촌"],
  ["hongdae", "홍대"],
  ["itaewon", "이태원"],
  ["yeouido", "여의도"],
  ["hangang", "한강"],
  ["hanriver", "한강"],
  ["seoulforest", "서울숲"],
  ["olympicpark", "올림픽공원"],
  ["gwangjangmarket", "광장시장"],
  ["noryangjin", "노량진"],
  ["daehakro", "대학로"],
  ["sinchon", "신촌"],
  ["haeundae", "해운대"],
  ["gwangalli", "광안리"],
  ["gamcheon", "감천문화마을"],
  ["gamcheonculturevillage", "감천문화마을"],
  ["hallasan", "한라산"],
  ["seongsanilchulbong", "성산일출봉"],
  ["bulguksa", "불국사"],
  ["seokguram", "석굴암"],
  ["seoraksan", "설악산"],
  ["namisum", "남이섬"],
  ["namiseom", "남이섬"],
  ["everland", "에버랜드"],
  ["incheonairport", "인천공항"],
  ["gimpoairport", "김포공항"],
  ["koreanair", "대한항공"],
  ["seoulcityhallstation", "시청역"],
  ["cityhallstation", "시청역"],
  ["jongno3ga", "종로3가"],
  ["jonggak", "종각"],
  ["gwanghwamunstation", "광화문역"],
  ["yeouidostation", "여의도역"],
  ["sinsa", "신사"],
  ["apgujeong", "압구정"],
  ["sangam", "상암"],
  ["digitalmediacity", "디지털미디어시티"],
  ["nationalmuseum", "국립중앙박물관"],
  ["nationalmuseumofkorea", "국립중앙박물관"],
  ["gwanghwamunsquare", "광화문광장"],
  ["sejongcenter", "세종문화회관"],
  ["kbs", "KBS"],
  ["sbs", "SBS"],
  ["skypark", "하늘공원"],
  ["haneulgongwon", "하늘공원"],
  ["eunpyeong", "은평"],
  ["seochon", "서촌"],
  ["ikseondong", "익선동"],
  ["seongsu", "성수"],
  ["서울시청", "서울특별시청"],
  ["부산시청", "부산광역시청"],
  ["인천시청", "인천광역시청"],
  ["대구시청", "대구광역시청"],
  ["광주시청", "광주광역시청"],
  ["대전시청", "대전광역시청"],
  ["울산시청", "울산광역시청"],
  ["세종시청", "세종특별자치시청"]
];
function norm(s){return String(s==null?'':s).toLowerCase().replace(STRIP,'');}
var A=[];
(function(){for(var i=0;i<ALIAS.length;i++){var a=norm(ALIAS[i][0]),t=norm(ALIAS[i][1]);if(a.length>=2&&t.length>=2)A.push([a,t]);}})();
function aliasTargets(qn){var o=[],i;for(i=0;i<A.length;i++){if(qn===A[i][0]||qn.indexOf(A[i][0])>=0){if(o.indexOf(A[i][1])<0)o.push(A[i][1]);}}return o;}
function prepare(q){var qn=norm(q);return {q:qn,al:aliasTargets(qn)};}
function score(names,Q){
  var qn=Q.q,best=9,i,j,n,s,ex;
  for(i=0;i<names.length;i++){
    n=norm(names[i]);if(!n)continue;
    if(n===qn)s=0;
    else if(n.indexOf(qn)===0)s=1;
    else if(n.indexOf(qn)>0)s=2;
    else if(qn.indexOf(n)>=0){
      ex=qn.length-n.length;
      if(ASCII.test(n))s=(qn.indexOf(n)===0&&SUF[qn.slice(n.length)])?3:9;
      else s=(n.length>=3&&ex<=6)?(n.length>=4?3:4):9;
    }else s=9;
    if(s<best){best=s;if(s===0)break;}
  }
  if(best===9&&Q.al.length){
    for(i=0;i<Q.al.length;i++){
      for(j=0;j<names.length;j++){n=norm(names[j]);if(n&&n.indexOf(Q.al[i])>=0){best=5;break;}}
      if(best===5)break;
    }
  }
  return best;
}
function hit(names,Q){return score(names,Q)<9;}
/* 목록에서 점수순으로 찾는다. namesOf(item) 로 비교할 이름 배열을 준다. */
function search(list,namesOf,Q,limit){
  var out=[],i,s;
  for(i=0;i<list.length;i++){s=score(namesOf(list[i]),Q);if(s<9)out.push([s,i]);}
  out.sort(function(a,b){return a[0]-b[0]||a[1]-b[1];});
  if(limit&&out.length>limit)out=out.slice(0,limit);
  var res=[];for(i=0;i<out.length;i++)res.push({s:out[i][0],i:out[i][1],item:list[out[i][1]]});
  return res;
}
g.POI_MATCH={norm:norm,prepare:prepare,score:score,hit:hit,search:search,aliasTargets:aliasTargets};
})(window);
