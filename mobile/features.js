/* 모바일 아이템: 전국 통합 검색 · 분류 필터 · 낮/노을/밤 · 드론 투어 · 장소 공유 링크 */
(function(){
'use strict';
/* ── 낮·노을·밤 ── */
var MODES={day:{ic:'☀️',nm:'낮',sky:0xdcebf6,fog:0xdfe9ee,tone:[1,1,1],night:0},
  dusk:{ic:'🌇',nm:'노을',sky:0xf6c9a8,fog:0xeec6ae,tone:[1.0,0.84,0.74],night:0.35},
  night:{ic:'🌙',nm:'밤',sky:0x111a30,fog:0x18223a,tone:[0.30,0.36,0.52],night:1}};
var mode=(function(){try{var t=new URLSearchParams(location.search).get('t');if(t&&MODES[t])return t;}catch(e){}return 'day';})(),U={uTone:{value:new THREE.Vector3(1,1,1)},uNight:{value:0}};
BLD_FS=BLD_FS.replace('uniform vec3 fogC;','uniform vec3 fogC;uniform vec3 uTone;uniform float uNight;')
 .replace(' c=mix(c,fogC,',' c*=uTone;if(vN.y<0.5&&uNight>0.0){float cell=fract(sin(dot(floor(vec2(vI.x/3.4,vY/3.2)),vec2(12.9898,78.233)))*43758.5453);float lw=band(fract(vY/3.2),0.30,0.80)*band(fract(vI.x/3.4),0.20,0.80)*step(1.0,vY)*step(vY,vI.y-1.2);float far=smoothstep(0.30,0.75,fwidth(vY/3.2));c=mix(c,vec3(1.0,0.82,0.45),uNight*mix(lw*step(0.55,cell),0.07,far));}\n c=mix(c,fogC,');
var _mat=bldMaterial;
bldMaterial=function(){var m=_mat();m.uniforms.uTone=U.uTone;m.uniforms.uNight=U.uNight;m.uniforms.fogC.value=rawColor(MODES[mode].fog);return m;};
function tintScene(){
  var M=MODES[mode];if(!scene)return;
  scene.background.setHex(M.sky);scene.fog.color.setHex(M.fog);
  scene.traverse(function(o){var m=o.material;if(!m||o.isSprite||m.isShaderMaterial||!m.color)return;
    if(!m.userData.base)m.userData.base=m.color.clone();
    m.color.copy(m.userData.base);m.color.r*=M.tone[0];m.color.g*=M.tone[1];m.color.b*=M.tone[2];
    if(mode==='night'&&((o.renderOrder>=-9&&o.renderOrder<-1)||(o.renderOrder>=5&&o.renderOrder<=10))&&m.userData.base.r>0.9&&m.userData.base.b<0.4){m.color.setHex(0x8a6a2a);}});/* 1205_PM_17: 길 레이어 renderOrder 5~10도 포함 */
  U.uTone.value.set(M.tone[0],M.tone[1],M.tone[2]);U.uNight.value=M.night;
  if(curMesh&&curMesh.material.uniforms)curMesh.material.uniforms.fogC.value=rawColor(M.fog);
  if(window.SKY)SKY.set(scene,mode);/* 하늘 그라데이션·태양·별 */
  if(window.__setSunShadow)window.__setSunShadow(mode);/* 1205_PM_17: 시간대에 맞춰 건물 그림자 방향·길이 전환 */
}
var seenKids=-1;setInterval(function(){if(scene&&scene.children.length!==seenKids){seenKids=scene.children.length;tintScene();}},700);

function fab(id,label,text){var b=document.createElement('button');b.id=id;b.type='button';b.setAttribute('aria-label',label);b.textContent=text;b.style.fontSize='19px';$('fab').appendChild(b);return b;}
var bTime=fab('bTime','낮 노을 밤 전환','☀️');bTime.textContent=MODES[mode].ic;
setInterval(function(){if(window.__sunShadowRefresh)window.__sunShadowRefresh();},1000);/* 저사양 토글이 바뀌면 그림자도 따라 끄고 켠다 */
bTime.onclick=function(){var k=['day','dusk','night'];mode=k[(k.indexOf(mode)+1)%3];bTime.textContent=MODES[mode].ic;tintScene();toast(MODES[mode].nm+' 화면');};
function toast(t){setState(t);setTimeout(function(){if($('state').textContent===t)setState('');},1800);}

/* ── 장소 선택 + 공유 ── */
var current=null,_fly=fly;
fly=function(l){current=l;_fly(l);shareBtn.style.display='inline-block';try{history.replaceState(null,'','?r='+CODE+'&p='+encodeURIComponent(l.no));}catch(e){}};
var shareBtn=document.createElement('button');shareBtn.type='button';shareBtn.id='bShare';shareBtn.textContent='🔗 공유';
shareBtn.style.cssText='display:none;min-height:44px;border:1px solid var(--line);border-radius:22px;background:#fff;color:var(--accent2);font-weight:800;padding:0 12px;margin-left:auto;margin-right:8px;white-space:nowrap;flex-shrink:0';
$('sh-head').insertBefore(shareBtn,$('sh-hint'));
shareBtn.onclick=function(e){e.stopPropagation();if(!current)return;var u=location.origin+location.pathname+'?r='+CODE+'&p='+encodeURIComponent(current.no);window.__shareUrl=u;
  var copy=function(){if(navigator.clipboard)navigator.clipboard.writeText(u).then(function(){toast('링크를 복사했어요');},function(){prompt('아래 링크를 복사하세요',u);});else prompt('아래 링크를 복사하세요',u);};
  if(navigator.share){navigator.share({title:current.name+' · 3D 지도',url:u}).catch(function(e){if(!e||e.name!=='AbortError')copy();});}
  else copy();};

/* ── 드론 투어 ── */
var tour=null;
var bTour=fab('bTour','드론 투어 시작 정지','▶');
function stopTour(){if(!tour)return;clearInterval(tour.t);cancelAnimationFrame(tour.raf);tour=null;bTour.textContent='▶';bTour.style.background='';}
function startTour(){
  if(!LM.length){toast('이 지역은 명소가 없어요');return;}
  var left=LM.slice(),route=[],x=CLON,y=CLAT;
  while(left.length&&route.length<15){var bi=0,bd=1e9;left.forEach(function(l,i){var d=Math.hypot((l.c[0]-x)*KX,(l.c[1]-y)*KZ);if(d<bd){bd=d;bi=i;}});var n=left.splice(bi,1)[0];route.push(n);x=n.c[0];y=n.c[1];}
  spin=false;$('bSpin').style.background='';
  var i=0;function step(){var l=route[i%route.length];fly(l);goal.d=420;pitch=0.55;$('sh-sub').textContent='투어 '+(i%route.length+1)+'/'+route.length+' · '+(l.cat||'');i++;}
  tour={t:setInterval(step,5000),raf:0};(function turn(){if(!tour)return;yaw+=0.0035;tour.raf=requestAnimationFrame(turn);})();
  bTour.textContent='■';bTour.style.background='#e0f2fe';setTab('map');step();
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
var _list=renderList;
renderList=function(f){
  var all=LM;LM=all.filter(inGroup);try{_list(f);}finally{LM=all;}
  Array.prototype.forEach.call($('sh-body').querySelectorAll('.item'),function(e){e.onclick=function(){var l=all.filter(function(x){return String(x.no)===e.getAttribute('data-n');})[0];if(l){stopTour();fly(l);}};});
  var bar=document.createElement('div');bar.className='rg-flt';bar.style.cssText='flex-wrap:wrap;display:flex;gap:6px;margin-bottom:8px';
  GROUPS.forEach(function(g){var n=g[2]?all.filter(function(l){return g[2].test(String(l.cat||'').split('/')[0]);}).length:all.length;if(!n)return;
    var b=document.createElement('button');b.type='button';b.textContent=g[1]+((f||'').trim()?'':' '+n);b.className=group===g[0]?'on':'';
    b.onclick=function(){group=g[0];renderList($('q').value);markers.forEach(function(m,i){m.visible=!!LM[i]&&inGroup(LM[i]);});LBL_KEY='';};bar.appendChild(b);});
  $('sh-body').insertBefore(bar,$('sh-body').firstChild);
  var q=(f||'').trim().toLowerCase();
  if(q&&!$('sh-body').querySelector('.item')){Array.prototype.forEach.call($('sh-body').querySelectorAll('.info'),function(e){e.textContent='이 지역에는 일치하는 명소가 없어요.';});}
  if(q.length<2)return;
  var box=document.createElement('div');box.id='nation';$('sh-body').appendChild(box);
  var noLocal=!$('sh-body').querySelector(':scope > .item');
  box.innerHTML='<div class="mt" style="margin:10px 2px 6px">전국에서 찾는 중…</div>';
  loadIdx().then(function(){
    if(!IDX||($('q').value||'').trim().toLowerCase()!==q)return;
    var R={};REGIONS.forEach(function(r){R[r.code]=r.name;});
    var hit=IDX.filter(function(x){return x[0]!==CODE&&(x[2]+' '+(R[x[0]]||'')+' '+x[3]).toLowerCase().indexOf(q)>=0;});
    box.innerHTML='<div style="margin:10px 2px 6px;font-weight:800;font-size:13px">다른 지역 '+hit.length+'곳'+(hit.length>40?' (40곳 표시)':'')+'</div>'+hit.slice(0,40).map(function(x,i){return '<div class="item" role="button" tabindex="0" data-i="'+i+'"><div><div class="nm">'+esc(x[2])+'</div><div class="mt">'+esc(R[x[0]]||x[0])+(x[3]?' · '+esc(x[3]):'')+'</div></div></div>';}).join('');
    if(noLocal&&hit.length){$('sh-body').insertBefore(box,$('sh-body').firstChild);$('sh-title').textContent='검색 결과';$('sh-sub').textContent='다른 지역에서 '+hit.length+'곳';}
    Array.prototype.forEach.call(box.querySelectorAll('.item'),function(e){e.onclick=function(){var x=hit[+e.getAttribute('data-i')];stopTour();group='all';$('q').value='';goPlace(x[0],x[1]);};});
  });
};
function goPlace(code,no){
  var go=function(){var l=LM.filter(function(x){return String(x.no)===String(no);})[0];if(l)fly(l);};
  if(code===CODE&&LM.length){go();return;}
  var p=switchRegion(code),t=setInterval(function(){if(CODE===code&&LM.length){clearInterval(t);setTimeout(go,300);}},200);setTimeout(function(){clearInterval(t);},30000);
}
window.__goPlace=goPlace;
$('q').placeholder='전국 명소 검색';
var _tab=setTab;setTab=function(t){if(t!=='map')stopTour();_tab(t);if(t!=='region')$('q').placeholder='전국 명소 검색';};
Array.prototype.forEach.call(document.querySelectorAll('#tabs button'),function(b){b.onclick=function(){setTab(b.getAttribute('data-t'));};});
var _sw=switchRegion;switchRegion=function(c){stopTour();current=null;shareBtn.style.display='none';group='all';return _sw(c);};

/* 공유 링크로 들어온 경우 */
var p=new URLSearchParams(location.search).get('p');
if(p){var t=setInterval(function(){if(LM.length){clearInterval(t);var l=LM.filter(function(x){return String(x.no)===p;})[0];if(l){var o=$('ob');if(o)o.style.display='none';fly(l);}}},200);setTimeout(function(){clearInterval(t);},30000);}
})();
