/* ============================================================================
   1205_PM_33 — 걷기(지상 시점) 모드 [신규 공용 모듈]
   ----------------------------------------------------------------------------
   · 눈높이 1.7 m(지면 높이 + 1.7), 시야각 70°, 1인칭 시점 회전(드래그)
   · 이동: PC WASD/방향키 + 바닥 클릭, 휴대폰 좌하단 조이스틱 + 바닥 탭
   · 건물 footprint(폴리곤) 충돌: 점-다각형 판정 + 변까지 거리(여유 반경 0.8 m)
     → 벽을 만나면 슬라이딩, 건물 내부를 절대 통과하지 않는다.
   · GPS(navigator.geolocation) 사용 안 함 · 사용자 위치 수집/저장/전송 없음
   · 외부 요청 없음: 이미 페이지가 받은 같은 저장소 타일(tiles_1000m)만 재사용한다.
   · 걷기 ↔ 조감도 전환은 0.9 s 이징(ease-in-out) 카메라 보간.
   의존: 페이지의 전역(three 의 scene·camera·renderer, toXZ 또는 xz, terrainH).
   페이지 스크립트의 const/let 전역은 window 에 없으므로 이름으로 안전하게 접근한다.
   ========================================================================== */
(function(){
'use strict';
if(typeof window==='undefined') return;
if(window.WalkMode) return;
if(!window.THREE) return;

var D2R=Math.PI/180;

function nowMs(){ return (window.performance&&performance.now)?performance.now():Date.now(); }
function clamp(v,a,b){ return v<a?a:(v>b?b:v); }

/* ---------------------------------------------------------------------------
   0. 페이지 전역 접근 (top-level const/let 도 이름으로 읽는다)
   ------------------------------------------------------------------------- */
function pgScene(){ try{ return (typeof scene!=='undefined')?scene:null; }catch(e){ return null; } }
function pgCamera(){ try{ return (typeof camera!=='undefined')?camera:null; }catch(e){ return null; } }
function pgRenderer(){ try{ return (typeof renderer!=='undefined')?renderer:null; }catch(e){ return null; } }
function pgTgt(){ try{ return (typeof tgt!=='undefined')?tgt:null; }catch(e){ return null; } }
function pgTerrainH(){ try{ return (typeof terrainH==='function')?terrainH:((typeof TY==='function')?function(x,z){ return Math.max(0,TY(x,z)); }:null); }catch(e){ return null; } }   /* TY: 모바일. 바닥 판(y=-0.5) 아래로는 내려가지 않는다 */
/* 좌표 변환: PC 지역 페이지는 toXZ(), 모바일 앱은 xz() */
function pgProj(){
  try{ if(typeof toXZ==='function') return toXZ; }catch(e){}
  try{ if(typeof xz==='function') return xz; }catch(e){}
  return null;
}
function pgCode(){
  try{ if(typeof CODE!=='undefined'&&CODE) return String(CODE); }catch(e){}
  var m=/\/b\/(\d+)\//.exec(location.pathname);
  return m?m[1]:'';
}

/* ---------------------------------------------------------------------------
   1. 상태
   ------------------------------------------------------------------------- */
var EYE=1.7;            /* 눈높이(m) */
var RADIUS=0.8;         /* 건물 벽 여유 반경(m) */
var WALK=3.6, RUN=7.2;  /* 이동 속도(m/s) */
var FOV_WALK=70;

var W={
  version:'1.1.0',
  variant:/\/mobile\//.test(location.pathname)?'mobile':'pc',
  mode:'idle',              /* idle | entering | active | leaving */
  eye:EYE, radius:RADIUS,
  pos:{x:0,y:0,z:0},
  yaw:0, pitch:0,
  speed:0,                  /* 현재 프레임 이동량(m) */
  keys:Object.create(null),
  joy:{x:0,y:0,on:false},
  autoTarget:null,
  onGroundTouch:null,
  tp:null                   /* 걷기를 시작한 명소의 좌표(진입 시 targetPoint). 시작 자리 계산의 기준 */
};

var IDX={
  items:[],                 /* {x0,x1,z0,z1,h,ring:Float32Array,dead} */
  grid:new Map(),           /* 'cx,cz' -> [itemIdx...] */
  cell:48,
  tiles:{},                 /* 'ti_tj' -> 등록한 lod 등급(0 이 가장 정밀) */
  tileItems:{},             /* 'ti_tj' -> 그 타일로 등록된 item id 목록 */
  count:0, points:0,
  stamp:0,
  tilesUrl:''               /* 어떤 경로로 받은 타일인지(디버그) */
};

var SAVED={ pos:null, quat:null, fov:0, near:0, hud:null };
var TRANS={ on:false, t0:0, dur:900, fromP:null, fromQ:null, toP:null, toQ:null, onEnd:null };
var lastFrame=0, fpsAcc=0, fpsN=0, fps=0;

var UI={ root:null, btn:null, stick:null, knob:null, hud:null, marker:null };

/* ---------------------------------------------------------------------------
   2. 좌표 변환 / 지면 높이
   ------------------------------------------------------------------------- */
function worldOf(lon,lat){
  var f=pgProj();
  if(!f) return null;
  var p=f(lon,lat);
  return {x:p[0], z:p[1]};
}
function groundAt(x,z){
  var t=pgTerrainH();
  if(t){ var y=0; try{ y=t(x,z); }catch(e){ y=0; } return isFinite(y)?y:0; }
  return 0;
}

/* ---------------------------------------------------------------------------
   3. 건물 인덱스 — 페이지가 이미 받은 타일 JSON 을 그대로 재사용한다.
   ------------------------------------------------------------------------- */
function gkey(cx,cz){ return cx+','+cz; }

function superimpose(ring,h,key,solidObj){
  if(!ring||ring.length<6) return 0;
  var x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,i;
  for(i=0;i<ring.length;i+=2){ var x=ring[i],z=ring[i+1];
    if(x<x0)x0=x; if(x>x1)x1=x; if(z<z0)z0=z; if(z>z1)z1=z; }
  if(!(x1>x0&&z1>z0)) return 0;
  var it={x0:x0,x1:x1,z0:z0,z1:z1,h:(h||0),ring:ring,dead:false,tst:0,solid:!!solidObj,obj:solidObj||null};
  var id=IDX.items.length; IDX.items.push(it); IDX.count++; IDX.points+=ring.length/2;
  if(key){ if(!IDX.tileItems[key]) IDX.tileItems[key]=[]; IDX.tileItems[key].push(id); }
  var c=IDX.cell;
  var cx0=Math.floor(x0/c), cx1=Math.floor(x1/c), cz0=Math.floor(z0/c), cz1=Math.floor(z1/c);
  for(var cx=cx0;cx<=cx1;cx++) for(var cz=cz0;cz<=cz1;cz++){
    var k=gkey(cx,cz), a=IDX.grid.get(k);
    if(!a){ a=[]; IDX.grid.set(k,a); }
    a.push(id);
  }
  return id;
}

/* 타일 JSON 한 개 → 건물 footprint 등록. 같은 타일은 더 정밀한 LOD 를 우선한다. */
function addTile(url,j){
  try{
    if(!j||!j.features||!j.features.length) return 0;
    var m=/tile_(\d+)_(\d+)_(lod\d)/.exec(String(url));
    var key=m?(m[1]+'_'+m[2]):null, rank=m?parseInt(m[3].slice(3),10):9;
    if(key&&IDX.tiles[key]!==undefined&&IDX.tiles[key]<=rank) return 0;
    if(key){
      var prev=IDX.tileItems[key];                       /* 거친 LOD(lod2=AABB)로 먼저 잡힌 같은 타일은 무효화 */
      if(prev&&prev.length){
        for(var q=0;q<prev.length;q++){ var oi=IDX.items[prev[q]];
          if(oi&&!oi.dead){ oi.dead=true; IDX.count--; IDX.points-=oi.ring.length/2; } }
      }
      IDX.tileItems[key]=[];
      IDX.tiles[key]=rank;
    }
    var n=0;
    for(var i=0;i<j.features.length;i++){
      var f=j.features[i]; if(!f||!f.geometry) continue;
      var h=Number(f.properties&&(f.properties.h||f.properties.height))||0;
      var g=f.geometry, co=g.coordinates; if(!co) continue;
      var typ=g.type||(typeof co[0][0][0]==='number'?'Polygon':'MultiPolygon');
      var polys=(typ==='Polygon')?[co]:co;
      for(var p=0;p<polys.length;p++){
        var ringIn=polys[p]&&polys[p][0]; if(!ringIn||ringIn.length<4) continue;
        var ring=new Float32Array((ringIn.length-1)*2), ok=false;
        for(var k=0;k<ringIn.length-1;k++){
          var w=worldOf(ringIn[k][0],ringIn[k][1]); if(!w){ ok=false; break; }
          ring[k*2]=w.x; ring[k*2+1]=w.z; ok=true;
        }
        if(ok){ if(superimpose(ring,h,key)) n++; }
      }
    }
    return n;
  }catch(e){ return 0; }
}

/* 페이지가 받는 타일 응답을 옆에서 한 번만 읽어 인덱스로 만든다(추가 다운로드 없음). */
function hookFetch(){
  if(window.__wmFetchHook) return;
  var raw=window.fetch; if(typeof raw!=='function') return;
  window.__wmFetchHook=1;
  window.fetch=function(input,init){
    var p=raw.apply(window,arguments);
    try{
      var url=(typeof input==='string')?input:((input&&input.url)||'');
      if(/tiles_1000m\/tile_\d+_\d+_lod\d+\.json/.test(url)){
        if(!IDX.tilesUrl){ var b=url.replace(/tile_\d+_\d+_lod\d+\.json.*$/,''); IDX.tilesUrl=b; }
        p.then(function(r){
          try{ if(r&&r.ok!==false&&typeof r.clone==='function'){ r.clone().json().then(function(j){ addTile(url,j); },function(){}); } }catch(e){}
        },function(){});
      }
    }catch(e){}
    return p;
  };
}

/* 폴백: 인덱스가 비어 있으면 지금 서 있는 곳 주변 타일만 직접 받아 채운다.
   (이미 페이지가 그린 타일과 같은 저장소 파일이며, 어떤 응답도 저장/전송하지 않는다.) */
function tilesBase(){
  if(IDX.tilesUrl) return IDX.tilesUrl;
  if(W.variant==='mobile'){ var c=pgCode()||'11110'; return '../b/'+c+'/tiles_1000m/'; }
  return 'tiles_1000m/';
}
function ensureIndexNear(x,z,maxKm){
  if(IDX.count>0) return Promise.resolve(IDX.count);
  var base=tilesBase();
  return fetch(base+'tiles_manifest.json').then(function(r){ return r.ok?r.json():null; }).then(function(m){
    if(!m||!m.tiles) return IDX.count;
    var lim=(maxKm||1.6)*1000, jobs=[];
    for(var i=0;i<m.tiles.length;i++){
      var t=m.tiles[i], b=t.bbox; if(!b) continue;
      var c=worldOf((b[0]+b[2])/2,(b[1]+b[3])/2); if(!c) continue;
      if(Math.hypot(c.x-x,c.z-z)>lim) continue;
      var f=t.file||('tile_'+t.ti+'_'+t.tj+'_lod1.json');
      jobs.push(fetch(base+f).then(function(rr){ return rr.ok?rr.json():null; }).then(function(j){ if(j) addTile(f,j); },function(){}));
    }
    return Promise.all(jobs).then(function(){ return IDX.count; });
  }).catch(function(){ return IDX.count; });
}

/* ---------------------------------------------------------------------------
   3b. 명소 상자 모형(담장·성문·전각 등) — 모형도 충돌 판정에 넣는다.
   페이지가 obj.userData.wmSolid=true 로 표시한 모형을 훑어, 걷는 높이(모형 좌표
   0~1.7 m)를 지나며 지면에 붙어 선 면(높이 2 m 이상)의 2D 외곽선(볼록껍질)을
   건물 외곽선과 같은 색인에 넣는다. 모형은 셰이더가 지형 높이만큼 올려 그리므로
   높이는 지면=0 인 모형 좌표로 본다(지붕·처마처럼 위에 뜬 면은 제외된다).
   숨겨진 모형(다른 블록을 볼 때 가려진 것)은 판정에서 뺀다.
   ------------------------------------------------------------------------- */
var SOLID={count:0,objs:0,boxes:[]};
function hull2(pts){
  if(pts.length<3) return null;
  pts=pts.slice().sort(function(a,b){ return a[0]===b[0]?a[1]-b[1]:a[0]-b[0]; });
  function cr(o,a,b){ return (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]); }
  var lo=[],up=[],i;
  for(i=0;i<pts.length;i++){ while(lo.length>=2&&cr(lo[lo.length-2],lo[lo.length-1],pts[i])<=0) lo.pop(); lo.push(pts[i]); }
  for(i=pts.length-1;i>=0;i--){ while(up.length>=2&&cr(up[up.length-2],up[up.length-1],pts[i])<=0) up.pop(); up.push(pts[i]); }
  lo.pop(); up.pop();
  var h=lo.concat(up); if(h.length<3) return null;
  var ring=new Float32Array(h.length*2);
  for(i=0;i<h.length;i++){ ring[i*2]=h[i][0]; ring[i*2+1]=h[i][1]; }
  return ring;
}
/* 부모 사슬에 하나라도 visible=false 가 있으면 그리지 않는 모형이다. */
function chainVisible(o){
  while(o){ if(o.visible===false) return false; o=o.parent; }
  return true;
}
/* 메시 하나 → 지면에 붙어 선 면의 2D 외곽선. 지붕·수평판(높이 2 m 미만)은 돌려주지 않는다. */
var _v3=null;
function solidRingOfMesh(m){
  if(!m||!m.isMesh||!m.geometry) return null;
  var g=m.geometry;
  if(!g.boundingBox){ try{ g.computeBoundingBox(); }catch(e){ return null; } }
  var bb=g.boundingBox; if(!bb) return null;
  if(!_v3&&typeof THREE!=='undefined') _v3=new THREE.Vector3();
  if(!_v3) return null;
  try{ m.updateWorldMatrix(true,false); }catch(e){}
  var pts=[],i,ymin=1e18,ymax=-1e18;
  for(i=0;i<8;i++){
    _v3.set((i&1)?bb.max.x:bb.min.x,(i&2)?bb.max.y:bb.min.y,(i&4)?bb.max.z:bb.min.z);
    _v3.applyMatrix4(m.matrixWorld);
    if(_v3.y<ymin) ymin=_v3.y; if(_v3.y>ymax) ymax=_v3.y;
    pts.push([_v3.x,_v3.z]);
  }
  /* 모형 좌표계(지면=0)에서 걷는 높이를 지나며 지면에 붙어 선 면만: 높이 2 m 이상 */
  if((ymax-ymin)<2.0||ymin>0.6||ymax<1.5) return null;
  return hull2(pts);
}
/* 모형 하나의 월드 상자(x/z 범위·높이). 명소 모형이 얼마나 큰지(외곽·높이) 시작 자리 계산에 쓴다.
   1211_PM_05: 충돌 고리(solidRingOfMesh)는 지면에 붙은 면만 보므로 탑처럼 지면보다 위에서
   시작하는 모형은 고리가 없다. 크기 계산에는 바닥면 여부와 상관없이 상자를 남긴다. */
function solidBoxOfMesh(m){
  if(!m||!m.isMesh||!m.geometry) return null;
  var g=m.geometry;
  if(!g.boundingBox){ try{ g.computeBoundingBox(); }catch(e){ return null; } }
  var bb=g.boundingBox; if(!bb) return null;
  if(!_v3&&typeof THREE!=='undefined') _v3=new THREE.Vector3();
  if(!_v3) return null;
  try{ m.updateWorldMatrix(true,false); }catch(e){}
  var x0=1e18,x1=-1e18,z0=1e18,z1=-1e18,ymin=1e18,ymax=-1e18,i;
  for(i=0;i<8;i++){
    _v3.set((i&1)?bb.max.x:bb.min.x,(i&2)?bb.max.y:bb.min.y,(i&4)?bb.max.z:bb.min.z);
    _v3.applyMatrix4(m.matrixWorld);
    if(_v3.x<x0)x0=_v3.x; if(_v3.x>x1)x1=_v3.x;
    if(_v3.z<z0)z0=_v3.z; if(_v3.z>z1)z1=_v3.z;
    if(_v3.y<ymin)ymin=_v3.y; if(_v3.y>ymax)ymax=_v3.y;
  }
  return {x0:x0,x1:x1,z0:z0,z1:z1,h:Math.max(0,ymax-ymin)};
}
/* 표시된 모형 하나를 색인에 넣는다(이미 넣은 모형은 건너뛴다). */
function indexSolid(obj){
  if(!obj||obj.__wmSolidIdx) return 0;
  obj.__wmSolidIdx=1; SOLID.objs++;
  var n=0;
  (function walk(o){
    if(o.isMesh){
      var bx=solidBoxOfMesh(o); if(bx) SOLID.boxes.push(bx);
      var ring=solidRingOfMesh(o);
      if(ring&&superimpose(ring,0,null,o)){
        n++;
        /* 상자 모형은 '건물' 수에 넣지 않는다(HUD·build() 숫자는 건물만 센다) */
        IDX.count--; IDX.points-=ring.length/2;
      }
    }
    for(var i=0;i<o.children.length;i++) walk(o.children[i]);
  })(obj);
  SOLID.count+=n;
  return n;
}
/* 씬을 한 번 훑어 wmSolid 표시가 붙은 새 모형을 색인한다. */
function scanSolids(){
  var sc=pgScene(); if(!sc) return SOLID.count;
  for(var i=0;i<sc.children.length;i++){
    (function rec(o){
      if(!o) return;
      if(o.userData&&o.userData.wmSolid){ indexSolid(o); return; }
      for(var j=0;j<o.children.length;j++) rec(o.children[j]);
    })(sc.children[i]);
  }
  return SOLID.count;
}

/* ---------------------------------------------------------------------------
   4. 충돌 — 점-다각형 + 변 거리, 슬라이딩 이동
   ------------------------------------------------------------------------- */
function pointInRing(ring,x,z){
  var inside=false, n=ring.length;
  for(var i=0,j=n-2;i<n;j=i,i+=2){
    var xi=ring[i],zi=ring[i+1],xj=ring[j],zj=ring[j+1];
    if(((zi>z)!==(zj>z))&&(x<(xj-xi)*(z-zi)/(zj-zi)+xi)) inside=!inside;
  }
  return inside;
}
function segDist2(px,pz,ax,az,bx,bz){
  var dx=bx-ax,dz=bz-az, l2=dx*dx+dz*dz;
  var t=l2>0?((px-ax)*dx+(pz-az)*dz)/l2:0;
  t=clamp(t,0,1);
  var qx=ax+dx*t-px, qz=az+dz*t-pz;
  return qx*qx+qz*qz;
}
function ringDist2(ring,x,z){
  var best=1e18, n=ring.length;
  for(var i=0,j=n-2;i<n;j=i,i+=2){
    var d=segDist2(x,z,ring[j],ring[j+1],ring[i],ring[i+1]);
    if(d<best) best=d;
  }
  return best;
}
function candidates(x,z,out){
  var c=IDX.cell, cx=Math.floor(x/c), cz=Math.floor(z/c);
  out.length=0;
  for(var ax=cx-1;ax<=cx+1;ax++) for(var az=cz-1;az<=cz+1;az++){
    var a=IDX.grid.get(gkey(ax,az)); if(!a) continue;
    for(var i=0;i<a.length;i++) out.push(a[i]);
  }
  return out;
}
var _cand=[];
function blocked(x,z,r){
  r=(r===undefined)?RADIUS:r;
  var r2=r*r, st=++IDX.stamp, list=candidates(x,z,_cand);
  for(var i=0;i<list.length;i++){
    var it=IDX.items[list[i]];
    if(it.dead||it.tst===st) continue;
    it.tst=st;
    if(it.solid&&it.obj&&!chainVisible(it.obj)) continue;   /* 숨은 모형은 통과 가능 */
    if(x<it.x0-r||x>it.x1+r||z<it.z0-r||z>it.z1+r) continue;
    if(pointInRing(it.ring,x,z)) return true;
    if(r>0&&ringDist2(it.ring,x,z)<r2) return true;
  }
  return false;
}
/* 내부에 있다면 가장 가까운 벽 방향으로 밀어낸다(안전장치). */
function pushOut(p){
  var st=++IDX.stamp, list=candidates(p.x,p.z,_cand), best=null, bd=1e18;
  for(var i=0;i<list.length;i++){
    var it=IDX.items[list[i]]; if(it.dead||it.tst===st) continue; it.tst=st;
    if(it.solid&&it.obj&&!chainVisible(it.obj)) continue;
    if(!pointInRing(it.ring,p.x,p.z)) continue;
    for(var j=0,k=it.ring.length-2;k<it.ring.length;j=k,k=k+2){
      var ax=it.ring[j],az=it.ring[j+1],bx=it.ring[k],bz=it.ring[k+1];
      var d=segDist2(p.x,p.z,ax,az,bx,bz);
      if(d<bd){ bd=d;
        var dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz)||1;
        var qx=ax+dx*clamp(((p.x-ax)*dx+(p.z-az)*dz)/(l*l),0,1)-p.x;
        var qz=az+dz*clamp(((p.x-ax)*dx+(p.z-az)*dz)/(l*l),0,1)-p.z;
        var ql=Math.hypot(qx,qz)||1; best={x:qx/ql,z:qz/ql};
      }
    }
  }
  if(best){ p.x+=best.x*(Math.sqrt(bd)+RADIUS+0.05); p.z+=best.z*(Math.sqrt(bd)+RADIUS+0.05); return true; }
  return false;
}
/* 한 번의 이동(0.25 m 이하 하위 스텝): 벽이면 축별 슬라이딩, 막히면 정지. */
var SUB=0.25;
function walkStep(p,dx,dz,onSub){
  var len=Math.hypot(dx,dz); if(!(len>0)) return 0;
  var n=Math.max(1,Math.ceil(len/SUB)), sx=dx/n, sz=dz/n, moved=0;
  for(var i=0;i<n;i++){
    var ox=p.x, oz=p.z;
    if(!blocked(p.x+sx,p.z+sz)){ p.x+=sx; p.z+=sz; }
    else if(sx&&!blocked(p.x+sx,p.z)){ p.x+=sx; }
    else if(sz&&!blocked(p.x,p.z+sz)){ p.z+=sz; }
    else { if(onSub) onSub(p,false,true); break; }
    moved+=Math.hypot(p.x-ox,p.z-oz);
    if(onSub) onSub(p,true,false);
  }
  return moved;
}

/* ---------------------------------------------------------------------------
   5. 시점
   ------------------------------------------------------------------------- */
function walkPos(){
  var cam=pgCamera(); if(!cam) return null;
  return {x:W.pos.x, y:groundAt(W.pos.x,W.pos.z)+EYE, z:W.pos.z};
}
function walkQuat(){
  var q=new THREE.Quaternion().setFromEuler(new THREE.Euler(W.pitch,W.yaw,0,'YXZ'));
  return q;
}
function applyCamera(){
  var cam=pgCamera(); if(!cam) return;
  cam.position.set(W.pos.x, groundAt(W.pos.x,W.pos.z)+EYE, W.pos.z);
  cam.quaternion.setFromEuler(new THREE.Euler(W.pitch,W.yaw,0,'YXZ'));
}
function freeSpot(p){
  if(!blocked(p.x,p.z)) return p;
  for(var r=1;r<=40;r+=1.5){
    for(var a=0;a<16;a++){
      var t=a*Math.PI/8, x=p.x+Math.sin(t)*r, z=p.z+Math.cos(t)*r;
      if(!blocked(x,z)) return {x:x,z:z};
    }
  }
  return p;
}
/* 1211_PM_05: 이 점을 품은 건물(외곽선 내부)의 가장 먼 모서리까지 거리(m). 없으면 0.
   명소 좌표가 건물 안(중심)에 있을 때 그 벽에 붙어 시작하지 않도록
   시작 자리를 이 반경보다 밖으로 물린다(롯데월드타워·근정전처럼 큰 외곽선을 가진 명소). */
function footprintRadius(x,z){
  var st=++IDX.stamp, list=candidates(x,z,_cand), r=0, i;
  for(i=0;i<list.length;i++){
    var it=IDX.items[list[i]];
    if(it.dead||it.tst===st) continue; it.tst=st;
    if(it.solid&&it.obj&&!chainVisible(it.obj)) continue;
    if(!pointInRing(it.ring,x,z)) continue;
    var d=Math.hypot(Math.max(x-it.x0,it.x1-x),Math.max(z-it.z0,it.z1-z));
    if(d>r) r=d;
  }
  return r;
}
/* 이 점을 품은 건물·모형의 높이(m). 시선을 얼마나 들어 올릴지 정한다. */
function footprintHeight(x,z){
  var st=++IDX.stamp, list=candidates(x,z,_cand), h=0, i;
  for(i=0;i<list.length;i++){
    var it=IDX.items[list[i]];
    if(it.dead||it.tst===st) continue; it.tst=st;
    if(it.solid||!pointInRing(it.ring,x,z)) continue;
    if(it.h>h) h=it.h;
  }
  for(i=0;i<SOLID.boxes.length;i++){
    var b=SOLID.boxes[i];
    if(x<b.x0||x>b.x1||z<b.z0||z>b.z1) continue;
    if((b.x1-b.x0)>400||(b.z1-b.z0)>400) continue;
    if(b.h>h) h=b.h;
  }
  return h;
}
/* 대상 명소를 바라볼 때의 시선 높이: 명소 높이의 절반을 보게 올려 잡는다(빈 바닥이 아니라 대상이 보이게). */
function lookPitch(x,z,tx,tz){
  var d=Math.hypot(tx-x,tz-z)||1;
  return clamp(Math.atan2(Math.min(footprintHeight(tx,tz),300)*0.5-EYE,d),-8*D2R,24*D2R);
}

/* ---------------------------------------------------------------------------
   6. 진입 / 복귀
   ------------------------------------------------------------------------- */
function targetPoint(){
  var cam=pgCamera(); if(!cam) return {x:0,z:0};
  var t=pgTgt();                                   /* 모바일: 화면 중심 목표 */
  if(t&&isFinite(t.x)&&isFinite(t.z)&&Math.hypot(t.x,t.z)<20000) return {x:t.x,z:t.z};
  try{ if(typeof targetLookAt!=='undefined'&&targetLookAt&&isFinite(targetLookAt.x)) return {x:targetLookAt.x,z:targetLookAt.z}; }catch(e){}
  try{ if(typeof currentLook!=='undefined'&&currentLook&&isFinite(currentLook.x)) return {x:currentLook.x,z:currentLook.z}; }catch(e){}
  var dir=new THREE.Vector3(); cam.getWorldDirection(dir);
  var t0=Math.abs(dir.y)>0.05?((groundAt(cam.position.x,cam.position.z)-cam.position.y)/dir.y):200;
  t0=clamp(t0,0,400);
  return {x:cam.position.x+dir.x*t0, z:cam.position.z+dir.z*t0};
}
function stopSpin(){
  try{ if(typeof stopOrbit==='function') stopOrbit(); }catch(e){}
  var ob=document.getElementById('btnOrbit');
  if(ob){
    var st=ob.getAttribute('style')||'';
    if(/0284c7|rgb\(2,\s*132,\s*199\)/.test(st)){ try{ if(typeof toggleOrbit==='function') toggleOrbit(); }catch(e){} }
  }
}
function isFreeOfWalk(){ return document.body.classList.contains('wm-walking'); }
/* 시작 방향: 8방향 중 25 m 이상 트인 곳에서 원래 방향에 가장 가까운 쪽(없으면 가장 먼 쪽). 벽을 보고 시작하지 않게 */
/* 8방향의 트인 거리를 잰다. 건물은 바닥 외곽선(충돌 색인)으로, 담장 같은 명소 모형은 광선으로 본다.
   모형은 셰이더에서 지형만큼 올려 그려지므로 광선은 올리기 전 높이(EYE)와 올린 높이 두 곳에서 쏜다. */
function openYaw(x,z,yaw){
  var rc=null, objs=[];
  try{ var sc=pgScene(); rc=new THREE.Raycaster(); rc.camera=pgCamera(); rc.far=30;
    objs=sc.children.filter(function(c){ return !c.isCamera&&!c.isPoints&&!c.isSprite; }); }catch(e){ rc=null; }
  var best=yaw, bestD=-1, off=[0,1,-1,2,-2,3,-3,4], ys=[EYE,groundAt(x,z)+EYE];
  for(var i=0;i<off.length;i++){
    var a=yaw+off[i]*Math.PI/4, dx=-Math.sin(a), dz=-Math.cos(a), d=1;
    while(d<30&&!blocked(x+dx*d,z+dz*d,0.6)) d+=1;
    for(var k=0;rc&&k<ys.length;k++){
      try{ rc.set(new THREE.Vector3(x,ys[k],z),new THREE.Vector3(dx,0,dz));
        var hit=rc.intersectObjects(objs,true).filter(function(h){ return h.object.isMesh&&h.object.visible; })[0];
        if(hit&&hit.distance<d) d=hit.distance; }catch(e){}
    }
    if(d>=25) return a;
    if(d>bestD){ bestD=d; best=a; }
  }
  return best;
}
/* 첫 장면에 '볼 것'이 있게: 대상에서 20~45 m 물러난 빈 자리에서 대상을 바라본다.
   후보마다 시야(±35°, 8~150 m) 안의 건물 수를 세어 가장 많이 보이고 앞이 트인 곳을 고른다. 마땅한 곳이 없으면 null. */
function seen(x,z,a){
  var fx=-Math.sin(a), fz=-Math.cos(a), n=0, ids=new Set(), c=IDX.cell;
  for(var d=20;d<=140;d+=c){
    var a1=IDX.grid.get(gkey(Math.floor((x+fx*d)/c),Math.floor((z+fz*d)/c))); if(!a1) continue;
    for(var i=0;i<a1.length;i++){
      var it=IDX.items[a1[i]]; if(it.dead||ids.has(a1[i])) continue; ids.add(a1[i]);
      var vx=(it.x0+it.x1)/2-x, vz=(it.z0+it.z1)/2-z, l=Math.hypot(vx,vz);
      if(l>8&&l<150&&(vx*fx+vz*fz)/l>0.82) n++;
    }
  }
  return n;
}
/* 명소가 보이는 자리인지: 그리로 가는 발밑이 지형 메시에 묻히지 않는지.
   1211_PM_05: 지형 격자 높이(h)와 화면에 그려지는 지형 메시 높이(meshH)는 구릉에서 몇 m씩
   어긋난다(송파 11710 실측 6.3 m). 그런 자리에서는 카메라가 지형 속에 들어가 시작 화면이
   빈 벽이 되므로, 메시 표면이 눈높이 위로 올라오는 자리는 후보에서 뺀다. */
function buried(x,z){
  try{
    if(!window.Terrain3D||typeof Terrain3D.meshH!=='function') return false;
    var m=Terrain3D.meshH(x,z);
    return isFinite(m)&&m>groundAt(x,z)+EYE-0.3;
  }catch(e){ return false; }
}
function viewSpot(tx,tz,yaw0,r0){
  r0=r0||0;
  /* 대상이 건물·모형 안이면 그 외곽선(r0) 밖으로 충분히 물러난 자리만 후보로 둔다
     (1211_PM_05: 벽에 붙어 시작하지 않게). 높은 명소는 높이의 절반만큼 더 물러나되,
     명소에서 너무 멀어지지 않게 최대 140 m 로 제한한다. */
  var base=r0>0?Math.max(r0*1.6, Math.min(footprintHeight(tx,tz),400)*0.5):0;
  if(base>140) base=140;
  var rs=r0>0?[base,base+12,base+26,base+45,base+70]:[22,32,45,70,100];
  var cands=[], clear=r0>0?2.4:1.2;
  for(var ri=0;ri<rs.length;ri++) for(var k=0;k<16;k++){
    var a=yaw0+k*Math.PI/8, x=tx+Math.sin(a)*rs[ri], z=tz+Math.cos(a)*rs[ri];
    if(blocked(x,z,clear)||buried(x,z)) continue;
    var d=1; while(d<24&&!blocked(x-Math.sin(a)*d,z-Math.cos(a)*d,1.5)) d+=1;
    var need=r0>0?Math.min(10,Math.max(2,rs[ri]-r0-3)):14;
    if(d<need) continue;
    var turn=Math.min(k,16-k)/8;
    var score=Math.min(seen(x,z,a),30)+d/4-turn*3-rs[ri]/20;
    cands.push({x:x,z:z,yaw:a,s:score});
  }
  cands.sort(function(p,q){ return q.s-p.s; });
  return cands.length?cands[0]:null;
}
/* 진입 시점에는 색인이 비어 있을 수 있어, 도착한 뒤 한 번 더 잡는다. 사용자가 이미 움직였으면 건드리지 않는다. */
function settleStart(){
  if(W.touched||(W.mode!=='entering'&&W.mode!=='active')) return;
  scanSolids();                                   /* 늦게 실린 명소 모형도 시작 자리 계산에 넣는다 */
  var p=freeSpot({x:W.pos.x,z:W.pos.z}); W.pos.x=p.x; W.pos.z=p.z;
  /* 1211_PM_05: 후보 자리·시선은 '벽에 밀려난 자리(p)'가 아니라 명소 좌표(W.tp) 기준으로 잡는다.
     명소 외곽 반경(r0)만큼 물러난 자리에서 그 명소를 바라보고, 시선은 openYaw 로 덮어쓰지 않는다. */
  var tp=W.tp||p;
  var r0=footprintRadius(tp.x,tp.z);
  var v=viewSpot(tp.x,tp.z,W.yaw,r0);
  if(v){
    W.pos.x=v.x; W.pos.z=v.z; W.yaw=v.yaw;
    if(footprintHeight(tp.x,tp.z)>0) W.pitch=lookPitch(v.x,v.z,tp.x,tp.z);   /* 명소가 화면에 들어오게 시선 높이를 맞춘다 */
  }
  else W.yaw=openYaw(W.pos.x,W.pos.z,W.yaw);
  if(TRANS.on){
    TRANS.toP=new THREE.Vector3(W.pos.x,groundAt(W.pos.x,W.pos.z)+EYE,W.pos.z);
    TRANS.toQ=walkQuat();
  }else applyCamera();
}
function enter(){
  if(W.mode!=='idle') return false;
  var cam=pgCamera(); if(!cam) return false;
  stopSpin();
  hookFetch();
  scanSolids();                                   /* 명소 상자 모형(담장 등)도 충돌 색인에 넣는다 */
  var tp=targetPoint(), p=freeSpot({x:tp.x,z:tp.z});
  W.tp={x:tp.x,z:tp.z};                               /* 시작 자리 계산의 기준(명소 좌표) */
  W.pos.x=p.x; W.pos.z=p.z;
  W.yaw=0; W.pitch=0;
  var dir=new THREE.Vector3(); cam.getWorldDirection(dir);
  W.yaw=Math.atan2(-dir.x,-dir.z); W.touched=false;
  W.pitch=clamp(Math.asin(clamp(dir.y,-1,1)),-12*D2R,12*D2R);   /* 조감도에서 내려오면 수평 근처로 */
  SAVED.pos=cam.position.clone(); SAVED.quat=cam.quaternion.clone();
  SAVED.fov=cam.fov; SAVED.near=cam.near;
  cam.near=0.3; cam.fov=FOV_WALK; cam.updateProjectionMatrix();
  W.mode='entering';
  document.body.classList.add('wm-walking');
  buildUI();
  hidePageChrome(true);
  TRANS.fromP=cam.position.clone(); TRANS.fromQ=cam.quaternion.clone();
  TRANS.toP=new THREE.Vector3(W.pos.x,groundAt(W.pos.x,W.pos.z)+EYE,W.pos.z);
  TRANS.toQ=walkQuat();
  TRANS.t0=nowMs(); TRANS.dur=900; TRANS.on=true;
  TRANS.onEnd=function(){ W.mode='active'; lastFrame=nowMs(); };
  ensureIndexNear(W.pos.x,W.pos.z,1.6).then(settleStart);
  return true;
}
function exit(){
  if(W.mode!=='active'&&W.mode!=='entering') return false;
  var cam=pgCamera(); if(!cam) return false;
  W.mode='leaving'; W.joy.x=W.joy.y=0; W.joy.on=false; W.autoTarget=null;
  removeMarker();
  TRANS.fromP=cam.position.clone(); TRANS.fromQ=cam.quaternion.clone();
  TRANS.toP=SAVED.pos?SAVED.pos.clone():new THREE.Vector3(0,600,900);
  TRANS.toQ=SAVED.quat?SAVED.quat.clone():new THREE.Quaternion();
  TRANS.t0=nowMs(); TRANS.dur=800; TRANS.on=true;
  TRANS.onEnd=function(){
    W.mode='idle';
    var c=pgCamera();
    if(c){
      if(SAVED.pos) c.position.copy(SAVED.pos);
      if(SAVED.quat) c.quaternion.copy(SAVED.quat);
      if(SAVED.fov) c.fov=SAVED.fov;
      if(SAVED.near) c.near=SAVED.near;
      c.updateProjectionMatrix();
    }
    document.body.classList.remove('wm-walking');
    removeUI();
    hidePageChrome(false);
  };
  return true;
}
function toggle(){ return W.mode==='idle'?enter():exit(); }

/* ---------------------------------------------------------------------------
   7. 프레임 — 이동/시점 적용 (페이지 렌더 직전에 호출된다)
   ------------------------------------------------------------------------- */
function frame(){
  if(W.mode==='idle') return;
  var cam=pgCamera(); if(!cam) return;
  var t=nowMs(), dt=lastFrame?clamp((t-lastFrame)/1000,0.001,0.2):0.016;   /* 5 fps 까지 이동량 보존(하위 스텝 0.25 m 로 관통 방지) */
  lastFrame=t;
  fpsAcc+=dt; fpsN++; if(fpsAcc>0.5){ fps=Math.round(fpsN/fpsAcc); fpsAcc=0; fpsN=0; }

  if(TRANS.on){
    var k=clamp((t-TRANS.t0)/TRANS.dur,0,1);
    var e=k<0.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
    cam.position.copy(TRANS.fromP).lerp(TRANS.toP,e);
    cam.quaternion.copy(TRANS.fromQ).slerp(TRANS.toQ,e);
    if(k>=1){ TRANS.on=false; var f=TRANS.onEnd; TRANS.onEnd=null; if(f) f(); }
    if(W.mode!=='active') return;
  }
  if(W.mode!=='active') return;

  /* 입력 → 이동 벡터 */
  var f=0,s=0;
  if(W.keys['w']||W.keys['arrowup']) f+=1;
  if(W.keys['s']||W.keys['arrowdown']) f-=1;
  if(W.keys['a']||W.keys['arrowleft']) s-=1;
  if(W.keys['d']||W.keys['arrowright']) s+=1;
  var jx=W.joy.x, jy=W.joy.y, jm=Math.hypot(jx,jy);
  if(jm>1){ jx/=jm; jy/=jm; jm=1; }
  var sinY=Math.sin(W.yaw), cosY=Math.cos(W.yaw);
  var fx=-sinY, fz=-cosY, rx=cosY, rz=-sinY;
  var mf=f-jy, ms=s+jx;                       /* 조이스틱: 위로 밀면 전진, 오른쪽으로 밀면 우측 */
  var mx=fx*mf+rx*ms, mz=fz*mf+rz*ms;
  var run=(W.keys['shift']||W.keys['shiftleft']||W.keys['shiftright'])?RUN:WALK;
  var moved=0;

  if(W.autoTarget){
    var dx=W.autoTarget.x-W.pos.x, dz=W.autoTarget.z-W.pos.z, dl=Math.hypot(dx,dz);
    if(dl<0.6){ W.autoTarget=null; removeMarker(); }
    else{ moved=walkStep(W.pos,dx/dl*Math.min(dl,run*dt),dz/dl*Math.min(dl,run*dt)); if(moved<1e-4){ W.autoTarget=null; removeMarker(); } }
  }
  if(!moved&&(Math.abs(mx)>1e-4||Math.abs(mz)>1e-4)){
    var ml=Math.hypot(mx,mz)||1; mx/=ml; mz/=ml;
    moved=walkStep(W.pos,mx*run*dt,mz*run*dt);
  }
  if(moved>0) W.touched=true;
  W.speed=dt>0?moved/dt:0;
  if(blocked(W.pos.x,W.pos.z)) pushOut(W.pos);   /* 안전장치: 절대 내부에 남지 않는다 */

  applyCamera();
  updateHud();
}

/* ---------------------------------------------------------------------------
   8. 입력 — 키보드/드래그/조이스틱/탭 이동
   ------------------------------------------------------------------------- */
function onKeyDown(e){
  if(W.mode!=='active'&&W.mode!=='entering') return;
  var k=(e.key||'').toLowerCase();
  if(k==='escape'){ exit(); e.preventDefault(); e.stopPropagation(); return; }
  if(/^(w|a|s|d|arrowup|arrowdown|arrowleft|arrowright|shift)$/.test(k)){
    W.keys[k]=1; W.autoTarget=null; removeMarker();
    e.preventDefault(); e.stopPropagation();
  }
}
function onKeyUp(e){
  var k=(e.key||'').toLowerCase();
  if(W.keys[k]){ W.keys[k]=0; e.preventDefault(); e.stopPropagation(); }
}
function bindGlobalKeys(){
  if(W._keysBound) return; W._keysBound=1;
  window.addEventListener('keydown',onKeyDown,true);
  window.addEventListener('keyup',onKeyUp,true);
  window.addEventListener('blur',function(){ W.keys=Object.create(null); W.joy.x=W.joy.y=0; });
}

function lookBy(dx,dy){
  W.touched=true;
  W.yaw-=dx*0.0032;
  W.pitch=clamp(W.pitch-dy*0.0028,-78*D2R,78*D2R);
  if(W.yaw>Math.PI)W.yaw-=Math.PI*2; if(W.yaw<-Math.PI)W.yaw+=Math.PI*2;
  applyCamera();
}
function groundPointFrom(clientX,clientY){
  var cam=pgCamera(); if(!cam||!UI.root) return null;
  var rect=UI.root.getBoundingClientRect();
  var nx=((clientX-rect.left)/rect.width)*2-1, ny=-((clientY-rect.top)/rect.height)*2+1;
  var dir=new THREE.Vector3(nx,ny,0.5).unproject(cam).sub(cam.position).normalize();
  var gy=groundAt(W.pos.x,W.pos.z);
  if(Math.abs(dir.y)<1e-4) return null;
  var t=(gy+0.02-cam.position.y)/dir.y;
  if(!(t>0)||t>600) return null;
  return {x:cam.position.x+dir.x*t, z:cam.position.z+dir.z*t};
}
function setAutoTarget(p){
  if(!p) return;
  if(blocked(p.x,p.z)){                       /* 건물 안쪽을 찍으면 벽 앞 좌표로 보정 */
    var q=freeSpot(p); p={x:q.x,z:q.z};
  }
  W.autoTarget=p; showMarker(p);
}

/* ---------------------------------------------------------------------------
   9. UI — 버튼/오버레이/HUD/조이스틱/도착 표시
   ------------------------------------------------------------------------- */
var CSS=[
'body.wm-walking #walk-root{display:block}',
'#walk-root{position:fixed;inset:0;z-index:9000;display:none;touch-action:none;',
'  cursor:crosshair;background:transparent;font-family:-apple-system,BlinkMacSystemFont,"Noto Sans KR","Malgun Gothic",sans-serif}',
'#walk-root .wm-cross{position:absolute;left:50%;top:50%;width:16px;height:16px;margin:-8px 0 0 -8px;pointer-events:none}',
'#walk-root .wm-cross:before,#walk-root .wm-cross:after{content:"";position:absolute;background:rgba(255,255,255,.85);box-shadow:0 0 3px rgba(0,0,0,.55)}',
'#walk-root .wm-cross:before{left:7px;top:0;width:2px;height:16px}',
'#walk-root .wm-cross:after{left:0;top:7px;width:16px;height:2px}',
'#walk-root .wm-hud{position:absolute;left:50%;top:14px;transform:translateX(-50%);max-width:min(92vw,640px);',
'  background:rgba(15,23,42,.72);color:#e2e8f0;border-radius:14px;padding:8px 14px;font-size:12.5px;line-height:1.45;',
'  backdrop-filter:blur(6px);pointer-events:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
'#walk-root .wm-hud b{color:#7dd3fc}',
'#walk-root .wm-exit{position:absolute;right:14px;top:14px;height:42px;padding:0 16px;border-radius:21px;border:1px solid rgba(255,255,255,.35);',
'  background:rgba(15,23,42,.72);color:#fff;font-size:14px;font-weight:800;cursor:pointer;backdrop-filter:blur(6px)}',
'#walk-root .wm-exit:active{transform:scale(.96)}',
'#walk-root .wm-stick{position:absolute;left:20px;bottom:calc(24px + env(safe-area-inset-bottom,0px));width:124px;height:124px;border-radius:62px;',
'  border:1.5px solid rgba(255,255,255,.55);background:rgba(15,23,42,.28);display:none;box-shadow:0 4px 14px rgba(15,23,42,.25)}',
'#walk-root.wm-mobile .wm-stick{display:block}',
'#walk-root .wm-knob{position:absolute;left:50%;top:50%;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:26px;',
'  background:rgba(255,255,255,.88);box-shadow:0 2px 8px rgba(15,23,42,.35)}',
'#walk-root .wm-hint{position:absolute;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);',
'  color:#fff;font-size:12.5px;font-weight:700;text-shadow:0 1px 3px rgba(0,0,0,.85);pointer-events:none;white-space:nowrap}',
'#walk-root.wm-mobile .wm-hint{left:auto;right:14px;transform:none;text-align:right;max-width:52vw;white-space:normal}',
'#walk-root.wm-mobile .wm-hud{left:12px;right:112px;transform:none;text-align:left;max-width:none;font-size:12px}',
'#bWalk{font-size:15px;font-weight:800}',
'#walk-root .wm-stats{position:absolute;left:14px;bottom:calc(158px + env(safe-area-inset-bottom,0px));',
'  color:#fff;font-size:11.5px;font-weight:700;text-shadow:0 1px 3px rgba(0,0,0,.8);pointer-events:none;line-height:1.5}'
].join('\n');

function injectCSS(){
  if(document.getElementById('walk-css')) return;
  var s=document.createElement('style'); s.id='walk-css'; s.textContent=CSS; document.head.appendChild(s);
}
/* 걷는 동안 페이지 UI(헤더·사이드바·시트 등)를 숨긴다. 캔버스를 담은 요소는 남긴다.
   1209_PM_05 — 종전에는 인라인 visibility:hidden(우선순위 없음)으로 숨겼기 때문에, 페이지 CSS가
   visibility:visible!important 로 고정한 틀(종로 PC 표준 틀 pc_frame.js 의 #header-bar·#sidebar·
   #controls 와 그 안의 조작부)은 그대로 남아 걷기 HUD·나가기 버튼과 겹쳤다. 숨길 때는 인라인
   important 로 visibility·pointer-events·display 를 함께 내려 레이아웃 박스까지 없애고(겹침 면적 0),
   해제할 때는 요소가 원래 갖고 있던 값과 우선순위로 되돌린다(페이지 인라인 값을 덮지 않는다). */
function hidePageChrome(hide){
  try{
    if(!W._chrome){
      var r=pgRenderer(), canvas=r&&r.domElement;
      W._chrome=[];
      Array.prototype.forEach.call(document.body.children,function(el){
        if(el.id==='walk-root') return;
        if(canvas&&(el===canvas||(el.contains&&el.contains(canvas)))) return;
        W._chrome.push({el:el,
          vis:el.style.getPropertyValue('visibility'), visPri:el.style.getPropertyPriority('visibility'),
          pe:el.style.getPropertyValue('pointer-events'), pePri:el.style.getPropertyPriority('pointer-events'),
          disp:el.style.getPropertyValue('display'), dispPri:el.style.getPropertyPriority('display')});
      });
    }
    W._chrome.forEach(function(o){
      if(!o.el) return;
      if(hide){
        o.el.style.setProperty('visibility','hidden','important');
        o.el.style.setProperty('pointer-events','none','important');
        o.el.style.setProperty('display','none','important');
      } else {
        if(o.vis) o.el.style.setProperty('visibility',o.vis,o.visPri); else o.el.style.removeProperty('visibility');
        if(o.pe) o.el.style.setProperty('pointer-events',o.pe,o.pePri); else o.el.style.removeProperty('pointer-events');
        if(o.disp) o.el.style.setProperty('display',o.disp,o.dispPri); else o.el.style.removeProperty('display');
      }
    });
  }catch(e){}
}

function buildUI(){
  injectCSS();
  if(UI.root) { UI.root.style.display='block'; document.body.classList.add('wm-walking'); return; }
  var root=document.createElement('div');
  root.id='walk-root';
  if(W.variant==='mobile') root.className='wm-mobile';
  root.innerHTML=
    '<div class="wm-hud">🚶 <b>걷기 모드</b> · 눈높이 1.7 m · 건물 벽 통과 불가</div>'+
    '<button class="wm-exit" type="button" aria-label="조감도로 돌아가기">✕ 나가기</button>'+
    '<div class="wm-cross"></div>'+
    '<div class="wm-stick"><div class="wm-knob"></div></div>'+
    '<div class="wm-stats"></div>'+
    '<div class="wm-hint">'+(W.variant==='mobile'
        ? '드래그 둘러보기 · 탭 이동 · 조이스틱'
        : 'W A S D / 방향키 이동 · Shift 빠르게 · 드래그 둘러보기 · 클릭: 그 자리로 · ESC 나가기')+'</div>';
  document.body.appendChild(root);
  UI.root=root;
  UI.hud=root.querySelector('.wm-stats');
  UI.stick=root.querySelector('.wm-stick');
  UI.knob=root.querySelector('.wm-knob');
  root.querySelector('.wm-exit').addEventListener('pointerdown',function(e){ e.stopPropagation(); e.preventDefault(); exit(); });
  bindOverlay(root);
  document.body.classList.add('wm-walking');
  syncButton();
}
function removeUI(){
  if(UI.root){ UI.root.style.display='none'; }
  document.body.classList.remove('wm-walking');
  syncButton();
}
function updateHud(){
  if(!UI.hud) return;
  var y=groundAt(W.pos.x,W.pos.z);
  UI.hud.textContent=W.speed.toFixed(1)+' m/s · 지면 '+y.toFixed(1)+' m · 건물 '+IDX.count.toLocaleString()+'동'+(fps?(' · '+fps+' fps'):'');
}

function bindOverlay(root){
  var drag=null, joyId=null, stickR=52;
  function stickVec(e){
    var r=UI.stick.getBoundingClientRect();
    var cx=r.left+r.width/2, cy=r.top+r.height/2;
    var dx=e.clientX-cx, dy=e.clientY-cy, d=Math.hypot(dx,dy)||1, m=Math.min(1,d/stickR);
    W.joy.x=dx/d*m; W.joy.y=dy/d*m; W.joy.on=true;
    var kx=dx/d*m*stickR, ky=dy/d*m*stickR;
    UI.knob.style.transform='translate('+kx+'px,'+ky+'px)';
  }
  root.addEventListener('pointerdown',function(e){
    if(W.mode!=='active'&&W.mode!=='entering') return;
    if(UI.stick&&W.variant==='mobile'){
      var r=UI.stick.getBoundingClientRect();
      if(e.clientX>=r.left-10&&e.clientX<=r.right+10&&e.clientY>=r.top-10&&e.clientY<=r.bottom+10){
        joyId=e.pointerId; W.autoTarget=null; removeMarker(); stickVec(e); e.preventDefault(); return;
      }
    }
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:nowMs(),cx:e.clientX,cy:e.clientY};
    try{ root.setPointerCapture(e.pointerId); }catch(_){}
  });
  root.addEventListener('pointermove',function(e){
    if(joyId===e.pointerId){ stickVec(e); e.preventDefault(); return; }
    if(!drag||drag.id!==e.pointerId) return;
    var dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    drag.x=e.clientX; drag.y=e.clientY;
    lookBy(dx,dy);
  });
  function up(e){
    if(joyId===e.pointerId){ joyId=null; W.joy.x=W.joy.y=0; W.joy.on=false; UI.knob.style.transform=''; return; }
    if(!drag||drag.id!==e.pointerId) return;
    var movedPx=Math.hypot(e.clientX-drag.cx,e.clientY-drag.cy), dt=nowMs()-drag.t;
    var wasTap=(movedPx<7&&dt<420);
    drag=null;
    if(wasTap&&W.mode==='active'){ setAutoTarget(groundPointFrom(e.clientX,e.clientY)); }
  }
  root.addEventListener('pointerup',up);
  root.addEventListener('pointercancel',up);
  root.addEventListener('contextmenu',function(e){ e.preventDefault(); });
  root.addEventListener('wheel',function(e){ e.preventDefault(); },{ passive:false });
}

function showMarker(p){
  removeMarker();
  var scn=pgScene(); if(!scn) return;
  try{
    var g=new THREE.RingGeometry(0.55,0.85,24);
    var m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x38bdf8,transparent:true,opacity:0.9,side:THREE.DoubleSide,depthWrite:false}));
    m.rotation.x=-Math.PI/2;
    m.position.set(p.x,groundAt(p.x,p.z)+0.08,p.z);
    m.renderOrder=6;
    scn.add(m); UI.marker=m;
  }catch(e){}
}
function removeMarker(){
  if(UI.marker){ try{ pgScene().remove(UI.marker); UI.marker.geometry.dispose(); UI.marker.material.dispose(); }catch(e){} UI.marker=null; }
}

/* 걷기 버튼: 모바일은 #fab, PC 는 #btnOrbit 옆(없으면 상단 탭바) */
function ensureButton(){
  if(UI.btn&&document.body.contains(UI.btn)) return UI.btn;
  var b=document.createElement('button');
  b.type='button'; b.id='bWalk'; b.textContent='🚶'; b.setAttribute('aria-label','걷기(지상 시점) 모드');
  if(W.variant==='mobile'){
    b.style.fontSize='20px';
    var fab=document.getElementById('fab');
    if(fab){ fab.appendChild(b); }
    else { b.style.cssText='position:fixed;right:14px;bottom:220px;z-index:21;width:48px;height:48px;border-radius:24px;font-size:20px'; document.body.appendChild(b); }
  } else {
    var ob=document.getElementById('btnOrbit');
    var vis=function(el){ try{ var r=el.getBoundingClientRect(); return r.width>0&&r.height>0; }catch(e){ return false; } };
    if(ob&&ob.parentNode&&vis(ob)){
      b.className=ob.className||'ctrl-btn'; b.textContent='🚶 걷기';
      b.style.cssText='margin-left:6px';
      ob.parentNode.insertBefore(b,ob.nextSibling);
    } else {
      /* 상단 컨트롤이 없는 판형(종로 11110 등): 화면 우측 상단 고정 버튼 */
      b.className='wm-floating'; b.textContent='🚶 걷기';
      b.style.cssText='position:fixed;right:16px;top:74px;z-index:26;height:40px;padding:0 16px;border-radius:20px;'+
        'border:1px solid rgba(15,23,42,.18);background:#fff;color:#0f172a;font-weight:800;font-size:14px;cursor:pointer;'+
        'box-shadow:0 6px 18px rgba(15,23,42,.16)';
      document.body.appendChild(b);
    }
  }
  b.addEventListener('click',function(e){ e.preventDefault(); e.stopPropagation(); toggle(); });
  UI.btn=b; syncButton();
  return b;
}
function syncButton(){
  if(!UI.btn) return;
  var on=(W.mode!=='idle');
  if(W.variant==='mobile'){ UI.btn.textContent=on?'↥':'🚶'; UI.btn.setAttribute('aria-label',on?'조감도로 돌아가기':'걷기(지상 시점) 모드'); }
  else { UI.btn.textContent=on?'↥ 조감도':'🚶 걷기'; }
  UI.btn.style.background=on?'#0284c7':'';
  UI.btn.style.color=on?'#fff':'';
  var ex=UI.root&&UI.root.querySelector('.wm-exit');
  if(ex) ex.textContent='✕ 나가기';
}

/* ---------------------------------------------------------------------------
   10. 렌더 훅 & 자동 초기화
   ------------------------------------------------------------------------- */
function hookRender(){
  var r=pgRenderer(); if(!r||r.__wmHook) return false;
  var orig=r.render.bind(r);
  r.render=function(a,b){ try{ frame(); }catch(e){} return orig(a,b); };
  r.__wmHook=1;
  return true;
}
function boot(){
  if(W._booted) return; W._booted=1;
  bindGlobalKeys();
  ensureButton();
  var tries=0;
  (function tick(){
    if(hookRender()) return;
    if(tries++>80) return;
    setTimeout(tick,125);
  })();
  window.addEventListener('resize',function(){ if(W.mode!=='idle') applyCamera(); });
}

/* 한 기점에서 여러 방향으로 실제 이동 코드를 돌려 내부 침투를 센다. */
function selfTestFrom(ox,oz,dirs,steps,stepLen,out,ores){
  for(var d=0;d<dirs;d++){
    var a=d*2*Math.PI/dirs, dx=Math.sin(a), dz=Math.cos(a);
    var p={x:ox,z:oz}, pen=0, depth=0, stop=-1, travel=0;
    for(var i=0;i<steps;i++){
      var moved=walkStep(p,dx*stepLen,dz*stepLen,function(q){
        out.samples++;
        if(blocked(q.x,q.z,0)){
          pen++; out.penetrations++; ores.penetrations++;
          var dd=-wallDistanceAt(q.x,q.z); if(dd>depth) depth=dd;
        }
      });
      travel+=moved;
      if(moved<stepLen*0.2){ stop=i; break; }
    }
    out.travelled+=travel; ores.travelled+=travel;
    if(stop>=0){ out.blockedStops++; ores.blockedStops++; }
    if(depth>out.maxDepth) out.maxDepth=depth;
    if(depth>ores.maxDepth) ores.maxDepth=depth;
  }
}
function wallDistanceAt(x,z){
  var st=++IDX.stamp, list=candidates(x,z,_cand), best=1e18;
  for(var i=0;i<list.length;i++){ var it=IDX.items[list[i]]; if(it.dead||it.tst===st) continue; it.tst=st;
    var d=ringDist2(it.ring,x,z); if(pointInRing(it.ring,x,z)) return -Math.sqrt(d); if(d<best) best=d; }
  return Math.sqrt(best);
}

/* ---------------------------------------------------------------------------
   3.5 외부 모형 충돌 등록 (1209_PM_06 성문·성곽)
   페이지가 그린 건물 외에, 랜드마크·문화재 모형(육축·옹성·성벽)의 발자국을
   같은 점-다각형 판정에 넣는다. ring 은 월드 좌표(x,z) 배열이다.
   ------------------------------------------------------------------------- */
function addObstacles(rings,opt){
  if(!rings||!rings.length)return 0;
  var added=0,c=IDX.cell;
  for(var r=0;r<rings.length;r++){
    var ring=rings[r]; if(!ring)continue;
    /* [x,z] 쌍 배열과 [x,z,x,z,...] 평면 배열 둘 다 받는다 */
    var pts=[],i;
    if(ring.length&&typeof ring[0]==='number'){
      for(i=0;i+1<ring.length;i+=2)pts.push([+ring[i],+ring[i+1]]);
    }else{
      for(i=0;i<ring.length;i++){if(!ring[i])continue;pts.push([+ring[i][0],+ring[i][1]]);}
    }
    if(pts.length<3)continue;
    var x0=1e18,x1=-1e18,z0=1e18,z1=-1e18,arr=new Float32Array(pts.length*2),bad=false;
    for(i=0;i<pts.length;i++){var x=pts[i][0],z=pts[i][1];
      if(!isFinite(x)||!isFinite(z)){bad=true;break;}
      arr[i*2]=x;arr[i*2+1]=z;
      if(x<x0)x0=x; if(x>x1)x1=x; if(z<z0)z0=z; if(z>z1)z1=z;}
    if(bad)continue;
    var item={x0:x0,x1:x1,z0:z0,z1:z1,ring:arr,h:(opt&&opt.h)||0,dead:false,tag:(opt&&opt.tag)||'',tst:-1};
    var idx=IDX.items.push(item)-1;
    for(var ax=Math.floor(x0/c);ax<=Math.floor(x1/c);ax++)for(var az=Math.floor(z0/c);az<=Math.floor(z1/c);az++){
      var k=gkey(ax,az),a=IDX.grid.get(k); if(!a){a=[];IDX.grid.set(k,a);} a.push(idx);
    }
    IDX.count++;IDX.points+=pts.length;added++;
  }
  return added;
}

window.WalkMode={
  version:W.version,
  addObstacles:addObstacles,
  get mode(){ return W.mode; },
  get active(){ return W.mode==='active'||W.mode==='entering'; },
  enter:enter, exit:exit, toggle:toggle,
  pos:function(){ var p=walkPos(); return {x:W.pos.x, y:(p?p.y:EYE), z:W.pos.z}; },
  view:function(){ return {yaw:W.yaw, pitch:W.pitch, fov:(pgCamera()?pgCamera().fov:FOV_WALK)}; },
  build:function(){ return {count:IDX.count, points:IDX.points, tiles:Object.keys(IDX.tiles).length, cells:IDX.grid.size}; },
  solids:function(){ return {count:SOLID.count, objs:SOLID.objs}; },
  solidBoxes:function(){
    var out=[];
    for(var i=0;i<IDX.items.length;i++){ var it=IDX.items[i]; if(!it.solid||it.dead) continue;
      out.push({x0:+it.x0.toFixed(1),x1:+it.x1.toFixed(1),z0:+it.z0.toFixed(1),z1:+it.z1.toFixed(1),
                pts:it.ring.length/2, vis:chainVisible(it.obj)}); }
    return out;
  },
  refreshSolids:scanSolids,
  isInside:function(x,z){ return blocked(x,z,0); },
  wallDistance:function(x,z){ return wallDistanceAt(x,z); },
  /* 건물 방향 연속 전진 자동 검증: 모든 하위 스텝에서 점-다각형 내부 침투를 센다. */
  selfTest:function(opt){
    opt=opt||{};
    var dirs=opt.dirs||24, steps=opt.steps||200, stepLen=opt.step||0.5;
    var out={dirs:dirs, stepsPerDir:steps, step:stepLen, samples:0, penetrations:0, maxDepth:0,
             blockedStops:0, travelled:0, buildings:IDX.count, origins:0, perOrigin:[], perDir:[]};
    var origins=(opt.origins&&opt.origins.length)?opt.origins:[[W.pos.x,W.pos.z]];
    out.origins=origins.length;
    for(var oi=0;oi<origins.length;oi++){
     var ores={origin:[+origins[oi][0].toFixed(2),+origins[oi][1].toFixed(2)],penetrations:0,maxDepth:0,blockedStops:0,travelled:0};
     selfTestFrom(origins[oi][0],origins[oi][1],dirs,steps,stepLen,out,ores);
     out.perOrigin.push(ores);
    }
    out.maxDepth=+out.maxDepth.toFixed(4);
    out.travelled=+out.travelled.toFixed(1);
    return out;
  },
  /* 디버그·검증용: 주변 빈 지점 표본 */
  sampleFree:function(n,radius,tries){
    var out=[], r=radius||400, t=(tries||4000);
    for(var i=0;i<t&&out.length<(n||6);i++){
      var a=Math.random()*Math.PI*2, d=Math.sqrt(Math.random())*r;
      var x=W.pos.x+Math.sin(a)*d, z=W.pos.z+Math.cos(a)*d;
      if(!blocked(x,z)) out.push([x,z]);
    }
    return out;
  },
  /* 디버그·검증용: 가장 가까운 건물 벽 위의 점 */
  nearestWall:function(){
    var best=1e18,bp=null,st=++IDX.stamp,list=candidates(W.pos.x,W.pos.z,_cand);
    if(!list.length){ list=[]; IDX.items.forEach(function(it,i){ if(!it.dead) list.push(i); }); }
    for(var i=0;i<list.length;i++){
      var it=IDX.items[list[i]]; if(!it||it.dead||it.tst===st) continue; it.tst=st;
      for(var j=0,k=it.ring.length-2;k<it.ring.length;j=k,k=k+2){
        var ax=it.ring[j],az=it.ring[j+1],bx=it.ring[k],bz=it.ring[k+1];
        var dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz||1;
        var tt=clamp(((W.pos.x-ax)*dx+(W.pos.z-az)*dz)/l2,0,1);
        var qx=ax+dx*tt,qz=az+dz*tt,dd=Math.hypot(qx-W.pos.x,qz-W.pos.z);
        if(dd<best){ best=dd; bp={x:qx,z:qz}; }
      }
    }
    return bp?{dist:best,x:bp.x,z:bp.z}:null;
  },
  /* 디버그·검증용: 같은 이동 코드로 지정 좌표까지 걸어간다(렌더 없이 결정적으로) */
  approach:function(x,z,maxSteps){
    var n=maxSteps||6000, moved=0;
    for(var i=0;i<n;i++){
      var dx=x-W.pos.x, dz=z-W.pos.z, l=Math.hypot(dx,dz);
      if(l<0.15) break;
      var m=walkStep(W.pos,dx/l*Math.min(l,0.5),dz/l*Math.min(l,0.5));
      moved+=m;
      if(m<1e-4) break;
    }
    applyCamera();
    return {moved:+moved.toFixed(2), wall:+wallDistanceAt(W.pos.x,W.pos.z).toFixed(3),
            inside:blocked(W.pos.x,W.pos.z,0), pos:{x:W.pos.x,z:W.pos.z}};
  },
  /* 디버그·검증용: 한 방향으로 막히지 않고 갈 수 있는 거리(m) */
  openDistance:function(angle,max){
    var dx=Math.sin(angle), dz=Math.cos(angle), n=(max||120)/0.5, x=W.pos.x, z=W.pos.z;
    for(var i=0;i<n;i++){
      x+=dx*0.5; z+=dz*0.5;
      if(blocked(x,z)) return i*0.5;
    }
    return n*0.5;
  },
  /* 디버그·검증용: 가장 트인 방향(라디안) */
  bestOpenDir:function(){
    var best=-1,ba=0;
    for(var i=0;i<36;i++){
      var a=i*Math.PI/18, d=window.WalkMode.openDistance(a,90);
      if(d>best){ best=d; ba=a; }
    }
    return {angle:ba, distance:best};
  },
  /* 디버그·검증용: 지정 좌표를 바라본다 */
  facePoint:function(x,z){ W.yaw=Math.atan2(-(x-W.pos.x),-(z-W.pos.z)); W.pitch=0; applyCamera(); return {yaw:W.yaw}; },
  /* 실제 이동 코드로 한 번 걸어본다(테스트용). */
  walkTo:function(x,z){ W.autoTarget={x:x,z:z}; showMarker(W.autoTarget); },
  setInput:function(o){ if(o){ W.keys['w']=o.f>0?1:0; W.keys['s']=o.f<0?1:0; W.keys['a']=o.s<0?1:0; W.keys['d']=o.s>0?1:0; } },
  variant:W.variant
};

hookFetch();
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot);
else boot();
})();
