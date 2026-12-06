/* 1205_PM_49 일반 건물 탭 정보 카드 (PC · 휴대폰 공용)
   - 건물 메시의 info 어트리뷰트(y = 건물 높이)로 누른 건물의 높이를 읽어 층수를 어림한다.
   - 타일 속성에 이름·층수가 있으면 함께 보여 주고, 없으면 '일반 건물 · 높이 약 XXm · N층'.
   - 빈 땅을 누르면 hide(), 다른 건물을 누르면 내용만 갱신한다(이전 카드가 겹쳐 쌓이지 않음).
   - 화면 위치는 휴대폰이면 시트 위 고정, PC면 누른 자리 옆(화면 밖으로 나가지 않게 보정). */
(function(){
'use strict';
if(typeof THREE==='undefined')return;
var B={version:1};window.K3DBLD=B;
var el=null,ray=null,ndc=null;
var CSS=['#bl-card{position:fixed;z-index:70;box-sizing:border-box;display:flex;align-items:center;gap:10px;',
 'background:rgba(255,255,255,.97);border:1px solid rgba(15,23,42,.14);border-radius:16px;',
 'box-shadow:0 10px 28px rgba(15,23,42,.20);padding:10px 10px 10px 12px;font-family:inherit;',
 'opacity:0;transform:translateY(6px);transition:opacity .16s ease,transform .16s ease;pointer-events:none;',
 'max-width:calc(100vw - 24px)}',
 '#bl-card.on{opacity:1;transform:none;pointer-events:auto}',
 '#bl-card.m{left:12px;right:76px;bottom:calc(142px + env(safe-area-inset-bottom,0px))}',
 '#bl-card .bl-ic{flex:0 0 34px;width:34px;height:34px;border-radius:11px;background:#e0f2fe;color:#0369a1;display:flex;align-items:center;justify-content:center}',
 '#bl-card .bl-ic svg{width:20px;height:20px;display:block}',
 '#bl-card .bl-tx{min-width:0;flex:1}',
 '#bl-card .bl-t{font-size:14px;font-weight:800;color:#0f172a;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
 '#bl-card .bl-s{font-size:12px;color:#475569;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
 '#bl-card .bl-a{font-size:10px;color:#94a3b8;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
 '#bl-card .bl-x{flex:0 0 32px;width:32px;height:32px;min-height:32px;border:0;border-radius:50%;background:#f1f5f9;color:#64748b;font-size:14px;line-height:1;cursor:pointer;padding:0}',
 '#bl-card .bl-x:hover{background:#e2e8f0}'].join('');
var ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V9l8-6 8 6v12"/><path d="M9 21v-6h6v6"/><path d="M3.5 21h17"/></svg>';
function ui(){
  if(el)return el;
  var s=document.createElement('style');s.id='bl-card-style';s.textContent=CSS;document.head.appendChild(s);
  el=document.createElement('div');el.id='bl-card';
  el.setAttribute('role','status');el.setAttribute('aria-live','polite');
  el.innerHTML='<span class="bl-ic">'+ICON+'</span><div class="bl-tx"><div class="bl-t"></div><div class="bl-s"></div>'+
    '<div class="bl-a">건물 데이터 OpenStreetMap · ODbL</div></div>'+
    '<button class="bl-x" type="button" aria-label="건물 정보 닫기">✕</button>';
  document.body.appendChild(el);
  el.querySelector('.bl-x').onclick=function(){B.hide();};
  ['pointerdown','touchstart','wheel'].forEach(function(t){
    el.addEventListener(t,function(e){e.stopPropagation();},{passive:true});});
  return el;
}
B.floors=function(h){return Math.max(1,Math.round(h/3.3));};
B.describe=function(h,name,floors){
  var f=(floors&&floors>0)?Math.round(floors):B.floors(h);
  return {title:name||'일반 건물',sub:'높이 약 '+Math.round(h)+'m · '+f+'층'};
};
/* card: {title, sub} · anchor: {x,y} (PC 누른 자리) 또는 null(휴대폰 시트 위 고정) */
B.show=function(card,anchor){
  var e=ui();
  e.querySelector('.bl-t').textContent=card.title;
  e.querySelector('.bl-s').textContent=card.sub;
  e.className='';
  if(!anchor){
    e.className='m';
    e.classList.add('on');
    return;
  }
  e.classList.add('on');
  var w=e.offsetWidth||240,h=e.offsetHeight||64,VW=window.innerWidth,VH=window.innerHeight;
  var x=Math.max(12,Math.min(VW-12-w,anchor.x-w/2));
  var y=anchor.y-h-14;if(y<68)y=Math.min(VH-12-h,anchor.y+18);/* 상단 바를 가리지 않게 아래로 */
  if(y+h>VH-12)y=Math.max(12,VH-12-h);
  e.style.left=x+'px';e.style.top=y+'px';
};
B.hide=function(){if(!el)return;el.classList.remove('on');};
B.isOpen=function(){return !!(el&&el.classList.contains('on'));};
/* 누른 화면 좌표에서 가장 가까운 건물 면을 찾아 높이를 돌려준다. 건물이 없으면 null(빈 땅). */
B.pick=function(cam,x,y,roots){
  if(!cam||!roots||!roots.length)return null;
  if(!ray){ray=new THREE.Raycaster();ndc=new THREE.Vector2();}
  ndc.set((x/window.innerWidth)*2-1,-(y/window.innerHeight)*2+1);
  ray.setFromCamera(ndc,cam);
  var hits=ray.intersectObjects(roots,true);
  for(var i=0;i<hits.length;i++){
    var o=hits[i].object;
    if(!o||!o.geometry||!o.geometry.attributes)continue;
    var ia=o.geometry.attributes.info;
    if(!ia)continue;
    var h=ia.getY(hits[i].face?hits[i].face.a:0);
    if(!(h>0))continue;
    return {height:h,point:hits[i].point,distance:hits[i].distance,object:o};
  }
  return null;
};
})();
