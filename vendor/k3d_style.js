/* PC(H) 지역 페이지 공용 표현: 바닥(도로·물·녹지) + 건물 면 명암·층·창·그림자. 페이지의 같은 이름 함수를 덮어쓴다. */
(function(){
if(typeof THREE==='undefined'||typeof addPolygonToBuffer!=='function') return;
var SELF=(document.currentScript&&document.currentScript.src)||'';
/* 1205_PM_44 사진 모드 모듈(UI 숨김·화면 PNG 저장·출처 자동 합성): 지역 페이지 전부 공용 로더 */
(function(){var base=(SELF||'').replace(/k3d_style\.js.*$/,'');
  if(window.PhotoMode)return;
  var s=document.createElement('script');s.src=base+'photo_mode.js?v=1';s.async=true;s.onerror=function(){};document.head.appendChild(s);})();
/* ── 1205_PM_45 지형 입체감: 지역 고도 격자(b/<코드>/terrain_m.json.gz)를 읽어 지면·건물 바닥을 맞춘다 ── */
var T3=null,T3P=null;
function T3load(){
  if(T3P)return T3P;
  var base=(SELF||'').replace(/k3d_style\.js.*$/,'');
  T3P=new Promise(function(res){
    function boot(){
      try{
        T3=window.Terrain3D||null;
        if(!T3)return res(null);
        var clon=(typeof CENTER_LON!=='undefined')?CENTER_LON:127, clat=(typeof CENTER_LAT!=='undefined')?CENTER_LAT:37.5;
        T3.load({url:'terrain_m.json',clon:clon,clat:clat,kx:111320*Math.cos(clat*Math.PI/180),kz:111000}).then(function(t){res(t);});
      }catch(e){res(null);}
    }
    if(window.Terrain3D)return boot();
    var s=document.createElement('script');s.src=base+'terrain3d.js?v=1';s.async=false;s.onload=boot;s.onerror=function(){res(null);};document.head.appendChild(s);
  });
  return T3P;
}
function Y(x,z){return (T3&&T3.ok)?T3.h(x,z):0;}
function YE(x,z){return (T3&&T3.ok)?T3.elev(x,z):0;}
function t3seg(n){var low=false;try{low=!!(window.LowPower&&window.LowPower.isLow&&window.LowPower.isLow());}catch(e){}return low?Math.max(24,Math.round(n*0.5)):n;}
/* 1205_PM_47 서비스워커: 이 로더를 쓰는 모든 지역 페이지에서 사이트 전체 워커를 등록하고 새 버전 안내를 띄운다 */
(function(){try{var base=(SELF||'').replace(/k3d_style\.js.*$/,'');if(!base||window.K3DSW)return;var s=document.createElement('script');s.src=base+'sw-update.js?v=1';s.async=true;s.onerror=function(){};document.head.appendChild(s);}catch(e){}})();
/* 하늘·태양 모듈: 시간대(낮·노을·밤)에 맞춰 그라데이션 하늘·태양·별을 그린다 */
(function(){var base=(SELF||'').replace(/k3d_style\.js.*$/,'');
  function boot(){try{if(typeof scene!=='undefined'&&scene)tintScene();}catch(e){}}
  if(window.SKY){boot();return;}
  var s=document.createElement('script');s.src=base+'sky.js?v=1';s.onload=boot;s.onerror=function(){};document.head.appendChild(s);})();
/* 1205_PM_36 PC·휴대폰 기능 통일 모듈(검색·분류·투어·정보): 표준 지역 페이지 255곳에 같은 UI 를 한 번만 붙인다 */
(function(){if(window.__pcParityLoaded)return;var base=(SELF||'').replace(/k3d_style\.js.*$/,'');
  var s=document.createElement('script');s.src=base+'pc_parity.js?v=1';s.onerror=function(){};document.head.appendChild(s);})();
/* 1205_PM_38 교통 표지 모듈(지하철 출입구·버스정류장): 지역 페이지 공용 로더 */
(function(){var base=(SELF||'').replace(/k3d_style\.js.*$/,'');
  if(window.addTransit)return;
  var s=document.createElement('script');s.src=base+'transit.js?v=1';s.onerror=function(){};document.head.appendChild(s);})();
/* 1205_PM_25 주요 도로명·지하철역 이름표 모듈: 지역 페이지 공용 로더 */
(function(){var base=(SELF||'').replace(/k3d_style\.js.*$/,'');
  if(window.addRoadLabels)return;
  var s=document.createElement('script');s.src=base+'roadlabels.js?v=1';s.onerror=function(){};document.head.appendChild(s);})();
/* 1205_PM_17 시간대별 해 방향 건물 그림자 — x(동)/z(남) 방향, 높이 1m당 길이, 알파·색, 해 쪽 수평 방향 */
var SHADOW_ORDER=-6.2,SHADOW_MESHES=[];/* 만복 12/6 지시: 그림자 -6.2 */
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
/* 1205_PM_22 가로등 모듈: 낮·노을·밤 버튼 상태에 맞춰 밤에만 켠다 */
(function(){var base=(SELF||'').replace(/k3d_style\.js.*$/,'');
  function boot(){try{if(window.NightLights)NightLights.init({variant:'pc'});}catch(e){}}
  if(window.NightLights){boot();return;}
  var s=document.createElement('script');s.src=base+'nightlights.js?v=1';s.onload=boot;s.onerror=function(){};document.head.appendChild(s);})();
var BLD_VS='attribute vec3 color;attribute vec3 info;varying vec3 vC;varying vec3 vN;varying vec3 vI;varying float vY;varying float vD;void main(){vC=color;vN=normal;vI=info;vY=position.y;vec4 m=modelViewMatrix*vec4(position,1.0);vD=-m.z;gl_Position=projectionMatrix*m;}';
var BLD_FS=['precision highp float;varying vec3 vC;varying vec3 vN;varying vec3 vI;varying float vY;varying float vD;uniform vec3 fogC;',
 'float band(float x,float a,float b){float w=fwidth(x)+0.0001;return smoothstep(a-w,a+w,x)-smoothstep(b-w,b+w,x);}',
 'void main(){vec3 c=vC;',
 ' if(vN.y>0.5){c*=1.04;}else{',
 '  vec3 L=normalize(sunL);float d=max(0.0,dot(normalize(vN),L));c*=0.70+0.30*d;c.b*=1.0+0.05*(1.0-d);',
 '  float H=vI.y;float kind=floor(vI.z);float seed=clamp(vI.z-kind,0.0,0.999);',
 '  float inWall=step(1.0,vY)*step(vY,H-1.2);',
 '  if(kind<0.5){',
 '   float fy=vY/3.2;float ux=vI.x/3.4;',
 '   float w1=fwidth(fy)+0.0001;float w2=fwidth(ux)+0.0001;',
 '   float vis=1.0-smoothstep(0.30,0.75,w1);float visx=1.0-smoothstep(0.30,0.75,w2);',
 '   float win=(smoothstep(0.30-w1,0.30+w1,fract(fy))-smoothstep(0.80-w1,0.80+w1,fract(fy)))*mix(0.62,(smoothstep(0.20-w2,0.20+w2,fract(ux))-smoothstep(0.80-w2,0.80+w2,fract(ux))),visx)*inWall;',
 '   vec3 glass=vec3(0.45,0.56,0.70);c=mix(c,glass,win*0.75*vis);',
 '   c*=1.0-0.10*(1.0-vis)*inWall;',
 '  }else if(kind<1.5){',
 '   float bw=7.2+seed*2.4;float fl=vY/(2.75+seed*0.35);float ft=fract(fl);float bx=vI.x/bw;float bu=fract(bx);',
 '   float w1=fwidth(fl)+0.0001;float w2=fwidth(bx)+0.0001;',
 '   float vis=1.0-smoothstep(0.32,0.85,w1);float visb=1.0-smoothstep(0.32,0.85,w2);',
 '   float s1=smoothstep(0.08-w1,0.08+w1,ft);float s2=smoothstep(0.44-w1,0.44+w1,ft);float s3=smoothstep(0.53-w1,0.53+w1,ft);',
 '   float bal=s1*(1.0-s2)*inWall;float slab=s2*(1.0-s3)*inWall;float pier=smoothstep(0.89-w2,0.89+w2,bu);',
 '   c=mix(c,vec3(0.60,0.68,0.73),bal*(1.0-pier)*0.55*vis);',
 '   c=mix(c,vec3(0.98,0.97,0.94),slab*0.95*vis);',
 '   c=mix(c,c*0.90,pier*inWall*visb);',
 '   float w3=w2*0.34;float core=1.0-smoothstep(0.05-w3,0.05+w3,fract(vI.x/(bw*3.0)));',
 '   vec3 acc=seed<0.5?vec3(0.52,0.44,0.36):vec3(0.36,0.50,0.52);',
 '   c=mix(c,acc,core*inWall*0.55);',
 '  }else{',
 '   float w3b=fwidth(vI.x/2.7)+0.0001;float mull=smoothstep(0.85-w3b,0.85+w3b,fract(vI.x/2.7));',
 '   float sf=step(0.35,vY)*step(vY,3.1)*inWall;',
 '   c=mix(c,vec3(0.36,0.46,0.56),sf*(1.0-mull)*0.82);',
 '   vec3 s1=vec3(0.92,0.47,0.20);vec3 s2=vec3(0.14,0.48,0.56);vec3 s3=vec3(0.70,0.20,0.16);vec3 s4=vec3(0.34,0.38,0.42);',
 '   vec3 sg=seed<0.34?s1:(seed<0.58?s3:(seed<0.82?s2:s4));',
 '   float sb=(smoothstep(2.95-0.16,2.95+0.16,vY)-smoothstep(4.30-0.16,4.30+0.16,vY))*inWall;',
 '   c=mix(c,sg,sb*0.90);',
 '   c=mix(c,vec3(0.99,0.98,0.95),(smoothstep(2.95-0.10,2.95+0.10,vY)-smoothstep(3.10-0.10,3.10+0.10,vY))*inWall*0.55);',
 '   float sfl=(vY-4.3)/3.2;float sft=fract(sfl);float w1=fwidth(sfl)+0.0001;',
 '   float vis=1.0-smoothstep(0.32,0.85,w1);',
 '   vec3 sg2=mod(floor(sfl),2.0)<0.5?(seed<0.5?s1:s2):(seed<0.5?s4:s3);',
 '   float win=step(4.6,vY)*(smoothstep(0.06-w1,0.06+w1,sft)-smoothstep(0.24-w1,0.24+w1,sft))*inWall;',
 '   c=mix(c,mix(vec3(0.44,0.55,0.69),sg2,0.5),win*0.75*vis);',
 '  }',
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
  ax=a[0]-ex,az=a[1]-ez,bx=b[0]+ex,bz=b[1]+ez;out.push(ax+nx,Y(ax+nx,az+nz),az+nz,bx+nx,Y(bx+nx,bz+nz),bz+nz,bx-nx,Y(bx-nx,bz-nz),bz-nz,ax+nx,Y(ax+nx,az+nz),az+nz,bx-nx,Y(bx-nx,bz-nz),bz-nz,ax-nx,Y(ax-nx,az-nz),az-nz);}}

/* 녹지·숲 안에 나무 심기 (결정론적 격자, 인스턴스 1회 그리기) */
function treeGeometry(neutral){var P=[],C=[],N=6,i;function tri(a,b,c,col){[a,b,c].forEach(function(v){P.push(v[0],v[1],v[2]);C.push(col[0],col[1],col[2]);});}
  for(i=0;i<N;i++){var t0=i/N*Math.PI*2,t1=(i+1)/N*Math.PI*2,s=0.78+0.22*Math.cos(t0-0.9),a=[Math.cos(t0)*4,2.2,Math.sin(t0)*4],b=[Math.cos(t1)*4,2.2,Math.sin(t1)*4],m0=[Math.cos(t0)*3,6,Math.sin(t0)*3],m1=[Math.cos(t1)*3,6,Math.sin(t1)*3],top=[0,10,0];
    if(neutral){/* 가을 배색(instanceColor)이 색을 정하므로 수관은 밝기만 담은 회색조 */tri(a,m0,b,[0.50*s,0.50*s,0.50*s]);tri(b,m0,m1,[0.56*s,0.56*s,0.56*s]);tri(m0,top,m1,[0.66*s,0.66*s,0.66*s]);}
    else{tri(a,m0,b,[0.30*s,0.52*s,0.26*s]);tri(b,m0,m1,[0.34*s,0.58*s,0.29*s]);tri(m0,top,m1,[0.45*s,0.70*s,0.36*s]);}}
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
  TREE_ALL=S;var low=!!(window.LowPower&&window.LowPower.isLow());TREE_AUT=!low;var use=treeSubset(S,low?0.35:1),m=treeMesh(use);
  TREE_MESH=m;window.__trees=use.length;window.__treesAll=S.length;return m;}
var TREE_ALL=null,TREE_MESH=null;
/* 1205_PM_29 가을 나무 색(모바일과 동일한 결정론적 배색) */
var TREE_AUT=true;
function treeColor(x,y,c){
  var v=Math.sin(x*12.9898+y*78.233)*43758.5453;v=v-Math.floor(v);
  if(v<0.27)c.setRGB(1.62,0.98,0.34);
  else if(v<0.50)c.setRGB(1.60,1.28,0.42);
  else if(v<0.68)c.setRGB(1.34,0.62,0.32);
  else if(v<0.80)c.setRGB(1.10,0.96,0.42);
  else if(v<0.91)c.setRGB(0.98,1.18,0.44);
  else c.setRGB(0.62,1.02,0.56);
  return c;
}
function treeMesh(S){var useA=!!(TREE_AUT&&THREE.InstancedMesh&&THREE.InstancedMesh.prototype.setColorAt),m=new THREE.InstancedMesh(treeGeometry(useA),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}),S.length),o=new THREE.Object3D();
  var col=useA?new THREE.Color():null;
  S.forEach(function(t,i){o.position.set(t[0],Y(t[0],-t[1]),-t[1]);o.scale.set(t[2],t[2],t[2]);o.rotation.y=i%7;o.updateMatrix();m.setMatrixAt(i,o.matrix);
    if(col)m.setColorAt(i,treeColor(t[0],t[1],col));});
  if(col&&m.instanceColor)m.instanceColor.needsUpdate=true;
  m.frustumCulled=false;return m;}
/* 1205_PM_13 저사양: 나무를 균등 간격으로 샘플링해 공간 분포는 유지하고 개수만 줄인다 */
function treeSubset(S,frac){if(!(frac<1)||S.length<2)return S;var step=Math.max(2,Math.round(1/frac)),q=[];for(var i=0;i<S.length;i+=step)q.push(S[i]);return q;}
function setTreeDensity(frac){if(!TREE_ALL||typeof scene==='undefined'||!scene)return;
  var use=treeSubset(TREE_ALL,frac),m=treeMesh(use),old=TREE_MESH;
  if(old){if(old.parent)old.parent.remove(old);old.geometry.dispose();old.material.dispose();}
  TREE_MESH=m;scene.add(m);window.__trees=use.length;}
function applyLowPower(low){
  if(typeof setRecrLow==='function')setRecrLow(low);
  MATS.forEach(function(m){var f=low?BLD_FS_LOW:BLD_FS;if(m.fragmentShader!==f){m.fragmentShader=f;m.needsUpdate=true;}});
  makeTerrainMesh(low?48:100); /* 1205_PM_45: 저사양이면 지형 격자 해상도 절반 */
  TREE_AUT=!low;setTreeDensity(low?0.35:1);
  if(RPMESH)RPMESH.visible=!low;
  if(window.RoadFX)window.RoadFX.setEnabled(!low);/* 1205_PM_26: ​저사양이면 도로 표식·차량 끔 */
  try{if(window.NightLights)NightLights.setLow(low);}catch(e){}
}
/* 1205_PM_26 ​도로 표식·차량 모듈: 공용 파일(vendor/roadfx.js)을 한 번만 받아 쓴다 */
function roadDetail(G,P){
  var job={layers:G,conv:P,bridges:window.__bridgeLines||[],variant:'pc',order:{paint:10.5,cars:-5.2},
    scene:(typeof scene!=='undefined'?scene:null),ymap:function(x,z){return Y(x,z);}};
  if(window.RoadFX){window.RoadFX.build(job);return;}
  if(window.__roadfxLoading)return;window.__roadfxLoading=1;
  var base=(SELF||'').replace(/k3d_style\.js.*$/,'');
  var s=document.createElement('script');s.src=base+'roadfx.js?v=2';
  s.onload=function(){if(window.RoadFX)window.RoadFX.build(job);};
  s.onerror=function(){window.__roadfxLoading=0;};
  document.head.appendChild(s);
}
/* 1205_PM_45 지형 메시 생성/재생성(저사양이면 격자를 성기게) */
function makeTerrainMesh(seg){
  try{
    if(!T3||!T3.ok)return null;
    if(window.TERRAIN_MESH){scene.remove(window.TERRAIN_MESH);window.TERRAIN_MESH.geometry.dispose();window.TERRAIN_MESH=null;}
    var tm=new THREE.Mesh(T3.groundGeometry(20000,seg),T3.material());
    tm.name='terrain';tm.renderOrder=-19.4;tm.frustumCulled=false;scene.add(tm);
    window.TERRAIN_MESH=tm;
    window.__terrain={ok:true,n:T3.n,step:T3.step,seg:seg,base:T3.base,code:T3.code};
    return tm;
  }catch(e){return null;}
}
window.createFallbackGround=function(){
  renderer.toneMapping=THREE.NoToneMapping;
  scene.background=new THREE.Color(0xdcebf6);scene.fog=new THREE.Fog(0xdfe9ee,3500,11000);
  groundMesh=new THREE.Mesh(new THREE.PlaneGeometry(400000,400000),new THREE.MeshBasicMaterial({color:0xe8ebe3,depthWrite:false}));
  groundMesh.rotation.x=-Math.PI/2;groundMesh.position.y=-1;groundMesh.renderOrder=-20;scene.add(groundMesh);
  T3load().then(function(){
    if(!T3||!T3.ok)return;
    makeTerrainMesh(t3seg(100));
    if(typeof markerObjects!=='undefined')markerObjects.forEach(function(m){m.group.position.y=Y(m.group.position.x,m.group.position.z);});
  });
  window.loadGroundPolygons();
};
window.loadGroundPolygons=async function(){
  await T3load();
  var j;try{var r=await fetch('ground_m.json');if(!r.ok)return;j=await r.json();}catch(e){return;}
  var kx=111000*Math.cos(j.center[1]*Math.PI/180),G=j.layers||{},L={},n=0;
  function P(a){var q=[];for(var i=0;i<a.length;i+=2)q.push(toXZ(j.center[0]+a[i]/kx,j.center[1]+a[i+1]/111000));return q;}
  function fill(out,a){var q=P(a);q.pop();if(q.length<3)return;var v=q.map(function(t){return new THREE.Vector2(t[0],t[1]);}),F=[];try{F=THREE.ShapeUtils.triangulateShape(v,[]);}catch(e){}
    F.forEach(function(t){var lo=1e9,hi=-1e9,len=1;
      for(var q=0;q<t.length;q++){var hh=Y(v[t[q]].x,v[t[q]].y);if(hh<lo)lo=hh;if(hh>hi)hi=hh;}
      len=Math.hypot(v[t[1]].x-v[t[0]].x,v[t[1]].y-v[t[0]].y);
      /* 기울기가 큰 삼각형은 지형(음영)에 맡긴다 — 경사면에 판이 겹쳐 덮이지 않게 */
      if(hi-lo>Math.max(2.5,0.30*len))return;
      t.forEach(function(i){out.push(v[i].x,lo+0.05,v[i].y);});});}
  ['landuse','forest','green','sand','water'].forEach(function(k){L[k]=[];(G[k]||[]).forEach(function(a){fill(L[k],a);n++;});});
  var W={stream:9,svc:4,minor:7,road:13,major:21};
  ['stream','svc','minor','road','major'].forEach(function(k){L[k]=[];L[k+'_e']=[];(G[k]||[]).forEach(function(a){var q=P(a);ribbon(q,W[k],L[k]);if(k==='road'||k==='major')ribbon(q,W[k]+3,L[k+'_e']);n++;});});
  /* 길 계열은 투명 패스에서 그림자(renderOrder -6.2) 뒤에 그려 도로 위에는 그림자가 남지 않게 한다 */
  var ROAD_ORDS={svc:5,minor:6,road_e:7,major_e:8,road:9,major:10};
  [['landuse',0xe3e2da],['forest',0xaccf9b],['green',0xbfdcaa],['sand',0xf4e0a8],['water',0x9cc9ec],['stream',0x9cc9ec],['svc',0xf7f7f4],['minor',0xffffff],['road_e',0xd6d4cc],['major_e',0xe3bd66],['road',0xffffff],['major',0xfcdc86]].forEach(function(d,i){
    if(!L[d[0]]||!L[d[0]].length)return;var arr=L[d[0]],g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(arr),3));
    /* 1205_PM_45: 지면 레이어도 지형 음영을 입힌다(경사면이 밋밋한 단색이 되지 않게) */
    var vc=false;
    if(T3&&T3.ok){vc=true;var C=new Float32Array(arr.length);
      for(var q=0;q<arr.length;q+=3){var t=T3.tint(d[1],arr[q],arr[q+2]);C[q]=t[0];C[q+1]=t[1];C[q+2]=t[2];}
      g.setAttribute('color',new THREE.BufferAttribute(C,3));}
    var isRoad=ROAD_ORDS[d[0]]!==undefined;
    var m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:vc?0xffffff:d[1],vertexColors:vc,side:THREE.DoubleSide,depthWrite:false,transparent:isRoad,opacity:1,forceSinglePass:true}));m.renderOrder=isRoad?ROAD_ORDS[d[0]]:-19+i;scene.add(m);});
  try{var _bc=location.pathname.replace(/\/(index\.html)?$/,'').split('/').pop();if(await bridgesInRegion(_bc,'../')){var rb=await fetch('bridges_m.json');if(rb.ok)renderBridges(await rb.json(),P);}else window.__bridge_skip=1;}catch(e){}
  if(window.addLandmarks)addLandmarks('../../',CENTER_LON,CENTER_LAT,toXZ,function(m){scene.add(m);});
  if(window.addBlocks)addBlocks('../../',location.pathname.replace(/\/(index\.html)?$/,'').split('/').pop(),toXZ,function(m){scene.add(m);});
  /* 1205_PM_38: 지하철 출입구·역명 표지·버스정류장 (OSM ODbL). 모듈이 늦게 로드되면 잠시 기다렸다 붙인다. */
  (function(){var code=location.pathname.replace(/\/(index\.html)?$/,'').split('/').pop(),n=0;
    (function hook(){if(window.addTransit){window.addTransit('../../',code,toXZ,function(m){scene.add(m);},null,
      {view:function(){return {scene:scene,camera:camera};},credit:'footer',creditTarget:'#attribution-bar',
       avoid:function(){return window.__lblRects||[];}});}
      else if(n++<80)setTimeout(hook,100);})();})();
  /* 1205_PM_25: 주요 도로명·지하철역 이름표 (OSM ODbL). 모듈이 늦게 로드되면 잠시 기다렸다 붙인다. */
  (function(){var code=location.pathname.replace(/\/(index\.html)?$/,'').split('/').pop(),n=0;
    (function hook(){if(window.addRoadLabels){window.addRoadLabels('../../',code,toXZ,function(m){scene.add(m);},null,
      {view:function(){return {scene:scene,camera:camera};},ui:'pc',credit:'footer',creditTarget:'#attribution-bar'});}
      else if(n++<80)setTimeout(hook,100);})();})();
  var T=plantTrees(G,18000,j.pois);if(T)scene.add(T);
  try{await loadRecreation();}catch(e){}/* 1205_PM_39 */
  roadDetail(G,P);/* 1205_PM_26: 차선·중앙선·횡단보도·정지선·차량 */
  try{var NL=[];['major','road','minor'].forEach(function(k){(G[k]||[]).forEach(function(a){var q=P(a);if(q&&q.length>1)NL.push([q,k]);});});window.__nlGround=NL;if(window.NightLights)NightLights.setGround(NL,scene);}catch(e){}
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
/* ── 궁·한옥 기와지붕(1205_PM_10) ───────────────────────────────────────────
 * 건물을 병합 버퍼로 그리는 이 페이지에서는 addPolygonToBuffer 가 건물마다 불리므로
 * 거기서 외곽선을 모으고, appendBuffersToScene(배치가 화면에 붙을 때)에서 한 번에 판정·생성한다.
 * 페이지의 toXZ 를 그대로 쓰므로 PC 페이지의 투영(111320·cos)과 지붕 좌표가 일치한다.
 * 지역 페이지 256곳은 모두 k3d_style.js 한 장을 같이 쓰므로, 이 파일이 hanok_roof.js 를
 * 스스로 불러온다(아래 loadHanokScript). HTML을 지역마다 고치지 않아도 전 지역 PC 페이지에 붙는다. */
var ROOF_LAYER=null,ROOF_RINGS=[],ROOF_PENDING=false,HANOK_LOADING=false;
function loadHanokScript(){
  if(HANOK_LOADING||window.HanokRoof)return;HANOK_LOADING=true;
  var cur=document.currentScript,src='../../vendor/hanok_roof.js?v=2';
  if(cur&&cur.src)src=cur.src.replace(/k3d_style\.js[^/]*$/,'hanok_roof.js?v=2');
  var s=document.createElement('script');s.src=src;s.async=false;
  s.onload=function(){HANOK_LOADING=false;var l=roofLayer();if(l&&ROOF_PENDING){l.flush();ROOF_PENDING=false;}};
  s.onerror=function(){HANOK_LOADING=false;};
  (document.head||document.documentElement).appendChild(s);
}
function roofLayer(){
  if(ROOF_LAYER)return ROOF_LAYER;
  if(!window.HanokRoof||typeof scene==='undefined'||!scene||typeof toXZ!=='function'){loadHanokScript();return null;}
  var lms=(typeof BLOCKS!=='undefined'&&BLOCKS?BLOCKS:[]).map(function(b){return {name:b.name,category:b.cat||b.category,coords:b.coords};});
  ROOF_LAYER=HanokRoof.createRoofLayer(THREE,scene,{proj:toXZ,landmarks:lms,fogColor:0xdfe9ee,fogNear:4000,fogFar:11000,lmHit:window.lmHit});
  for(var i=0;i<ROOF_RINGS.length;i++)ROOF_LAYER.add(ROOF_RINGS[i][0],ROOF_RINGS[i][1]);
  ROOF_RINGS=[];
  return ROOF_LAYER;
}
window.resetHanokRoofs=function(){if(ROOF_LAYER){ROOF_LAYER.destroy();ROOF_LAYER=null;}ROOF_RINGS=[];};
/* ── 1205_PM_39: 하천변 산책로·둔치 · 공원 내부 길·벤치·운동장 (OSM ODbL 1.0) ── */
var RECR=[],RREGS=null,RECR_LOW=false;
var RCOL={flood:0xd0e3ad,shoulder:0xc3dc9f,park:0xcfbe98,river:0xc09a63,cycle:0x9fb8cf,
  track:0xbb5f55,running:0xbb5f55,soccer:0x6aa85f,tennis:0x4f93b5,basketball:0xc07a3c,baseball:0xd6c294,
  badminton:0x86b07a,volleyball:0xd0b478,multi:0x7fa873,golf:0x86bb72,'-':0xb5c98a,line:0xf6f6f0,bench:0x8d6b46};
var RORD={flood:-8.62,pitch:-8.58,line:-8.53,shoulder:-8.50,trail:-8.46};
function rFlat(out,pts,y){
  if(pts.length<3)return;
  var v=pts.map(function(p){return new THREE.Vector2(p[0],p[1]);}),F=[];
  try{F=THREE.ShapeUtils.triangulateShape(v,[]);}catch(e){return;}
  F.forEach(function(t){t.forEach(function(i){out.push(v[i].x,y,v[i].y);});});
}
function rRibbon(out,pts,w,y){
  for(var i=0;i<pts.length-1;i++){
    var a=pts[i],b=pts[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(!L)continue;
    var nx=-dz/L*w/2,nz=dx/L*w/2,ex=dx/L*w*0.25,ez=dz/L*w*0.25;
    var ax=a[0]-ex,az=a[1]-ez,bx=b[0]+ex,bz=b[1]+ez;
    out.push(ax+nx,y,az+nz,bx+nx,y,bz+nz,bx-nx,y,bz-nz,ax+nx,y,az+nz,bx-nx,y,bz-nz,ax-nx,y,az-nz);
  }
}
function rFlatC(out,colArr,pts,y,hex){
  if(pts.length<3)return;
  var v=pts.map(function(p){return new THREE.Vector2(p[0],p[1]);}),F=[];
  try{F=THREE.ShapeUtils.triangulateShape(v,[]);}catch(e){return;}
  var r=((hex>>16)&255)/255,g=((hex>>8)&255)/255,b=(hex&255)/255;
  F.forEach(function(t){t.forEach(function(i){out.push(v[i].x,y,v[i].y);colArr.push(r,g,b);});});
}
function rMesh(out,col,ord,kind){
  if(!out.length)return;
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(out),3));
  var m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:col,side:THREE.DoubleSide,depthWrite:false}));
  m.renderOrder=ord;m.frustumCulled=false;m.userData.rk=kind||'';
  if(RECR_LOW&&(kind==='bench'||kind==='flood'||kind==='park'))m.visible=false;
  scene.add(m);RECR.push(m);
}
function benchTris(out,x,z){
  function box(cx,cy,cz,sx,sy,sz){
    var x0=cx-sx/2,x1=cx+sx/2,z0=cz-sz/2,z1=cz+sz/2,y0=cy-sy/2,y1=cy+sy/2;
    var v=[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]];
    var f=[[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],[1,5,6],[1,6,2],[2,6,7],[2,7,3],[3,7,4],[3,4,0]];
    for(var i=0;i<f.length;i++)for(var k=0;k<3;k++){var q=v[f[i][k]];out.push(q[0],q[1],q[2]);}
  }
  box(x,0.42,z,1.8,0.10,0.46);
  box(x,0.66,z-0.19,1.8,0.40,0.08);
}
async function loadRecreation(){
  var code=location.pathname.replace(/\/(index\.html)?$/,'').split('/').pop();
  if(!RREGS){try{var r=await fetch('../recr_regions.json');if(r.ok){var jj=await r.json();RREGS=jj.regions||{};window.__recr_regions=Object.keys(RREGS).length;}}catch(e){}}
  if(!RREGS||!RREGS[code]){window.__recr_skip=1;return;}
  var d;try{var rr=await fetch('recr_m.json');if(!rr.ok)return;d=await rr.json();}catch(e){return;}
  if(!d||!d.c||Math.abs(d.c[0]-CENTER_LON)>1e-6)return;
  var kx=111000*Math.cos(d.c[1]*Math.PI/180);
  function pt(x,y){return toXZ(d.c[0]+x/kx,d.c[1]+y/111000);}
  function pts(arr){var q=[],i;for(i=0;i<arr.length;i+=2)q.push(pt(arr[i],arr[i+1]));return q;}
  var F=[],PV=[],PCV=[],L={},S={s:null},B=[];
  (d.f||[]).forEach(function(a){rFlat(F,pts(a),0.02);});
  var LN=[];
  (d.a||[]).forEach(function(a){var k=(a[0]||'').toLowerCase();var q=pts(a[1]);rFlatC(PV,PCV,q,0.03,RCOL[k]||0x8fb98a);
    if(q.length>3)rRibbon(LN,q.concat([q[0]]),2.0,0.045);});
  var NT=0;
  (d.t||[]).forEach(function(t){var c=t[0],w=t[1]||2.2,q=pts(t.slice(2));if(q.length<2)return;NT++;
    if(!L[c])L[c]=[];rRibbon(L[c],q,w,0.06);
    if(c===1){if(!S.s)S.s=[];rRibbon(S.s,q,w+9,0.012);}});
  (d.b||[]).forEach(function(b){var q=pt(b[0],b[1]);benchTris(B,q[0],q[1]);});
  rMesh(F,RCOL.flood,RORD.flood,'flood');
  if(PV.length){var pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(PV),3));pg.setAttribute('color',new THREE.BufferAttribute(new Float32Array(PCV),3));
    var pm=new THREE.Mesh(pg,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,depthWrite:false}));pm.renderOrder=RORD.pitch;pm.frustumCulled=false;pm.userData.rk='pitch';
    if(RECR_LOW)pm.visible=false;scene.add(pm);RECR.push(pm);}
  rMesh(LN,RCOL.line,RORD.line,'pitch');
  Object.keys(L).forEach(function(k){
    var col=k==='1'?RCOL.river:(k==='2'?RCOL.cycle:RCOL.park),kind=k==='1'?'river':(k==='2'?'cycle':'park');
    rMesh(L[k],col,RORD.trail,kind);});
  if(S.s)rMesh(S.s,RCOL.shoulder,RORD.shoulder,'river');
  if(B.length){
    var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(B),3));
    var m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:RCOL.bench,side:THREE.DoubleSide}));
    m.frustumCulled=false;m.userData.rk='bench';if(RECR_LOW)m.visible=false;scene.add(m);RECR.push(m);
  }
  window.__recr={trails:NT,areas:(d.a||[]).length,benches:(d.b||[]).length,floods:(d.f||[]).length,low:RECR_LOW};
  window.__recr_off=RECR.filter(function(m){return !m.visible;}).length;
}
function setRecrLow(low){
  RECR_LOW=!!low;var off=0;
  RECR.forEach(function(m){var k=m.userData.rk;if(k==='bench'||k==='flood'||k==='park'){m.visible=!RECR_LOW;if(!m.visible)off++;}});
  window.__recr_off=off;
}
if(window.loadGroundPolygons_orig===undefined){window.loadGroundPolygons_orig=window.loadGroundPolygons;}

window.addPolygonToBuffer=function(ring,h,base,pos,norm,col,edgePos){
  if(window.lmHit&&lmHit(ring))return;
  var _rl=roofLayer();if(_rl)_rl.add(ring,h);else ROOF_RINGS.push([ring,h]);
  var c=[],i;for(i=0;i<ring.length;i++){var p=toXZ(ring[i][0],ring[i][1]);c.push(new THREE.Vector2(p[0],p[1]));}
  if(c.length<3)return;var A=0;for(i=0;i<c.length;i++){var a=c[i],b=c[(i+1)%c.length];A+=a.x*b.y-b.x*a.y;}
  var f=[];try{f=THREE.ShapeUtils.triangulateShape(c,[]);}catch(e){return;}
  var UV=pos.uv||(pos.uv=[]),SHDS=pos.shdM||(pos.shdM={day:[],dusk:[],night:[]});
  /* 1205_PM_45 건물 바닥 붙임: 발자국 최저 고도 −2m(기단)에서 최고 고도+층고까지 세운다 */
  var FT=(T3&&T3.ok)?T3.foot(c,h,2.0):{bottom:0,top:h,lo:0,hi:0};
  var BT=FT.bottom,TP=FT.top;
  var base_=h>35?[0xd3,0xe1,0xf2]:(h<10?[0xf7,0xf1,0xe8]:[0xef,0xe3,0xd3]);
  var seed=Math.abs(Math.sin(c[0].x*12.9898+c[0].y*78.233)*43758.5453)%1,tint=0.93+seed*0.11,warm=(Math.floor(seed*97)%3-1)*0.025;
/* 1205_PM_29 건물 유형 휴리스틱(모바일과 동일): 판상형 아파트·저층 상가 */
  var _w=0,_d=0,_x0=1e9,_y0=1e9;for(i=0;i<c.length;i++){_x0=Math.min(_x0,c[i].x);_y0=Math.min(_y0,c[i].y);}
  for(i=0;i<c.length;i++){_w=Math.max(_w,c[i].x-_x0);_d=Math.max(_d,c[i].y-_y0);}
  var _lg=Math.max(_w,_d),_sh=Math.max(1,Math.min(_w,_d)),_ar=Math.abs(A)*0.5,_kind=0;
  if(h>=14&&_lg>=18&&_lg/_sh>=1.3&&_ar>=180){_kind=1;if(seed>0.78)_kind=0;}
  else if(h<=13&&_ar>=110&&_lg>=10){_kind=2;}
  var _kz=_kind+seed*(_kind?0.9:0.0);
  if(_kind===1)window.__kindApt=(window.__kindApt||0)+1;else if(_kind===2)window.__kindShop=(window.__kindShop||0)+1;
  var rr=Math.min(1,base_[0]/255*tint+warm),rg=Math.min(1,base_[1]/255*tint),rb=Math.min(1,base_[2]/255*tint-warm);
  if(_kind===1){var t1=0.78+0.08*seed;rr=rr*(1-t1)+0.98*t1;rg=rg*(1-t1)+0.93*t1;rb=rb*(1-t1)+0.82*t1;}
  var roofK=seed<0.22?[1.0,0.86,0.80]:(seed<0.36?[0.86,0.93,0.90]:[1,1,1]);if(h>30)roofK=[0.95,0.97,1];
  f.forEach(function(t){t.forEach(function(k){pos.push(c[k].x,TP,c[k].y);norm.push(0,1,0);col.push(rr*roofK[0],rg*roofK[1],rb*roofK[2]);UV.push(0,TP,0);});});
  if(edgePos)for(i=0;i<c.length;i++){var q=c[i],r=c[(i+1)%c.length];edgePos.push(q.x,TP+0.3,q.y,r.x,TP+0.3,r.y);}
  var sg=A>=0?1:-1,run=0;
  for(i=0;i<c.length;i++){var a2=c[i],b2=c[(i+1)%c.length],dx=b2.x-a2.x,dz=b2.y-a2.y,L=Math.hypot(dx,dz)||1,nx=sg*dz/L,nz=-sg*dx/L,u0=run,u1=run+L;run=u1;
    pos.push(a2.x,BT,a2.y,b2.x,BT,b2.y,b2.x,TP,b2.y,a2.x,BT,a2.y,b2.x,TP,b2.y,a2.x,TP,a2.y);
    UV.push(u0,TP,_kz,u1,TP,_kz,u1,TP,_kz,u0,TP,_kz,u1,TP,_kz,u0,TP,_kz);
    for(var k=0;k<6;k++){norm.push(nx,0,nz);col.push(rr,rg,rb);}}
  var hs=Math.min(h,60);for(var mk in SHDS){if(!SHDS.hasOwnProperty(mk))continue;var S=SUN_MODES[mk],pts=[],a=SHDS[mk];c.forEach(function(v){pts.push([v.x,v.y],[v.x+S.x*hs,v.y+S.z*hs]);});var u=hull(pts);
    for(i=1;i<u.length-1;i++)a.push(u[0][0],Y(u[0][0],u[0][1])+0.03,u[0][1],u[i][0],Y(u[i][0],u[i][1])+0.03,u[i][1],u[i+1][0],Y(u[i+1][0],u[i+1][1])+0.03,u[i+1][1]);}
};
/* ── 1205_PM_29 옥상 설비(PC): 지붕 삼각형에서 면적·높이를 읽어 옥탑방·물탱크·실외기·헬리패드를
   1개 버퍼(1 draw call)로 만든다. 저사양 모드에서는 숨긴다. */
var RPP=[],RPC=[],RPN=0,RPMESH=null,RPCAP=320,RP_HELI=0;
function rpHash(a,b){var v=Math.sin(a*12.9898+b*78.233)*43758.5453;return v-Math.floor(v);}
function rpTri(ax,ay,az,bx,by,bz,cx,cy,cz,cr,cg,cb,cr2,cg2,cb2,cr3,cg3,cb3){
  RPP.push(ax,ay,az,bx,by,bz,cx,cy,cz);RPC.push(cr,cg,cb,cr2,cg2,cb2,cr3,cg3,cb3);}
function rpBox(x,y,z,sx,sy,sz,yaw,cr,cg,cb){
  var co=Math.cos(yaw),si=Math.sin(yaw),hx=sx*0.5,hz=sz*0.5,y1=y+sy;
  function R(px,pz){return [x+px*co-pz*si,z+px*si+pz*co];}
  var c0=R(-hx,-hz),c1=R(hx,-hz),c2=R(hx,hz),c3=R(-hx,hz);
  var t=.82,s=.62,b=0.5;
  rpTri(c0[0],y,c0[1],c1[0],y,c1[1],c2[0],y,c2[1],cr*b,cg*b,cb*b,cr*b,cg*b,cb*b,cr*b,cg*b,cb*b);
  rpTri(c0[0],y,c0[1],c2[0],y,c2[1],c3[0],y,c3[1],cr*b,cg*b,cb*b,cr*b,cg*b,cb*b,cr*b,cg*b,cb*b);
  rpTri(c0[0],y1,c0[1],c1[0],y1,c1[1],c2[0],y1,c2[1],cr*t,cg*t,cb*t,cr*t,cg*t,cb*t,cr*t,cg*t,cb*t);
  rpTri(c0[0],y1,c0[1],c2[0],y1,c2[1],c3[0],y1,c3[1],cr*t,cg*t,cb*t,cr*t,cg*t,cb*t,cr*t,cg*t,cb*t);
  var F=[[c0,c1],[c1,c2],[c2,c3],[c3,c0]],k;
  for(k=0;k<4;k++){var a=F[k][0],d=F[k][1];rpTri(a[0],y,a[1],d[0],y,d[1],d[0],y1,d[1],cr*s,cg*s,cb*s,cr*s,cg*s,cb*s,cr*s,cg*s,cb*s);
    rpTri(a[0],y,a[1],d[0],y1,d[1],a[0],y1,a[1],cr*s,cg*s,cb*s,cr*s,cg*s,cb*s,cr*s,cg*s,cb*s);}
}
function rpTank(x,y,z,r,hh){
  var N=8,k,top=[.86,.88,.90],side=[.66,.69,.72];
  for(k=0;k<N;k++){var a0=k/N*6.2831853,a1=(k+1)/N*6.2831853;
    var x0=x+Math.cos(a0)*r,z0=z+Math.sin(a0)*r,x1=x+Math.cos(a1)*r,z1=z+Math.sin(a1)*r;
    rpTri(x0,y,z0,x1,y,z1,x1,y+hh,z1,side[0],side[1],side[2],side[0],side[1],side[2],side[0],side[1],side[2]);
    rpTri(x0,y,z0,x1,y+hh,z1,x0,y+hh,z0,side[0],side[1],side[2],side[0],side[1],side[2],side[0],side[1],side[2]);
    rpTri(x,y+hh,z,x0,y+hh,z0,x1,y+hh,z1,top[0],top[1],top[2],top[0],top[1],top[2],top[0],top[1],top[2]);}
}
function rpHeli(x,y,z,r){
  var N=12,k,co=[.30,.33,.35];
  for(k=0;k<N;k++){var a0=k/N*6.2831853,a1=(k+1)/N*6.2831853;
    rpTri(x,y+0.1,z,x+Math.cos(a0)*r,y+0.1,z+Math.sin(a0)*r,x+Math.cos(a1)*r,y+0.1,z+Math.sin(a1)*r,co[0],co[1],co[2],co[0],co[1],co[2],co[0],co[1],co[2]);}
  rpBox(x-r*0.45,y+0.12,z,r*0.16,0.14,r*0.62,0,0.95,0.95,0.92);
  rpBox(x+r*0.45,y+0.12,z,r*0.16,0.14,r*0.62,0,0.95,0.95,0.92);
  rpBox(x,y+0.12,z,r*0.62,0.14,r*0.16,0,0.95,0.95,0.92);
}
function rpRoof(y,area,tri){
  if(!tri||area<140||y<7||RPN>=RPCAP)return;
  var ax=tri[0],az=tri[1],bx=tri[2],bz=tri[3],cx=tri[4],cz=tri[5];
  var h1=rpHash(ax+cx*0.37,az+bz*0.53),h2=rpHash(bx*0.71+az,bz*0.29+ax),h3=rpHash(cx*1.7+bz,cz*1.3-bx);
  /* 큰 옥상일수록 채택 확률이 높지만, 먼저 읽힌 타일에 몰리지 않도록 해시로 지역 전체에 고르게 뿌린다 */
  if(h1>Math.min(1.0,area/1500.0+0.05))return;
  if(area<300)return;
  function P(u,v){var w0=0.20+0.50*u,w1=0.15+0.45*v,w2=1-w0-w1;if(w2<0.08){var s=0.92/(w0+w1);w0*=s;w1*=s;w2=0.08;}
    return [ax*w0+bx*w1+cx*w2,az*w0+bz*w1+cz*w2];}
  if(y>=11){var p=P(h1,h2);rpBox(p[0],y,p[1],4.2,3.0,2.8,h1*6.28,0.78,0.77,0.73);RPN++;}
  if(area>=260&&RPN<RPCAP){var p2=P(h2,h3);
    if(h3<0.55){rpTank(p2[0],y,p2[1],1.05+0.4*h1,1.6+0.7*h2);}
    else{rpBox(p2[0],y,p2[1],2.4,1.0,1.8,h2*6.28,0.44,0.48,0.46);}
    RPN++;}
  if(area>=900&&RPN<RPCAP){var p3=P(h3,h1),an=h3*6.2831853;
    rpBox(p3[0],y,p3[1],3.6,0.9,1.6,an,0.42,0.46,0.44);RPN++;}
  if(area>=2600&&y>=18&&RP_HELI<2&&h2>0.5){var p4=P(0.5,0.5);rpHeli(p4[0],y,p4[1],Math.max(4.5,Math.min(9,Math.sqrt(area)*0.17)));RP_HELI++;RPN++;}
}
function rpBuild(pos,norm){
  var n=pos.length,i=0;
  while(i+8<n){
    if(!(norm[i+1]>0.9&&norm[i+4]>0.9&&norm[i+7]>0.9)){i+=9;continue;}
    var ky=pos[i+1],area=0,best=null,bestA=0,j=i;
    while(j+8<n&&norm[j+1]>0.9&&norm[j+4]>0.9&&norm[j+7]>0.9&&Math.abs(pos[j+1]-ky)<0.15){
      var ax=pos[j],az=pos[j+2],bx=pos[j+3],bz=pos[j+5],cx=pos[j+6],cz=pos[j+8];
      var cr=(bx-ax)*(cz-az)-(bz-az)*(cx-ax),a2=Math.abs(cr)*0.5;
      area+=a2;if(a2>bestA){bestA=a2;best=[ax,az,bx,bz,cx,cz];}
      j+=9;}
    rpRoof(ky,area,best);i=j;}
}
function rpFlush(){
  if(RPMESH){if(RPMESH.parent)RPMESH.parent.remove(RPMESH);RPMESH.geometry.dispose();RPMESH.material.dispose();RPMESH=null;}
  window.__roofProps=RPN;
  if(!RPP.length||typeof buildingGroup==='undefined'||!buildingGroup)return;
  var g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(RPP),3));
  g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(RPC),3));
  g.computeBoundingSphere();
  RPMESH=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
  RPMESH.frustumCulled=false;
  RPMESH.visible=!(window.LowPower&&window.LowPower.isLow());
  buildingGroup.add(RPMESH);
}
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
  rpBuild(pos,norm);rpFlush();
  var _rl=roofLayer();if(_rl)_rl.flush();else ROOF_PENDING=true;/* 배치가 다 붙은 뒤 궁·한옥 지붕 판정·생성 */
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
window.createLandmarkMarkers=function(){_mk();window.__pcLabelSprites=[];markerObjects.forEach(function(m){m.group.children.slice(0,3).forEach(function(ch,i){ch.scale.set(0.45,0.45,0.45);if(i<2)ch.position.y*=0.45;});
  var sp=m.group.children[3];if(sp){sp.position.y=42;sp.scale.set(96,24,1);if(sp.isSprite)window.__pcLabelSprites.push(sp);}});};
/* ── 1206_PM_59: 장소 정보창의 거리뷰·길찾기 외부 링크 ──
   장소 좌표(lng,lat)와 이름만으로 공식 웹 URL을 만든다. 사용자 위치·API 호출·응답 저장 없음.
   지역 HTML 258개를 건드리지 않고 이 공용 파일이 #block-detail 안에 링크 줄을 넣는다. */
function extHref(kind,lng,lat,name){
  var q=encodeURIComponent(name||'');
  if(kind==='rv')return 'https://map.kakao.com/link/roadview/'+lat+','+lng;
  if(kind==='kd')return 'https://map.kakao.com/link/to/'+q+','+lat+','+lng;
  return 'https://map.naver.com/p/directions/-/'+lng+','+lat+','+q+'/-/transit';
}
var EXT_LINKS=null;
function extLinks(){
  if(EXT_LINKS&&EXT_LINKS.isConnected)return EXT_LINKS;
  var box=document.createElement('div');box.id='place-links';
  box.style.cssText='display:none;gap:6px;flex-wrap:wrap;margin-top:8px';
  [['rv','카카오 거리뷰'],['kd','카카오 길찾기'],['nd','네이버 길찾기']].forEach(function(s){
    var a=document.createElement('a');a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('data-k',s[0]);
    a.textContent=s[1];a.setAttribute('aria-label',s[1]+' 새 창으로 열기');
    a.style.cssText='display:inline-flex;align-items:center;gap:3px;min-height:32px;padding:0 12px;border:1px solid #7dd3fc;border-radius:16px;background:#f0f9ff;color:#0369a1;font-weight:700;font-size:12px;text-decoration:none;white-space:nowrap;font-family:inherit';
    box.appendChild(a);});
  EXT_LINKS=box;return box;
}
function setExtLinks(name,lng,lat){
  if(!isFinite(lng)||!isFinite(lat))return null;
  var box=extLinks(),kids=box.children,kinds=['rv','kd','nd'];
  for(var i=0;i<kids.length;i++)kids[i].href=extHref(kinds[i],lng,lat,name);
  box.style.display='flex';
  return box;
}
/* 1205_PM_38 PC 이름표 회피 연결: 명소 이름표([명소] 스프라이트)의 화면 사각형을 매 프레임 window.__lblRects로 노출한다.
   모바일(mobile/app.html declutter)과 같은 형식 {x,y,w,h}(화면 px, 중심 기준)이라 transit.js 의 avoid 가 그대로 쓴다.
   255개 지역 HTML은 건드리지 않고, 페이지가 만든 이름표 스프라이트를 이 파일에서만 추적한다. */
(function(){
  var V=new THREE.Vector3(),C=new THREE.Vector3();
  function rects(){
    var arr=window.__pcLabelSprites;if(!arr||!arr.length)return [];
    if(typeof camera==='undefined'||!camera)return [];
    var el=(typeof renderer!=='undefined'&&renderer&&renderer.domElement)||null;
    var W=el?el.clientWidth:window.innerWidth,H=el?el.clientHeight:window.innerHeight;
    if(!W||!H)return [];
    camera.updateMatrixWorld();camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    var f=H/(2*Math.tan((camera.fov||45)*Math.PI/360)),out=[];
    for(var i=0;i<arr.length;i++){var sp=arr[i];
      if(!sp||!sp.visible||!sp.parent||!sp.parent.visible)continue;   /* 화면에서 정리된(숨은) 이름표는 제외 */
      sp.getWorldPosition(V);C.copy(V).applyMatrix4(camera.matrixWorldInverse);
      var d=-C.z;if(d<=0.1)continue;
      var w=sp.scale.x*f/d,h=sp.scale.y*f/d;
      V.project(camera);if(V.z>1)continue;
      out.push({x:(V.x*.5+.5)*W,y:(-V.y*.5+.5)*H,w:w,h:h});
    }
    return out;
  }
  function tick(){try{window.__lblRects=rects();}catch(e){window.__lblRects_err=String(e&&e.message||e);}requestAnimationFrame(tick);}
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(tick);
})();

/* ── PC 아이템: 낮·노을·밤 · 드론 투어 · 장소 공유 · 전국 통합 검색 ── */
var MODES={day:{ic:'☀️ 낮',sky:0xdcebf6,fog:0xdfe9ee,tone:[1,1,1],night:0},dusk:{ic:'🌇 노을',sky:0xf6c9a8,fog:0xeec6ae,tone:[1.0,0.84,0.74],night:0.35},night:{ic:'🌙 밤',sky:0x111a30,fog:0x18223a,tone:[0.30,0.36,0.52],night:1}};
var mode=(function(){try{var t=new URLSearchParams(location.search).get('t');if(t&&MODES[t])return t;}catch(e){}return 'day';})(),U={uTone:{value:new THREE.Vector3(1,1,1)},uNight:{value:0}},MATS=[];
BLD_FS=BLD_FS.replace('uniform vec3 fogC;','uniform vec3 fogC;uniform vec3 sunL;uniform vec3 uTone;uniform float uNight;')
 .replace(' c=mix(c,fogC,',' c*=uTone;if(vN.y<0.5&&uNight>0.0){vec2 wc=floor(vec2(vI.x/3.4,vY/3.2));float hs=fract(sin(dot(wc,vec2(12.9898,78.233)))*43758.5453);float hb=fract(hs*57.0+0.37);float lw=band(fract(vY/3.2),0.30,0.80)*band(fract(vI.x/3.4),0.20,0.80)*step(1.0,vY)*step(vY,vI.y-1.2);float farw=smoothstep(0.30,0.75,fwidth(vY/3.2));vec3 lc=mix(vec3(1.0,0.70,0.32),vec3(1.0,0.94,0.80),hb);c+=lc*uNight*mix(lw*step(0.45,hs)*(0.45+0.85*hb),0.055,farw);} c=mix(c,fogC,');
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
  scene.traverse(function(o){var m=o.material;if(!m||o.isSprite||m.isShaderMaterial||!m.color||m.userData.noTint||!(m.isMeshBasicMaterial||m.isLineBasicMaterial))return;if(!m.userData.base)m.userData.base=m.color.clone();
    m.color.copy(m.userData.base);m.color.r*=M.tone[0];m.color.g*=M.tone[1];m.color.b*=M.tone[2];});
  U.uTone.value.set(M.tone[0],M.tone[1],M.tone[2]);U.uNight.value=M.night;MATS.forEach(function(m){m.uniforms.fogC.value=rawColor(M.fog);});
  if(window.SKY)SKY.set(scene,mode);/* 하늘 그라데이션·태양·별 */
  window.__setSunShadow(mode);/* 1205_PM_17: 시간대에 맞춰 건물 그림자 방향·길이 전환 */
  try{if(window.NightLights)NightLights.setMode(mode,M.night);}catch(e){}}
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
  /* ── 1205_PM_40 보관함(즐겨찾기·최근 본 곳, 기기 저장) + 공유 시점(각도·거리) ── */
  var HM_FAV='hm_fav_v1',HM_REC='hm_recent_v1',HM_MAX=20;
  var HERE=(location.pathname.match(/\/b\/(\d{5})\//)||[])[1]||'';
  var HMSHOWN=(function(){var el=document.querySelector('.brand-title span')||document.querySelector('.brand-title'),t=(el&&el.textContent)||'';return t.replace(/[^\uAC00-\uD7A3A-Za-z0-9·\s]/g,'').replace(/\s*3D\s*지도.*/,'').replace(/\s+/g,' ').trim()||HERE;})();
  function hmGet(k){var a;try{a=JSON.parse(localStorage.getItem(k)||'[]');}catch(e){a=[];}return Array.isArray(a)?a:[];}
  function hmSet(k,a){try{localStorage.setItem(k,JSON.stringify(a));return true;}catch(e){return false;}}
  function hmEsc(t){return String(t==null?'':t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function hmRec(b){return {r:HERE,rn:HMSHOWN,no:String(b.no),name:b.name,cat:b.cat||'',addr:b.addr||'',c:(b.coords&&b.coords.length===2)?[b.coords[0],b.coords[1]]:null,ts:Date.now()};}
  function hmSame(x,b){return x&&String(x.no)===String(b.no)&&String(x.r)===String(HERE);}
  function hmIsFav(b){return hmGet(HM_FAV).some(function(x){return hmSame(x,b);});}
  function hmAgo(ts){var d=Math.max(0,Date.now()-(ts||0));if(d<6e4)return '방금';if(d<36e5)return Math.floor(d/6e4)+'분 전';if(d<864e5)return Math.floor(d/36e5)+'시간 전';return Math.floor(d/864e5)+'일 전';}
  function hmPushRec(b){if(!b)return;var a=hmGet(HM_REC).filter(function(x){return !hmSame(x,b);});a.unshift(hmRec(b));hmSet(HM_REC,a.slice(0,HM_MAX));hmRenderSaved();}
  function hmViewQS(){var lk=(currentLook&&currentLook.clone)?currentLook.clone():new THREE.Vector3(0,30,0),v=camera.position.clone().sub(lk),d=v.length()||1;
    var a=Math.atan2(v.x,v.z),e=Math.asin(Math.max(-1,Math.min(1,v.y/d)));
    return 'vx='+lk.x.toFixed(1)+'&vy='+lk.y.toFixed(1)+'&vz='+lk.z.toFixed(1)+'&va='+a.toFixed(4)+'&ve='+e.toFixed(4)+'&vd='+Math.round(d)+'&vr='+(scene.rotation.y||0).toFixed(4);}
  var current=null,_f=window.flyToBlock;
  var hmViewLock=false;
  window.flyToBlock=function(b){hmViewLock=false;current=b;_f(b);hmPushRec(b);hmSyncFav(b);if(detail&&b&&b.coords)setExtLinks(b.name,b.coords[0],b.coords[1]);try{var u=new URL(location.href);u.searchParams.set('p',b.no);history.replaceState(null,'',u);}catch(e){}};
  var favB=null,s=null;
  if(detail){
    var placeRow=extLinks();detail.appendChild(placeRow);
    var hmRow=document.createElement('div');hmRow.id='hmBtnRow';hmRow.style.cssText='display:flex;gap:6px;margin-top:8px';
    favB=document.createElement('button');favB.type='button';favB.id='btnFav';
    favB.style.cssText='flex:0 0 auto;min-height:36px;min-width:40px;border:1px solid #fcd34d;border-radius:18px;background:#fffbeb;color:#b45309;font-size:17px;font-weight:800;cursor:pointer;padding:0 10px';
    favB.title='즐겨찾기에 저장';favB.setAttribute('aria-label','즐겨찾기에 저장');
    favB.onclick=function(){if(!current)return;var on=!hmIsFav(current),a=hmGet(HM_FAV).filter(function(x){return !hmSame(x,current);});if(on)a.unshift(hmRec(current));hmSet(HM_FAV,a);hmSyncFav(current);hmRenderSaved();};
    hmRow.appendChild(favB);
    s=document.createElement('button');s.type='button';s.id='btnShare';s.textContent='🔗 이 시점 링크 복사';
    s.style.cssText='flex:1;min-height:36px;border:1px solid #7dd3fc;border-radius:18px;background:#f0f9ff;color:#0369a1;font-weight:700;cursor:pointer;padding:0 10px;white-space:nowrap;font-size:12.5px';
    s.title='지금 보는 시점(각도·거리)까지 담아 복사';
    s.onclick=function(){if(!current)return;var u=location.origin+location.pathname+'?p='+encodeURIComponent(current.no)+'&'+hmViewQS();window.__shareUrl=u;
      s.textContent='✔ 시점 링크를 복사했어요 (각도·거리 포함)';setTimeout(function(){s.textContent='🔗 이 시점 링크 복사';},4000);
      if(navigator.clipboard)navigator.clipboard.writeText(u).catch(function(){prompt('아래 링크를 복사하세요',u);});else prompt('아래 링크를 복사하세요',u);};
    hmRow.appendChild(s);detail.appendChild(hmRow);
  }
  function hmSyncFav(b){if(!favB)return;var on=!!b&&hmIsFav(b);favB.style.display=b?'inline-block':'none';favB.textContent=on?'★':'☆';favB.title=on?'즐겨찾기에서 빼기':'즐겨찾기에 저장';favB.setAttribute('aria-pressed',on?'true':'false');favB.setAttribute('aria-label',on?'즐겨찾기에서 빼기':'즐겨찾기에 저장');}
  function hmOpen(x){if(String(x.r)===HERE){var b=BLOCKS.filter(function(z){return String(z.no)===String(x.no);})[0];if(b)window.flyToBlock(b);return;}
    location.href=location.pathname.replace(/\/b\/\d{5}\/.*$/,'/b/'+x.r+'/')+'?p='+encodeURIComponent(x.no);}
  function hmRenderSaved(){
    var body=document.getElementById('hmSavedBody');if(!body)return;
    var favs=hmGet(HM_FAV),recs=hmGet(HM_REC),n=document.getElementById('hmSavedN');
    if(n)n.textContent=favs.length+' · '+recs.length;
    var h='<div class="hm-hd2">★ 즐겨찾기 '+favs.length+'</div>';
    h+=favs.length?favs.map(function(x,i){return '<div class="hm-it" role="button" tabindex="0" data-k="f" data-i="'+i+'"><b>'+hmEsc(x.name)+'</b><span>'+hmEsc(x.rn||x.r)+(x.cat?' · '+hmEsc(x.cat):'')+'</span><button type="button" data-x="'+i+'" aria-label="즐겨찾기에서 빼기">★</button></div>';}).join(''):'<div class="hm-empty">저장한 장소가 없어요. 장소를 열고 ☆를 눌러 보세요.</div>';
    h+='<div class="hm-hd2">최근 본 곳 '+recs.length+(recs.length?'<button type="button" id="hmRecClear" style="margin-left:auto;border:1px solid rgba(15,23,42,.12);background:#fff;border-radius:8px;font-size:10.5px;color:#64748b;padding:4px 8px;cursor:pointer">전체 지우기</button>':'')+'</div>';
    h+=recs.length?recs.map(function(x,i){return '<div class="hm-it" role="button" tabindex="0" data-k="r" data-i="'+i+'"><b>'+hmEsc(x.name)+'</b><span>'+hmEsc(x.rn||x.r)+(x.cat?' · '+hmEsc(x.cat):'')+' · '+hmAgo(x.ts)+'</span></div>';}).join(''):'<div class="hm-empty">최근 본 장소가 여기에 쌓여요.</div>';
    body.innerHTML=h;
    Array.prototype.forEach.call(body.querySelectorAll('.hm-it'),function(el){var go=function(){var k=el.getAttribute('data-k'),i=+el.getAttribute('data-i'),x=(k==='f'?favs:recs)[i];if(x)hmOpen(x);};el.onclick=go;el.onkeydown=function(ev){if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();go();}};});
    Array.prototype.forEach.call(body.querySelectorAll('button[data-x]'),function(b){b.onclick=function(ev){ev.stopPropagation();var x=favs[+b.getAttribute('data-x')];if(!x)return;hmSet(HM_FAV,hmGet(HM_FAV).filter(function(y){return !(String(y.r)===String(x.r)&&String(y.no)===String(x.no));}));hmRenderSaved();if(current)hmSyncFav(current);};});
    var cl=document.getElementById('hmRecClear');if(cl)cl.onclick=function(ev){ev.stopPropagation();hmSet(HM_REC,[]);hmRenderSaved();};
  }
  var sbx=document.getElementById('sidebar');
  if(sbx){
    var hmBox=document.createElement('div');hmBox.id='hm-saved';
    hmBox.innerHTML='<div id="hmSavedHead" role="button" tabindex="0" aria-expanded="true"><b>★ 보관함</b><span id="hmSavedN"></span><i>기기 저장</i></div><div id="hmSavedBody"></div>';
    var hmBl=document.getElementById('blockList');if(hmBl)sbx.insertBefore(hmBox,hmBl);else sbx.appendChild(hmBox);
    var hmSt=document.createElement('style');hmSt.textContent='#hm-saved{border-bottom:1px solid rgba(15,23,42,.1);padding:6px 10px 8px;max-height:36vh;overflow:auto;flex-shrink:0}#hmSavedHead{display:flex;align-items:center;gap:8px;cursor:pointer;padding:4px 0;font-size:12.5px;color:#334155;min-height:32px}#hmSavedHead b{font-size:12.5px}#hmSavedHead i{margin-left:auto;font-style:normal;font-size:10.5px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}#hmSavedN{color:#64748b;font-weight:700;font-size:11px}.hm-hd2{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:800;color:#475569;margin:8px 0 4px}.hm-it{display:flex;align-items:center;gap:8px;padding:7px 8px;border:1px solid rgba(15,23,42,.08);border-radius:9px;background:#fff;margin-bottom:5px;cursor:pointer;font-size:12px}.hm-it:hover{background:#f0f9ff}.hm-it b{font-weight:700;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:130px}.hm-it span{color:#94a3b8;font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hm-it button{margin-left:auto;border:0;background:none;color:#f59e0b;font-size:14px;cursor:pointer;min-height:28px}.hm-empty{font-size:11px;color:#94a3b8;margin:2px 0 6px}';document.head.appendChild(hmSt);
    document.getElementById('hmSavedHead').onclick=function(){var b=document.getElementById('hmSavedBody'),o=this.getAttribute('aria-expanded')==='true';b.style.display=o?'none':'block';this.setAttribute('aria-expanded',o?'false':'true');};
    hmRenderSaved();
  }
  var Q=new URLSearchParams(location.search),p=Q.get('p');
  function hn(k){var v=parseFloat(Q.get(k));return isFinite(v)?v:null;}
  var hmTouched=false;
  document.addEventListener('pointerdown',function(e){if(e.target&&e.target.tagName==='CANVAS')hmTouched=true;},true);
  function hmApplyView(){
    var vx=hn('vx'),vy=hn('vy'),vz=hn('vz'),va=hn('va'),ve=hn('ve'),vd=hn('vd'),vr=hn('vr');
    if(vx===null||vy===null||vz===null||va===null||ve===null||vd===null)return false;
    var lk=new THREE.Vector3(vx,vy,vz),d=Math.max(60,Math.min(8000,vd)),cp=Math.cos(ve);
    var cam=new THREE.Vector3(vx+d*Math.sin(va)*cp,vy+d*Math.sin(ve),vz+d*Math.cos(va)*cp);
    hmViewLock=true;
    var n=0,iv=setInterval(function(){if(hmTouched||!hmViewLock||n++>24){clearInterval(iv);return;}camera.position.copy(cam);currentLook.copy(lk);camera.lookAt(lk);if(vr!==null)scene.rotation.y=vr;targetCam=null;targetLook=null;},250);
    window.__hmView={x:vx,y:vy,z:vz,a:va,e:ve,d:d,vr:vr};
    return true;
  }
  if(p)setTimeout(function(){var b=BLOCKS.filter(function(x){return String(x.no)===p;})[0];if(b)window.flyToBlock(b);hmApplyView();},1500);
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
/* 1205_PM_43 자동비행 투어: 공용 모듈(vendor/autotour.js)을 한 번만 받아 쓴다.
   모듈이 페이지의 BLOCKS 명소·toXZ 좌표 변환·camera·renderer 를 직접 읽어 스스로 붙는다(256개 페이지 수정 없음). */
(function(){
  if(window.AutoTour)return;
  var base=(SELF||'').replace(/k3d_style\.js.*$/,'');
  var s=document.createElement('script');s.src=base+'autotour.js?v=1';s.onerror=function(){};
  document.head.appendChild(s);
})();
/* 1205_PM_45: 고도 격자가 준비된 뒤 건물·이름표를 만들고, 먼 곳으로 날아갈 때 시선 높이도 지형에 맞춘다 */
(function(){
  var _lt=window.loadTiles;
  if(typeof _lt==='function')window.loadTiles=function(){var a=arguments,self=this;return T3load().then(function(){return _lt.apply(self,a);});};
  var _cm=window.createLandmarkMarkers;
  if(typeof _cm==='function')window.createLandmarkMarkers=function(){var a=arguments,self=this,r=_cm.apply(self,a);
    T3load().then(function(){try{markerObjects.forEach(function(m){m.group.position.y=Y(m.group.position.x,m.group.position.z);});}catch(e){}});return r;};
  var _fly=window.flyToBlock;
  if(typeof _fly==='function')window.flyToBlock=function(b){_fly.apply(this,arguments);try{if(!b||!b.coords)return;var p=toXZ(b.coords[0],b.coords[1]),th=Y(p[0],p[1]);if(targetLook)targetLook.y+=th;if(targetCam)targetCam.y+=th;}catch(e){}};
})();
/* ── 1205_PM_49: PC 일반 건물 클릭 → 건물 정보 카드 ──
   명소 마커·이름표(화면 32px 안)가 우선이고, 그 밖의 건물을 클릭하면 누른 자리에 높이·층수 카드를 띄운다.
   드래그(회전·이동)는 무시하고 빈 땅·도로를 클릭하면 이전 카드를 닫는다. */
(function(){
  var base=(SELF||'').replace(/k3d_style\.js.*$/,'');
  var downX=0,downY=0,moved=0,armed=false,nearDown=false;
  function markerNear(x,y){
    try{
      if(typeof markerObjects==='undefined'||!markerObjects||!markerObjects.length)return false;
      if(typeof camera==='undefined'||!camera)return false;
      var v=new THREE.Vector3(),dmin=1e9;
      markerObjects.forEach(function(m){
        if(!m.group||!m.group.visible)return;
        [50,75].forEach(function(hh){
          v.set(0,hh,0);m.group.localToWorld(v);v.project(camera);if(v.z>1)return;
          var d=Math.hypot((v.x*0.5+0.5)*innerWidth-x,(-v.y*0.5+0.5)*innerHeight-y);
          if(d<dmin)dmin=d;
        });
      });
      return dmin<32;
    }catch(e){return false;}
  }
  function boot(){
    if(!window.K3DBLD)return;
    window.addEventListener('pointerdown',function(e){
      if(e.target&&e.target.tagName==='CANVAS'){downX=e.clientX;downY=e.clientY;moved=0;armed=true;
        nearDown=markerNear(e.clientX,e.clientY);/* 명소가 우선: 누를 때의 마커 위치로 판정(명소 이동으로 화면이 돌아간 뒤에도 정확) */}
    },true);
    window.addEventListener('pointermove',function(e){
      if(!armed)return;moved+=Math.abs(e.clientX-downX)+Math.abs(e.clientY-downY);
    },true);
    window.addEventListener('pointerup',function(e){
      if(!armed)return;armed=false;
      if(!e.target||e.target.tagName!=='CANVAS')return;
      if(moved>6||Math.hypot(e.clientX-downX,e.clientY-downY)>6)return;
      if(typeof camera==='undefined'||!camera)return;
      if(nearDown){window.K3DBLD.hide();return;}
      var roots=[];if(typeof buildingGroup!=='undefined'&&buildingGroup)roots=[buildingGroup];
      var hit=window.K3DBLD.pick(camera,e.clientX,e.clientY,roots);
      if(!hit){window.K3DBLD.hide();return;}
      window.K3DBLD.show(window.K3DBLD.describe(hit.height),{x:e.clientX,y:e.clientY});
    },true);
  }
  if(window.K3DBLD)boot();
  else{var s=document.createElement('script');s.src=base+'bldpick.js?v=1';s.onload=boot;s.onerror=function(){};document.head.appendChild(s);}
/* 1205_PM_33 걷기(지상 시점) 모드: 공용 모듈(vendor/walk_mode.js) 로드.
   건물 footprint 충돌·1인칭 시점·걷기/조감도 전환은 모듈이 스스로 화면·렌더 훅을 잡는다. */
(function(){
  if(window.WalkMode) return;
  var base=(SELF||'').replace(/k3d_style\.js.*$/,'');
  var s=document.createElement('script');s.src=base+'walk_mode.js?v=1';s.onerror=function(){};
  (document.head||document.documentElement).appendChild(s);
})();
})();
})();
