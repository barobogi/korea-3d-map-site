/* 1205_PM_43 자동비행 투어 — 지역 명소를 잇는 부드러운 비행 코스.
   · 경로: 명소를 방위각 순으로 이은 닫힌 캐트멀-롬(centripetal) 곡선. 카메라 위치 곡선과 시선 곡선을
     같은 진행값으로 함께 보간해 위치·시선(pitch/yaw)이 끊기지 않고 이어진다.
   · 조작: 시작/정지, 일시정지/재개, 속도 0.5x·1x·2x. 도착하면 그 명소의 이름·분류·주소 카드를 띄운다.
   · PC(지역 페이지 b/<코드>/index.html)와 모바일(mobile/app.html)이 이 파일 하나를 같이 쓴다. 페이지가 이미 가진
     명소 좌표와 좌표 변환 함수만 쓰고, GPS·외부 요청·저장소는 쓰지 않는다(저사양 모드 PM_13 연동). */
(function(){
'use strict';
if(window.AutoTour)return;
if(typeof THREE==='undefined')return;

var CFG=null;
var running=false,paused=false,speed=1,phase='idle';
var legI=0,stopI=0,legT=0,legD=1,dwellT=0,DWELL=3.4,cutMode=false,circuit=0;
var stops=[],gatePts=[],lookPts=[],legLen=[],camCurve=null,lookCurve=null;
var R0=200,H0=220,MIN_Y=165,BASE_MPS=60,MAX_STOPS=12,LOW_STOPS=6,lastT=0,elapsed=0;
var diag={frames:0,minY:1e9,maxY:-1e9,maxSpeed:0,maxAcc:0,maxTurn:0,prevCam:null,prevLook:null,prevSpeed:0,minStopDist:1e9};
var elBar=null,elStart=null,elPause=null,elStop=null,elSpeed=[],elCard=null,elCardNo=null,elCardName=null,elCardMeta=null,elMsg=null,msgT=0;
var STYLE_ID='autotour-style';

function now(){return performance.now();}
function isLow(){try{return !!(window.LowPower&&window.LowPower.isLow&&window.LowPower.isLow());}catch(e){return false;}}
function reduceMotion(){try{return matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){return false;}}
function num(v){return (typeof v==='number'&&isFinite(v));}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}

/* ── 페이지 연결 ───────────────────────────────────────────── */
function init(cfg){
  if(!cfg||!cfg.apply||CFG)return;
  CFG=cfg;
  buildUI();
  hook();
  if(cfg.onReady)try{cfg.onReady();}catch(e){}
}

/* 매 프레임 카메라를 마지막에 확정한다: 페이지 렌더 루프가 카메라를 만진 뒤 render 직전에 우리 값으로 맞춘다.
   (PC의 flyToBlock lerp·모바일의 tgt/yaw/pitch 추종과 싸우지 않고, 추가 렌더 없이 한 번만 그린다) */
function hook(){
  var r=CFG&&CFG.getRenderer?CFG.getRenderer():null;
  if(!r||r.__autotourHook)return !!r;
  var orig=r.render.bind(r);
  r.__autotourHook=1;
  r.render=function(scene,cam){
    if(running){try{step(now());}catch(e){}}
    return orig(scene,cam);
  };
  return true;
}

/* ── 경로 ─────────────────────────────────────────────────── */
function readStops(){
  var raw=[],i;
  try{raw=(CFG.getStops&&CFG.getStops())||[];}catch(e){raw=[];}
  var out=[],seen={};
  for(i=0;i<raw.length;i++){
    var it=raw[i]||{},lon=null,lat=null;
    if(it.coords&&it.coords.length>=2){lon=it.coords[0];lat=it.coords[1];}
    else if(it.lon!=null&&it.lat!=null){lon=it.lon;lat=it.lat;}
    if(!num(lon)||!num(lat))continue;
    var p=null;
    try{p=CFG.project(lon,lat);}catch(e){p=null;}
    if(!p||!num(p[0])||!num(p[1]))continue;
    var key=String(it.no!=null?it.no:(lon.toFixed(5)+','+lat.toFixed(5)));
    if(seen[key])continue;seen[key]=1;
    out.push({key:key,no:it.no!=null?it.no:out.length+1,name:it.name||'',cat:it.cat||it.category||'',addr:it.addr||it.address||'',lon:lon,lat:lat,x:p[0],z:p[1]});
  }
  return out;
}

/* 방위각 순으로 이으면 스스로 교차하지 않는 한 바퀴 코스가 된다 */
function orderLoop(list){
  var cx=0,cz=0,i,n=list.length;
  if(!n)return list;
  for(i=0;i<n;i++){cx+=list[i].x;cz+=list[i].z;}
  cx/=n;cz/=n;
  var arr=list.slice();
  arr.forEach(function(s){s._a=Math.atan2(s.z-cz,s.x-cx);s._r=Math.hypot(s.x-cx,s.z-cz);});
  arr.sort(function(a,b){return (a._a-b._a)||(a._r-b._r);});
  return arr;
}

/* 상한에 맞춰 방위각 순서를 균등하게 솎아 낸다(공간 분포 유지) */
function pickEven(list,cap){
  if(list.length<=cap)return list.slice();
  var out=[],step=list.length/cap,i;
  for(i=0;i<cap;i++)out.push(list[Math.floor(i*step)]);
  return out;
}

function buildPath(){
  var list=orderLoop(stops);
  list=pickEven(list,isLow()?LOW_STOPS:MAX_STOPS);
  if(list.length<3)return false;
  stops=list;
  var n=stops.length,i,spac=0;
  for(i=0;i<n;i++){var a=stops[i],b=stops[(i+1)%n];spac+=Math.hypot(b.x-a.x,b.z-a.z);}
  spac/=n;
  R0=Math.max(150,Math.min(380,spac*0.45));
  H0=Math.min(330,Math.max(178,120+R0*0.42));
  gatePts=[];lookPts=[];diag.minStopDist=1e9;
  for(i=0;i<n;i++){
    var p=stops[i],pv=stops[(i-1+n)%n],nx=stops[(i+1)%n];
    var tx=nx.x-pv.x,tz=nx.z-pv.z,tl=Math.hypot(tx,tz)||1;tx/=tl;tz/=tl;
    var lift=(i%3===0?1:(i%3===1?0.94:1.04));/* 높이를 조금씩 달리해 기계적인 느낌을 줄인다 */
    gatePts.push(new THREE.Vector3(p.x-tx*R0,H0*lift,p.z-tz*R0));
    lookPts.push(new THREE.Vector3(p.x,26,p.z));
  }
  camCurve=new THREE.CatmullRomCurve3(gatePts,true,'centripetal',0.5);
  lookCurve=new THREE.CatmullRomCurve3(lookPts,true,'centripetal',0.5);
  camCurve.arcLengthDivisions=400;lookCurve.arcLengthDivisions=400;
  legLen=[];
  var v=new THREE.Vector3(),w=new THREE.Vector3(),L,M=24;
  for(i=0;i<n;i++){
    L=0;camCurve.getPoint((i/n)%1,v);
    for(var k=1;k<=M;k++){camCurve.getPoint(((i+k/M)/n)%1,w);L+=v.distanceTo(w);v.copy(w);}
    legLen.push(L);
  }
  /* 경로가 다른 명소 코앞을 스치지 않는지(건물·모형 관통 최소화) 실측 */
  var q=new THREE.Vector3();
  for(var s=0;s<720;s++){
    camCurve.getPoint(s/720,q);
    for(i=0;i<n;i++){var d=Math.hypot(q.x-stops[i].x,q.z-stops[i].z);if(d<diag.minStopDist)diag.minStopDist=d;}
  }
  return true;
}

function legDuration(i){return Math.max(2.4,Math.min(12,legLen[i]/BASE_MPS));}

/* ── 진행 ─────────────────────────────────────────────────── */
function step(t){
  var dt=(t-lastT)/1000;
  if(!(dt>0))dt=1/60;
  if(dt>0.25)dt=0.25;
  lastT=t;
  if(!paused)advance(dt);
  place();
  measure(dt);
}
function advance(dt){
  elapsed+=dt*(phase==='fly'?(cutMode?Math.max(1,speed):speed):1);
  if(phase==='fly'){
    legT+=dt*(cutMode?Math.max(1,speed):speed);
    if(legT>=legD){legT=legD;phase='dwell';dwellT=0;stopI=legI;arrive();}
  }else if(phase==='dwell'){
    dwellT+=dt;
    if(dwellT>=DWELL){
      dwellT=0;phase='fly';depart();
      legI=(legI+1)%stops.length;legT=0;legD=legDuration(legI);
      if(cutMode)legT=legD; /* 동작 줄이기: 날지 않고 다음 명소로 바로 */
      if(legI===0)circuit++;
    }
  }
}

function place(){
  var cam=new THREE.Vector3(),look=new THREE.Vector3();
  if(phase==='dwell'){
    var j=stopI,p=gatePts[j];
    cam.copy(p);look.copy(lookPts[j]);
    var th=cutMode?0:Math.sin(Math.PI*Math.min(1,Math.max(0,dwellT/DWELL)))*0.18;/* 모은 각도로 돌았다 제자리로 */
    var dx=cam.x-look.x,dz=cam.z-look.z,c=Math.cos(th),s=Math.sin(th);
    cam.x=look.x+dx*c-dz*s;cam.z=look.z+dx*s+dz*c;
  }else{
    var u=((legI+Math.min(1,legT/legD))/stops.length)%1;
    camCurve.getPoint(u,cam);lookCurve.getPoint(u,look);
  }
  if(cam.y<MIN_Y)cam.y=MIN_Y;          /* 건물 최대 높이(150m) 위로: 관통 방지 */
  if(look.y<24)look.y=24;
  if(!num(cam.x)||!num(cam.y)||!num(cam.z))return;
  CFG.apply(cam,look);
}

function measure(dt){
  if(!CFG.getCamera)return;
  var c=null;try{c=CFG.getCamera();}catch(e){c=null;}
  if(!c)return;
  var p=c.position;
  diag.frames++;
  if(p.y<diag.minY)diag.minY=p.y;
  if(p.y>diag.maxY)diag.maxY=p.y;
  var dir=new THREE.Vector3();c.getWorldDirection(dir);
  if(diag.prevCam){
    var d=p.distanceTo(diag.prevCam),v=d/dt;
    if(v>diag.maxSpeed)diag.maxSpeed=v;
    if(dt>0){var a=Math.abs(v-diag.prevSpeed)/dt;if(a>diag.maxAcc)diag.maxAcc=a;}
    diag.prevSpeed=v;
  }
  if(diag.prevLook){
    var ang=dir.angleTo(diag.prevLook)*180/Math.PI/Math.max(0.001,dt);
    if(ang>diag.maxTurn)diag.maxTurn=ang;
  }
  diag.prevCam=p.clone();diag.prevLook=dir.clone();
}

/* ── 명소 카드 ────────────────────────────────────────────── */
function arrive(){
  var s=stops[stopI];if(!s)return;
  if(CFG.onArrive){try{CFG.onArrive(s,stopI,stops.length);}catch(e){}}
  if(!elCard)return;
  elCardNo.textContent=(stopI+1)+' / '+stops.length;
  elCardName.textContent=s.name||'명소';
  elCardMeta.textContent=[s.cat,s.addr].filter(Boolean).join(' · ')||'지역 명소';
  elCard.style.display='block';
  elCard.setAttribute('aria-label',(s.name||'명소')+'. '+[s.cat,s.addr].filter(Boolean).join(', '));
}
function depart(){
  if(CFG.onLeave){try{CFG.onLeave();}catch(e){}}
  if(elCard)elCard.style.display='none';
}

/* ── UI ───────────────────────────────────────────────────── */
function mkBtn(id,txt,label){
  var b=document.createElement('button');b.type='button';b.id=id;b.textContent=txt;
  if(label)b.setAttribute('aria-label',label);
  return b;
}
function buildUI(){
  if(elBar)return;
  var st=document.getElementById(STYLE_ID);
  if(!st){
    st=document.createElement('style');st.id=STYLE_ID;
    st.textContent=[
      '#autotour-bar{position:fixed;z-index:60;display:flex;align-items:center;gap:6px;',
      'background:rgba(255,255,255,.95);border:1px solid rgba(15,23,42,.16);border-radius:26px;padding:6px 8px;',
      'box-shadow:0 6px 20px rgba(15,23,42,.18);font-family:-apple-system,BlinkMacSystemFont,"Noto Sans KR","Malgun Gothic",sans-serif}',
      '#autotour-bar button{min-width:44px;min-height:44px;border-radius:22px;border:1px solid rgba(15,23,42,.14);background:#fff;',
      'color:#0369a1;font-weight:800;font-size:13px;cursor:pointer;padding:0 10px;font-family:inherit;line-height:1}',
      '#autotour-bar button:active{transform:scale(.95)}',
      '#autotour-bar button[aria-pressed="true"]{background:#0369a1;color:#fff;border-color:#0369a1}',
      '#autotour-bar .at-sep{width:1px;height:26px;background:rgba(15,23,42,.12);margin:0 2px}',
      '#autotour-msg{font-size:11.5px;color:#475569;font-weight:700;max-width:180px}',
      '#autotour-card{position:fixed;z-index:59;display:none;background:rgba(255,255,255,.97);',
      'border:1px solid rgba(2,132,199,.35);border-radius:14px;padding:10px 14px;box-shadow:0 8px 22px rgba(15,23,42,.18);',
      'font-family:-apple-system,BlinkMacSystemFont,"Noto Sans KR","Malgun Gothic",sans-serif;color:#0f172a}',
      '#autotour-card .at-no{font-size:11px;font-weight:800;color:#0369a1}',
      '#autotour-card .at-nm{font-size:15px;font-weight:800;margin-top:1px;line-height:1.25}',
      '#autotour-card .at-mt{font-size:12px;color:#475569;margin-top:3px;line-height:1.35}',
      'body.at-mobile #autotour-bar{left:12px;right:12px;bottom:calc(142px + env(safe-area-inset-bottom,0px));flex-wrap:nowrap;padding:5px 6px;gap:4px;justify-content:center}',
      'body.at-mobile.at-touring #fab{display:none}',
      'body.at-mobile #autotour-bar button{min-width:40px;padding:0 7px;font-size:12px}',
      'body.at-mobile #autotour-bar .at-sep{display:none}',
      'body.at-mobile #autotour-msg{max-width:120px;font-size:11px}',
      'body.at-mobile #autotour-card{left:12px;right:12px;bottom:calc(208px + env(safe-area-inset-bottom,0px))}',
      'body.at-pc #autotour-bar{left:50%;transform:translateX(-50%);bottom:44px}',
      'body.at-pc #autotour-card{left:50%;transform:translateX(-50%);bottom:108px;max-width:520px;min-width:300px}'
    ].join('\n');
    document.head.appendChild(st);
  }
  var mobile=CFG.variant!=='pc';
  document.body.classList.toggle('at-mobile',mobile);
  document.body.classList.toggle('at-pc',!mobile);

  elBar=document.createElement('div');
  elBar.id='autotour-bar';elBar.setAttribute('role','group');elBar.setAttribute('aria-label','자동비행 투어 조작');
  elStart=mkBtn('autotour-start','🚁 비행','자동비행 투어 시작');
  elPause=mkBtn('autotour-pause','⏸','일시정지');
  elStop=mkBtn('autotour-stop','■','자동비행 투어 정지');
  elMsg=document.createElement('span');elMsg.id='autotour-msg';elMsg.setAttribute('aria-live','polite');
  elBar.appendChild(elStart);elBar.appendChild(elMsg);
  var sep=document.createElement('span');sep.className='at-sep';elBar.appendChild(sep);
  elPause.style.display='none';elStop.style.display='none';
  elBar.appendChild(elPause);elBar.appendChild(elStop);
  [0.5,1,2].forEach(function(v){
    var b=mkBtn('autotour-speed-'+String(v).replace('.','_'),v+'x',v+'배속');
    b.style.display='none';b.setAttribute('aria-pressed',v===1?'true':'false');
    b.onclick=function(){setSpeed(v);};
    elSpeed.push(b);elBar.appendChild(b);
  });
  document.body.appendChild(elBar);

  elCard=document.createElement('div');elCard.id='autotour-card';elCard.setAttribute('role','status');elCard.setAttribute('aria-live','polite');
  elCardNo=document.createElement('div');elCardNo.className='at-no';
  elCardName=document.createElement('div');elCardName.className='at-nm';
  elCardMeta=document.createElement('div');elCardMeta.className='at-mt';
  elCard.appendChild(elCardNo);elCard.appendChild(elCardName);elCard.appendChild(elCardMeta);
  document.body.appendChild(elCard);

  elStart.onclick=function(){running?stop():start();};
  elPause.onclick=function(){setPaused(!paused);};
  elStop.onclick=function(){stop();};
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&running)stop();});
  /* 사용자가 지도를 직접 잡으면(캔버스 드래그) 투어를 멈춰 카메라 조작을 돌려준다 */
  document.addEventListener('pointerdown',function(e){if(running&&e.target&&e.target.tagName==='CANVAS')stop();},true);
  /* 페이지의 다른 투어 버튼(모바일 ▶·PC 투어·비행투어)을 누르면 이 투어는 먼저 멈춘다 */
  document.addEventListener('click',function(e){
    if(!running||!e.target)return;
    var t=e.target.closest?e.target.closest('button,a'):null;
    var id=t&&t.id;
    if(id==='bTour'||id==='btnTour'||id==='btn-sky-tour'||id==='btn-bukchon-tour')stop();
  },true);
  syncButtons();
}
function syncButtons(){
  if(!elBar)return;
  var mobile=CFG&&CFG.variant!=='pc';
  document.body.classList.toggle('at-touring',running);
  elStart.textContent=running?(mobile?'✕':'✕ 비행'):'🚁 비행';
  elStart.setAttribute('aria-label',running?'자동비행 투어 끝내기':'자동비행 투어 시작');
  elStart.setAttribute('aria-pressed',running?'true':'false');
  elPause.textContent=paused?'▶':'⏸';
  elPause.setAttribute('aria-label',paused?'이어서 재생':'일시정지');
  elPause.setAttribute('aria-pressed',paused?'true':'false');
  elPause.style.display=running?'':'none';
  elStop.style.display=running?'':'none';
  elSpeed.forEach(function(b,i){b.style.display=running?'':'none';b.setAttribute('aria-pressed',speed=== [0.5,1,2][i] ?'true':'false');});
}
function msg(t){
  if(!elMsg)return;
  elMsg.textContent=t||'';msgT=now();
  if(t)setTimeout(function(){if(now()-msgT>=2200&&elMsg)elMsg.textContent='';},2300);
}

/* ── 공개 조작 ────────────────────────────────────────────── */
function start(){
  if(!CFG)return false;
  if(running)return true;
  if(!hook()){msg('3D 화면을 찾지 못했어요');return false;}
  stops=readStops();
  if(stops.length<3){msg('이 지역에는 투어할 명소가 3곳보다 적어요');return false;}
  cutMode=reduceMotion();
  if(!buildPath()){msg('비행 경로를 만들 수 없어요');return false;}
  legI=0;legT=0;legD=cutMode?0.05:legDuration(0);dwellT=0;phase='fly';stopI=0;circuit=0;elapsed=0;paused=false;speed=speed||1;
  diag.frames=0;diag.minY=1e9;diag.maxY=-1e9;diag.maxSpeed=0;diag.maxAcc=0;diag.maxTurn=0;diag.prevCam=null;diag.prevLook=null;diag.prevSpeed=0;
  running=true;lastT=now();
  if(CFG.onStart){try{CFG.onStart();}catch(e){}}
  syncButtons();
  if(cutMode)msg('동작 줄이기: 날지 않고 명소를 차례로 보여요');
  return true;
}
function stop(){
  if(!running)return false;
  running=false;paused=false;phase='idle';
  if(CFG.onStop){try{CFG.onStop();}catch(e){}}
  if(elCard)elCard.style.display='none';
  syncButtons();
  return true;
}
function setPaused(v){
  if(!running)return;
  paused=!!v;syncButtons();
}
function setSpeed(v){
  if([0.5,1,2].indexOf(v)<0)return;
  speed=v;syncButtons();
}
function state(){
  return {running:running,paused:paused,speed:speed,phase:phase,leg:legI,stop:stopI,
    stopName:(stops[stopI]&&stops[stopI].name)||'',stops:stops.map(function(s){return s.name;}),
    stopsCount:stops.length,circuit:circuit,legT:legT,legD:legD,dwellT:dwellT,cut:cutMode,elapsed:elapsed,
    path:{radius:R0,height:H0,legLen:legLen.slice(),minStopDist:diag.minStopDist}};
}
function stats(){
  return {frames:diag.frames,minY:diag.minY,maxY:diag.maxY,maxSpeed:diag.maxSpeed,maxAcc:diag.maxAcc,maxTurn:diag.maxTurn,minStopDist:diag.minStopDist};
}
/* 검증용: 경로를 n점으로 샘플 (카메라·시선 좌표) */
function sample(n){
  n=n||240;var out={cam:[],look:[]},i,a=new THREE.Vector3(),b=new THREE.Vector3();
  if(!camCurve)return out;
  for(i=0;i<=n;i++){camCurve.getPoint((i/n)%1,a);lookCurve.getPoint((i/n)%1,b);
    out.cam.push([+a.x.toFixed(3),+a.y.toFixed(3),+a.z.toFixed(3)]);
    out.look.push([+b.x.toFixed(3),+b.y.toFixed(3),+b.z.toFixed(3)]);}
  return out;
}

/* ── PC 지역 페이지 연결 ──────────────────────────────────────
   표준 지역 페이지(255/256)는 vendor/k3d_style.js 가 이 파일을 한 번 받아 쓴다.
   k3d_style.js 를 쓰지 않는 페이지(b/11110)는 이 파일만 불러오면 아래 자동 연결이 붙는다. */
function clearPageTargets(){
  try{if(typeof isOrbiting!=='undefined')isOrbiting=false;}catch(e){}
  try{if(typeof targetCam!=='undefined')targetCam=null;}catch(e){}
  try{if(typeof targetLook!=='undefined')targetLook=null;}catch(e){}
  try{if(typeof targetCamPos!=='undefined')targetCamPos=null;}catch(e){}
  try{if(typeof targetLookAt!=='undefined')targetLookAt=null;}catch(e){}
  try{if(typeof scene!=='undefined'&&scene&&scene.rotation&&scene.rotation.y)scene.rotation.y=0;}catch(e){}
}
function autoInitPC(){
  if(CFG)return false;
  try{
    if(typeof BLOCKS==='undefined'||typeof toXZ!=='function')return false;
    if(typeof camera==='undefined'||typeof renderer==='undefined')return false;
    init({variant:'pc',
      project:function(lon,lat){return toXZ(lon,lat);},
      getStops:function(){return BLOCKS.map(function(b){return {no:b.no,name:b.name,cat:b.cat,addr:b.addr,coords:b.coords};});},
      getRenderer:function(){return renderer;},
      getCamera:function(){return camera;},
      apply:function(cam,look){clearPageTargets();camera.position.set(cam.x,cam.y,cam.z);camera.lookAt(look);}
    });
    return true;
  }catch(e){return false;}
}

window.AutoTour={init:init,start:start,stop:stop,pause:function(){setPaused(true);},resume:function(){setPaused(false);},
  setSpeed:setSpeed,state:state,stats:stats,sample:sample,
  available:function(){return !!(CFG&&hook());}};
/* PC 페이지가 renderer를 DOMContentLoaded에서 만드는 경우(표준 지역 페이지)를 위해 한 번 더 시도한다 */
if(!autoInitPC()){
  window.addEventListener('DOMContentLoaded',autoInitPC);
  window.addEventListener('load',autoInitPC);
}
})();
