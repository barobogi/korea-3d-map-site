/* 모바일 아이템: 전국 통합 검색 · 분류 필터 · 낮/노을/밤 · 드론 투어 · 장소 공유 링크 */
(function(){
'use strict';
/* ── 낮·노을·밤 ── */
var MODES={day:{ic:'☀️',nm:'낮',sky:0xdcebf6,fog:0xdfe9ee,tone:[1,1,1],night:0},
  dusk:{ic:'🌇',nm:'노을',sky:0xf6c9a8,fog:0xeec6ae,tone:[1.0,0.84,0.74],night:0.35},
  night:{ic:'🌙',nm:'밤',sky:0x111a30,fog:0x18223a,tone:[0.30,0.36,0.52],night:1}};
var mode=(function(){try{var t=new URLSearchParams(location.search).get('t');if(t&&MODES[t])return t;}catch(e){}return 'day';})(),U={uTone:{value:new THREE.Vector3(1,1,1)},uNight:{value:0}};
BLD_FS=BLD_FS.replace('uniform vec3 fogC;','uniform vec3 fogC;uniform vec3 uTone;uniform float uNight;')
 .replace(' c=mix(c,fogC,',' c*=uTone;if(vN.y<0.5&&uNight>0.0){vec2 wc=floor(vec2(vI.x/3.4,vY/3.2));float hs=fract(sin(dot(wc,vec2(12.9898,78.233)))*43758.5453);float hb=fract(hs*57.0+0.37);float lw=band(fract(vY/3.2),0.30,0.80)*band(fract(vI.x/3.4),0.20,0.80)*step(1.0,vY)*step(vY,vI.y-1.2);float farw=smoothstep(0.30,0.75,fwidth(vY/3.2));vec3 lc=mix(vec3(1.0,0.70,0.32),vec3(1.0,0.94,0.80),hb);c+=lc*uNight*mix(lw*step(0.45,hs)*(0.45+0.85*hb),0.055,farw);} c=mix(c,fogC,');
var _mat=bldMaterial;
bldMaterial=function(){var m=_mat();m.uniforms.uTone=U.uTone;m.uniforms.uNight=U.uNight;m.uniforms.fogC.value=rawColor(MODES[mode].fog);return m;};
function tintScene(){
  var M=MODES[mode];if(!scene)return;
  scene.background.setHex(M.sky);scene.fog.color.setHex(M.fog);
  scene.traverse(function(o){var m=o.material;if(!m||o.isSprite||m.isShaderMaterial||!m.color||m.userData.noTint)return;
    if(!m.userData.base)m.userData.base=m.color.clone();
    m.color.copy(m.userData.base);m.color.r*=M.tone[0];m.color.g*=M.tone[1];m.color.b*=M.tone[2];
    if(mode==='night'&&((o.renderOrder>=-9&&o.renderOrder<-1)||(o.renderOrder>=5&&o.renderOrder<=10))&&m.userData.base.r>0.9&&m.userData.base.b<0.4){m.color.setHex(0x8a6a2a);}});/* 1205_PM_17: 길 레이어 renderOrder 5~10도 포함 */
  U.uTone.value.set(M.tone[0],M.tone[1],M.tone[2]);U.uNight.value=M.night;
  if(curMesh&&curMesh.material.uniforms)curMesh.material.uniforms.fogC.value=rawColor(M.fog);
  if(window.SKY)SKY.set(scene,mode);/* 하늘 그라데이션·태양·별 */
  if(window.__setSunShadow)window.__setSunShadow(mode);/* 1205_PM_17: 시간대에 맞춰 건물 그림자 방향·길이 전환 */
  try{if(window.NightLights)NightLights.setMode(mode,M.night);}catch(e){}
}
var seenKids=-1;setInterval(function(){if(scene&&scene.children.length!==seenKids){seenKids=scene.children.length;tintScene();}},700);

function fab(id,label,text){var b=document.createElement('button');b.id=id;b.type='button';b.setAttribute('aria-label',label);b.textContent=text;b.style.fontSize='19px';$('fab').appendChild(b);return b;}
var bTime=fab('bTime','낮 노을 밤 전환','☀️');bTime.textContent=MODES[mode].ic;
setInterval(function(){if(window.__sunShadowRefresh)window.__sunShadowRefresh();},1000);/* 저사양 토글이 바뀌면 그림자도 따라 끄고 켠다 */
bTime.title='연출용 시간대 표현 — 실제 시각의 태양 위치·일조와 다릅니다';bTime.setAttribute('aria-label','낮 노을 밤 전환(연출용, 실제 태양 위치 아님)');
bTime.onclick=function(){var k=['day','dusk','night'];mode=k[(k.indexOf(mode)+1)%3];bTime.textContent=MODES[mode].ic;tintScene();toast(MODES[mode].nm+' 화면 · 연출용 표현이며 실제 태양 위치와 다릅니다',3600);};/* H-5 고지 */
function toast(t,ms){setState(t);setTimeout(function(){if($('state').textContent===t)setState('');},ms||1800);}

/* ── 장소 선택 + 공유 ── */
var current=null,_fly=fly;
fly=function(l){current=l;_fly(l);if(l&&l.no==='-'&&l.osm)try{placeDetail(l);}catch(e){}shareBtn.style.display='inline-block';walkBtn.style.display='inline-block';syncFav(l);pushRecent(l);try{history.replaceState(null,'','?r='+CODE+'&p='+encodeURIComponent(l.no)+(LINKVIEW?'&'+LINKVIEW:''));}catch(e){}};
var shareBtn=document.createElement('button');shareBtn.type='button';shareBtn.id='bShare';shareBtn.textContent='🔗';shareBtn.setAttribute('aria-label','공유');
shareBtn.style.cssText='display:none;min-height:44px;border:1px solid var(--line);border-radius:22px;background:#fff;color:var(--accent2);font-weight:800;padding:0 12px;margin-right:8px;white-space:nowrap;flex-shrink:0';
shareBtn.title='지금 보는 시점(각도·거리)까지 담아 공유';
/* 장소를 고른 뒤 그 자리의 눈높이 시점(걷기)으로 바로 들어간다 */
var walkBtn=document.createElement('button');walkBtn.type='button';walkBtn.id='bWalkHere';walkBtn.textContent='🚶 걷기';walkBtn.setAttribute('aria-label','이 장소에서 걷기');
walkBtn.style.cssText=shareBtn.style.cssText+';margin-left:auto;margin-right:6px';
walkBtn.onclick=function(e){e.stopPropagation();if(window.WalkMode){sheet('peek');WalkMode.enter();}};
$('sh-head').insertBefore(walkBtn,$('sh-hint'));
$('sh-head').insertBefore(shareBtn,$('sh-hint'));
shareBtn.onclick=function(e){e.stopPropagation();if(!current)return;var u=viewUrl();window.__shareUrl=u;
  var txt='방위 '+viewAz()+'° · 거리 '+Math.round(dist)+'m';
  toast('시점 링크를 복사했어요 · '+txt);
  var copy=function(){if(navigator.clipboard)navigator.clipboard.writeText(u).catch(function(){prompt('아래 링크를 복사하세요',u);});else prompt('아래 링크를 복사하세요',u);};
  if(navigator.share)navigator.share({title:current.name+' · 3D 지도',text:'시점 '+txt,url:u}).catch(function(e){if(!e||e.name!=='AbortError')copy();});
  else copy();};

/* ── 드론 투어 ── */
/* 1205_PM_36: PC 표준 페이지와 같은 진행바·이전·일시정지·다음 조작을 붙인다(15곳·5초는 그대로). */
var tour=null,TOUR=[],TI=0;
var bTour=fab('bTour','드론 투어 시작 정지','▶');
function tourUI(){
  var bar=$('tb-bar');if(bar)return bar;
  bar=document.createElement('div');bar.id='tb-bar';
  bar.style.cssText='position:fixed;left:12px;right:12px;top:calc(64px + env(safe-area-inset-top,0px));z-index:36;background:rgba(255,255,255,.97);border:1px solid var(--line);border-radius:14px;box-shadow:0 10px 24px rgba(15,23,42,.18);padding:8px 10px;display:none';
  bar.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><span id="tb-l" style="font-size:12px;font-weight:800"></span><span id="tb-c" style="color:#b45309;font-weight:600;font-size:11px;max-width:45%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></span></div>'
    +'<div style="height:5px;border-radius:3px;background:#e2e8f0;margin:7px 0;overflow:hidden"><i id="tb-p" style="display:block;height:100%;width:0;background:var(--accent2);border-radius:3px;transition:width .3s"></i></div>'
    +'<div style="display:flex;gap:6px">'
    +[['prev','⏮ 이전'],['pause','⏸ 일시정지'],['next','⏭ 다음'],['stop','✕ 종료']].map(function(d){return '<button type="button" data-a="'+d[0]+'" style="flex:1;min-height:44px;border:1px solid var(--line);border-radius:10px;background:#f8fafc;color:#1e293b;font-size:12px;font-weight:700">'+d[1]+'</button>';}).join('')
    +'</div>';
  document.body.appendChild(bar);
  Array.prototype.forEach.call(bar.querySelectorAll('button'),function(bt){
    bt.onclick=function(e){e.stopPropagation();var a=bt.getAttribute('data-a');
      if(a==='prev')tourPrev();else if(a==='next')tourNext();else if(a==='pause')tourPause();else stopTour();};
  });
  return bar;
}
function tourPaint(){
  if(!TOUR.length)return;
  var bar=tourUI(),l=TOUR[TI%TOUR.length];
  bar.style.display='block';
  $('tb-l').textContent='투어 '+(TI%TOUR.length+1)+'/'+TOUR.length+(l.name?' · '+l.name:'');
  $('tb-c').textContent=l.cat||'';
  $('tb-p').style.width=Math.round(((TI%TOUR.length)+1)/TOUR.length*100)+'%';
  var pb=bar.querySelector('[data-a="pause"]');if(pb)pb.textContent=tour&&tour.paused?'⏵ 재개':'⏸ 일시정지';
}
function tourGo(i){
  if(!TOUR.length)return;
  TI=(i%TOUR.length+TOUR.length)%TOUR.length;
  var l=TOUR[TI];fly(l);goal.d=420;pitch=0.55;$('sh-sub').textContent='투어 '+(TI+1)+'/'+TOUR.length+' · '+(l.cat||'');
  tourPaint();
}
function tourNext(){if(TOUR.length)tourGo(TI+1);}
function tourPrev(){if(TOUR.length)tourGo(TI-1);}
function tourPause(){
  if(!tour)return;
  tour.paused=!tour.paused;
  if(tour.paused){clearInterval(tour.t);tour.t=null;}
  else{tour.t=setInterval(tourNext,5000);}
  tourPaint();
}
function stopTour(){
  if(!tour)return;
  clearInterval(tour.t);cancelAnimationFrame(tour.raf);tour=null;
  var bar=$('tb-bar');if(bar)bar.style.display='none';
  bTour.textContent='▶';bTour.style.background='';
}
function startTour(){
  if(!LM.length){toast('이 지역은 명소가 없어요');return;}
  var left=LM.slice(),route=[],x=CLON,y=CLAT;
  while(left.length&&route.length<15){var bi=0,bd=1e9;left.forEach(function(l,i){var d=Math.hypot((l.c[0]-x)*KX,(l.c[1]-y)*KZ);if(d<bd){bd=d;bi=i;}});var n=left.splice(bi,1)[0];route.push(n);x=n.c[0];y=n.c[1];}
  TOUR=route;TI=0;
  spin=false;$('bSpin').style.background='';
  tour={t:setInterval(tourNext,5000),raf:0,paused:false};
  (function turn(){if(!tour)return;yaw+=0.0035;tour.raf=requestAnimationFrame(turn);})();
  bTour.textContent='■';bTour.style.background='#e0f2fe';setTab('map');tourGo(0);
}
bTour.onclick=function(){tour?stopTour():startTour();};
document.addEventListener('pointerdown',function(e){if(tour&&e.target.tagName==='CANVAS')stopTour();},true);

/* ── 분류 필터 + 전국 검색 ── */
var GROUPS=[['all','전체',null],['hist','역사·문화',/역사|문화|유적|고분|사찰|왕릉|박물|미술|도서/],['nature','공원·자연',/공원|자연|(?<!유)산(?!업)|수변|섬|하천|해변|여가/],['trans','교통',/교통|교량|역(?!사)/],['shop','상권·시장',/상권|시장|상업|거리|쇼핑/],['pub','공공·교육',/공공|행정|교육|체육|의료|과학|청사/]];
GROUPS.push(['tour','관광·명소',/관광|명소|광장|전통|골목|전망|랜드마크/]);
function inEtc(c){return !GROUPS.some(function(g){return g[2]&&g[0]!=='etc'&&g[2].test(c);});}
GROUPS.push(['etc','기타',{test:inEtc}]);
var group='all';
function inGroup(l){if(group==='all')return true;var g=GROUPS.filter(function(x){return x[0]===group;})[0];return g[2].test(String(l.cat||'').split('/')[0]);}
var IDX=null,idxP=null;
function loadIdx(){if(!idxP)idxP=jget('../data/poi_index.json').then(function(j){IDX=j.items;}).catch(function(){idxP=null;});return idxP;}
/* 1206_PM_51: 지하철역·시청/구청·터미널·대학·대형병원 색인 (OSM ODbL, data/poi_osm.json) */
var IDXO=null,idxOP=null;
function loadOsmIdx(){if(!idxOP)idxOP=jget('../data/poi_osm.json').then(function(j){IDXO=j.items;}).catch(function(){idxOP=null;});return idxOP;}
function osmNames(x){return [x[1],x[5],x[7],x[2]];}
function goOsm(x){stopTour();group='all';$('q').value='';var go=function(){fly({no:'-',name:x[1],cat:x[2],addr:x[8]||rdup(x[0]),osm:1,c:[x[3],x[4]]});};if(x[0]===CODE&&window.__ready===CODE){go();return;}switchRegion(x[0]);whenReady(x[0],go);}
/* 지역 로딩(첫 화면 시점 적용)이 끝난 뒤에 이동한다 — 느린 기기에서 기본 시점에 덮이던 문제 */
function whenReady(code,fn){var t=setInterval(function(){if(CODE===code&&window.__ready===code){clearInterval(t);setTimeout(fn,300);}},200);setTimeout(function(){clearInterval(t);},60000);}
(function(){var Q=new URLSearchParams(location.search),c=Q.get('r'),a=(Q.get('at')||'').split(',').map(parseFloat);
  if(c&&a.length===2&&isFinite(a[0])&&isFinite(a[1]))whenReady(c,function(){/* 1221_PM_02: 주소 검색 결과 링크(?at=…&ad=주소)의 주소를 카드에 그대로 쓴다 */fly({no:'-',name:Q.get('an')||'',cat:Q.get('ac')||'',addr:Q.get('ad')||'',c:a});});})();
var _list=renderList;
renderList=function(f){
  var all=LM,sq=String(($('q')&&$('q').value)||'').trim(),lrh=sq?regionWordHint(sq):null,lgq=sq?isGenericQuery(sq):false;LM=all.filter(function(l){return inGroup(l)&&!(sq&&!lgq&&GENERIC_NAME.test(String(l.name||'')))&&!(lrh&&!lrh[CODE])&&!(sq&&stationQuery(sq)&&HALL_NAME.test(String(l.name||'')));});try{_list(f);}finally{LM=all;}
  Array.prototype.forEach.call($('sh-body').querySelectorAll('.item'),function(e){e.onclick=function(){var l=all.filter(function(x){return String(x.no)===e.getAttribute('data-n');})[0];if(l){stopTour();fly(l);}};});
  /* 1221_PM_02: "도로명 + 건물번호" 모양이면 이름 기반 전국 검색(아래)을 돌리지 않고 주소 결과 상자만 그린다 */
  var _rawq=(f||'').trim();
  if(_rawq&&window.ADDR&&ADDR.parse(_rawq)){addrMobile(_rawq);return;}
  var bar=document.createElement('div');bar.className='rg-flt';bar.style.cssText='flex-wrap:wrap;display:flex;gap:6px;margin-bottom:8px';
  GROUPS.forEach(function(g){var n=g[2]?all.filter(function(l){return g[2].test(String(l.cat||'').split('/')[0]);}).length:all.length;if(!n)return;
    var b=document.createElement('button');b.type='button';b.textContent=g[1]+((f||'').trim()?'':' '+n);b.className=group===g[0]?'on':'';
    b.onclick=function(){group=g[0];renderList($('q').value);markers.forEach(function(m,i){var l=m.userData.lm||LM[i];m.visible=!!l&&inGroup(l);});LBL_KEY='';};bar.appendChild(b);});
  $('sh-body').insertBefore(bar,$('sh-body').firstChild);
  var q=(f||'').trim().toLowerCase(),qp=POI_MATCH.prepare(q);
  if(q&&!$('sh-body').querySelector('.item')){Array.prototype.forEach.call($('sh-body').querySelectorAll('.info'),function(e){e.textContent='이 지역에는 일치하는 명소가 없어요.';});}
  /* 1210_PM_04: 한 글자 검색어도 다른 지역·시설에서 찾는다(글자가 없는 특수문자만 제외).
     한 글자는 걸리는 곳이 많으므로 그 글자로 끝나는 이름(…궁·…역)을 먼저, 그 다음 점수·짧은 이름 순으로 보여 준다. */
  if(!qp.q)return;
  var box=document.createElement('div');box.id='nation';var oldN=document.getElementById('nation');if(oldN)oldN.parentNode.removeChild(oldN);$('sh-body').appendChild(box);
  var noLocal=!$('sh-body').querySelector(':scope > .item');
  var WAIT='<div class="mt" role="status" style="margin:10px 2px 6px;padding:12px;text-align:center;border-radius:12px;background:#eff6ff;color:#1d4ed8;font-weight:800">🔎 전국에서 찾는 중… 몇 초 걸릴 수 있어요</div>';
  box.innerHTML=WAIT;
  /* 전국 색인이 도착하기 전에는 '맞는 명소가 없어요'를 감춘다(결과가 없는 것으로 보이지 않게) */
  var emp=noLocal?$('sh-body').querySelector(':scope > .item-empty'):null;if(emp)emp.style.display='none';
  loadIdx().then(function(){
    if(!IDX||($('q').value||'').trim().toLowerCase()!==q)return;
    var R={};REGIONS.forEach(function(r){R[r.code]=r.name;});
    /* 1206_PM_51 보완: 공백 무시·검색어가 저장명 포함·대표 별칭(남산타워=N서울타워)·영문 별칭 매칭.
       PC(index.html)와 같은 규칙(vendor/searchmatch.js)을 쓴다. */
    var gq=isGenericQuery(q),found=POI_MATCH.search(IDX.filter(function(x){return x[0]!==CODE&&(gq||!GENERIC_NAME.test(String(x[2]||'')));}),function(x){return [x[2],R[x[0]]||'',x[4]||''];},qp);
    /* 현재 지역의 장소는 지역 목록이 이름으로 찾으므로, 별칭으로만 맞는 곳만 더한다(공식명·옛 이름 검색이 같은 지역에서도 되도록) */
    found=found.concat(POI_MATCH.search(IDX.filter(function(x){return x[0]===CODE&&x[4];}),function(x){return [x[4]];},qp).filter(function(h){return !POI_MATCH.search([h.item],function(x){return [x[2]];},qp).length;}));
    /* 1223 AN_09: 검색어 맨 앞에 시·도 또는 시군구 낱말이 있으면('대구 남문시장') 그 지역의 장소만 남긴다. 같은 이름의 다른 지역 장소가 1위에 뜨지 않게 한다. */
    var rh=regionWordHint(q);if(stationQuery(q))found=found.filter(function(h){return !HALL_NAME.test(String(h.item[2]||''));});if(rh){var _rest=POI_MATCH.prepare(q.split(/\s+/).slice(1).join(' ')),_seen={};found=found.filter(function(h){return rh[h.item[0]];});found.forEach(function(h){_seen[h.item[0]+'/'+h.item[1]]=1;});POI_MATCH.search(IDX.filter(function(x){return rh[x[0]]&&x[0]!==CODE&&(gq||!GENERIC_NAME.test(String(x[2]||'')));}),function(x){return [x[2],x[4]||''];},_rest).forEach(function(h){var k=h.item[0]+'/'+h.item[1];if(!_seen[k]){_seen[k]=1;found.push(h);}});}
    if(qp.q.length===1)found.sort(function(a,b){var na=String(a.item[2]||''),nb=String(b.item[2]||'');return (na.length>1&&na.slice(-1)===qp.q?0:1)-(nb.length>1&&nb.slice(-1)===qp.q?0:1)||a.s-b.s||na.length-nb.length;});
    var hit=found.slice(0,40).map(function(h){return h.item;});
    if(!found.length){box.innerHTML=WAIT;}
    else{
    var sameN=found.filter(function(h){return h.item[0]===CODE;}).length,lbl=sameN===found.length?'이 지역':(sameN?'전국':'다른 지역');
    box.innerHTML='<div style="margin:10px 2px 6px;font-weight:800;font-size:13px">'+lbl+' '+found.length+'곳'+(found.length>40?' (40곳 표시)':'')+'</div>'+hit.map(function(x,i){return '<div class="item" role="button" tabindex="0" data-i="'+i+'"><div><div class="nm">'+esc(x[2])+'</div><div class="mt">'+esc(rlab(x[0]))+(x[3]?' · '+esc(x[3]):'')+'</div></div></div>';}).join('');
    if(noLocal&&hit.length){dropEmpty();$('sh-title').textContent='검색 결과';$('sh-sub').textContent=lbl+'에서 '+found.length+'곳';}
    Array.prototype.forEach.call(box.querySelectorAll('.item'),function(e){e.onclick=function(){var x=hit[+e.getAttribute('data-i')];stopTour();group='all';$('q').value='';goPlace(x[0],x[1]);};});
    }
    loadOsmIdx().then(function(){
      if(!IDXO||($('q').value||'').trim().toLowerCase()!==q)return;
      if(!found.length&&box.parentNode)box.parentNode.removeChild(box);
      /* 1225 루 #5113: 같은 지역 장소가 이름·영문 별칭에 더 정확히 맞으면(COEX Artium) 앞 칸의 느슨한 별칭 일치(코엑스→아쿠아리움)보다 먼저 */
      (function(){var fi=$('sh-body').querySelector(':scope > .item');if(!fi||!box.parentNode||!found.length)return;var bf=9,bl=9;found.forEach(function(h){if(h.item[0]===CODE&&h.s<bf)bf=h.s;});Array.prototype.forEach.call($('sh-body').querySelectorAll(':scope > .item'),function(e){var l=LM.filter(function(x){return String(x.no)===e.getAttribute('data-n');})[0];if(l){var s=POI_MATCH.score([l.name],qp);if(s<bl)bl=s;}});if(bf<bl)$('sh-body').insertBefore(box,fi);})();
      var foundO=POI_MATCH.search(IDXO,osmNames,qp);if(rh)foundO=foundO.filter(function(h){return rh[h.item[0]];});/* 역을 찾는 검색어('…역')는 청사('시청·구청')를 역 결과로 돌려주지 않는다(대구에는 시청역이 없음) */if(/역$/.test(qp.q))foundO=foundO.filter(function(h){return h.item[2]!=='시청·구청';});/* 1225: 같은 지역·같은 이름이 이미 지역 목록이나 다른 지역 결과에 있으면 OSM 행을 따로 보이지 않는다(길음역 두 행 → 한 행) */var _nz=function(s){return String(s||'').replace(/\s/g,'');},_fk={};found.forEach(function(h){_fk[h.item[0]+'|'+_nz(h.item[2])]=1;});try{(LM||[]).forEach(function(l){_fk[CODE+'|'+_nz(l.name)]=1;});}catch(e){}foundO=foundO.filter(function(h){return !_fk[h.item[0]+'|'+_nz(h.item[1])];});
      if(qp.q.length===1)foundO.sort(function(a,b){var na=String(a.item[1]||''),nb=String(b.item[1]||'');return (na.length>1&&na.slice(-1)===qp.q?0:1)-(nb.length>1&&nb.slice(-1)===qp.q?0:1)||a.s-b.s||na.length-nb.length;});
      if(!foundO.length){if(!found.length&&emp)emp.style.display='';return;}
      var hitO=foundO.slice(0,30).map(function(h){return h.item;});
      var R2={};REGIONS.forEach(function(r){R2[r.code]=r.name;});
      var boxO=document.createElement('div');boxO.id='nation-osm';var oldO=document.getElementById('nation-osm');if(oldO)oldO.parentNode.removeChild(oldO);
      boxO.innerHTML='<div style="margin:10px 2px 6px;font-weight:800;font-size:13px">장소·교통·기관 '+foundO.length+'곳'+(foundO.length>30?' (30곳 표시)':'')+'</div>'+hitO.map(function(x,i){return '<div class="item" role="button" tabindex="0" data-o="'+i+'"><div><div class="nm">'+esc(x[1])+'</div><div class="mt">'+esc(rlab(x[0]))+' · '+esc(x[2])+'</div></div></div>';}).join('');
      $('sh-body').appendChild(boxO);
      /* 1211_RU_01: 이름이 검색어와 똑같은 곳이 아래 칸에만 있으면 그 칸을 위로 (경포대 → 금릉경포대보다 먼저) */
      var same=function(n){return String(n||'').replace(/\s/g,'').toLowerCase()===q.replace(/\s/g,'');};
      if(found.length&&box.parentNode&&foundO.some(function(h){return same(h.item[1]);})&&!found.some(function(h){return same(h.item[2]);}))$('sh-body').insertBefore(boxO,box);
      if(noLocal){dropEmpty();$('sh-title').textContent='검색 결과';if(!hit.length)$('sh-sub').textContent='장소·교통·기관 '+foundO.length+'곳';}
      Array.prototype.forEach.call(boxO.querySelectorAll('.item'),function(e){e.onclick=function(){var x=hitO[+e.getAttribute('data-o')];if(x)goOsm(x);};});
    });
  });
};
/* 다른 지역·시설 결과가 있으면 '맞는 명소가 없어요' 안내를 지운다 */
function dropEmpty(){var e=$('sh-body').querySelector(':scope > .item-empty');if(e)e.parentNode.removeChild(e);}
function goPlace(code,no){
  var go=function(){var l=LM.filter(function(x){return String(x.no)===String(no);})[0];if(l)fly(l);};
  if(code===CODE&&LM.length){go();return;}
  var p=switchRegion(code),t=setInterval(function(){if(CODE===code&&window.__ready===code&&LM.length){clearInterval(t);setTimeout(go,300);}},200);setTimeout(function(){clearInterval(t);},30000);
}
window.__goPlace=goPlace;
$('q').placeholder='전국 명소·주소 검색';
var _tab=setTab;setTab=function(t){if(t!=='map')stopTour();_tab(t);if(t==='saved')renderSaved();if(!current||$('sh-title').textContent!==current.name){shareBtn.style.display='none';walkBtn.style.display='none';syncFav(null);}if(t!=='region')$('q').placeholder='전국 명소·주소 검색';};
Array.prototype.forEach.call(document.querySelectorAll('#tabs button'),function(b){b.onclick=function(){setTab(b.getAttribute('data-t'));};});
var _sw=switchRegion;switchRegion=function(c){stopTour();current=null;shareBtn.style.display='none';walkBtn.style.display='none';syncFav(null);group='all';return _sw(c);};

/* ── 1221_PM_02 모바일 주소 검색: 일치 / 일치하는 주소 없음 / 인근 후보 구분 ──
   - 도로명·건물번호(본번·부번)가 모두 같을 때만 '일치'. 번호가 다르면 '일치하는 주소 없음' + '인근 후보'.
   - 인근 후보는 반드시 사용자가 직접 눌러야 이동하고, 열린 카드에도 '인근 후보'가 붙는다.
   - 색인은 전국 data/addr_index.json 하나만 쓰므로 다른 시군구 주소도 찾으면 그 지역으로 옮겨 간다. */
(function(){
  var st=document.createElement('style');st.id='addr-mo-style';
  st.textContent='#sh-body .arhead{padding:8px 4px 4px;font-size:12.5px;font-weight:800;color:#0f172a}'+
    '#sh-body .arhead.none{color:#b91c1c;font-size:13.5px;background:#fef2f2;border:1px solid #fee2e2;border-radius:10px;padding:9px 10px;margin:2px 0 6px}'+
    '#sh-body .arhead.near{color:#92400e}'+
    '#sh-body .arnote{padding:8px 10px 10px;color:#526077;font-size:12px;background:#fff7f7;border-radius:10px;line-height:1.5;margin-bottom:6px}'+
    '#sh-body .arow{display:block;padding:11px 12px;border:1px solid var(--line);border-radius:14px;margin-bottom:8px;background:#fff;min-height:48px;cursor:pointer}'+
    '#sh-body .arow.near{background:#fffdf5;border-color:#fde68a}'+
    '#sh-body .arow b{font-size:13.5px;color:var(--ink)}'+
    '#sh-body .arbadge{display:inline-block;font-size:10.5px;font-weight:800;padding:1px 7px;border-radius:10px;border:1px solid #cbd5e1;vertical-align:1px}'+
    '#sh-body .arow.exact .arbadge{background:#dcfce7;color:#166534;border-color:#86efac}'+
    '#sh-body .arow.near .arbadge{background:#fef3c7;color:#92400e;border-color:#fcd34d}'+
    '#sh-body .arow.other .arbadge{background:#e0e7ff;color:#3730a3;border-color:#a5b4fc}'+
    '#sh-body .arother{display:block;width:100%;margin:8px 0;padding:9px 12px;font-size:12.5px;font-weight:700;text-align:left;border:1px dashed #a5b4fc;border-radius:10px;background:#eef2ff;color:#3730a3;cursor:pointer;min-height:40px}'+
    '#sh-body .addrwait{padding:14px;text-align:center;color:#64748b;font-size:12.5px}';
  document.head.appendChild(st);
})();
function addrRowHtml(e,exact,i,r){
  var nm=e.name||(e.road+' '+e.num+(e.sub?'-'+e.sub:''));
  var sub=ADDR.fullAddr(e)+(exact?'':' · '+ADDR.diffLabel(r.q,e)+ADDR.distLabel(e))+(e.kind?' · '+e.kind:'');
  return '<div class="arow '+(exact?'exact':'near')+(e.other?' other':'')+'" role="button" tabindex="0" data-ex="'+(exact?1:0)+'" data-i="'+i+'">'+
    '<span class="arbadge">'+esc(exact?'일치':(e.other?ADDR.otherLabel(e):'인근 후보'))+'</span> <b>'+esc(nm)+'</b>'+
    '<div class="mt">'+esc(sub)+'</div></div>';
}
function addrGo(e,exact){
  stopTour();group='all';
  var p=ADDR.place(e,exact);
  if(e.region===CODE){fly(p);return;}
  switchRegion(e.region);whenReady(e.region,function(){fly(p);});
}
function addrMobile(raw){
  var seq=(window.__addrSeq=(window.__addrSeq||0)+1);
  $('sh-title').textContent='주소 검색';$('sh-sub').textContent='찾는 중…';
  $('sh-body').innerHTML='<div class="addrwait" role="status">🔎 주소를 찾는 중…</div>';
  if(!window.ADDR||!ADDR.find)return;
  ADDR.find(raw,{region:CODE,nearLimit:8}).then(function(r){
    if(seq!==window.__addrSeq||($('q').value||'').trim()!==raw)return;
    if(!r){return;}
    var h='';
    if(r.exact.length){
      $('sh-title').textContent='주소 검색';$('sh-sub').textContent='일치하는 주소 '+r.exact.length+'곳';
      h+='<div class="arhead" role="status">일치하는 주소 '+r.exact.length+'곳</div>';
      r.exact.forEach(function(e,i){h+=addrRowHtml(e,true,i,r);});
    }else{
      $('sh-title').textContent='주소 검색';$('sh-sub').textContent='일치하는 주소 없음';
      h+='<div class="arhead none" role="status">일치하는 주소 없음</div>';
      h+='<div class="arnote">‘'+esc(r.q.road+' '+r.q.numText)+'’과 도로명·건물번호가 모두 맞는 주소가 없어요.'+(r.nearby.length?' 아래는 같은 도로의 인근 후보이며 정확 일치가 아닙니다.'+(r.nearSame===0&&r.nearOther>0?' 지금 보는 구에는 이 도로의 후보가 없어, 다른 구의 후보만 보여요.':''):'')+'</div>';
      if(r.nearby.length){
        var grp=r.nearSame>0&&r.nearOther>0;   /* 같은 구 후보가 있고 다른 구 후보도 있으면 다른 구 후보는 접힌 묶음으로 */
        h+='<div class="arhead near">인근 후보 '+(grp?r.nearSame:r.nearby.length)+'곳'+(r.uncapped>r.nearby.length?' ('+r.uncapped+'곳 중 번호가 가까운 순)':'')+'</div>';
        r.nearby.forEach(function(e,i){
          if(grp&&i===r.nearSame)h+='<button type="button" class="arother" aria-expanded="false" aria-controls="ar-other">다른 구 후보 '+r.nearOther+'곳 (펼치기)</button><div id="ar-other" hidden>';
          h+=addrRowHtml(e,false,i,r);
        });
        if(grp)h+='</div>';
      }else h+='<div class="arnote">‘'+esc(r.q.road)+'’ 도로 자료가 이 지역 지도 색인에 아직 없어요. 실제 주소는 있어도 색인에 없을 수 있어요.</div>';
    }
    $('sh-body').innerHTML=h;$('sh-body').scrollTop=0;
    var tg=$('sh-body').querySelector('.arother');
    if(tg)tg.onclick=function(){var open=tg.getAttribute('aria-expanded')==='true',box=document.getElementById('ar-other');tg.setAttribute('aria-expanded',open?'false':'true');if(box)box.hidden=open;tg.textContent='다른 구 후보 '+r.nearOther+'곳 ('+(open?'펼치기':'접기')+')';};
    Array.prototype.forEach.call($('sh-body').querySelectorAll('.arow'),function(el){
      var go=function(){var ex=el.getAttribute('data-ex')==='1',list=ex?r.exact:r.nearby,e=list[+el.getAttribute('data-i')];if(e)addrGo(e,ex);};
      el.onclick=go;el.onkeydown=function(ev){if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();go();}};
    });
  }).catch(function(){
    if(seq!==window.__addrSeq)return;
    $('sh-title').textContent='주소 검색';$('sh-sub').textContent='';
    $('sh-body').innerHTML='<div class="arnote" role="status">주소 색인을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.</div>';
  });
}
/* ── 1205_PM_40 보관함: 즐겨찾기 · 최근 본 곳 (이 기기에만 저장, 서버 전송 없음) ── */
var FAV_KEY='hm_fav_v1',REC_KEY='hm_recent_v1',REC_MAX=20,LINKVIEW='';
function libGet(k){var a;try{a=JSON.parse(localStorage.getItem(k)||'[]');}catch(e){a=[];}return Array.isArray(a)?a:[];}
function libSet(k,a){try{localStorage.setItem(k,JSON.stringify(a));return true;}catch(e){return false;}}
function regName(c){var r=REGIONS.filter(function(x){return x.code===c;})[0];return r?r.name:c;}
function placeOf(l){return {r:CODE,rn:(REG&&REG.name)||CODE,no:String(l.no),name:l.name,cat:l.cat||'',addr:l.addr||'',c:(l.c&&l.c.length===2)?[l.c[0],l.c[1]]:null,ts:Date.now()};}
/* 1223 R61·R62: 전국 검색에서 이름이 종류 낱말뿐인 자료('도서관'·'근린공원' 등, 정식 시설명이 없는 일반 카드)는 결과에서 뺀다 */
/* 검색어 첫 낱말이 시·도 이름·약칭 또는 시군구 이름이면 해당 지역 코드 집합을 돌려준다(아니면 null) */
var PROV_SHORT={'강원특별자치도':['강원'],'경기도':['경기'],'경상남도':['경남'],'경상북도':['경북'],'대구광역시':['대구'],'대전광역시':['대전'],'부산광역시':['부산'],'서울특별시':['서울'],'세종특별자치시':['세종'],'울산광역시':['울산'],'인천광역시':['인천'],'전남광주통합특별시':['광주','전남','전남광주'],'전북특별자치도':['전북'],'제주특별자치도':['제주'],'충청남도':['충남'],'충청북도':['충북']};
function regionWordHint(q){var t=String(q||'').split(/\s+/);if(t.length<2||!t[0])return null;var w=t[0],set={},n=0;REGIONS.forEach(function(r){var ps=PROV_SHORT[r.province]||[],ok=(ps.indexOf(w)>=0||r.province===w)||r.name===w||(r.name.length>2&&/[시군구]$/.test(r.name)&&r.name.slice(0,-1)===w);if(ok){set[r.code]=1;n++;}});return n?set:null;}
/* 검색어가 종류 낱말 자체('근린공원'·'시흥 도서관')면 일반 자료를 숨기지 않는다 — 특정 시설명 검색일 때만 숨김 */
function isGenericQuery(q){var t=String(q||'').trim().split(/\s+/);if(t.length>1&&regionWordHint(q))t=t.slice(1);return GENERIC_NAME.test(t.join(''));}
/* 역을 찾는 검색어('…역')에서 청사 이름(…시청·구청·군청·도청·청사)은 역 결과가 아니다 */
/* 1224_MB: 같은 이름의 시군구(대구 중구·대전 중구)는 시·도를 앞에 붙여 구분한다 */
var _dupN=null;
function rlab(code){if(!_dupN){_dupN={};REGIONS.forEach(function(r){_dupN[r.name]=(_dupN[r.name]||0)+1;});}var r=REGIONS.filter(function(x){return x.code===code;})[0];if(!r)return code;if(_dupN[r.name]>1){var ps=PROV_SHORT[r.province];return ((ps&&ps[0])||r.province)+' '+r.name;}return r.name;}
function rdup(code){var l=rlab(code);var r=REGIONS.filter(function(x){return x.code===code;})[0];return r&&l!==r.name?l:'';}
/* 1224_MB(루 #4187 E18): 이름·좌표만 있는 장소(교통·병원·주소 결과)는 카드를 펼치면 그 장소 상세를 보이고, 지역 목록은 별도 버튼으로 연다 */
function placeDetail(l){var b=$('sh-body');if(!b)return;var rn=window.REG?rlab(CODE):'';var meta=[rn,l.cat,l.addr].filter(function(v,i,a){return v&&a.indexOf(v)===i;}).join(' · ');
  b.innerHTML='<div class="pdet" style="padding:6px 4px"><div style="font-weight:800;font-size:15px">'+esc(l.name)+'</div><div class="mt" style="margin:4px 0 10px;color:#475569">'+esc(meta)+'</div><button type="button" data-a="region" style="padding:10px 14px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;font-weight:700">이 지역 명소 목록 보기</button></div>';
  var bt=b.querySelector('[data-a=region]');if(bt)bt.onclick=function(){renderList('');};}
var HALL_NAME=/(시청|구청|군청|도청|청사)$/;
function stationQuery(q){return /역$/.test(String(q||'').replace(/\s+/g,''));}
var GENERIC_NAME=/^(도서관|공원|근린공원|어린이공원|소공원|정자|자판기|운동기구집합소|쉼터|화장실|공중화장실|주차장)$/;
function samePlace(x,l){
  if(!x||!l||String(x.r)!==String(l.r!=null?l.r:CODE))return false;
  if(String(l.no)!=='-'&&String(x.no)!=='-')return String(x.no)===String(l.no);
  if(String(x.no)!==String(l.no))return false;
  var sc=!!(x.c&&l.c&&Math.abs(x.c[0]-l.c[0])<1e-5&&Math.abs(x.c[1]-l.c[1])<1e-5);
  if(x.name&&l.name){
    if(x.name!==l.name)return false;
    /* 번호 없는('-') 항목은 이름이 같아도 좌표가 다르면 다른 장소로 구분(같은 구 동명 2곳이 함께 삭제되던 문제) */
    if(x.c&&l.c)return sc;
    return true;
  }
  return sc;
}
function isFav(l){return libGet(FAV_KEY).some(function(x){return samePlace(x,l);});}
function pushRecent(l){if(!l)return;var a=libGet(REC_KEY).filter(function(x){return !samePlace(x,l);});a.unshift(placeOf(l));libSet(REC_KEY,a.slice(0,REC_MAX));}
function ago(ts){var d=Math.max(0,Date.now()-(ts||0));if(d<6e4)return '방금 전';if(d<36e5)return Math.floor(d/6e4)+'분 전';if(d<864e5)return Math.floor(d/36e5)+'시간 전';return Math.floor(d/864e5)+'일 전';}
var favBtn=document.createElement('button');favBtn.type='button';favBtn.id='bFav';
favBtn.style.cssText='display:none;min-height:44px;border:1px solid var(--line);border-radius:22px;background:#fff;color:#f59e0b;font-size:18px;font-weight:800;padding:0 12px;margin-left:auto;margin-right:6px;flex-shrink:0';
$('sh-head').insertBefore(favBtn,shareBtn);
function syncFav(l){var on=!!l&&isFav(l);favBtn.style.display=l?'inline-block':'none';var hint=$('sh-hint');if(hint)hint.style.display=l?'none':'';favBtn.textContent=on?'★':'☆';favBtn.setAttribute('aria-pressed',on?'true':'false');favBtn.title=on?'즐겨찾기에서 빼기':'즐겨찾기에 저장';favBtn.setAttribute('aria-label',on?'즐겨찾기에서 빼기':'즐겨찾기에 저장');}
favBtn.onclick=function(e){e.stopPropagation();if(!current)return;var on=!isFav(current),a=libGet(FAV_KEY).filter(function(x){return !samePlace(x,current);});if(on)a.unshift(placeOf(current));libSet(FAV_KEY,a);syncFav(current);toast(on?'즐겨찾기에 저장했어요':'즐겨찾기에서 뺐어요');};
(function(){var st=document.createElement('style');st.textContent='.hm-hd{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:800;color:#334155;margin:4px 2px 8px}.hm-hd .n{font-weight:700;color:var(--sub);font-size:12px}.hm-cta{margin-left:auto;min-height:44px;border:1px solid var(--line);border-radius:14px;background:#fff;color:var(--sub);font-size:12px;font-weight:700;padding:0 12px}';document.head.appendChild(st);})();
function savedItem(x,kind,i){
  return '<div class="item" role="button" tabindex="0" data-r="'+esc(x.r)+'" data-n="'+esc(x.no)+'">'
   +'<span class="no" style="background:#fef3c7;color:#b45309">'+(kind==='fav'?'★':'🕘')+'</span>'
   +'<div style="flex:1;min-width:0"><div class="nm">'+esc(x.name)+'</div><div class="mt">'+esc(x.rn||regName(x.r))+(x.cat?' · '+esc(x.cat):'')+(kind==='rec'?' · '+ago(x.ts):'')+'</div></div>'
   +(kind==='fav'?'<button type="button" class="hm-x" data-x="'+i+'" aria-label="즐겨찾기에서 빼기" style="border:0;background:none;color:#f59e0b;font-size:18px;min-height:44px;min-width:32px">★</button>':'')
   +'</div>';
}
function renderSaved(){
  var favs=libGet(FAV_KEY),recs=libGet(REC_KEY);
  $('sh-title').textContent='보관함';$('sh-sub').textContent='이 기기에만 저장돼요';
  var h='<div class="info" style="margin:0 2px 10px;font-size:12px;color:var(--sub)">즐겨찾기와 최근 본 곳은 서버로 보내지 않고 이 기기에만 저장해요.</div>';
  h+='<div class="hm-hd">★ 즐겨찾기 <span class="n">'+favs.length+'</span></div>';
  h+=favs.length?favs.map(function(x,i){return savedItem(x,'fav',i);}).join(''):'<div class="info" style="margin:0 2px 10px">저장한 장소가 없어요. 장소를 열고 ☆를 눌러 보세요.</div>';
  h+='<div class="hm-hd" style="margin-top:14px">최근 본 곳 <span class="n">'+recs.length+'</span>'+(recs.length?'<button type="button" class="hm-cta" id="hmRecClear">전체 지우기</button>':'')+'</div>';
  h+=recs.length?recs.map(function(x,i){return savedItem(x,'rec',i);}).join(''):'<div class="info" style="margin:0 2px 10px">최근 본 장소가 여기에 쌓여요.</div>';
  $('sh-body').innerHTML=h;$('sh-body').scrollTop=0;
  Array.prototype.forEach.call($('sh-body').querySelectorAll('.item'),function(e){
    e.onclick=function(){goPlace(e.getAttribute('data-r'),e.getAttribute('data-n'));};
    e.onkeydown=function(ev){if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();e.onclick();}};
  });
  Array.prototype.forEach.call($('sh-body').querySelectorAll('.hm-x'),function(b){b.onclick=function(ev){ev.stopPropagation();var x=favs[+b.getAttribute('data-x')];if(!x)return;libSet(FAV_KEY,libGet(FAV_KEY).filter(function(y){return !samePlace(y,x);}));renderSaved();syncFav(current);toast('즐겨찾기에서 뺐어요');};});
  var cl=$('hmRecClear');if(cl)cl.onclick=function(){libSet(REC_KEY,[]);renderSaved();toast('최근 본 곳을 지웠어요');};
}
var tabsEl=$('tabs');
if(tabsEl&&!$('tabSaved')){var tabS=document.createElement('button');tabS.type='button';tabS.id='tabSaved';tabS.setAttribute('data-t','saved');tabS.innerHTML='<span class="ic" style="font-size:22px;line-height:26px">★</span>보관함';tabS.onclick=function(){setTab('saved');};tabsEl.appendChild(tabS);}

/* ── 1205_PM_40 공유 링크에 시점(각도·거리) 포함 ── */
function viewAz(){return Math.round((((yaw*180/Math.PI)%360)+360)%360)%360;}
function viewUrl(){return location.origin+location.pathname+'?r='+CODE+'&p='+encodeURIComponent(current.no)+'&vx='+tgt.x.toFixed(1)+'&vy='+tgt.y.toFixed(1)+'&vz='+tgt.z.toFixed(1)+'&va='+yaw.toFixed(4)+'&ve='+pitch.toFixed(4)+'&vd='+Math.round(dist);}
var Q=new URLSearchParams(location.search),p=Q.get('p');
function vnum(k){var v=parseFloat(Q.get(k));return isFinite(v)?v:null;}
(function(){var ks=['vx','vy','vz','va','ve','vd'],ok=ks.every(function(k){return vnum(k)!==null;});if(ok)LINKVIEW=ks.map(function(k){return k+'='+encodeURIComponent(Q.get(k));}).join('&');})();
function applyView(){
  var vx=vnum('vx'),vy=vnum('vy'),vz=vnum('vz'),va=vnum('va'),ve=vnum('ve'),vd=vnum('vd');
  if(vx===null||vy===null||vz===null||va===null||ve===null||vd===null)return false;
  goal=null;tgt.set(vx,vy,vz);yaw=va;pitch=Math.max(0.25,Math.min(1.45,ve));dist=Math.max(120,Math.min(6000,vd));LBL_KEY='';
  window.__hmView={x:vx,y:vy,z:vz,a:yaw,e:pitch,d:dist};
  toast('공유된 시점으로 열었어요');return true;
}
if(p){var t=setInterval(function(){if(LM.length&&window.__ready===CODE){clearInterval(t);var l=LM.filter(function(x){return String(x.no)===p;})[0];if(l){var o=$('ob');if(o)o.style.display='none';fly(l);setTimeout(applyView,700);}else if(LINKVIEW){setTimeout(applyView,700);}}},200);setTimeout(function(){clearInterval(t);},60000);}
})();
