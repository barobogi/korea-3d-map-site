/* 1205_PM_38 지하철역 출입구·역명 표지와 버스정류장 (ODbL 1.0)
   데이터: b/<지역코드>/transit.json.gz — © OpenStreetMap contributors, ODbL 1.0
   화면: 출구 번호 표지판이 달린 캐노피형 출입구, 역명 표지 기둥, 버스정류장 셸터·표지판.
   이름표는 거리·화면 겹침 기준으로 걸러 모바일 화면이 빽빽해지지 않게 한다.
   이 파일은 코드 MIT, 데이터 ODbL. 외부 에셋·CDN 없음(모든 도형·글꼴은 브라우저 canvas). */
(function(){
'use strict';
if(window.addTransit)return;
var COL={
  canopy:[0x2f,0x54,0x80],canopyTop:[0x41,0x6c,0x9e],white:[0xe9,0xef,0xf7],stone:[0xb3,0xbb,0xc5],
  dark:[0x33,0x3d,0x4a],rail:[0x8b,0x96,0xa3],shelter:[0xe2,0xe9,0xf1],post:[0x69,0x76,0x86],
  glass:[0xbf,0xda,0xee],bench:[0x9d,0xa9,0xb6],sign:[0x1d,0x4e,0x89],busRed:[0x0f,0x6e,0x7a]
};
var SRC='© OpenStreetMap contributors (ODbL 1.0)';
var st={group:null,labels:[],code:null,view:null,add:null,alive:null,base:'../',timer:0,
        lastKey:'',tex:{},texN:0,creditEl:null,idxP:null,opts:{},stats:{e:0,s:0,b:0,tri:0}};

/* ── 색·기하 도우미 ── */
function shade(c,k){return [Math.min(1,c[0]/255*k),Math.min(1,c[1]/255*k),Math.min(1,c[2]/255*k)];}
function Geo(){this.p=[];this.c=[];this.u=[];this.hasUV=false;}
Geo.prototype.quadUV=function(a,b,c,d,uv){var p=this.p,uu=this.u;
  p.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2],a[0],a[1],a[2],c[0],c[1],c[2],d[0],d[1],d[2]);
  uu.push(uv[0],uv[1],uv[2],uv[3],uv[4],uv[5],uv[0],uv[1],uv[4],uv[5],uv[6],uv[7]);this.hasUV=true;};
Geo.prototype.tri=function(a,b,c,col){var k=this.p;
  k.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);
  for(var i=0;i<3;i++)this.c.push(col[0],col[1],col[2]);};
Geo.prototype.quad=function(a,b,c,d,col,k){
  var cc=shade(col,k==null?1:k);this.tri(a,b,c,cc);this.tri(a,c,d,cc);};
/* 로컬 상자: 중심(cx,cy,cz), 크기(w,h,d). T(로컬→월드) 로 회전·이동한다. */
function box(g,T,cx,cy,cz,w,h,d,col,topK){
  var x0=cx-w/2,x1=cx+w/2,y0=cy-h/2,y1=cy+h/2,z0=cz-d/2,z1=cz+d/2;
  g.quad(T(x0,y1,z0),T(x1,y1,z0),T(x1,y1,z1),T(x0,y1,z1),col,topK==null?1:topK);
  g.quad(T(x0,y0,z1),T(x1,y0,z1),T(x1,y1,z1),T(x0,y1,z1),col,0.93);
  g.quad(T(x1,y0,z0),T(x0,y0,z0),T(x0,y1,z0),T(x1,y1,z0),col,0.85);
  g.quad(T(x0,y0,z0),T(x0,y0,z1),T(x0,y1,z1),T(x0,y1,z0),col,0.88);
  g.quad(T(x1,y0,z1),T(x1,y0,z0),T(x1,y1,z0),T(x1,y1,z1),col,0.80);
  g.quad(T(x0,y0,z0),T(x1,y0,z0),T(x1,y0,z1),T(x0,y0,z1),col,0.55);
}

/* ── 출구 번호 표지판 아틀라스 (8×6, 64px 셀) ── */
var ATLAS=null;
function atlasUV(ref){
  var n=parseInt(String(ref).replace(/[^0-9]/g,''),10),col,row;
  if(n>=1&&n<=40){col=(n-1)%8;row=Math.floor((n-1)/8);}
  else{col=7;row=5;} /* 숫자 없음 → '출' 칸 */
  var cw=1/8,ch=1/6,pad=0.008;
  var u0=col*cw+pad,v1=1-row*ch-pad,u1=(col+1)*cw-pad,v0=1-(row+1)*ch+pad;
  return [u0,v0,u1,v0,u1,v1,u0,v1];
}
function buildAtlas(){
  if(ATLAS)return ATLAS;
  var C=64,W=C*8,H=C*6,cv=document.createElement('canvas');cv.width=W;cv.height=H;
  var x=cv.getContext('2d');
  for(var i=0;i<48;i++){var n=i+1,cx=(i%8)*C,cy=Math.floor(i/8)*C;
    x.fillStyle='#f5f8fc';x.fillRect(cx,cy,C,C);
    x.strokeStyle='#1d4e89';x.lineWidth=6;x.strokeRect(cx+3,cy+3,C-6,C-6);
    x.fillStyle='#16406f';
    if(n<=40){x.font='bold 40px sans-serif';x.textAlign='center';x.textBaseline='middle';
      x.fillText(String(n),cx+C/2,cy+C/2+2);}
    else{x.font='bold 30px sans-serif';x.textAlign='center';x.textBaseline='middle';
      x.fillText('출',cx+C/2,cy+C/2+2);}}
  ATLAS=new THREE.CanvasTexture(cv);ATLAS.minFilter=THREE.LinearFilter;ATLAS.needsUpdate=true;return ATLAS;
}
/* ── 버스 표지 원판 텍스처 ── */
var BUSTEX=null;
function busTex(){
  if(BUSTEX)return BUSTEX;
  var S=128,cv=document.createElement('canvas');cv.width=cv.height=S;var x=cv.getContext('2d');
  x.fillStyle='#0f6e7a';x.beginPath();if(x.roundRect)x.roundRect(4,4,S-8,S-8,26);else x.rect(4,4,S-8,S-8);x.fill();
  x.strokeStyle='#fff';x.lineWidth=5;x.stroke();
  x.fillStyle='#fff';x.beginPath();if(x.roundRect)x.roundRect(26,34,76,42,10);else x.rect(26,34,76,42);x.fill();
  x.fillStyle='#0f6e7a';x.fillRect(33,41,28,14);x.fillRect(67,41,28,14);
  x.fillStyle='#fff';x.beginPath();x.arc(44,82,10,0,6.3);x.arc(84,82,10,0,6.3);x.fill();
  BUSTEX=new THREE.CanvasTexture(cv);BUSTEX.minFilter=THREE.LinearFilter;return BUSTEX;
}

/* ── 한 지역의 도형 만들기 ── */
function buildRegion(data,xz){
  var g=new Geo(),g2=new Geo(),g3=new Geo(); /* g: 정점색, g2: 출구 번호 아틀라스, g3: 버스 표지 */
  var labels=[];
  (data.stations||[]).forEach(function(s){
    var p=xz(s[0],s[1]);
    function ST(x,y,z){return [p[0]+x,y,p[1]+z];}
    /* 역명 표지 기둥: 남색 기둥 + 흰 띠 */
    box(g,ST,0,1.8,0,0.5,3.6,0.5,COL.sign,1.0);
    box(g,ST,0,3.35,0,0.62,0.34,0.62,COL.white,1.05);
    box(g,ST,0,0.1,0,0.9,0.2,0.9,COL.stone,0.95);
    labels.push({k:'station',x:p[0],z:p[1],y:4.3,t:s[2]||'지하철역',prio:1});
    st.stats.s++;
  });
  (data.entrances||[]).forEach(function(e){
    var p=xz(e[0],e[1]),ang=(Math.abs(Math.sin(e[0]*12.9898+e[1]*78.233)*43758.5453)%1)*Math.PI*2,cs=Math.cos(ang),sn=Math.sin(ang);
    var X=p[0],Z=p[1],K=1.28; /* 실제 출구보다 1.28배: 430m 개요에서도 형태가 읽히게 */
    function T(x,y,z){return [X+x*K*cs+z*K*sn,y*K,Z-x*K*sn+z*K*cs];}
    g.quad(T(-1.5,0.06,1.1),T(1.5,0.06,1.1),T(1.5,0.06,-1.1),T(-1.5,0.06,-1.1),COL.dark,0.9);
    /* 계단 난간: 세 면 */
    box(g,T,0,0.16,0,3.2,0.30,0.16,COL.stone,1.0);
    box(g,T,-1.52,0.16,0,0.16,0.30,2.4,COL.stone,1.0);
    box(g,T,1.52,0.16,0,0.16,0.30,2.4,COL.stone,1.0);
    /* 캐노피 기둥 2개 */
    box(g,T,-1.35,1.45,0.95,0.12,2.9,0.12,COL.canopy,1.0);
    box(g,T,1.35,1.45,0.95,0.12,2.9,0.12,COL.canopy,1.0);
    /* 지붕 + 흰 테두리 */
    box(g,T,0,2.92,0,3.5,0.14,2.6,COL.canopyTop,1.05);
    box(g,T,0,2.92,1.28,3.5,0.10,0.08,COL.white,1.0);
    box(g,T,0,2.92,-1.28,3.5,0.10,0.08,COL.white,1.0);
    box(g,T,-1.73,2.92,0,0.08,0.10,2.6,COL.white,1.0);
    box(g,T,1.73,2.92,0,0.08,0.10,2.6,COL.white,1.0);
    /* 유리벽(양옆·뒤): 지하철 출입구로 읽히게 */
    box(g,T,-1.5,1.5,-0.05,0.05,2.5,2.1,COL.glass,0.97);
    box(g,T,1.5,1.5,-0.05,0.05,2.5,2.1,COL.glass,0.97);
    box(g,T,0,1.5,-1.08,3.0,2.5,0.05,COL.glass,0.88);
    /* 출구 번호 표지: 캐노피 위 4면 큐브 — 어느 방향에서도 번호가 읽힌다 */
    var uv=atlasUV(e[2]),S=0.46,y0=3.02,h=0.92;
    function Q(a,b,c,d){g2.quadUV(T(a[0],a[1],a[2]),T(b[0],b[1],b[2]),T(c[0],c[1],c[2]),T(d[0],d[1],d[2]),uv);}
    Q([-S,y0,S],[S,y0,S],[S,y0+h,S],[-S,y0+h,S]);            /* +z */
    Q([S,y0,-S],[-S,y0,-S],[-S,y0+h,-S],[S,y0+h,-S]);        /* -z */
    Q([S,y0,S],[S,y0,-S],[S,y0+h,-S],[S,y0+h,S]);            /* +x */
    Q([-S,y0,-S],[-S,y0,S],[-S,y0+h,S],[-S,y0+h,-S]);        /* -x */
    box(g,T,0,y0+h+0.06,0,2*S+0.06,0.12,2*S+0.06,COL.sign,0.9);
    box(g,T,0,3.0,0,0.12,0.18,0.12,COL.post,1.0);
    st.stats.e++;
    var nm=(e[3]?e[3]+' ':'')+(e[2]?e[2]+'번 출구':'출입구');
    labels.push({k:'exit',x:X,z:Z,y:5.1,t:nm,prio:1.5,st:e[3]||''});
  });
  (data.buses||[]).forEach(function(b){
    var p=xz(b[0],b[1]),ang=(Math.abs(Math.sin(b[0]*7.31+b[1]*91.7)*43758.5453)%1)*Math.PI*2,cs=Math.cos(ang),sn=Math.sin(ang),X=p[0],Z=p[1],K=1.12;
    function T(x,y,z){return [X+x*K*cs+z*K*sn,y*K,Z-x*K*sn+z*K*cs];}
    /* 지붕·기둥·유리벽·벤치 */
    box(g,T,0,2.48,-0.1,4.2,0.12,1.7,COL.shelter,1.06);
    box(g,T,0,2.36,-0.1,4.0,0.10,1.5,shade(COL.shelter,0.92),0.9);
    box(g,T,-1.95,1.2,-0.55,0.10,2.5,0.10,COL.post,1.0);
    box(g,T,1.95,1.2,-0.55,0.10,2.5,0.10,COL.post,1.0);
    box(g,T,0,1.35,-0.72,3.9,1.5,0.06,COL.glass,0.98);
    box(g,T,0,0.46,-0.42,2.6,0.09,0.42,COL.bench,1.05);
    box(g,T,-1.1,0.23,-0.42,0.1,0.46,0.36,COL.post,0.95);
    box(g,T,1.1,0.23,-0.42,0.1,0.46,0.36,COL.post,0.95);
    /* 정류장 표지 기둥 + 원판 */
    box(g,T,2.3,1.5,0.55,0.09,3.0,0.09,COL.post,1.0);
    var d=0.62,y0=2.42;
    g3.quadUV(T(2.3-d/2,y0,0.62),T(2.3+d/2,y0,0.62),T(2.3+d/2,y0+d,0.62),T(2.3-d/2,y0+d,0.62),[0,0,1,0,1,1,0,1]);
    g3.quadUV(T(2.3+d/2,y0,0.48),T(2.3-d/2,y0,0.48),T(2.3-d/2,y0+d,0.48),T(2.3+d/2,y0+d,0.48),[0,0,1,0,1,1,0,1]);
    box(g,T,2.3,y0+d/2,0.55,d+0.04,d+0.04,0.08,COL.busRed,0.95);
    st.stats.b++;
    if(b[2])labels.push({k:'bus',x:X,z:Z,y:3.95,t:b[2],prio:3});
  });
  return {geo:g,signs:g2,busSigns:g3,labels:labels};
}

/* ── 정점색 메시 + 표지판 메시 ── */
function makeMesh(geo,mat){
  var g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(geo.p),3));
  if(geo.c.length===geo.p.length)g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(geo.c),3));
  if(geo.hasUV)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(geo.u),2));
  g.computeBoundingSphere();
  return new THREE.Mesh(g,mat);
}

/* ── 이름표 스프라이트 ── */
function pxScale(px,cam){var H=(window.innerHeight||800);return px*2*Math.tan((cam.fov||45)*Math.PI/360)/H;}
function labelTex(t,k){
  /* 1206_PM_66: 한영 병기 — 지하철역 이름표에 영문역명을 작은 줄로 붙인다(버스·출입구는 그대로) */
  var EN=!!(window.NameEN&&window.NameEN.on());
  var en=EN?(k==='station'?window.NameEN.station(t):(k==='exit'?window.NameEN.exit(t):'')):'';
  if(en&&window.NameEN.trim)en=window.NameEN.trim(en,24);
  var key=k+'|'+t+(en?'|en':''),F2=15;
  if(st.tex[key])return st.tex[key];
  if(st.texN>120){
    var keys=Object.keys(st.tex);
    for(var i=0;i<60;i++){var kk=keys[i];var e=st.tex[kk];if(e&&e.tex)e.tex.dispose();delete st.tex[kk];st.texN--;}
  }
  var txt=t.length>18?t.slice(0,17)+'…':t,F=24,cv=document.createElement('canvas'),x=cv.getContext('2d');
  x.font='bold '+F+'px -apple-system,BlinkMacSystemFont,"Noto Sans KR",sans-serif';
  var tw=Math.ceil(x.measureText(txt).width),ew=0;
  if(en){x.font='600 '+F2+'px sans-serif';ew=Math.ceil(x.measureText(en).width);}
  tw=Math.max(tw,ew);
  cv.width=Math.min(360,tw+30);cv.height=en?80:58;
  x.font='bold '+F+'px -apple-system,BlinkMacSystemFont,"Noto Sans KR",sans-serif';
  var bg=k==='station'?'rgba(24,52,96,.95)':(k==='bus'?'rgba(15,110,122,.94)':'rgba(255,255,255,.96)');
  var fg=k==='exit'?'#16233a':'#fff';
  x.fillStyle=bg;x.beginPath();if(x.roundRect)x.roundRect(1,1,cv.width-2,cv.height-2,18);else x.rect(1,1,cv.width-2,cv.height-2);x.fill();
  if(k==='exit'){x.strokeStyle='rgba(29,78,137,.9)';x.lineWidth=2;x.stroke();}
  x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';
  x.fillText(txt,cv.width/2,en?cv.height/2-10:cv.height/2+1);
  if(en){x.font='600 '+F2+'px -apple-system,BlinkMacSystemFont,"Noto Sans KR",sans-serif';
    x.fillStyle=k==='station'?'rgba(255,255,255,.82)':'#475569';x.fillText(en,cv.width/2,cv.height/2+13);}
  var tex=new THREE.CanvasTexture(cv);tex.minFilter=THREE.LinearFilter;
  /* 1206_PM_66: 두 줄(한국어+영문)이면 화면 높이를 42px 로 키운다(한 줄은 예전과 같은 30px) */
  var e={tex:tex,asp:cv.width/cv.height,k:k,t:txt,pw:(en?26:22)*(cv.width/cv.height),ph:(en?26:22),hpx:en?42:30};st.tex[key]=e;st.texN++;
  return e;
}
function makeLabel(e){
  var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:e.tex,depthTest:false,transparent:true,sizeAttenuation:false,opacity:0.97}));
  sp.center.set(0.5,0);
  sp.userData={k:e.k,t:e.t,w:e.asp,pw:e.pw,ph:e.ph,hpx:e.hpx||30};
  sp.renderOrder=21;
  return sp;
}

/* ── 매 프레임(≈8fps) 거리·겹침 컬링 ── */
function update(){
  var v=st.view&&st.view();if(!v||!v.camera)return;
  var cam=v.camera,cp=cam.position;
  /* PC 명소 이름표 사각형은 declutter 가 매 프레임 바꾼다(숨김/복귀). 카메라가 멈춰 있어도
     사각형이 바뀌면 다시 계산해야 출구 이름표가 이름표 위에 남지 않는다(1205_PM_38 PC 회귀 보완). */
  var avoid=(st.opts&&st.opts.avoid&&st.opts.avoid())||[];
  /* 1207_PM_04: 앱 UI(오른쪽 버튼 열·하단 비행 바·시트·탭·출처 표기)도 겹침 대상으로 넣는다.
     이전에는 화면 경계·명소 이름표만 피해서 역 칩이 하단 탭·출처 표기 밑으로 들어갔다. */
  var ui=(st.opts&&st.opts.uiRects&&st.opts.uiRects())||[];
  var sig='';
  for(var ai=0;ai<avoid.length;ai++){var ar=avoid[ai];sig+=(ar.x|0)+':'+(ar.y|0)+':'+(ar.w|0)+':'+(ar.h|0)+',';}
  for(var ui2=0;ui2<ui.length;ui2++){var ur=ui[ui2];sig+='u'+(ur.x|0)+':'+(ur.y|0)+':'+(ur.w|0)+':'+(ur.h|0)+',';}
  var key=cp.x.toFixed(0)+','+cp.y.toFixed(0)+','+cp.z.toFixed(0)+','+window.innerWidth+'x'+window.innerHeight+','+st.labels.length+'|'+sig;
  if(key===st.lastKey)return;st.lastKey=key;
  var W=window.innerWidth,H=window.innerHeight,low=!!(window.LowPower&&LowPower.isLow&&LowPower.isLow());
  var maxS=low?3:5,maxE=low?4:8,maxB=low?3:5,shown=[],byStation={};
  cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  var proj=new THREE.Vector3();
  var used=[],cand=[],allCand=[];
  var FPX=H/(2*Math.tan((cam.fov||45)*Math.PI/360));
  st.labels.sort(function(a,b){return a.prio-b.prio;});
  st.labels.forEach(function(L){
    var sp=L.sp;if(!sp)return;
    var dx=cp.x-L.x,dz=cp.z-L.z,d=Math.hypot(dx,dz);
    var lim=L.k==='station'?3400:(L.k==='exit'?820:460);
    var cap=L.k==='station'?maxS:(L.k==='exit'?maxE:maxB);
    if(d>lim||shown.length>=40){sp.visible=false;L.why='d';return;}
    var cnt=shown.filter(function(o){return o.k===L.k;}).length;
    if(cnt>=cap){sp.visible=false;L.why='cap';return;}
    if(L.k==='exit'&&L.st){byStation[L.st]=byStation[L.st]||0;if(byStation[L.st]>=2){sp.visible=false;L.why='exitcap';return;}}
    proj.set(L.x,L.y,L.z).project(cam);
    if(proj.z>1||Math.abs(proj.x)>1.02||Math.abs(proj.y)>1.02){sp.visible=false;L.why='proj';return;}
    var sx=(proj.x*.5+.5)*W,sy=(-proj.y*.5+.5)*H;
    /* 칩의 실제 그려지는 크기(EN 병기면 두 줄이라 높이가 커진다)를 충돌 판정에도 쓴다.
       1206_PM_66: 두 줄 이름표는 높이 42px, 한 줄은 30px 로 잡는다. */
    var hp=sp.userData.hpx||30,sc=pxScale(hp,cam),hpx=sc*FPX,wpx=Math.min(W*0.5,sc*sp.userData.w*FPX),cy=sy-hpx/2;
    sp.scale.set(sc*sp.userData.w,sc,1);
    /* 1228_R336: 칩 사각형이 화면 밖으로 걸치면(중심만 안쪽이어도) 글자가 잘려 보이므로(예: '…로3가역 9번 출구') 숨긴다 */
    var wdraw=sc*sp.userData.w*FPX; /* 실제로 그려지는 폭(충돌 판정용 wpx 는 W/2 로 잘려 더 좁을 수 있다 — 도트 R336 반례) */
    if(sx-wdraw/2<2||sx+wdraw/2>W-2||cy-hpx/2<2||cy+hpx/2>H-2){sp.visible=false;L.why='edge';return;}
    /* 앱 UI 뒤로는 칩을 두지 않는다(uiRects 좌표는 좌상단 기준 → 중심으로 바꿔 비교) */
    var uh=false;
    for(var q=0;q<ui.length;q++){var u2=ui[q];
      if(Math.abs(sx-(u2.x+u2.w/2))<(wpx+u2.w)/2+2&&Math.abs(cy-(u2.y+u2.h/2))<(hpx+u2.h)/2+2){uh=true;break;}}
    if(uh){sp.visible=false;L.why='ui';return;}
    allCand.push({x:sx,y:cy,w:wpx,h:hpx,k:L.k,t:L.t});
    var hit=used.some(function(r){return Math.abs(sx-r.x)<(wpx+r.w)/2+3&&Math.abs(cy-r.y)<(hpx+r.h)/2+3;})||
            avoid.some(function(r){return Math.abs(sx-r.x)<(wpx+r.w)/2+2&&Math.abs(cy-r.y)<(hpx+r.h)/2+2;});
    if(hit){sp.visible=false;L.why='hit';return;}
    sp.position.set(L.x,L.y,L.z);
    sp.visible=true;L.why='ok';
    used.push({x:sx,y:cy,w:wpx,h:hpx});
    /* 1207_PM_04 보완: 앱(declutter)에 공개하는 사각형(window.__chipRects)에는 **실제로 화면에
       그려진(visible) 칩만** 담는다. 이전에는 겹침·UI·개수 판정으로 곧 숨겨질 후보까지 담아,
       명소 이름표가 화면에 없는 칩 자리까지 피하면서 첫 화면 이름표가 줄었다(390×844 종로 6→4).
       후보 전체는 검수용 window.__chipCand 로 따로 남긴다. */
    cand.push({x:sx,y:cy,w:wpx,h:hpx,k:L.k,t:L.t});
    shown.push(L);
    if(L.k==='exit'&&L.st)byStation[L.st]++;
  });
  /* 화면에 실제로 그려진 역 칩 자리(visible 만) — 검수·측정용. 후보 전체는 __chipCand. */
  window.__chipRects=cand;window.__chipCand=allCand;window.__chipVis=shown.length;
}
function tick(){try{update();}catch(e){window.__transit_update_err=String(e&&e.stack||e);}st.timer=setTimeout(tick,150);}

function disposeGroup(){
  if(st.timer){clearTimeout(st.timer);st.timer=0;}
  if(st.group){
    var v=st.view&&st.view();
    if(v&&v.scene)v.scene.remove(st.group);
    st.group.traverse(function(o){
      if(o.geometry)o.geometry.dispose&&o.geometry.dispose();
      if(o.material){if(o.material.map&&o.material.map!==ATLAS&&o.material.map!==BUSTEX)o.material.map.dispose&&o.material.map.dispose();o.material.dispose&&o.material.dispose();}
    });
  }
  st.group=null;st.labels=[];st.tex={};st.texN=0;
  window.__chipRects=[];window.__chipCand=[];window.__chipVis=0;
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
  if(!st.idxP||st.idxBase!==base){st.idxBase=base;st.idxP=fetch(base+'data/transit_regions.json').then(function(r){return r.ok?r.json():null;}).catch(function(){return null;});}
  return st.idxP;
}

function credit(){
  if(st.creditEl)return;
  if(st.opts.credit==='footer'){
    var f=document.querySelector(st.opts.creditTarget||'#attribution-bar');
    if(f&&!f.querySelector('#transit-credit')){
      /* PC 출처 바(flex·높이 28px) 안에서 기존 문구·링크와 같은 줄에 이어지도록 인라인으로 넣는다.
         display:block;width:100% 로 넣으면 기존 문구가 두 줄로 접혀 링크가 잘린다(1205_PM_38 PC 회귀 보완). */
      var s=document.createElement('span');s.id='transit-credit';
      s.style.cssText='display:inline;width:auto;white-space:nowrap;flex:0 0 auto;align-self:center;margin-left:4px;font-size:9.5px;color:#64748b';
      s.title='OpenStreetMap contributors, ODbL 1.0 — https://www.openstreetmap.org/copyright';
      var a=f.querySelector('a');
      if(a){s.textContent='지하철 출입구·역명·버스정류장: '+SRC+' · ';f.insertBefore(s,a);}
      else{s.textContent=' · 지하철 출입구·역명·버스정류장: '+SRC;f.appendChild(s);}
      st.creditEl=s;
    }
    return;
  }
  var d=document.createElement('div');d.id='transit-credit';d.style.cssText='position:fixed;left:10px;bottom:'+(st.opts.creditBottom||'12px')+';z-index:19;font-size:10px;line-height:1.2;color:#3f4c5c;background:rgba(255,255,255,.82);border:1px solid rgba(15,23,42,.08);border-radius:8px;padding:2px 6px;pointer-events:none;max-width:70vw';
  d.textContent='지하철·버스: '+SRC;d.title='OpenStreetMap contributors, ODbL 1.0';document.body.appendChild(d);st.creditEl=d;
}

/* 공개 API: base(데이터 기준 경로), code(지역), toXZ(투영 함수), add(씬 추가), alive(지역 전환 취소), opts */
window.addTransit=function(base,code,toXZ,add,alive,opts){
  st.base=base;st.code=String(code||'');st.add=add;st.alive=alive||null;st.opts=opts||{};
  if(opts&&opts.view)st.view=opts.view;
  st.stats={e:0,s:0,b:0};
  return index(base).then(function(idx){
    var has=idx&&idx.regions&&idx.regions[st.code];
    window.__transit_index=idx&&idx.regions?Object.keys(idx.regions).length:0;
    if(!has&&!idx){return null;}
    if(!has){window.__transit_skip=1;return null;}
    return fetchGz(base+'b/'+st.code+'/transit.json.gz').then(function(data){
      if(st.alive&&!st.alive())return null;
      disposeGroup();
      var built=buildRegion(data,toXZ);
      var mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
      var m1=makeMesh(built.geo,mat);
      m1.name='transit_stops';
      var g=new THREE.Group();g.name='transit';g.add(m1);
      if(built.signs.p.length){var sg=makeMesh(built.signs,new THREE.MeshBasicMaterial({map:buildAtlas(),transparent:false,side:THREE.DoubleSide}));sg.name='transit_signs';g.add(sg);}
      if(built.busSigns.p.length){var bg=makeMesh(built.busSigns,new THREE.MeshBasicMaterial({map:busTex(),transparent:false,side:THREE.DoubleSide}));bg.name='transit_bus_signs';g.add(bg);}
      /* 이름표 */
      built.labels.forEach(function(L){var sp=makeLabel(labelTex(L.t,L.k));sp.visible=false;L.sp=sp;g.add(sp);});
      st.group=g;st.labels=built.labels;st.lastKey='';st.data=data;st.toXZ=toXZ;
      if(st.add)st.add(g);else{var v=st.view&&st.view();if(v&&v.scene)v.scene.add(g);}
      credit();
      window.__transit_entrances=st.stats.e;window.__transit_stations=st.stats.s;window.__transit_buses=st.stats.b;
      window.__transit_tris=Math.round((built.geo.p.length+built.signs.p.length+built.busSigns.p.length)/9);
      window.__transit_src=SRC;
      if(!st.timer)tick();
      return {entrances:st.stats.e,stations:st.stats.s,buses:st.stats.b,tris:window.__transit_tris};
    });
  }).catch(function(e){window.__transit_error=String(e&&e.message||e);return null;});
};
window.__transitClear=function(){disposeGroup();};
/* 검수용: 역 칩(역·출구·정류장) 이름표의 상태와 후보 사각형을 돌려준다(1207_PM_04). */
window.__transitDebug=function(n){
  var out=[];
  st.labels.forEach(function(L){
    if(n&&L.t!==n)return;
    var sp=L.sp;
    out.push({k:L.k,t:L.t,vis:!!(sp&&sp.visible),why:L.why||'',
      pos:[Math.round(L.x),Math.round(L.z)]});
  });
  return {labels:out,chips:(window.__chipRects||[]).length,shown:window.__chipVis||0};
};
/* 1206_PM_66: 한영 병기 전환 — 같은 데이터로 이름표를 다시 만든다 */
window.__transitSetEN=function(){
  st.tex={};st.texN=0;
  if(!st.data||!st.toXZ||(st.alive&&!st.alive()))return null;
  disposeGroup();
  st.stats={e:0,s:0,b:0};
  var built=buildRegion(st.data,st.toXZ);
  var g=new THREE.Group();g.name='transit';
  var mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  var m1=makeMesh(built.geo,mat);m1.name='transit_stops';g.add(m1);
  if(built.signs.p.length){var sg=makeMesh(built.signs,new THREE.MeshBasicMaterial({map:buildAtlas(),transparent:false,side:THREE.DoubleSide}));sg.name='transit_signs';g.add(sg);}
  if(built.busSigns.p.length){var bg=makeMesh(built.busSigns,new THREE.MeshBasicMaterial({map:busTex(),transparent:false,side:THREE.DoubleSide}));bg.name='transit_bus_signs';g.add(bg);}
  built.labels.forEach(function(L){var sp=makeLabel(labelTex(L.t,L.k));sp.visible=false;L.sp=sp;g.add(sp);});
  st.group=g;st.labels=built.labels;st.lastKey='';
  if(st.add)st.add(g);else{var v=st.view&&st.view();if(v&&v.scene)v.scene.add(g);}
  credit();
  if(!st.timer)tick();
  window.__transit_entrances=st.stats.e;window.__transit_stations=st.stats.s;window.__transit_buses=st.stats.b;
  window.__transit_tris=Math.round((built.geo.p.length+built.signs.p.length+built.busSigns.p.length)/9);
  return {labels:st.labels.length};
};
window.__transitInfo=function(){return {code:st.code,labels:st.labels.length,src:SRC};};
/* 개발용 미리보기(검수 도구): 한 출입구·정류장·역 표지를 원점에 세워 모양을 확인한다. */
window.__transitPreview=function(scene,camera,data){
  st.view=function(){return {scene:scene,camera:camera};};
  disposeGroup();
  var built=buildRegion(data,function(lon,lat){return [(lon-127.0)*88000,-(lat-37.5)*111000];});
  var g=new THREE.Group();g.name='transit_preview';
  g.add(makeMesh(built.geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})));
  if(built.signs.p.length)g.add(makeMesh(built.signs,new THREE.MeshBasicMaterial({map:buildAtlas(),side:THREE.DoubleSide})));
  if(built.busSigns.p.length)g.add(makeMesh(built.busSigns,new THREE.MeshBasicMaterial({map:busTex(),side:THREE.DoubleSide})));
  st.group=g;st.labels=built.labels;
  built.labels.forEach(function(L){var sp=makeLabel(labelTex(L.t,L.k));sp.visible=true;sp.position.set(L.x,L.y,L.z);var sc=pxScale(30,camera);sp.scale.set(sc*sp.userData.w,sc,1);g.add(sp);});
  scene.add(g);window.__transit_tris=Math.round((built.geo.p.length+built.signs.p.length+built.busSigns.p.length)/9);
  return {entrances:st.stats.e,stations:st.stats.s,buses:st.stats.b,tris:window.__transit_tris};
};
})();
