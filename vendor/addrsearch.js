/* 1221_PM_02 주소 검색 공용 모듈 (PC index.html · PC 지역 b/<code>/ · 모바일 mobile/app.html·features.js 공용)
   - 검색어가 "도로명 + 건물번호" 모양이면 주소 검색으로 본다.  예: "신탄진로 811", "인천 계양구 오조산공원로 14"
   - 핵심 규칙: 도로명과 건물번호(본번·부번)가 모두 같을 때만 '일치'. 번호가 다르면 절대 일치로 보지 않고 '인근 후보'.
   - 색인: data/addr_index.json  roads: { "<도로명>": [[region, num, sub, name, kind, lon, lat, no, src], ...] }
   - 의존성 없음. window.ADDR 로 노출한다. (vendor/searchmatch.js 는 이름 검색 전용으로 그대로 둔다) */
(function(g){
'use strict';
var SELF=(document.currentScript&&document.currentScript.src)||'';
var BASE=SELF.replace(/vendor\/addrsearch\.js(?:\?.*)?$/,'');
var INDEX_URL=BASE+'data/addr_index.json', REGION_URL=BASE+'data/regions.json';
var IP=null, IDX=null, RNAME={}, RFULL={}, RPROV={};
var ROAD_OK=/(?:로|길)$/;
var NORM=function(s){return String(s==null?'':s).toLowerCase().replace(/\s+/g,'');};
function numInt(s){var n=parseInt(s,10);return isFinite(n)?n:0;}

/* "도로명 + 건물번호" 검색어를 해석한다. 주소 모양이 아니면 null.
   → {raw, prefix(시도·시군구 힌트), road(도로명), roadNorm, num, sub, numText} */
function parse(q){
  var raw=String(q==null?'':q).trim();
  if(!raw||raw.length>60)return null;
  /* 1222: 전각 숫자·괄호 안 보충말·끝 문장부호·'호' 같은 흔한 입력 변형을 먼저 걷어 낸다(반례 C10~C12) */
  var s=(raw.normalize?raw.normalize('NFKC'):raw).replace(/\([^)]*\)/g,' ').replace(/[(),]/g,' ')
    .replace(/[.?!~]+\s*$/,'').replace(/\s*-\s*$/,'').replace(/(\d)\s*호\s*$/,'$1').replace(/\s+/g,' ').trim();
  var m=s.match(/^(.*?)(\d+)(?:\s*-\s*(\d+))?\s*(?:번지)?$/);
  if(!m)return null;
  var head=m[1].replace(/\s*지하\s*$/,'').trim();
  if(!head)return null;
  var toks=head.split(' ');
  var road=toks.pop();
  if(road.length<2||!ROAD_OK.test(road))return null;
  var prefix=toks.join(' ').trim();
  var num=String(numInt(m[2])), sub=(m[3]&&numInt(m[3]))?String(numInt(m[3])):'';
  return {raw:raw, prefix:prefix, road:road, roadNorm:NORM(road), num:num, sub:sub,
          numText:num+(sub?'-'+sub:'')};
}

function load(){
  if(!IP){
    IP=Promise.all([
      fetch(INDEX_URL).then(function(r){if(!r.ok)throw new Error('addr_index '+r.status);return r.json();}),
      fetch(REGION_URL).then(function(r){if(!r.ok)throw new Error('regions '+r.status);return r.json();}).catch(function(){return {regions:[]};})
    ]).then(function(a){
      IDX=a[0];
      (a[1].regions||[]).forEach(function(r){RNAME[r.code]=r.name;RPROV[r.code]=r.province||'';RFULL[r.code]=(r.province?r.province+' ':'')+r.name;});
    }).catch(function(e){IP=null;throw e;});
  }
  return IP;
}
/* 1222: 시·도 이름·약칭(서울·경기·충북·전남…)이 입력 낱말에 있으면 해당 시·도 목록을 돌려준다 */
var PROV_ALIAS={'강원특별자치도':['강원'],'경기도':['경기'],'경상남도':['경남'],'경상북도':['경북'],'대구광역시':['대구'],'대전광역시':['대전'],
  '부산광역시':['부산'],'서울특별시':['서울'],'세종특별자치시':['세종'],'울산광역시':['울산'],'인천광역시':['인천'],'전남광주통합특별시':['광주','전남','전남광주'],
  '전북특별자치도':['전북'],'제주특별자치도':['제주'],'충청남도':['충남'],'충청북도':['충북']};
function provHint(prefix){
  var toks=String(prefix).split(' '),out=[];
  Object.keys(PROV_ALIAS).forEach(function(p){
    var al=[p].concat(PROV_ALIAS[p]);
    if(toks.some(function(t){return al.indexOf(t)>=0;}))out.push(p);
  });
  return out;
}
function regionName(code){return RNAME[code]||'';}
function regionFull(code){return RFULL[code]||RNAME[code]||code||'';}


function hav(a,b){var R=6371000,r=Math.PI/180,dl=(b[1]-a[1])*r,dn=(b[0]-a[0])*r,
  x=Math.sin(dl/2)*Math.sin(dl/2)+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(dn/2)*Math.sin(dn/2);
  return 2*R*Math.asin(Math.sqrt(x));}
function estPoint(near,entries,tn,sub){
  if(!near.length||!tn)return;
  var reg=near[0].region, lo=null, up=null;
  entries.forEach(function(e){
    if(e.region!==reg||!isFinite(e.lon)||!isFinite(e.lat))return;
    var n=numInt(e.num); if(!n||n===tn||(n%2)!==(tn%2))return;
    if(n<tn&&(!lo||n>numInt(lo.num)))lo=e;
    if(n>tn&&(!up||n<numInt(up.num)))up=e;
  });
  if(!lo||!up)return;
  var a=[lo.lon,lo.lat], b=[up.lon,up.lat];
  if(hav(a,b)>800)return;
  var t=(tn-numInt(lo.num))/(numInt(up.num)-numInt(lo.num)), p=[a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t];
  near.forEach(function(e){if(e.region===reg&&isFinite(e.lon)&&isFinite(e.lat))e.dist=Math.round(hav(p,[e.lon,e.lat]));});
}
/* 거리 표시: ' · 약 120 m (추정)'. 보간이 불가능하면 빈 문자열 */
function distLabel(e){
  if(!e||e.dist==null)return '';
  var d=e.dist>=1000?(Math.round(e.dist/100)/10)+' km':(Math.round(e.dist/10)*10)+' m';
  return ' · 약 '+d+' (추정)';
}

/* 색인에서 주소를 찾는다. resolve → null(주소 모양 아님) 또는
   {q, exact:[], nearby:[], uncapped, total, regionHint, foundRoad} */
function find(q,opts){
  opts=opts||{};
  var A=parse(q);
  if(!A)return Promise.resolve(null);
  return load().then(function(){
    /* 1222: '계양 문화로'·'신탄진로 810번길'처럼 도로명 안 공백으로 쪼개진 입력은, 색인에 있는 붙인 이름을 먼저 쓴다(C06~C08) */
    var roads=(IDX&&IDX.roads)||{}, toks0=A.prefix?A.prefix.split(' '):[];
    for(var k=Math.min(3,toks0.length);k>=1;k--){
      var jn=toks0.slice(-k).join('')+A.road;
      if(roads[NORM(jn)]){A=Object.assign({},A,{road:jn,roadNorm:NORM(jn),prefix:toks0.slice(0,-k).join(' ')});break;}
    }
    var bucket=roads[A.roadNorm]||[];
    var all=bucket.map(function(r){return {region:r[0],num:r[1],sub:(String(r[2])==='0'?'':r[2]),name:r[3]||'',kind:r[4]||'건물',
      lon:r[5],lat:r[6],no:r[7]||0,src:r[8]||'b',road:A.road};});
    /* 검색어에 시군구 이름이 들어 있으면 그 지역으로 좁힌다 (예: "인천 계양구 오조산공원로 14") */
    var entries=all, hinted=false;
    if(A.prefix){
      var ph=provHint(A.prefix), nm=[], nm2=[], ptoks=A.prefix.split(' ');
      /* 시군구는 낱말 단위로 맞춘다('강남구' 안의 '남구'가 걸리지 않게, 제미나이 GM_01b 반례2) */
      Object.keys(RNAME).forEach(function(c){var rn=RNAME[c];if(!rn)return;
        if(ptoks.indexOf(rn)>=0&&(!ph.length||ph.indexOf(RPROV[c])>=0))nm.push(c);
        else if(rn.length>2&&/[시군구]$/.test(rn)&&ptoks.indexOf(rn.slice(0,-1))>=0)nm2.push(c);});
      /* 시·도나 시군구가 입력에 있으면 그 범위 안에서만 찾는다. 범위 안에 없으면 전국으로 되돌아가지 않고 '일치 없음'(C03~C05).
         '광주'처럼 시·도 약칭이 시 이름(경기 광주시)과 겹치면 둘 다 범위에 둔다(GM_01b 반례1) */
      /* 1223 R61: '경북 영천'처럼 시·도와 시군구가 따로 들어오면 시군구 범위로만 좁힌다(시·도 전체 외지 후보가 섞이지 않게).
         시군구 낱말이 시·도 약칭('광주' 등)과 겹치면 기존처럼 둘 다 범위에 둔다. */
      var nm2s=nm2.filter(function(c){var t=RNAME[c].slice(0,-1);return !Object.keys(PROV_ALIAS).some(function(p){return PROV_ALIAS[p].indexOf(t)>=0||p===t;});});
      var narrowed=false;if(!nm.length&&ph.length&&nm2s.length){narrowed=true;nm2=nm2s.filter(function(c){return ph.indexOf(RPROV[c])>=0;});ph=[];}
      if(nm.length||ph.length||nm2.length||narrowed){
        hinted=true;
        entries=all.filter(function(e){
          if(nm.length)return nm.indexOf(e.region)>=0;
          return nm2.indexOf(e.region)>=0||ph.indexOf(RPROV[e.region])>=0;});
      }
    }
    var exact=[],rest=[];
    entries.forEach(function(e){if(e.num===A.num&&e.sub===A.sub)exact.push(e);else rest.push(e);});
    var tn=numInt(A.num), cur=opts.region||'';
    /* 현재 보고 있는 구(cur)가 있으면, 그 구의 후보를 먼저 두고 다른 구 후보는 e.other=true 로 표시해 뒤로 보낸다
       (번호가 더 가까워도 다른 구 후보가 같은 구 후보보다 앞서면 '같은 곳 근처'로 오해하기 때문) */
    rest.forEach(function(e){e.other=!!(cur&&e.region!==cur);});
    /* 1228 R147: 다른 시·도 후보는 '인근'이 아니다(상주시 왕산로 219-11 검색에 서울 동대문구 왕산로가 나온 사례).
       현재 보는 구가 있으면 같은 시·도 안의 다른 구 후보만 남기고, 시·도가 다른 후보는 인근 후보에서 뺀다.
       시·도 정보를 모르면(RPROV 없음) 기존처럼 둔다. */
    if(cur&&RPROV[cur]){var pv=RPROV[cur];rest=rest.filter(function(e){return !e.other||!RPROV[e.region]||RPROV[e.region]===pv;});}
    rest.sort(function(a,b){
      if(a.other!==b.other)return a.other?1:-1;
      var da=Math.abs(numInt(a.num)-tn), db=Math.abs(numInt(b.num)-tn);
      if(da!==db)return da-db;
      var sa=numInt(a.sub||'0'), sb=numInt(b.sub||'0');
      if(sa!==sb)return sa-sb;
      return String(a.num).localeCompare(String(b.num));
    });
    var near=rest.slice(0,opts.nearLimit||8);
    /* 거리 추정: 검색한 번호 자체의 좌표는 색인에 없으므로, 같은 구·같은 쪽(홀짝) 번호 중 바로 아래·위 두 점 사이를
       번호 비율로 보간한 지점을 '추정 위치'로 보고 각 후보까지 거리를 잰다. 두 점이 모두 있고 서로 800m 이내일 때만 계산하며
       그렇지 않으면 e.dist 를 비워 둔다(번호 차이만 표시). 추정이므로 화면에는 '약 N m (추정)'으로만 쓴다. */
    estPoint(near,entries,tn,numInt(A.sub||'0'));
    var nOther=near.filter(function(e){return e.other;}).length;
    return {q:A, exact:exact, nearby:near, uncapped:rest.length, total:entries.length,
            regionHint:hinted, foundRoad:bucket.length>0, nearSame:near.length-nOther, nearOther:nOther};
  });
}

/* 표시용 전체 주소: "대전광역시 대덕구 신탄진로 807" */
function fullAddr(e){
  var road=typeof e.road==='string'?e.road:'';
  return [regionFull(e.region), (road?road+' ':'')+e.num+(e.sub?'-'+e.sub:'')].join(' ').replace(/\s+/g,' ').trim();
}
/* 인근 후보의 번호 차이 표시: "번호 4 작음" / "번호 19 큼" */
function diffLabel(q,e){
  var d=numInt(e.num)-numInt(q.num), t='';
  if(d<0)t='번호 '+(-d)+' 작음';
  else if(d>0)t='번호 '+d+' 큼';
  else t='같은 번호 다른 부번';
  if(q.sub||e.sub)t+=' · 부번 '+(e.sub||'없음')+' (검색 '+(q.sub||'없음')+')';
  return t;
}
/* 결과 항목 → 지도·상세 카드가 아는 장소 객체. exact=false 면 '인근 후보' 표시를 붙인다. */
function place(e,exact){
  var road=typeof e.road==='string'?e.road:'';
  var numText=e.num+(e.sub?'-'+e.sub:'');
  var name=e.name||((road?road+' ':'')+numText);
  var kind=e.kind||'건물';
  return {no:e.no||'-', name:name,
    cat:(exact?'주소 일치':'인근 후보')+(kind?' · '+kind:''),
    addr:fullAddr(e), c:[e.lon,e.lat], _addr:true, _exact:!!exact, _region:e.region, _raw:e};
}

/* 다른 구 후보 표시 문구: "다른 구 · 팔달구" (색이 아니라 글자로 구분한다) */
function otherLabel(e){return e&&e.other?'다른 구 · '+(regionName(e.region)||e.region):'';}
g.ADDR={distLabel:distLabel, otherLabel:otherLabel, parse:parse, load:load, find:find, fullAddr:fullAddr, diffLabel:diffLabel, place:place,
  regionName:regionName, regionFull:regionFull, indexUrl:INDEX_URL,
  _state:function(){return {loaded:!!IDX, roads:IDX&&IDX.roads?Object.keys(IDX.roads).length:0, err:IP===null};}};
})(window);
