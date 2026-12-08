/* 1205_PM_31: CCTV 레이어 — 지도 위에 ITS 교통 CCTV 위치를 표시하고, 누르면 실시간 HLS 영상을 재생한다.
 *
 * 이 파일은 지도 페이지(vendor/sky.js 로더 → 255개 지역 페이지 + 모바일 앱)에 자동으로 붙는다.
 *  - 중계 주소(window.K3D_CCTV.proxy 또는 window.K3D_CCTV_PROXY)가 설정됐을 때만 화면에 CCTV 단추가 나타난다.
 *    (설정이 없으면 지도 화면에 아무것도 그리지 않는다 — 기존 페이지 무영향)
 *  - 중계 서버 코드는 저장소 `cctv-proxy/` 에 있고 배포는 각자 무료 티어에서 한다. 키는 서버 비밀 환경값에만 둔다.
 *  - ?cctv=1            CCTV 단추를 강제로 보여 준다(검토용)
 *    ?cctv_demo=1       중계 서버 없이 저장소 안의 모의 응답·샘플 HLS 로 동작 확인
 *
 * 페이지 결합은 두 가지만 쓴다: ① 지도 좌표 변환 함수(window.toXZ 또는 window.xz) ② 렌더러가 그릴 때 넘기는 scene/camera.
 * 어느 지도 구현에도 붙일 수 있도록 scene·camera 는 THREE.WebGLRenderer.prototype.render 를 한 번 감싸 받아 둔다.
 */
(function(){
'use strict';
if(window.CCTV&&window.CCTV.version)return;

var SELF=(document.currentScript&&document.currentScript.src)||'';
var BASE=SELF.replace(/cctv\.js.*$/,'');
var ROOT=BASE.replace(/vendor\/$/,'');

var CFG={
  proxy:'',                                   /* 예: 'https://cctv-proxy.example.workers.dev/cctv' — 배포 후 채운다 */
  samplePacket:'cctv/samples/cctvInfo.mock.json',
  maxMarkers:12,
  padLon:0.030,
  padLat:0.022,
  timeoutMs:6000,
  cacheMs:20000,
  markerY:30
};
if(window.K3D_CCTV&&typeof window.K3D_CCTV==='object'){
  for(var k in window.K3D_CCTV){if(window.K3D_CCTV.hasOwnProperty(k))CFG[k]=window.K3D_CCTV[k];}
}
if(typeof window.K3D_CCTV_PROXY==='string'&&window.K3D_CCTV_PROXY)CFG.proxy=window.K3D_CCTV_PROXY;

var Q=(function(){try{return new URLSearchParams(location.search);}catch(e){return {get:function(){return null;}};}})();
var FORCE=Q.get('cctv')==='1';
var DEMO=Q.get('cctv_demo')==='1';
var QPROXY=Q.get('cctv_proxy');
if(QPROXY)CFG.proxy=QPROXY;

var S={mode:DEMO?'demo':(CFG.proxy?'live':'off'),status:'idle',enabled:false,count:0,shown:0,
       error:'',region:null,center:null,lastFetch:0,opened:0,closed:0,rendered:false};
window.__cctvState=S;

var chip=null,layer=null,noteEl=null,rafId=0,geo=null,pins=[],cams=[],loading=false,lastCenterKey='',tickN=0,busyTimer=null,playerLoad=null;

function isMobile(){try{return window.matchMedia&&window.matchMedia('(max-width:640px)').matches;}catch(e){return false;}}
function $(id){return document.getElementById(id);}

/* ── 스타일 ─────────────────────────────────────────────────────────── */
function ensureStyle(){
  if($('k3d-cctv-style'))return;
  var css=''+
  '#k3d-cctv-chip{position:fixed;left:12px;bottom:calc(148px + env(safe-area-inset-bottom,0px));z-index:60;display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 14px;border-radius:22px;border:1px solid rgba(15,23,42,.14);background:rgba(255,255,255,.96);color:#0f172a;font-size:13px;font-weight:800;box-shadow:0 4px 14px rgba(15,23,42,.16);cursor:pointer;font-family:-apple-system,BlinkMacSystemFont,"Noto Sans KR","Malgun Gothic",sans-serif}'+
  '#k3d-cctv-chip[aria-busy="true"]{opacity:.75}'+
  '#k3d-cctv-chip .k3d-cv-dot{width:8px;height:8px;border-radius:50%;background:#94a3b8;display:inline-block}'+
  '#k3d-cctv-chip[data-s="ready"] .k3d-cv-dot{background:#ef4444;box-shadow:0 0 0 3px rgba(239,68,68,.16)}'+
  '#k3d-cctv-chip[data-s="error"] .k3d-cv-dot{background:#f59e0b}'+
  '@media (min-width:641px){#k3d-cctv-chip{left:16px;bottom:16px}}'+
  '#k3d-cctv-layer{position:fixed;inset:0;z-index:55;pointer-events:none;overflow:hidden}'+
  '.k3d-cv-pin{position:absolute;left:0;top:0;transform:translate(-50%,-100%);display:flex;align-items:center;gap:4px;min-width:44px;min-height:44px;padding:0 6px;border:0;background:none;cursor:pointer;pointer-events:auto;will-change:transform;-webkit-tap-highlight-color:transparent}'+
  '.k3d-cv-pin .k3d-cv-b{display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;background:#111c33;border:2px solid #fff;box-shadow:0 3px 10px rgba(2,6,23,.45);font-size:14px;line-height:1}'+
  '.k3d-cv-pin .k3d-cv-b::after{content:"";position:absolute;margin-top:34px;width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:7px solid #111c33}'+
  '.k3d-cv-pin:active .k3d-cv-b{transform:scale(.94)}'+
  '.k3d-cv-pin[data-near="1"] .k3d-cv-b{border-color:#38bdf8}'+
  '.k3d-cv-pin .k3d-cv-t{display:none;max-width:150px;padding:4px 8px;border-radius:8px;background:rgba(15,23,42,.9);color:#f8fafc;font-size:11px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
  '@media (min-width:641px){.k3d-cv-pin .k3d-cv-t{display:block}}'+
  '#k3d-cctv-note{position:fixed;left:0;right:0;bottom:0;top:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(2,6,23,.55)}'+
  '#k3d-cctv-note .k3d-cv-card{width:min(420px,100%);background:#fff;color:#0f172a;border-radius:16px;padding:18px;box-shadow:0 18px 48px rgba(2,6,23,.35);font-family:-apple-system,BlinkMacSystemFont,"Noto Sans KR","Malgun Gothic",sans-serif}'+
  '#k3d-cctv-note h3{margin:0 0 8px;font-size:16px}'+
  '#k3d-cctv-note p{margin:0 0 10px;font-size:13px;line-height:1.6;color:#334155}'+
  '#k3d-cctv-note code{font-size:12px;background:#f1f5f9;padding:1px 5px;border-radius:4px}'+
  '#k3d-cctv-note .k3d-cv-acts{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}'+
  '#k3d-cctv-note button{min-height:44px;padding:0 16px;border-radius:22px;border:1px solid rgba(15,23,42,.14);background:#fff;font-size:13px;font-weight:800;cursor:pointer}'+
  '#k3d-cctv-note button.pri{background:#0369a1;border-color:#0369a1;color:#fff}'+
  '#k3d-cctv-toast{position:fixed;left:50%;bottom:calc(200px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:80;max-width:calc(100vw - 32px);padding:10px 14px;border-radius:12px;background:rgba(15,23,42,.94);color:#fff;font-size:12px;line-height:1.45;font-weight:700;box-shadow:0 8px 20px rgba(2,6,23,.3);display:none}';
  var s=document.createElement('style');s.id='k3d-cctv-style';s.textContent=css;(document.head||document.documentElement).appendChild(s);
}

function toast(msg,ms){
  ensureStyle();
  if(!noteEl||noteEl.id!=='k3d-cctv-toast'){
    noteEl=document.createElement('div');noteEl.id='k3d-cctv-toast';document.body.appendChild(noteEl);
  }
  noteEl.textContent=msg;noteEl.style.display='block';
  clearTimeout(busyTimer);
  busyTimer=setTimeout(function(){if(noteEl)noteEl.style.display='none';},ms||3200);
}

/* ── 지도 좌표 결합 ─────────────────────────────────────────────────── */
function probeGeo(){
  var f=null,kind='';
  try{if(typeof window.toXZ==='function'){f=window.toXZ;kind='toXZ';}}catch(e){}
  if(!f){try{if(typeof window.xz==='function'){f=window.xz;kind='xz';}}catch(e){}}
  if(!f)return null;
  var a=f(0,0),b=f(1,0),c=f(0,1);
  if(!a||!b||!c)return null;
  var sx=b[0]-a[0],sy=-(c[1]-a[1]);
  if(!(sx>50000&&sx<150000&&sy>50000&&sy<150000))return null;
  return {f:f,kind:kind,center:[-a[0]/sx,a[1]/sy],sx:sx,sy:sy};
}

function hookRenderer(){
  try{
    /* three.js 의 WebGLRenderer 는 인스턴스를 만들 때 render 를 자기 속성으로 갖는 판본이 있어
       prototype 만 감싸면 못 잡는다. 그래서 카메라 쪽을 잡는다: 렌더러가 매 프레임
       camera.updateMatrixWorld() 를 부르므로 PerspectiveCamera 의 그 메서드만 감싸면
       이미 만들어진 카메라도 그대로 잡힌다(장면 전체를 훑지 않아 비용도 없다). */
    if(window.THREE&&THREE.PerspectiveCamera&&THREE.Object3D&&!THREE.PerspectiveCamera.__cctvHooked){
      var base=THREE.PerspectiveCamera.prototype.updateMatrixWorld;   /* Camera 판: 역행렬(matrixWorldInverse)까지 갱신 */
      THREE.PerspectiveCamera.prototype.updateMatrixWorld=function(force){
        try{window.__K3D_RT=window.__K3D_RT||{};window.__K3D_RT.camera=this;window.__K3D_RT.at=Date.now();}catch(e){}
        return base.call(this,force);
      };
      THREE.PerspectiveCamera.__cctvHooked=true;
    }
    /* 판본에 따라 prototype.render 가 살아 있는 경우도 있어 함께 감싼다(중복 호출은 무해) */
    if(window.THREE&&THREE.WebGLRenderer&&!THREE.WebGLRenderer.__cctvHooked){
      var orig=THREE.WebGLRenderer.prototype.render;
      if(typeof orig==='function'){
        THREE.WebGLRenderer.prototype.render=function(scene,camera){
          window.__K3D_RT={scene:scene,camera:camera,renderer:this,at:Date.now()};
          return orig.apply(this,arguments);
        };
      }
      THREE.WebGLRenderer.__cctvHooked=true;
    }
  }catch(e){}
}

/* ── 중계 응답 ──────────────────────────────────────────────────────── */
function httpJson(url,timeoutMs){
  return new Promise(function(resolve,reject){
    var done=false,ctl=null;
    var to=setTimeout(function(){done=true;if(ctl)try{ctl.abort();}catch(e){}reject(new Error('timeout'));},timeoutMs||CFG.timeoutMs);
    try{ctl=new AbortController();}catch(e){ctl=null;}
    var init={cache:'no-store',credentials:'omit',headers:{'Accept':'application/json'}};
    if(ctl)init.signal=ctl.signal;
    fetch(url,init).then(function(r){
      if(done)return;
      if(!r.ok){done=true;clearTimeout(to);reject(new Error('http_'+r.status));return;}
      return r.json().then(function(j){if(done)return;done=true;clearTimeout(to);resolve(j);});
    }).catch(function(e){if(done)return;done=true;clearTimeout(to);reject(e);});
  });
}

function bboxOf(c,padLon,padLat){
  return [c[0]-padLon,c[0]+padLon,c[1]-padLat,c[1]+padLat];
}

function sourceUrl(bbox){
  if(S.mode==='demo')return ROOT+CFG.samplePacket;
  if(!CFG.proxy)return null;
  var sep=CFG.proxy.indexOf('?')<0?'?':'&';
  return CFG.proxy+sep+'minX='+bbox[0].toFixed(5)+'&maxX='+bbox[1].toFixed(5)+'&minY='+bbox[2].toFixed(5)+'&maxY='+bbox[3].toFixed(5);
}

function normalize(j){
  var arr=(j&&(j.cameras||j.items))||[];
  if(!arr.length&&j&&j.response)arr=j.response;
  var out=[];
  for(var i=0;i<arr.length;i++){
    var x=arr[i]||{};
    var lon=num(x.lon!=null?x.lon:x.coordx),lat=num(x.lat!=null?x.lat:x.coordy);
    var url=x.url||x.cctvurl||'';
    if(!isFinite(lon)||!isFinite(lat)||!url)continue;
    out.push({name:String(x.name||x.cctvname||'CCTV').slice(0,60),
              lon:lon,lat:lat,url:absolute(url),
              format:String(x.format||x.cctvformat||'HLS'),id:String(x.id||('its-'+lon.toFixed(5)+'-'+lat.toFixed(5)))});
  }
  return out;
}
function num(v){var n=parseFloat(v);return isFinite(n)?n:NaN;}
function absolute(u){
  if(/^https?:\/\//i.test(u)||/^data:/i.test(u))return u;
  return ROOT+String(u).replace(/^\.?\//,'');
}

/* ── 렌더 ───────────────────────────────────────────────────────────── */
function ensureChip(){
  if(chip)return;
  ensureStyle();
  chip=document.createElement('button');
  chip.id='k3d-cctv-chip';chip.type='button';
  chip.setAttribute('aria-label','교통 CCTV 실시간 영상');
  chip.innerHTML='<span class="k3d-cv-dot"></span><span class="k3d-cv-tx">CCTV</span>';
  chip.onclick=onChip;
  document.body.appendChild(chip);
  setChip('off');
}

function setChip(state,count){
  if(!chip)return;
  chip.setAttribute('data-s',state);
  chip.setAttribute('aria-busy',state==='loading'?'true':'false');
  var tx=chip.querySelector('.k3d-cv-tx');
  if(tx){
    if(state==='loading')tx.textContent='CCTV …';
    else if(state==='ready')tx.textContent='CCTV '+count;
    else if(state==='error')tx.textContent='CCTV ⚠';
    else tx.textContent='CCTV';
  }
}

function ensureLayer(){
  if(layer)return layer;
  layer=document.createElement('div');layer.id='k3d-cctv-layer';
  document.body.appendChild(layer);
  return layer;
}

function clearPins(){
  if(layer){while(layer.firstChild)layer.removeChild(layer.firstChild);}
  pins=[];
  S.shown=0;
}

function buildPins(list){
  clearPins();
  var host=ensureLayer();
  for(var i=0;i<list.length;i++){
    var c=list[i];
    var p=document.createElement('button');
    p.className='k3d-cv-pin';p.type='button';p.setAttribute('data-i',String(i));
    p.setAttribute('aria-label',c.name+' 실시간 영상');
    var b=document.createElement('span');b.className='k3d-cv-b';b.textContent='📹';
    var t=document.createElement('span');t.className='k3d-cv-t';t.textContent=c.name;
    p.appendChild(b);p.appendChild(t);
    (function(idx){p.onclick=function(e){e.stopPropagation();openCamera(idx);};})(i);
    p.style.display='none';
    host.appendChild(p);
    var w=(geo&&geo.f)?geo.f(c.lon,c.lat):null;
    var y=CFG.markerY;
    /* PC 지역 페이지는 지형고도를 셰이더에서 더하므로 핀도 같은 만큼 띄운다(땅에 묻히지 않게) */
    try{if(w&&typeof window.terrainH==='function'){var th=window.terrainH(w[0],w[1]);if(isFinite(th))y+=th;}}catch(e){}
    pins.push({el:p,cam:c,world:w?[w[0],y,w[1]]:null,vis:false,last:'',warn:false});
  }
  S.shown=pins.length;
}

function loop(){
  rafId=requestAnimationFrame(loop);
  var rt=window.__K3D_RT;
  if(!rt||!rt.camera||!pins.length||!window.THREE)return;
  var cam=rt.camera,W=window.innerWidth,H=window.innerHeight;
  var v=null;
  for(var i=0;i<pins.length;i++){
    var p=pins[i];
    if(!p.world)continue;
    if(!v)v=new THREE.Vector3();
    v.set(p.world[0],p.world[1],p.world[2]);
    v.project(cam);
    var on=(v.z<1&&v.z>-1&&Math.abs(v.x)<1.06&&Math.abs(v.y)<1.12);
    var x=(v.x*0.5+0.5)*W,y=(-v.y*0.5+0.5)*H;
    if(!on){
      if(p.vis){p.el.style.display='none';p.vis=false;}
      continue;
    }
    var tr='translate(-50%,-100%) translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)';
    if(tr!==p.last){p.el.style.transform=tr;p.last=tr;}
    if(!p.vis){p.el.style.display='flex';p.vis=true;}
    var near=(Math.abs(x-W/2)<W*0.25&&Math.abs(y-H/2)<H*0.25);
    if(near!==p.warn){p.el.setAttribute('data-near',near?'1':'0');p.warn=near;}
  }
  /* 지역이 바뀌면(모바일 지역 전환·PC 페이지 이동) 중심 좌표가 달라진다 → 다시 받아온다 */
  if(++tickN%30===0){
    var g=probeGeo();
    if(g){
      var key=g.center[0].toFixed(3)+','+g.center[1].toFixed(3);
      if(lastCenterKey&&key!==lastCenterKey){lastCenterKey=key;geo=g;if(S.status==='ready')refresh(true);}
      else lastCenterKey=key;
    }
  }
}

/* ── 데이터 ─────────────────────────────────────────────────────────── */
function refresh(force){
  if(loading)return Promise.resolve(S);
  geo=probeGeo();
  if(!geo){S.status='nogeo';S.error='map_not_ready';return Promise.resolve(S);}
  var bbox=bboxOf(geo.center,CFG.padLon,CFG.padLat);
  var url=sourceUrl(bbox);
  if(!url){S.status='off';return Promise.resolve(S);}
  loading=true;S.status='loading';S.error='';
  setChip('loading');
  return httpJson(url).then(function(j){
    cams=normalize(j);
    cams.sort(function(a,b){
      var da=Math.hypot(a.lon-geo.center[0],a.lat-geo.center[1]),db=Math.hypot(b.lon-geo.center[0],b.lat-geo.center[1]);
      return da-db;
    });
    cams=cams.slice(0,CFG.maxMarkers);
    S.count=cams.length;S.lastFetch=Date.now();S.region=lastCenterKey;
    buildPins(cams);
    S.status=cams.length?'ready':'empty';
    setChip(cams.length?'ready':'off',cams.length);
    if(!pins.length)toast('이 지역에는 표시할 교통 CCTV가 없어요');
    return S;
  }).catch(function(e){
    S.status='error';S.error=String(e&&e.message||e);
    setChip('error');
    toast(S.mode==='demo'?'모의 CCTV 응답을 읽지 못했어요':'실시간 CCTV 중계에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    return S;
  }).then(function(r){loading=false;return r;});
}

function freshUrl(cam){
  geo=probeGeo();
  if(!geo)return Promise.resolve(cam.url);
  var bbox=bboxOf([cam.lon,cam.lat],0.012,0.009);
  var url=sourceUrl(bbox);
  if(!url)return Promise.resolve(cam.url);
  return httpJson(url).then(function(j){
    var list=normalize(j);
    if(!list.length)return cam.url;
    var best=null,bd=1e9;
    for(var i=0;i<list.length;i++){
      var d=Math.hypot(list[i].lon-cam.lon,list[i].lat-cam.lat)+(list[i].name===cam.name?0:0.0005);
      if(d<bd){bd=d;best=list[i];}
    }
    return best&&bd<0.02?best.url:cam.url;
  }).catch(function(){return cam.url;});
}

/* 재생기(cctv_player.js)는 영상을 처음 열 때 받는다 — 255개 페이지 로딩 비용을 늘리지 않는다. */
function loadPlayer(){
  if(window.CCTVPlayer)return Promise.resolve(window.CCTVPlayer);
  if(playerLoad)return playerLoad;
  playerLoad=new Promise(function(resolve,reject){
    var s=document.createElement('script');
    s.src=BASE+'cctv_player.js?v=1';s.async=true;
    s.onload=function(){if(window.CCTVPlayer){resolve(window.CCTVPlayer);}else{playerLoad=null;reject(new Error('player_missing'));}};
    s.onerror=function(){playerLoad=null;reject(new Error('player_load_failed'));};
    (document.head||document.documentElement).appendChild(s);
  });
  return playerLoad;
}

function openCamera(i){
  var cam=cams[i];
  if(!cam)return;
  S.opened++;
  loadPlayer().then(function(P){
    P.open({
      name:cam.name,
      url:cam.url,
      note:'ITS 교통 CCTV',
      refresh:function(){return freshUrl(cam);}
    });
  }).catch(function(){toast('영상 재생기를 불러오지 못했어요. 네트워크를 확인해 주세요.');});
}

/* ── 단추 동작 ─────────────────────────────────────────────────────── */
function onChip(){
  if(S.mode==='off'&&!CFG.proxy&&!DEMO){showGuide();return;}
  if(S.status==='ready'||S.status==='empty'){
    if(layer&&layer.style.display!=='none'){layer.style.display='none';S.hidden=true;chip.setAttribute('aria-pressed','false');}
    else{ensureLayer().style.display='block';S.hidden=false;chip.setAttribute('aria-pressed','true');}
    return;
  }
  refresh(true);
}

function showGuide(){
  ensureStyle();
  var old=$('k3d-cctv-note');if(old)old.parentNode.removeChild(old);
  var wrap=document.createElement('div');wrap.id='k3d-cctv-note';
  var card=document.createElement('div');card.className='k3d-cv-card';
  var h=document.createElement('h3');h.textContent='실시간 CCTV 중계가 아직 연결되지 않았어요';
  var p1=document.createElement('p');
  p1.textContent='지도 위 교통 CCTV 영상은 ITS 국가교통정보센터 자료를 중계 서버를 거쳐 받아옵니다. 중계 서버 코드는 저장소 cctv-proxy/ 에 있고, 무료 티어(Cloudflare Workers·Vercel)에 배포한 뒤 주소를 window.K3D_CCTV.proxy 에 넣으면 이 단추가 켜집니다.';
  var p2=document.createElement('p');
  p2.innerHTML='API 키는 서버의 비밀 환경값 <code>ITS_API_KEY</code> 에만 두며 브라우저로 내려오지 않습니다.';
  var acts=document.createElement('div');acts.className='k3d-cv-acts';
  var demo=document.createElement('button');demo.type='button';demo.className='pri';demo.textContent='테스트 영상 보기';
  demo.onclick=function(){wrap.parentNode.removeChild(wrap);S.mode='demo';S.status='idle';refresh(true);};
  var close=document.createElement('button');close.type='button';close.textContent='닫기';
  close.onclick=function(){wrap.parentNode.removeChild(wrap);};
  acts.appendChild(demo);acts.appendChild(close);
  card.appendChild(h);card.appendChild(p1);card.appendChild(p2);card.appendChild(acts);
  wrap.appendChild(card);document.body.appendChild(wrap);
}

/* ── 시작 ───────────────────────────────────────────────────────────── */
function boot(){
  hookRenderer();
  if(!(CFG.proxy||DEMO||FORCE))return;   /* 설정이 없으면 아무것도 만들지 않는다 */
  S.enabled=true;
  ensureChip();
  if(!S.mode||S.mode==='off')S.mode=DEMO?'demo':(CFG.proxy?'live':'off');
  if(S.mode!=='off'){chip.setAttribute('aria-pressed','false');}
  rafId=requestAnimationFrame(loop);
  if(DEMO)refresh(true);                 /* 데모는 바로 모의 응답을 읽어 둔다(테스트·검토용) */
  window.addEventListener('popstate',function(){geo=probeGeo();if(S.status==='ready')refresh(true);});
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);
else boot();

window.CCTV={
  version:'1205pm31',
  config:CFG,
  state:function(){return S;},
  refresh:refresh,
  open:openCamera,
  close:function(){if(window.CCTVPlayer)return window.CCTVPlayer.close('api');},
  destroy:function(){
    clearPins();
    if(layer&&layer.parentNode)layer.parentNode.removeChild(layer);layer=null;
    if(chip&&chip.parentNode)chip.parentNode.removeChild(chip);chip=null;
    if(rafId){cancelAnimationFrame(rafId);rafId=0;}
    cams=[];S.status='idle';S.count=0;
  },
  geo:function(){return probeGeo();}
};
})();
