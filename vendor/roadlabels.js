/* 1205_PM_25 주요 도로명·지하철역 이름표 (데이터 ODbL 1.0)
   데이터: b/<지역코드>/road_labels.json.gz — © OpenStreetMap contributors, ODbL 1.0
   화면: 지하철역은 역 아이콘 + 노선 배지가 붙은 남색 이름표, 주요 도로는 도로 축을 따라
   기울어진 흰 이름표. 명소 이름표 > 지하철역 이름표 > 주요 도로 이름표 순으로 우선순위를 두고
   화면 사각형(AABB)이 겹치는 후순위 이름표는 자동으로 숨긴다.
   이 파일은 코드 MIT, 데이터 ODbL. 외부 에셋·CDN 없음(모든 글꼴·도형은 브라우저 canvas). */
(function(){
'use strict';
if(window.addRoadLabels)return;
var SRC='© OpenStreetMap contributors';
var LIC='ODbL 1.0';
var CLASS={motorway:{w:5.0,c:'#c2410c',far:5200,near:3400},trunk:{w:4.2,c:'#ea580c',far:5200,near:3400},
           primary:{w:3.2,c:'#f59e0b',far:4200,near:2600},secondary:{w:2.2,c:'#94a3b8',far:2900,near:1700}};
var st={group:null,labels:[],code:null,view:null,add:null,alive:null,base:'../',timer:0,lastKey:'',
        tex:{},texN:0,creditEl:null,idxP:null,opts:{},stats:{r:0,s:0},vis:{station:0,road:0}};

function pxScale(px,cam){var H=(window.innerHeight||800);return px*2*Math.tan((cam.fov||45)*Math.PI/360)/H;}
function isLow(){return !!(window.LowPower&&window.LowPower.isLow&&window.LowPower.isLow());}

/* ── 이름표 텍스처 ──────────────────────────────────────────────────────── */
function roundRect(x,n,w,h,r){x.beginPath();if(x.roundRect)x.roundRect(1,1,w-2,h-2,r);else x.rect(1,1,w-2,h-2);}

function stationTex(name,lines,colors){
  /* 1206_PM_66: 한영 병기 — 역 이름 아래에 영문역명을 작은 줄로 붙인다 */
  var EN=!!(window.NameEN&&window.NameEN.on()),en=EN?window.NameEN.station(name):'';
  var key='s|'+name+'|'+lines.join(',')+'+'+(colors||[]).join(',')+(en?'|en':'');
  if(st.tex[key])return st.tex[key];
  var F=25,H=en?82:58,R=46,pad=14,cv=document.createElement('canvas'),x=cv.getContext('2d');
  x.font='bold '+F+'px -apple-system,BlinkMacSystemFont,"Noto Sans KR","Malgun Gothic",sans-serif';
  var tw=Math.ceil(x.measureText(name).width),ew=0,F2=15;
  if(en){if(window.NameEN.trim)en=window.NameEN.trim(en,26);x.font='600 '+F2+'px sans-serif';ew=Math.ceil(x.measureText(en).width);}
  tw=Math.max(tw,ew);
  var chips=Math.min((lines||[]).length,3),chipW=26,gap=3;
  var cw=chips?(chips*chipW+(chips-1)*gap+10):0;
  cv.width=Math.min(360,R+pad+tw+10+cw);cv.height=H;
  x=cv.getContext('2d');
  /* 역 표시: 흰 원 + 남색 테두리 + '역' */
  x.fillStyle='#fff';x.beginPath();x.arc(H/2,H/2,25,0,6.284);x.fill();
  x.strokeStyle='#14356b';x.lineWidth=6;x.beginPath();x.arc(H/2,H/2,21,0,6.284);x.stroke();
  x.fillStyle='#14356b';x.font='bold 21px -apple-system,"Noto Sans KR",sans-serif';
  x.textAlign='center';x.textBaseline='middle';x.fillText('역',H/2,H/2+1);
  /* 이름 배지 */
  var px=R-6,pw=cv.width-px;
  x.fillStyle='rgba(20,46,88,.95)';roundRect(x,px,2,pw-2,H-6,14);x.fill();
  x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=1.5;x.stroke();
  x.font='bold '+F+'px -apple-system,BlinkMacSystemFont,"Noto Sans KR","Malgun Gothic",sans-serif';
  x.fillStyle='#fff';x.textAlign='left';x.textBaseline='middle';
  x.fillText(name,px+pad,en?H/2-11:H/2+1);
  if(en){x.font='600 '+F2+'px -apple-system,BlinkMacSystemFont,"Noto Sans KR",sans-serif';
    x.fillStyle='rgba(255,255,255,.82)';x.fillText(en,px+pad,H/2+13);}
  /* 노선 배지: 숫자·이름 + 노선 색 */
  var cx=px+pad+tw+12;
  for(var i=0;i<chips;i++){
    var col=(colors&&colors[i])||'#5b6b7f';
    x.fillStyle=col;x.beginPath();x.arc(cx+chipW/2-2,H/2,11,0,6.284);x.fill();
    x.strokeStyle='rgba(255,255,255,.9)';x.lineWidth=1.5;x.stroke();
    var n=String(lines[i]||'').replace(/호선$/,'').replace(/선$/,'');
    x.fillStyle='#fff';x.font='bold 14px -apple-system,sans-serif';x.textAlign='center';
    x.fillText(n.length>2?n.slice(0,2):n,cx+chipW/2-2,H/2+1);
    cx+=chipW+gap;
  }
  var t=new THREE.CanvasTexture(cv);t.minFilter=THREE.LinearFilter;
  var e={tex:t,asp:cv.width/cv.height,k:'station'};st.tex[key]=e;st.texN++;return e;
}

function roadTex(name,cls){
  /* 1206_PM_66: 한영 병기 — 도로명 아래에 로마자 도로명(…-daero·…-ro·…-gil) */
  var EN=!!(window.NameEN&&window.NameEN.on()),en=EN?window.NameEN.road(name):'';
  var key='r|'+name+'|'+cls+(en?'|en':'');
  if(st.tex[key])return st.tex[key];
  var F=24,H=en?72:50,cv=document.createElement('canvas'),x=cv.getContext('2d');
  x.font='bold '+F+'px -apple-system,BlinkMacSystemFont,"Noto Sans KR","Malgun Gothic",sans-serif';
  var tw=Math.ceil(x.measureText(name).width),ew=0,F2=14;
  if(en){if(window.NameEN.trim)en=window.NameEN.trim(en,26);x.font='600 '+F2+'px sans-serif';ew=Math.ceil(x.measureText(en).width);}
  tw=Math.max(tw,ew);
  cv.width=Math.min(320,tw+34);cv.height=H;
  x=cv.getContext('2d');
  x.fillStyle='rgba(255,255,255,.94)';roundRect(x,0,cv.width-2,H-2,12);x.fill();
  x.strokeStyle='rgba(100,116,139,.55)';x.lineWidth=1.6;x.stroke();
  var c=(CLASS[cls]||CLASS.secondary).c;
  x.fillStyle=c;roundRect(x,3,7,6,H-16,3);x.fill();
  x.font='bold '+F+'px -apple-system,BlinkMacSystemFont,"Noto Sans KR","Malgun Gothic",sans-serif';
  x.fillStyle=(cls==='secondary'?'#475569':'#1e293b');x.textAlign='left';x.textBaseline='middle';
  x.fillText(name,15,en?H/2-11:H/2+1);
  if(en){x.font='600 '+F2+'px -apple-system,BlinkMacSystemFont,"Noto Sans KR",sans-serif';
    x.fillStyle='#64748b';x.fillText(en,15,H/2+14);}
  var t=new THREE.CanvasTexture(cv);t.minFilter=THREE.LinearFilter;
  var e={tex:t,asp:cv.width/cv.height,k:'road'};st.tex[key]=e;st.texN++;return e;
}

function sprite(e,op,order){
  var s=new THREE.Sprite(new THREE.SpriteMaterial({map:e.tex,depthTest:false,transparent:true,sizeAttenuation:false,opacity:op||0.97}));
  s.renderOrder=order||18;s.userData={k:e.k,asp:e.asp,w:0,h:0};
  return s;
}

/* ── 한 지역의 이름표 만들기 ────────────────────────────────────────────── */
function build(data,xz){
  var g=new THREE.Group();g.name='roadlabels';
  var labels=[];
  (data.stations||[]).forEach(function(s){
    var p=xz(s[0],s[1]);
    var sp=sprite(stationTex(s[2]||'역',s[3]||[],s[4]||[]),0.97,18);
    sp.position.set(p[0],5.2,p[1]);sp.center.set(0.5,0);
    sp.userData.k='station';sp.userData.name=s[2];sp.userData.lines=s[3]||[];
    g.add(sp);labels.push({k:'station',x:p[0],z:p[1],y:5.2,sp:sp,prio:1});
    st.stats.s++;
  });
  (data.roads||[]).forEach(function(r){
    var p=xz(r[0],r[1]);
    var sp=sprite(roadTex(r[3],r[4]),0.95,17);
    sp.position.set(p[0],1.6,p[1]);sp.center.set(0.5,0.5);
    var rad=(r[2]||0)*Math.PI/180;                 /* 방위각 → 월드 x,z 방향 */
    sp.userData.k='road';sp.userData.name=r[3];sp.userData.cls=r[4];
    sp.userData.dx=Math.sin(rad);sp.userData.dz=-Math.cos(rad);
    g.add(sp);labels.push({k:'road',x:p[0],z:p[1],y:1.6,sp:sp,prio:2,cls:r[4],w:CLASS[r[4]]?CLASS[r[4]].w:1});
    st.stats.r++;
  });
  return {group:g,labels:labels};
}

/* ── 명소 이름표 화면 사각형(PC): markerObjects 의 Sprite ───────────────── */
var _v=new THREE.Vector3();
function landmarkRects(cam,W,H){
  var out=[];
  var mo=window.markerObjects;
  if(mo&&mo.length){
    var fpx=H/(2*Math.tan((cam.fov||45)*Math.PI/360));
    for(var i=0;i<mo.length;i++){
      var m=mo[i],sp=null;if(!m||!m.group)continue;
      var ch=m.group.children;
      for(var j=0;j<ch.length;j++){if(ch[j].isSprite){sp=ch[j];break;}}
      if(!sp)continue;
      sp.getWorldPosition(_v);
      var c=_v.clone().applyMatrix4(cam.matrixWorldInverse),dep=-c.z;
      if(dep<=0.1)continue;
      var v=_v.clone().project(cam);
      if(v.z>1||Math.abs(v.x)>1.06||Math.abs(v.y)>1.06)continue;
      var w=Math.abs(sp.scale.x)*fpx/dep,hh=Math.abs(sp.scale.y)*fpx/dep;
      if(!isFinite(w)||!isFinite(hh)||w<=0)continue;
      out.push({x:(v.x*.5+.5)*W,y:(-v.y*.5+.5)*H,w:w,h:hh});
    }
  }
  return out;
}

/* ── 매 프레임(≈6fps) 거리·겹침·회전 갱신 ───────────────────────────────── */
function rectOf(sp,cam,W,H,rot){
  var v=_v.copy(sp.position).project(cam);
  if(v.z>1||Math.abs(v.x)>1.03||Math.abs(v.y)>1.03)return null;
  var w=sp.userData.pw||0,h=sp.userData.ph||0;
  if(rot){
    var cs=Math.abs(Math.cos(rot)),sn=Math.abs(Math.sin(rot));
    var w2=w*cs+h*sn,h2=w*sn+h*cs;w=w2;h=h2;
  }
  return {x:(v.x*.5+.5)*W,y:(-v.y*.5+.5)*H-((sp.center.y===0)?h/2:0),w:w,h:h};
}

function update(){
  var v=st.view&&st.view();if(!v||!v.camera)return;
  var cam=v.camera,cp=cam.position;
  /* 1207_PM_04: 앱 UI 사각형(버튼 열·비행 바·시트·탭·출처 표기)이 바뀌면 카메라가 멈춰 있어도
     다시 배치한다(출처 표기가 늦게 생기거나 시트가 열려 이름표가 그 뒤에 남던 문제). */
  var uiNow=(st.opts&&st.opts.uiRects)?(st.opts.uiRects()||[]):null;
  var usig='';
  if(uiNow)for(var uz=0;uz<uiNow.length;uz++){var uv=uiNow[uz];usig+='u'+(uv.x|0)+':'+(uv.y|0)+':'+(uv.w|0)+':'+(uv.h|0)+',';}
  /* 1207_PM_04: 명소 이름표 사각형(avoid)도 서명에 넣는다. 이름표는 역 칩·시트· UI 때문에도
     다시 배치되는데, 예전 서명은 카메라·화면 크기만 봐서 명소 이름표가 움직여도 도로 이름표가
     따라 오지 않아 그 아래에 남았다. */
  var av0=(st.opts&&st.opts.avoid&&st.opts.avoid())||[];
  var asig='';
  for(var av=0;av<av0.length;av++){var ar0=av0[av];asig+='l'+(ar0.x|0)+':'+(ar0.y|0)+':'+(ar0.w|0)+':'+(ar0.h|0)+',';}
  var key=cp.x.toFixed(0)+','+cp.y.toFixed(0)+','+cp.z.toFixed(0)+','+window.innerWidth+'x'+window.innerHeight+','+st.labels.length+','+document.body.className+'|'+usig+asig;
  if(key===st.lastKey)return;st.lastKey=key;
  var W=window.innerWidth,H=window.innerHeight,low=isLow();
  cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  var avoid=((st.opts&&st.opts.avoid&&st.opts.avoid())||[]).slice();
  if(!avoid.length)avoid=landmarkRects(cam,W,H);
  /* 앱 UI 가 덮는 화면 영역에는 이름표를 두지 않는다 */
  var ui=st.opts&&st.opts.ui;
  if(ui&&uiNow){
    /* 1207_PM_04: 앱이 재는 실제 UI 사각형(오른쪽 버튼 열·비행 바·시트·탭·출처 표기)을 쓴다.
       좌상단 기준 좌표를 중심 기준으로 바꿔 아래 충돌 검사와 단위를 맞춘다. */
    for(var uq=0;uq<uiNow.length;uq++){var q2=uiNow[uq];
      if(q2.id==='#top')continue;                   /* 위쪽은 화면 밖으로 걸러진다 */
      avoid.push({x:q2.x+q2.w/2,y:q2.y+q2.h/2,w:q2.w,h:q2.h});}
  }else if(ui==='pc'||ui===true&&W>700){
    avoid.push({x:146,y:H/2,w:300,h:H});          /* 왼쪽 명소 패널 */
    avoid.push({x:W/2,y:24,w:W,h:48});            /* 상단 머리글 */
    avoid.push({x:W-52,y:H*0.62,w:104,h:H*0.4});  /* 오른쪽 버튼줄 */
    avoid.push({x:W/2,y:H-16,w:W,h:32});          /* 아래 출처 바 */
  }else if(ui){avoid.push({x:W/2,y:34,w:W,h:68});
    avoid.push({x:W-34,y:H*0.44,w:72,h:H*0.5});
    avoid.push({x:W/2,y:H-96,w:W,h:200});}
  var fpx=H/(2*Math.tan((cam.fov||45)*Math.PI/360));
  var capS=low?4:8,capR=low?8:16;
  var used=[],ns=0,nr=0,clsN={};
  var items=st.labels.map(function(L){
    var dx=cp.x-L.x,dz=cp.z-L.z;
    return {L:L,d:Math.hypot(dx,dz)};
  });
  items.sort(function(a,b){return (a.L.prio-b.L.prio)||(a.d-b.d);});
  items.forEach(function(it){
    var L=it.L,sp=L.sp,d=it.d;
    /* 1207_PM_04: 교통 모듈(vendor/transit.js)이 같은 지역의 역 이름표를 그리면 역은 그쪽에 맡긴다.
       1205_PM_38 은 build 시점에 한 번만 확인해서, 교통 데이터가 늦게 도착하면 같은 역 이름표가
       두 벌(교통 칩 + 이 화면의 역 배지) 겹쳐 그려졌다(예: '경복궁역'/'경복궁', '삼성중앙역'/'삼성중앙').*/
    if(L.k==='station'&&window.__transit_stations>0){sp.visible=false;L.why='transit';return;}
    if(L.k==='station'){
      var lim=low?2400:3600;
      if(d>lim||ns>=capS){sp.visible=false;L.why='d';return;}
    }else{
      var C=CLASS[L.cls]||CLASS.secondary;
      if(d>(low?C.near*0.85:C.far)||nr>=capR){sp.visible=false;L.why='d';return;}
      var cn=clsN[L.cls]||0;
      if(cn>=(L.cls==='secondary'?(low?3:6):(low?2:6))){sp.visible=false;L.why='cls';return;}
    }
    var pc=_v.copy(sp.position).applyMatrix4(cam.matrixWorldInverse);
    var dep=-pc.z;
    if(dep<=1){sp.visible=false;L.why='dep';return;}
    /* 화면 크기: 역 이름표 22px, 도로 이름표 17px 높이 */
    var bi=!!(window.NameEN&&window.NameEN.on());
    var hpx=L.k==='station'?((W>700?24:22)*(bi?1.42:1)):((W>700?19:17)*(bi?1.44:1));
    var sc=pxScale(hpx,cam),wpx=hpx*sp.userData.asp;
    if(wpx>W*0.52){var k=(W*0.52)/wpx;wpx*=k;sc*=k;}
    sp.userData.pw=wpx;sp.userData.ph=hpx;
    sp.scale.set(sc*sp.userData.asp,sc,1);
    /* 도로 이름표: 도로 축에 맞춰 화면에서 회전, 거꾸로면 180° 돌려 읽히게 */
    var rot=0;
    if(L.k==='road'){
      var a=_v.copy(sp.position).project(cam);
      var p2=new THREE.Vector3(L.x+L.sp.userData.dx*90,L.y,L.z+L.sp.userData.dz*90).project(cam);
      var sx=(p2.x*.5+.5)*W,sy=(-p2.y*.5+.5)*H;
      var ax=(a.x*.5+.5)*W,ay=(-a.y*.5+.5)*H;
      rot=Math.atan2(-(sy-ay),sx-ax);
      if(rot>Math.PI/2)rot-=Math.PI;else if(rot<-Math.PI/2)rot+=Math.PI;
    }
    var r=rectOf(sp,cam,W,H,rot);
    if(!r){sp.visible=false;L.why='proj';return;}
    /* 화면 밖으로 절반 넘게 나간 이름표는 그리지 않는다 */
    if(r.x< -r.w*0.5||r.x>W+r.w*0.5||r.y<-r.h*0.5||r.y>H+r.h*0.5){sp.visible=false;L.why='off';return;}
    var pad=L.k==='station'?4:3;
    var hit=false;
    for(var i=0;i<avoid.length;i++){var o=avoid[i];
      if(!o)continue;
      if(Math.abs(r.x-o.x)<(r.w+o.w)/2+pad&&Math.abs(r.y-o.y)<(r.h+o.h)/2+pad){hit=true;break;}}
    if(!hit)for(var i2=0;i2<used.length;i2++){var u=used[i2];
      if(Math.abs(r.x-u.x)<(r.w+u.w)/2+pad&&Math.abs(r.y-u.y)<(r.h+u.h)/2+pad){hit=true;break;}}
    sp.visible=!hit;L.why=hit?'hit':'ok';L.r=r;
    if(hit)return;
    sp.material.rotation=L.k==='road'?rot:0;
    used.push(r);
    if(L.k==='station')ns++;else{nr++;clsN[L.cls]=(clsN[L.cls]||0)+1;}
    L.r=r;
  });
  st.vis.station=ns;st.vis.road=nr;
  window.__rl_stations=ns;window.__rl_roads=nr;
  window.__lblRects2=used;
  window.__rl_rects=used;
}

function tick(){try{update();}catch(e){window.__roadlabels_err=String(e&&e.stack||e);}st.timer=setTimeout(tick,150);}

function disposeGroup(){
  if(st.timer){clearTimeout(st.timer);st.timer=0;}
  if(st.group){
    var v=st.view&&st.view();
    if(v&&v.scene)v.scene.remove(st.group);
    st.group.traverse(function(o){
      if(o.geometry&&o.geometry.dispose)o.geometry.dispose();
      if(o.material){if(o.material.map)o.material.map.dispose&&o.material.map.dispose();
        o.material.dispose&&o.material.dispose();}
    });
  }
  st.group=null;st.labels=[];
}

function fetchGz(url){
  return fetch(url).then(function(r){
    if(!r.ok)throw new Error(url+' '+r.status);
    return r.arrayBuffer();
  }).then(function(buf){
    var h=new Uint8Array(buf,0,2);
    if(h[0]!==31||h[1]!==139)return JSON.parse(new TextDecoder().decode(buf));
    if(!window.DecompressionStream)throw new Error('no DecompressionStream');
    return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  });
}

function index(base){
  if(!st.idxP||st.idxBase!==base){st.idxBase=base;
    st.idxP=fetch(base+'data/road_labels_regions.json').then(function(r){return r.ok?r.json():null;}).catch(function(){return null;});}
  return st.idxP;
}

function credit(){
  if(st.creditEl)return;
  if(st.opts.credit==='footer'){
    var f=document.querySelector(st.opts.creditTarget||'#attribution-bar');
    if(f){var s=document.createElement('span');s.id='roadlabels-credit';
      s.style.cssText='margin-left:8px';
      s.textContent='· 주요 도로명·지하철역 이름: '+SRC+' ('+LIC+')';
      s.title='OpenStreetMap contributors, ODbL 1.0 — https://www.openstreetmap.org/copyright';
      f.appendChild(s);st.creditEl=s;}
    return;
  }
  var d=document.createElement('div');d.id='roadlabels-credit';
  d.style.cssText='position:fixed;left:10px;bottom:'+(st.opts.creditBottom||'12px')+';z-index:19;font-size:9.5px;line-height:1.25;color:#3f4c5c;background:rgba(255,255,255,.82);border:1px solid rgba(15,23,42,.08);border-radius:8px;padding:2px 6px;pointer-events:none;max-width:74vw';
  d.textContent='도로·역 이름: '+SRC+' ('+LIC+')';d.title='OpenStreetMap contributors, ODbL 1.0';
  document.body.appendChild(d);st.creditEl=d;
}

/* 공개 API: base(데이터 기준 경로), code(지역), toXZ(투영), add(씬 추가), alive(지역 전환 취소), opts */
window.addRoadLabels=function(base,code,toXZ,add,alive,opts){
  st.base=base;st.code=String(code||'');st.add=add;st.alive=alive||null;st.opts=opts||{};
  if(opts&&opts.view)st.view=opts.view;
  st.stats={r:0,s:0};
  /* 1205_PM_38 교통 모듈이 같은 지역에 역 이름표를 그리면 역은 그쪽에 맡기고 도로만 그린다 */
  var transitOn=!!(window.addTransit&&window.__transit_stations>0);
  return index(base).then(function(idx){
    var has=idx&&idx.regions&&idx.regions[st.code];
    window.__rl_index=idx&&idx.regions?Object.keys(idx.regions).length:0;
    if(!idx)return null;
    if(!has){window.__rl_skip=1;return null;}
    return fetchGz(base+'b/'+st.code+'/road_labels.json.gz').then(function(data){
      if(st.alive&&!st.alive())return null;
      disposeGroup();
      if(transitOn)data.stations=[];
      st.data=data;st.toXZ=toXZ;
      var built=build(data,toXZ);
      st.group=built.group;st.labels=built.labels;st.lastKey='';
      if(st.add)st.add(st.group);else{var v=st.view&&st.view();if(v&&v.scene)v.scene.add(st.group);}
      credit();
      window.__rl_road_labels=st.stats.r;window.__rl_station_labels=st.stats.s;window.__rl_loaded=1;
      window.__rl_src=SRC+' ('+LIC+')';
      if(!st.timer)tick();
      return {roads:st.stats.r,stations:st.stats.s};
    });
  }).catch(function(e){window.__rl_error=String(e&&e.message||e);return null;});
};
window.__roadLabelsClear=function(){disposeGroup();};
/* 1206_PM_66: 한영 병기 전환 — 글꼴 캐시를 비우고 같은 데이터로 이름표를 다시 만든다 */
window.__roadLabelsSetEN=function(){
  st.tex={};st.texN=0;
  if(!st.data||!st.toXZ||(st.alive&&!st.alive()))return null;
  st.stats={r:0,s:0};
  disposeGroup();
  var built=build(st.data,st.toXZ);
  st.group=built.group;st.labels=built.labels;st.lastKey='';
  if(st.add)st.add(st.group);else{var v=st.view&&st.view();if(v&&v.scene)v.scene.add(st.group);}
  window.__rl_road_labels=st.stats.r;window.__rl_station_labels=st.stats.s;
  if(!st.timer)tick();
  return {roads:st.stats.r,stations:st.stats.s};
};
window.__roadLabelsInfo=function(){return {code:st.code,roads:st.stats.r,stations:st.stats.s,vis:st.vis,src:SRC};};
window.__roadLabelsDebug=function(n){var out=[];st.labels.forEach(function(L){if(!n||L.sp.userData.name===n)out.push({k:L.k,n:L.sp.userData.name,vis:L.sp.visible,why:L.why,x:Math.round(L.x),z:Math.round(L.z),r:L.r});});return out;};
/* 검수용: 지금 보이는 이름표(명소·역·도로)의 화면 사각형과 겹침 쌍 수를 돌려준다. */
window.__labelAudit=function(){
  var v=st.view&&st.view();if(!v||!v.camera)return {pairs:[],count:0};
  var cam=v.camera,W=window.innerWidth,H=window.innerHeight;
  var av=((st.opts&&st.opts.avoid&&st.opts.avoid())||[]);
  if(!av.length)av=landmarkRects(cam,W,H);
  var all=[];
  av.forEach(function(r,i){all.push({k:'landmark',x:r.x,y:r.y,w:r.w,h:r.h});});
  st.labels.forEach(function(L){
    if(!L.sp||!L.sp.visible||!L.r)return;
    all.push({k:L.k,name:L.sp.userData.name,x:L.r.x,y:L.r.y,w:L.r.w,h:L.r.h,rot:L.sp.material.rotation||0});
  });
  var pairs=[];
  for(var i=0;i<all.length;i++)for(var j=i+1;j<all.length;j++){
    var a=all[i],b=all[j];
    if(Math.abs(a.x-b.x)<(a.w+b.w)/2-0.5&&Math.abs(a.y-b.y)<(a.h+b.h)/2-0.5){
      pairs.push({a:a.k+(a.name?':'+a.name:''),b:b.k+(b.name?':'+b.name:''),
        dx:Math.round(Math.abs(a.x-b.x)),dy:Math.round(Math.abs(a.y-b.y))});
    }
  }
  return {count:pairs.length,pairs:pairs.slice(0,12),labels:all.length,
          stations:all.filter(function(a){return a.k==='station';}).length,
          roads:all.filter(function(a){return a.k==='road';}).length,
          landmarks:all.filter(function(a){return a.k==='landmark';}).length};
};
})();
