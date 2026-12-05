/* PC(H) 지역 페이지 공용 표현: 바닥(도로·물·녹지) + 건물 면 명암·층·창·그림자. 페이지의 같은 이름 함수를 덮어쓴다. */
(function(){
if(typeof THREE==='undefined'||typeof addPolygonToBuffer!=='function') return;
var SELF=(document.currentScript&&document.currentScript.src)||'';
/* 하늘·태양 모듈: 시간대(낮·노을·밤)에 맞춰 그라데이션 하늘·태양·별을 그린다 */
(function(){var base=(SELF||'').replace(/k3d_style\.js.*$/,'');
  function boot(){try{if(typeof scene!=='undefined'&&scene)tintScene();}catch(e){}}
  if(window.SKY){boot();return;}
  var s=document.createElement('script');s.src=base+'sky.js?v=1';s.onload=boot;s.onerror=function(){};document.head.appendChild(s);})();
/* 1205_PM_17 시간대별 해 방향 건물 그림자 — x(동)/z(남) 방향, 높이 1m당 길이, 알파·색, 해 쪽 수평 방향 */
var SHADOW_ORDER=-10.5,SHADOW_MESHES=[];
var SUN_MODES={
  day:{x:0.22,z:-0.62,op:0.44,col:0x3f4a5c,light:[0.33,0,0.94]},
  dusk:{x:1.68,z:-0.45,op:0.46,col:0x37425a,light:[-0.97,0,0.26]},
  night:{x:-0.38,z:-0.40,op:0.38,col:0x070b14,light:[0.69,0,0.72]}
};
var SUN_MODE=(function(){try{var t=new URLSearchParams(location.search).get('t');if(t&&SUN_MODES[t])return t;}catch(e){}return 'day';})();
try{if(new URLSearchParams(location.search).get('lp')==='1')window.__LOWPOWER=true;}catch(e){}
try{var shf=new URLSearchParams(location.search).get('sh');if(shf==='1')window.__SHADOW_FORCE='on';else if(shf==='0')window.__SHADOW_FORCE='off';}catch(e){}
function sunShadowsOff(){
  if(window.__SHADOW_FORCE==='off')return true;
  if(window.__SHADOW_FORCE==='on')return false;
  if(window.__LOWPOWER===true)return true;
  try{if(window.LowPower&&window.LowPower.isLow&&window.LowPower.isLow())return true;}catch(e){}
  try{if(document.documentElement.getAttribute('data-power')==='low')return true;}catch(e){}
  try{var v=localStorage.getItem('hm_lowpower')||localStorage.getItem('hm_low_power');if(v==='on'||v==='1')return true;}catch(e){}
  try{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return true;}catch(e){}
  try{if((navigator.hardwareConcurrency||8)<=4&&(navigator.deviceMemory||8)<=4)return true;}catch(e){}
  return false;
}
function sunLight(){var S=SUN_MODES[SUN_MODE]||SUN_MODES.day;return new THREE.Vector3(S.light[0],S.light[1],S.light[2]).normalize();}
function applySunMode(){
  var off=sunShadowsOff(),S=SUN_MODES[SUN_MODE]||SUN_MODES.day;
  SHADOW_MESHES.forEach(function(m){m.visible=!off&&m.userData.sunMode===SUN_MODE;});
  if(MATS)MATS.forEach(function(m){if(m.uniforms&&m.uniforms.sunL)m.uniforms.sunL.value.copy(sunLight());});
  /* 하늘의 해(달)도 그림자 반대쪽으로 옮겨 해·벽면 음영·그림자 방향을 한 세트로 맞춘다 */
  try{if(window.SKY&&SKY.setSunAzimuth)SKY.setSunAzimuth(off?null:[-S.x,-S.z]);}catch(e){}
  window.__sunShadowState={mode:SUN_MODE,off:off,built:SHADOW_MESHES.length,visible:SHADOW_MESHES.filter(function(m){return m.visible;}).length};
}
window.__setSunShadow=function(m){if(SUN_MODES[m]){SUN_MODE=m;applySunMode();}};
window.__sunShadowRefresh=applySunMode;
setInterval(function(){if(typeof applySunMode==='function')applySunMode();},1000);/* 저사양 토글이 바뀌면 그림자도 따라 끔 */
var BLD_VS='attribute vec3 color;attribute vec3 info;varying vec3 vC;varying vec3 vN;varying vec3 vI;varying float vY;varying float vD;void main(){vC=color;vN=normal;vI=info;vY=position.y;vec4 m=modelViewMatrix*vec4(position,1.0);vD=-m.z;gl_Position=projectionMatrix*m;}';
var BLD_FS=['precision highp float;varying vec3 vC;varying vec3 vN;varying vec3 vI;varying float vY;varying float vD;uniform vec3 fogC;',
 'float band(float x,float a,float b){float w=fwidth(x)+0.0001;return smoothstep(a-w,a+w,x)-smoothstep(b-w,b+w,x);}',
 'void main(){vec3 c=vC;',
 ' if(vN.y>0.5){c*=1.04;}else{',
 '  vec3 L=normalize(sunL);float d=max(0.0,dot(normalize(vN),L));c*=0.70+0.30*d;c.b*=1.0+0.05*(1.0-d);',
 '  float H=vI.y;float fy=vY/3.2;float ux=vI.x/3.4;',
 '  float vis=1.0-smoothstep(0.30,0.75,fwidth(fy));float visx=1.0-smoothstep(0.30,0.75,fwidth(ux));',
 '  float inWall=step(1.0,vY)*step(vY,H-1.2);',
 '  float win=band(fract(fy),0.30,0.80)*mix(0.62,band(fract(ux),0.20,0.80),visx)*inWall;',
 '  vec3 glass=vec3(0.45,0.56,0.70);c=mix(c,glass,win*0.75*vis);',
 '  c*=1.0-0.10*(1.0-vis)*inWall;',
 '  c*=0.80+0.20*smoothstep(0.0,9.0,vY);',
 '  c=mix(c,c*1.10,step(H-0.9,vY));',
 ' }',
 ' c=mix(c,fogC,smoothstep(4000.0,11000.0,vD));gl_FragColor=vec4(min(c,vec3(1.0)),1.0);}'].join('\n');
function bldMaterial(){return new THREE.ShaderMaterial({vertexShader:BLD_VS,fragmentShader:BLD_FS,uniforms:{fogC:{value:rawColor(0xdfe9ee)},sunL:{value:sunLight()}},side:THREE.DoubleSide,extensions:{derivatives:true}});}
function rawColor(h){var c=new THREE.Color();c.r=((h>>16)&255)/255;c.g=((h>>8)&255)/255;c.b=(h&255)/255;return c;}
function hull(p){p=p.slice().sort(function(a,b){return a[0]-b[0]||a[1]-b[1];});function cr(o,a,b){return (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);}
  var lo=[],up=[],i;for(i=0;i<p.length;i++){while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],p[i])<=0)lo.pop();lo.push(p[i]);}
  for(i=p.length-1;i>=0;i--){while(up.length>1&&cr(up[up.length-2],up[up.length-1],p[i])<=0)up.pop();up.push(p[i]);}lo.pop();up.pop();return lo.concat(up);}
function ribbon(pts,w,out){for(var i=0;i<pts.length-1;i++){var a=pts[i],b=pts[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(!L)continue;var nx=-dz/L*w/2,nz=dx/L*w/2,ex=dx/L*w*0.3,ez=dz/L*w*0.3,
  ax=a[0]-ex,az=a[1]-ez,bx=b[0]+ex,bz=b[1]+ez;out.push(ax+nx,0,az+nz,bx+nx,0,bz+nz,bx-nx,0,bz-nz,ax+nx,0,az+nz,bx-nx,0,bz-nz,ax-nx,0,az-nz);}}

/* 녹지·숲 안에 나무 심기 (결정론적 격자, 인스턴스 1회 그리기) */
function treeGeometry(){var P=[],C=[],N=6,i;function tri(a,b,c,col){[a,b,c].forEach(function(v){P.push(v[0],v[1],v[2]);C.push(col[0],col[1],col[2]);});}
  for(i=0;i<N;i++){var t0=i/N*Math.PI*2,t1=(i+1)/N*Math.PI*2,s=0.78+0.22*Math.cos(t0-0.9),a=[Math.cos(t0)*4,2.2,Math.sin(t0)*4],b=[Math.cos(t1)*4,2.2,Math.sin(t1)*4],m0=[Math.cos(t0)*3,6,Math.sin(t0)*3],m1=[Math.cos(t1)*3,6,Math.sin(t1)*3],top=[0,10,0];
    tri(a,m0,b,[0.30*s,0.52*s,0.26*s]);tri(b,m0,m1,[0.34*s,0.58*s,0.29*s]);tri(m0,top,m1,[0.45*s,0.70*s,0.36*s]);}
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P),3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(C),3));return g;}
function treeSpots(G,cap,pois){var out=[];pois=[[0,0]].concat(pois||[]);
  function near(x,y){var d=1e18;for(var q=0;q<pois.length;q++){var u=x-pois[q][0],v=y-pois[q][1];d=Math.min(d,u*u+v*v);}return d;}
  function rnd(a,b){var v=Math.sin(a*12.9898+b*78.233)*43758.5453;return v-Math.floor(v);}
  [['green',17],['forest',26]].forEach(function(k){(G[k[0]]||[]).forEach(function(a){
    var x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,i,n=a.length;for(i=0;i<n;i+=2){x0=Math.min(x0,a[i]);x1=Math.max(x1,a[i]);y0=Math.min(y0,a[i+1]);y1=Math.max(y1,a[i+1]);}
    var s=k[1];for(var gx=Math.ceil(x0/s);gx*s<x1;gx++)for(var gy=Math.ceil(y0/s);gy*s<y1;gy++){
      var x=gx*s+(rnd(gx,gy)-0.5)*s*0.8,y=gy*s+(rnd(gy+7,gx)-0.5)*s*0.8,inside=false,j;
      for(i=0,j=n-2;i<n;j=i,i+=2){if((a[i+1]>y)!==(a[j+1]>y)&&x<(a[j]-a[i])*(y-a[i+1])/(a[j+1]-a[i+1])+a[i])inside=!inside;}
      if(inside)out.push([x,y,0.65+rnd(x,y)*0.75,near(x,y)]);}});});
  if(out.length>cap){out.sort(function(p,q){return p[3]-q[3];});var near=out.slice(0,Math.floor(cap*0.75)),rest=out.slice(near.length),step=rest.length/(cap-near.length);for(var i=0;i<rest.length&&near.length<cap;i+=step)near.push(rest[Math.floor(i)]);out=near;}
  return out;}
function plantTrees(G,cap,pois){var S=treeSpots(G,cap,pois);if(!S.length)return null;
  TREE_ALL=S;var low=!!(window.LowPower&&window.LowPower.isLow()),use=treeSubset(S,low?0.35:1),m=treeMesh(use);
  TREE_MESH=m;window.__trees=use.length;window.__treesAll=S.length;return m;}
var TREE_ALL=null,TREE_MESH=null;
function treeMesh(S){var m=new THREE.InstancedMesh(treeGeometry(),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}),S.length),o=new THREE.Object3D();
  S.forEach(function(t,i){o.position.set(t[0],0,-t[1]);o.scale.set(t[2],t[2],t[2]);o.rotation.y=i%7;o.updateMatrix();m.setMatrixAt(i,o.matrix);});
  m.frustumCulled=false;return m;}
/* 1205_PM_13 저사양: 나무를 균등 간격으로 샘플링해 공간 분포는 유지하고 개수만 줄인다 */
function treeSubset(S,frac){if(!(frac<1)||S.length<2)return S;var step=Math.max(2,Math.round(1/frac)),q=[];for(var i=0;i<S.length;i+=step)q.push(S[i]);return q;}
function setTreeDensity(frac){if(!TREE_ALL||typeof scene==='undefined'||!scene)return;
  var use=treeSubset(TREE_ALL,frac),m=treeMesh(use),old=TREE_MESH;
  if(old){if(old.parent)old.parent.remove(old);old.geometry.dispose();old.material.dispose();}
  TREE_MESH=m;scene.add(m);window.__trees=use.length;}
function applyLowPower(low){
  MATS.forEach(function(m){var f=low?BLD_FS_LOW:BLD_FS;if(m.fragmentShader!==f){m.fragmentShader=f;m.needsUpdate=true;}});
  setTreeDensity(low?0.35:1);
  if(window.RoadFX)window.RoadFX.setEnabled(!low);/* 1205_PM_26: 저사양이면 도로 표식·차량 끔 */
}
/* 1205_PM_26 도로 표식·차량 모듈: 공용 파일(vendor/roadfx.js)을 한 번만 받아 쓴다 */
function roadDetail(G,P){
  var job={layers:G,conv:P,bridges:window.__bridgeLines||[],variant:'pc',order:{paint:10.5,cars:-5.2},
    scene:(typeof scene!=='undefined'?scene:null)};
  if(window.RoadFX){window.RoadFX.build(job);return;}
  if(window.__roadfxLoading)return;window.__roadfxLoading=1;
  var base=(SELF||'').replace(/k3d_style\.js.*$/,'');
  var s=document.createElement('script');s.src=base+'roadfx.js?v=2';
  s.onload=function(){if(window.RoadFX)window.RoadFX.build(job);};
  s.onerror=function(){window.__roadfxLoading=0;};
  document.head.appendChild(s);
}
window.createFallbackGround=function(){
  renderer.toneMapping=THREE.NoToneMapping;
  scene.background=new THREE.Color(0xdcebf6);scene.fog=new THREE.Fog(0xdfe9ee,3500,11000);
  groundMesh=new THREE.Mesh(new THREE.PlaneGeometry(400000,400000),new THREE.MeshBasicMaterial({color:0xe8ebe3,depthWrite:false}));
  groundMesh.rotation.x=-Math.PI/2;groundMesh.position.y=-1;groundMesh.renderOrder=-20;scene.add(groundMesh);
  window.loadGroundPolygons();
};
window.loadGroundPolygons=async function(){
  var j;try{var r=await fetch('ground_m.json');if(!r.ok)return;j=await r.json();}catch(e){return;}
  var kx=111000*Math.cos(j.center[1]*Math.PI/180),G=j.layers||{},L={},n=0;
  function P(a){var q=[];for(var i=0;i<a.length;i+=2)q.push(toXZ(j.center[0]+a[i]/kx,j.center[1]+a[i+1]/111000));return q;}
  function fill(out,a){var q=P(a);q.pop();if(q.length<3)return;var v=q.map(function(t){return new THREE.Vector2(t[0],t[1]);}),F=[];try{F=THREE.ShapeUtils.triangulateShape(v,[]);}catch(e){}
    F.forEach(function(t){t.forEach(function(i){out.push(v[i].x,0,v[i].y);});});}
  ['landuse','forest','green','sand','water'].forEach(function(k){L[k]=[];(G[k]||[]).forEach(function(a){fill(L[k],a);n++;});});
  var W={stream:9,svc:4,minor:7,road:13,major:21};
  ['stream','svc','minor','road','major'].forEach(function(k){L[k]=[];L[k+'_e']=[];(G[k]||[]).forEach(function(a){var q=P(a);ribbon(q,W[k],L[k]);if(k==='road'||k==='major')ribbon(q,W[k]+3,L[k+'_e']);n++;});});
  /* 길 계열은 투명 패스에서 그림자(renderOrder -10.5) 뒤에 그려 도로 위에는 그림자가 남지 않게 한다 */
  var ROAD_ORDS={svc:5,minor:6,road_e:7,major_e:8,road:9,major:10};
  [['landuse',0xe3e2da],['forest',0xaccf9b],['green',0xbfdcaa],['sand',0xf4e0a8],['water',0x9cc9ec],['stream',0x9cc9ec],['svc',0xf7f7f4],['minor',0xffffff],['road_e',0xd6d4cc],['major_e',0xe3bd66],['road',0xffffff],['major',0xfcdc86]].forEach(function(d,i){
    if(!L[d[0]]||!L[d[0]].length)return;var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(L[d[0]]),3));
    var isRoad=ROAD_ORDS[d[0]]!==undefined;
    var m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:d[1],side:THREE.DoubleSide,depthWrite:false,transparent:isRoad,opacity:1,forceSinglePass:true}));m.renderOrder=isRoad?ROAD_ORDS[d[0]]:-19+i;scene.add(m);});
  try{var _bc=location.pathname.replace(/\/(index\.html)?$/,'').split('/').pop();if(await bridgesInRegion(_bc,'../')){var rb=await fetch('bridges_m.json');if(rb.ok)renderBridges(await rb.json(),P);}else window.__bridge_skip=1;}catch(e){}
  if(window.addLandmarks)addLandmarks('../../',CENTER_LON,CENTER_LAT,toXZ,function(m){scene.add(m);});
  if(window.addBlocks)addBlocks('../../',location.pathname.replace(/\/(index\.html)?$/,'').split('/').pop(),toXZ,function(m){scene.add(m);});
  var T=plantTrees(G,18000,j.pois);if(T)scene.add(T);
  roadDetail(G,P);/* 1205_PM_26: 차선·중앙선·횡단보도·정지선·차량 */
/* ── 1205_PM_15: 전국 OSM 교량을 물 위 상판 + 교각으로 (목록 파일로 다리 없는 지역은 요청하지 않음) ── */
var BREGS=null;
async function bridgesInRegion(code,base){
  if(!BREGS){try{var r=await fetch(base+'bridges_regions.json');if(r.ok){var j=await r.json();BREGS=j.regions||{};window.__bridge_regions=Object.keys(BREGS).length;}}catch(e){}}
  return !!(BREGS&&BREGS[code]);
}
function renderBridges(j,P){
  window.__bridgeLines=j.bridges||[];/* 1205_PM_26: 차량이 교량 위 높이를 쓰도록 보관 */
  var top=[],side=[],pier=[],mask=[];
  (j.bridges||[]).forEach(function(b){
    var L=b.line||[];if(L.length<2)return;
    var Q=L.map(function(p){var q=P([p[0],p[1]])[0];return [q[0],q[1],p[2],p[3]?1:0];}),n=Q.length,w=Math.max(2,(b.width||8)/2),t=b.deck_thick||1.4,i;
    var nx=[],nz=[];
    for(i=0;i<n;i++){var a=Q[Math.max(0,i-1)],c=Q[Math.min(n-1,i+1)],dx=c[0]-a[0],dz=c[1]-a[1],d=Math.hypot(dx,dz)||1;nx.push(-dz/d);nz.push(dx/d);}
    for(i=0;i<n-1;i++){
      var A=Q[i],C=Q[i+1],ya=A[2],yb=C[2];
      if(ya<=0.01&&yb<=0.01)continue;
      var ax=A[0]+nx[i]*w,az=A[1]+nz[i]*w,bx=C[0]+nx[i+1]*w,bz=C[1]+nz[i+1]*w;
      var cx=C[0]-nx[i+1]*w,cz=C[1]-nz[i+1]*w,ex=A[0]-nx[i]*w,ez=A[1]-nz[i]*w;
      top.push(ax,ya,az,bx,yb,bz,cx,yb,cz,ax,ya,az,cx,yb,cz,ex,ya,ez);
      if(A[3]&&C[3])mask.push(ax,0.06,az,bx,0.06,bz,cx,0.06,cz,ax,0.06,az,cx,0.06,cz,ex,0.06,ez);
      side.push(ax,ya,az,bx,yb,bz,bx,yb-t,bz,ax,ya,az,bx,yb-t,bz,ax,ya-t,az);
      side.push(ex,ya,ez,cx,yb,cz,cx,yb-t,cz,ex,ya,ez,cx,yb-t,cz,ex,ya-t,ez);
    }
    (b.piers||[]).forEach(function(p){
      var q=P([p.e,p.n])[0],x=q[0],z=q[1],r=(p.rot||0)*Math.PI/180,ux=Math.cos(r),uz=-Math.sin(r),vx=Math.sin(r),vz=Math.cos(r),hw=1.7,hd=1.1,h=p.h||0;
      if(h<=0.2)return;
      var c=[[x+ux*hw+vx*hd,z+uz*hw+vz*hd],[x-ux*hw+vx*hd,z-uz*hw+vz*hd],[x-ux*hw-vx*hd,z-uz*hw-vz*hd],[x+ux*hw-vx*hd,z+uz*hw-vz*hd]];
      for(var k=0;k<4;k++){var A=c[k],B=c[(k+1)%4];pier.push(A[0],0,A[1],B[0],0,B[1],B[0],h,B[1],A[0],0,A[1],B[0],h,B[1],A[0],h,A[1]);}
      pier.push(c[0][0],h,c[0][1],c[1][0],h,c[1][1],c[2][0],h,c[2][1],c[0][0],h,c[0][1],c[2][0],h,c[2][1],c[3][0],h,c[3][1]);
    });
  });
  /* 1205_PM_17: 길(투명 5~10)·그림자(-10.5)·교량의 그리기 순서를 맞춤 — 물밑 mask는 길보다 아래(4.5),
     상판·교각은 길보다 위(11.8~12.1)로 올려 그림자가 상판을 덮지 않고 다리가 길 위에 그려지게 한다 */
  [['mask',0x9cc9ec,4.5],['top',0xece7db,12.0],['side',0xb9c0c8,12.1],['pier',0x9aa2ac,11.8]].forEach(function(d){
    var a=d[0]==='top'?top:(d[0]==='side'?side:(d[0]==='mask'?mask:pier));if(!a.length)return;
    var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(a),3));
    var m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:d[1],side:THREE.DoubleSide,depthWrite:false,transparent:true,opacity:1,forceSinglePass:true}));m.renderOrder=d[2];m.frustumCulled=false;scene.add(m);});
  var np=0;(j.bridges||[]).forEach(function(b){np+=(b.piers||[]).length;});
  window.__bridges=(j.bridges||[]).length;window.__piers=np;
}
window.__renderBridges=renderBridges;
  window.__ground=n;
};
window.addPolygonToBuffer=function(ring,h,base,pos,norm,col,edgePos){
  if(window.lmHit&&lmHit(ring))return;
  var c=[],i;for(i=0;i<ring.length;i++){var p=toXZ(ring[i][0],ring[i][1]);c.push(new THREE.Vector2(p[0],p[1]));}
  if(c.length<3)return;var A=0;for(i=0;i<c.length;i++){var a=c[i],b=c[(i+1)%c.length];A+=a.x*b.y-b.x*a.y;}
  var f=[];try{f=THREE.ShapeUtils.triangulateShape(c,[]);}catch(e){return;}
  var UV=pos.uv||(pos.uv=[]),SHDS=pos.shdM||(pos.shdM={day:[],dusk:[],night:[]});
  var base_=h>35?[0xd3,0xe1,0xf2]:(h<10?[0xf7,0xf1,0xe8]:[0xef,0xe3,0xd3]);
  var seed=Math.abs(Math.sin(c[0].x*12.9898+c[0].y*78.233)*43758.5453)%1,tint=0.93+seed*0.11,warm=(Math.floor(seed*97)%3-1)*0.025;
  var rr=Math.min(1,base_[0]/255*tint+warm),rg=Math.min(1,base_[1]/255*tint),rb=Math.min(1,base_[2]/255*tint-warm);
  var roofK=seed<0.22?[1.0,0.86,0.80]:(seed<0.36?[0.86,0.93,0.90]:[1,1,1]);if(h>30)roofK=[0.95,0.97,1];
  f.forEach(function(t){t.forEach(function(k){pos.push(c[k].x,h,c[k].y);norm.push(0,1,0);col.push(rr*roofK[0],rg*roofK[1],rb*roofK[2]);UV.push(0,h,0);});});
  if(edgePos)for(i=0;i<c.length;i++){var q=c[i],r=c[(i+1)%c.length];edgePos.push(q.x,h+0.3,q.y,r.x,h+0.3,r.y);}
  var sg=A>=0?1:-1,run=0;
  for(i=0;i<c.length;i++){var a2=c[i],b2=c[(i+1)%c.length],dx=b2.x-a2.x,dz=b2.y-a2.y,L=Math.hypot(dx,dz)||1,nx=sg*dz/L,nz=-sg*dx/L,u0=run,u1=run+L;run=u1;
    pos.push(a2.x,0,a2.y,b2.x,0,b2.y,b2.x,h,b2.y,a2.x,0,a2.y,b2.x,h,b2.y,a2.x,h,a2.y);
    UV.push(u0,h,0,u1,h,0,u1,h,0,u0,h,0,u1,h,0,u0,h,0);
    for(var k=0;k<6;k++){norm.push(nx,0,nz);col.push(rr,rg,rb);}}
  var hs=Math.min(h,60);for(var mk in SHDS){if(!SHDS.hasOwnProperty(mk))continue;var S=SUN_MODES[mk],pts=[],a=SHDS[mk];c.forEach(function(v){pts.push([v.x,v.y],[v.x+S.x*hs,v.y+S.z*hs]);});var u=hull(pts);
    for(i=1;i<u.length-1;i++)a.push(u[0][0],0,u[0][1],u[i][0],0,u[i][1],u[i+1][0],0,u[i+1][1]);}
};
window.appendBuffersToScene=function(pos,norm,col,edgePos){
  if(!pos.length)return;
  var geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pos),3));
  geo.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(norm),3));
  geo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(col),3));
  geo.setAttribute('info',new THREE.BufferAttribute(new Float32Array(pos.uv),3));
  geo.computeBoundingSphere();
  buildingGroup.add(new THREE.Mesh(geo,bldMaterial()));
  for(var mk in pos.shdM){if(!pos.shdM.hasOwnProperty(mk))continue;var arr=pos.shdM[mk];if(!arr||!arr.length)continue;
    var sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(arr),3));
    var S=SUN_MODES[mk],sm=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({color:S.col,transparent:true,opacity:S.op,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,stencilWrite:true,stencilRef:1,stencilFunc:THREE.NotEqualStencilFunc,stencilZPass:THREE.ReplaceStencilOp}));
    sm.renderOrder=SHADOW_ORDER;sm.userData.sunMode=mk;sm.visible=(mk===SUN_MODE);buildingGroup.add(sm);SHADOW_MESHES.push(sm);}
  applySunMode();
  if(edgePos&&edgePos.length){var e=new THREE.BufferGeometry();e.setAttribute('position',new THREE.BufferAttribute(new Float32Array(edgePos),3));
    buildingGroup.add(new THREE.LineSegments(e,new THREE.LineBasicMaterial({color:0x8d8479,transparent:true,opacity:0.40})));}
};
/* 확대·축소(휠·두 손가락) + 상하 드래그 후에도 시선 유지, 안내 말풍선 자동 닫기 */
function zoomBy(k){if(!camera)return;targetCam=null;targetLook=null;var v=camera.position.clone().sub(currentLook),L=Math.max(130,Math.min(6000,v.length()*k));camera.position.copy(currentLook).add(v.setLength(L));camera.lookAt(currentLook);}
window.addEventListener('wheel',function(e){if(!e.target||e.target.tagName!=='CANVAS')return;e.preventDefault();zoomBy(Math.exp(e.deltaY*0.0012));},{passive:false});
var PT=new Map(),pinch=0;
function span(){var a=Array.from(PT.values());return Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1])||1;}
window.addEventListener('pointerdown',function(e){if(e.target&&e.target.tagName==='CANVAS'){e.target.style.touchAction='none';PT.set(e.pointerId,[e.clientX,e.clientY]);pinch=0;}},true);
window.addEventListener('pointermove',function(e){if(!PT.has(e.pointerId))return;PT.set(e.pointerId,[e.clientX,e.clientY]);
  if(PT.size===2){e.stopImmediatePropagation();var d=span();if(pinch)zoomBy(pinch/d);pinch=d;}else if(!targetCam)camera.lookAt(currentLook);},false);
['pointerup','pointercancel'].forEach(function(t){window.addEventListener(t,function(e){PT.delete(e.pointerId);pinch=0;},true);});
window.addEventListener('DOMContentLoaded',function(){var c=renderer&&renderer.domElement;if(c)c.style.touchAction='none';
  setTimeout(function(){if(typeof dismissOnboarding==='function')dismissOnboarding();},4500);});
var _fly=window.flyToBlock;
window.flyToBlock=function(b){_fly(b);
  var zk=window.lmZoom&&b.coords?lmZoom(b.coords[0],b.coords[1]):1;if(zk>1&&targetCam&&targetLook){targetCam.sub(targetLook).multiplyScalar(zk).add(targetLook);targetLook.y+=18*zk*zk;targetCam.y+=18*zk*zk;}
  /* 먼 곳은 빈 화면을 지나며 날아가지 않고 가까이로 바로 옮긴 뒤 짧게 다가간다 */
  if(targetCam&&targetLook){scene.rotation.y=0;if(currentLook.distanceTo(targetLook)>1500){camera.position.copy(targetCam).add(new THREE.Vector3(0,200,300));currentLook.copy(targetLook);camera.lookAt(currentLook);}}};
var _mk=window.createLandmarkMarkers;
window.createLandmarkMarkers=function(){_mk();markerObjects.forEach(function(m){m.group.children.slice(0,3).forEach(function(ch,i){ch.scale.set(0.45,0.45,0.45);if(i<2)ch.position.y*=0.45;});
  var sp=m.group.children[3];if(sp){sp.position.y=42;sp.scale.set(96,24,1);}});};

/* ── PC 아이템: 낮·노을·밤 · 드론 투어 · 장소 공유 · 전국 통합 검색 ── */
var MODES={day:{ic:'☀️ 낮',sky:0xdcebf6,fog:0xdfe9ee,tone:[1,1,1],night:0},dusk:{ic:'🌇 노을',sky:0xf6c9a8,fog:0xeec6ae,tone:[1.0,0.84,0.74],night:0.35},night:{ic:'🌙 밤',sky:0x111a30,fog:0x18223a,tone:[0.30,0.36,0.52],night:1}};
var mode=(function(){try{var t=new URLSearchParams(location.search).get('t');if(t&&MODES[t])return t;}catch(e){}return 'day';})(),U={uTone:{value:new THREE.Vector3(1,1,1)},uNight:{value:0}},MATS=[];
BLD_FS=BLD_FS.replace('uniform vec3 fogC;','uniform vec3 fogC;uniform vec3 sunL;uniform vec3 uTone;uniform float uNight;')
 .replace(' c=mix(c,fogC,',' c*=uTone;if(vN.y<0.5&&uNight>0.0){float cell=fract(sin(dot(floor(vec2(vI.x/3.4,vY/3.2)),vec2(12.9898,78.233)))*43758.5453);float lw=band(fract(vY/3.2),0.30,0.80)*band(fract(vI.x/3.4),0.20,0.80)*step(1.0,vY)*step(vY,vI.y-1.2);float far=smoothstep(0.30,0.75,fwidth(vY/3.2));c=mix(c,vec3(1.0,0.82,0.45),uNight*mix(lw*step(0.55,cell),0.07,far));}\n c=mix(c,fogC,');
var _mat=bldMaterial;
bldMaterial=function(){var m=_mat();m.uniforms.uTone=U.uTone;m.uniforms.uNight=U.uNight;m.uniforms.fogC.value=rawColor(MODES[mode].fog);if(window.LowPower&&window.LowPower.isLow()){m.fragmentShader=BLD_FS_LOW;m.needsUpdate=true;}MATS.push(m);return m;};
/* 1205_PM_13 저사양 모드 창문 단순화 셰이더: 창 격자(band·fwidth·fract) 계산을 뺀다 */
var BLD_FS_LOW=['precision highp float;varying vec3 vC;varying vec3 vN;varying vec3 vI;varying float vY;varying float vD;uniform vec3 fogC;uniform vec3 sunL;uniform vec3 uTone;uniform float uNight;',
 'void main(){vec3 c=vC;',
 ' if(vN.y>0.5){c*=1.04;}else{',
 '  vec3 L=normalize(sunL);float d=max(0.0,dot(normalize(vN),L));c*=0.70+0.30*d;c.b*=1.0+0.05*(1.0-d);',
 '  float H=vI.y;',
 '  c*=0.80+0.20*smoothstep(0.0,9.0,vY);',
 '  c=mix(c,c*1.10,step(H-0.9,vY));',
 ' }',
 ' c*=uTone;if(vN.y<0.5&&uNight>0.0){c=mix(c,vec3(1.0,0.82,0.45),uNight*0.06);}',
 ' c=mix(c,fogC,smoothstep(4000.0,11000.0,vD));gl_FragColor=vec4(min(c,vec3(1.0)),1.0);}'].join('\n');
function tintScene(){if(typeof scene==='undefined'||!scene)return;var M=MODES[mode];scene.background.setHex(M.sky);scene.fog.color.setHex(M.fog);
  scene.traverse(function(o){var m=o.material;if(!m||o.isSprite||m.isShaderMaterial||!m.color||!(m.isMeshBasicMaterial||m.isLineBasicMaterial))return;if(!m.userData.base)m.userData.base=m.color.clone();
    m.color.copy(m.userData.base);m.color.r*=M.tone[0];m.color.g*=M.tone[1];m.color.b*=M.tone[2];});
  U.uTone.value.set(M.tone[0],M.tone[1],M.tone[2]);U.uNight.value=M.night;MATS.forEach(function(m){m.uniforms.fogC.value=rawColor(M.fog);});
  if(window.SKY)SKY.set(scene,mode);/* 하늘 그라데이션·태양·별 */
  window.__setSunShadow(mode);/* 1205_PM_17: 시간대에 맞춰 건물 그림자 방향·길이 전환 */}
window.addEventListener('DOMContentLoaded',function(){
  tintScene();/* 처음 화면도 낮 하늘을 그린다 */
  /* 이름표(스프라이트)는 길(투명 5~10)·차선(10.5)·교량(~12)보다 나중에 그린다 */
  setInterval(function(){if(typeof scene!=='undefined'&&scene)scene.traverse(function(o){if(o.isSprite&&o.renderOrder<19)o.renderOrder=20;});},800);
  var orbit=document.getElementById('btnOrbit'),detail=document.getElementById('block-detail'),input=document.getElementById('searchInput'),list=document.getElementById('blockList');
  var seen=-1;setInterval(function(){if(mode!=='day'&&scene.children.length!==seen){seen=scene.children.length;tintScene();}},900);
  function btn(id,text,fn){if(!orbit)return null;var b=document.createElement('button');b.type='button';b.id=id;b.className=orbit.className;b.textContent=text;b.onclick=fn;orbit.parentNode.appendChild(b);return b;}
  var bt=btn('btnTime',MODES[mode].ic,function(){var k=['day','dusk','night'];mode=k[(k.indexOf(mode)+1)%3];bt.textContent=MODES[mode].ic;tintScene();});
  var tour=null;
  function stop(){if(!tour)return;clearInterval(tour.t);cancelAnimationFrame(tour.raf);tour=null;tb.textContent='▶ 투어';}
  var tb=btn('btnTour','▶ 투어',function(){
    if(tour){stop();return;}
    var left=BLOCKS.slice(),route=[],x=CENTER_LON,y=CENTER_LAT;
    while(left.length&&route.length<15){var bi=0,bd=1e9;left.forEach(function(l,i){var d=Math.hypot(l.coords[0]-x,l.coords[1]-y);if(d<bd){bd=d;bi=i;}});var n=left.splice(bi,1)[0];route.push(n);x=n.coords[0];y=n.coords[1];}
    if(!route.length)return;isOrbiting=false;var i=0;function step(){flyToBlock(route[i%route.length]);i++;}
    tour={t:setInterval(step,5500),raf:0};
    (function turn(){if(!tour)return;if(!targetCam){var v=camera.position.clone().sub(currentLook);v.applyAxisAngle(new THREE.Vector3(0,1,0),0.003);camera.position.copy(currentLook).add(v);camera.lookAt(currentLook);}tour.raf=requestAnimationFrame(turn);})();
    tb.textContent='■ 정지';step();});
  document.addEventListener('pointerdown',function(e){if(tour&&e.target.tagName==='CANVAS')stop();},true);
  /* 공유 */
  var current=null,_f=window.flyToBlock;
  window.flyToBlock=function(b){current=b;_f(b);try{var u=new URL(location.href);u.searchParams.set('p',b.no);history.replaceState(null,'',u);}catch(e){}};
  if(detail){var s=document.createElement('button');s.type='button';s.id='btnShare';s.textContent='🔗 이 장소 링크 복사';
    s.style.cssText='margin-top:8px;min-height:36px;border:1px solid #7dd3fc;border-radius:18px;background:#f0f9ff;color:#0369a1;font-weight:700;cursor:pointer;padding:0 14px';
    s.onclick=function(){if(!current)return;var u=location.origin+location.pathname+'?p='+encodeURIComponent(current.no);window.__shareUrl=u;
      if(navigator.clipboard)navigator.clipboard.writeText(u).then(function(){s.textContent='✔ 복사했어요';setTimeout(function(){s.textContent='🔗 이 장소 링크 복사';},1800);},function(){prompt('아래 링크를 복사하세요',u);});else prompt('아래 링크를 복사하세요',u);};
    detail.appendChild(s);}
  var p=new URLSearchParams(location.search).get('p');
  if(p)setTimeout(function(){var b=BLOCKS.filter(function(x){return String(x.no)===p;})[0];if(b)window.flyToBlock(b);},1500);
  /* 전국 검색 */
  if(input&&list){var box=document.createElement('div');box.id='nation';list.parentNode.appendChild(box);list.parentNode.style.overflowY='auto';
    var here=location.pathname.replace(/\/(index\.html)?$/,'').split('/').pop(),data=null;
    input.placeholder='전국 명소 검색';
    function load(){if(!data)data=Promise.all([fetch('../../data/poi_index.json').then(function(r){return r.json();}),fetch('../../data/regions.json').then(function(r){return r.json();})]);return data;}
    input.addEventListener('input',function(){var q=input.value.trim().toLowerCase();box.innerHTML='';if(q.length<2)return;
      load().then(function(d){if(input.value.trim().toLowerCase()!==q)return;var R={};d[1].regions.forEach(function(r){R[r.code]=r.name;});
        var hit=d[0].items.filter(function(x){return x[0]!==here&&(x[2]+' '+(R[x[0]]||'')+' '+x[3]).toLowerCase().indexOf(q)>=0;});
        box.innerHTML='';var h=document.createElement('div');h.style.cssText='padding:10px 12px 4px;font-weight:800;font-size:12px;color:#334155';var none=!list.querySelector('.block-item');if(none)list.parentNode.insertBefore(box,list);else list.parentNode.appendChild(box);h.textContent=none&&!hit.length?'검색 결과가 없어요':(none?'이 지역에는 없어요 · ':'')+'다른 지역 '+hit.length+'곳'+(hit.length>30?' (30곳 표시)':'');box.appendChild(h);
        hit.slice(0,30).forEach(function(x){var a=document.createElement('a');a.href=(x[0]==='11110'?'../../mobile/app.html?r=11110&p=':'../'+x[0]+'/?p=')+encodeURIComponent(x[1]);a.style.cssText='display:block;margin:6px 10px;padding:10px 12px;border:1px solid rgba(15,23,42,.1);border-radius:10px;background:#f8fafc;text-decoration:none;color:#0f172a;font-size:12.5px;font-weight:700';
          a.textContent=x[2];var m=document.createElement('div');m.style.cssText='font-weight:400;color:#64748b;font-size:11px;margin-top:2px';m.textContent=(R[x[0]]||x[0])+(x[3]?' · '+x[3]:'');a.appendChild(m);box.appendChild(a);});});});}
});
/* 1205_PM_13 저사양 모드: 공용 모듈(vendor/lowpower.js) 로드 + 렌더 루프 프레임 측정 연결 */
(function(){
  var base=(SELF||'').replace(/k3d_style\.js.*$/,'');
  function boot(){if(window.LowPower)window.LowPower.init({variant:'pc',apply:applyLowPower});}
  if(window.LowPower){boot();}
  else{var s=document.createElement('script');s.src=base+'lowpower.js?v=1';s.onload=boot;s.onerror=function(){};document.head.appendChild(s);}
  function hook(){if(typeof renderer==='undefined'||!renderer||renderer.__lpHook)return;
    var r=renderer.render.bind(renderer);renderer.__lpHook=1;
    renderer.render=function(a,b){r(a,b);if(window.LowPower)window.LowPower.frame(performance.now());};}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(hook,0);});else setTimeout(hook,0);
})();
})();