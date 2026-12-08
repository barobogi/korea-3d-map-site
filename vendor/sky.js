/* 하늘·태양(1205_PM_16): 낮·노을·밤에 맞춘 그라데이션 하늘 + 태양(달) + 별.
   씬에 돔 1개(+밤의 별 Points)를 더하고, ShaderMaterial 유니폼만 바꿔 시간대를 연동한다.
   - 돔·별은 카메라의 자식 → 카메라가 어디로 가든 늘 같은 방향의 하늘이 보인다(프레임마다 하는 일 없음).
   - 색은 기존 셰이더(rawColor)와 같은 방식으로 sRGB 값을 그대로 쓴다(건물 안개색과 이음매 없이 맞춤).
   - 프레임 비용을 아끼려 프래그먼트에서 exp·pow 같은 초월함수를 쓰지 않는다(곱·smoothstep·mix만).
   - depthTest:false + renderOrder -1000/-999 → 가장 먼저 그리고, 그 위에 지도가 그려진다. 깊이 기록 없음. */
(function(){
if(typeof THREE==='undefined')return;
var VERT='varying vec3 vDir;void main(){vec4 wp=modelMatrix*vec4(position,1.0);vDir=wp.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*wp;}';
var FRAG=[
 'precision highp float;',
 'varying vec3 vDir;',
 'uniform vec3 uZen;uniform vec3 uMid;uniform vec3 uHor;',
 'uniform vec3 uSunC;uniform vec3 uRim;uniform vec3 uSunD;uniform float uSunCos;uniform float uSunSoft;uniform float uSunI;uniform float uGlow;',
 'uniform vec3 uWarm;uniform vec2 uSunH;uniform float uBand;uniform float uBandFall;',
 'vec3 skyCol(vec3 d){',
 ' float y=max(d.y,0.0);',
 ' vec3 c=mix(uHor,uMid,smoothstep(0.0,0.10,y));',
 ' c=mix(c,uZen,smoothstep(0.06,0.40,y));',
 ' if(uBand>0.0){',
 '  float az=max(dot(vec2(d.x,d.z),uSunH),0.0);az*=az;',
 '  float hb=max(0.0,1.0-y*uBandFall);hb=hb*hb*hb;',
 '  c=mix(c,uWarm,min(uBand*az*hb,0.85));',
 ' }',
 ' float sd=dot(d,uSunD);',
 ' float e=max(fwidth(sd),2e-5);',
 ' float t=smoothstep(uSunCos-e*2.0,uSunCos+uSunSoft,sd);',
 ' float halo=smoothstep(0.9990,1.0,sd)*0.55+smoothstep(0.984,1.0,sd)*0.12;',
 ' c+=mix(uRim,uSunC,t)*(t*uSunI)+uSunC*(halo*uGlow);',
 ' return min(c,vec3(1.0));',
 '}',
 'void main(){gl_FragColor=vec4(skyCol(normalize(vDir)),1.0);}'].join('\n');

function raw(h){return new THREE.Vector3(((h>>16)&255)/255,((h>>8)&255)/255,(h&255)/255);}
function dir(az,el){/* az: 남서 방향(x,z), el: 고도(도) */
  var m=Math.cos(el*Math.PI/180),v=new THREE.Vector3(az[0],0,az[1]).normalize().multiplyScalar(m);
  v.y=Math.sin(el*Math.PI/180);return v.normalize();}
var SZA=[-0.607,0.795];/* 태양 방위(남서) 기본값 — 1205_PM_17 그림자 모드가 들어오면 그 반대쪽으로 옮겨 준다 */
var AZ=SZA.slice(),lastMode='day';/* 현재 태양 방위·마지막 시간대(방위만 바꿔 다시 적용할 때 사용) */
var PRESETS={
  day:{zen:0x2a63a8,mid:0x74a8d4,hor:0xdfe9ee,warm:0xfff3dc,band:0.0,bandFall:2.5,
    sun:0xfffdf2,rim:0xffd39a,el:13,size:1.2,soft:0.0009,I:1.9,glow:0.30,stars:0},
  dusk:{zen:0x223a66,mid:0xb4735f,hor:0xf3c9a1,warm:0xff9a4d,band:0.62,bandFall:1.6,
    sun:0xffeecf,rim:0xff9440,el:2.6,size:1.9,soft:0.0012,I:1.7,glow:1.00,stars:0},
  night:{zen:0x04070e,mid:0x0c1526,hor:0x1b2540,warm:0x2e4068,band:0.45,bandFall:1.5,
    sun:0xf2f6ff,rim:0xdce6ff,el:14,size:1.3,soft:0.0010,I:1.4,glow:0.35,stars:1}
};
var R=8000,mesh=null,stars=null,sceneRef=null,hostRef=null,uni=null;

function lcg(seed){var s=seed>>>0;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function starTex(){/* 둥글고 부드러운 점 텍스처 */
  var c=document.createElement('canvas');c.width=c.height=32;
  var g=c.getContext('2d'),rg=g.createRadialGradient(16,16,0,16,16,16);
  rg.addColorStop(0,'rgba(255,255,255,1)');rg.addColorStop(0.35,'rgba(255,255,255,0.85)');
  rg.addColorStop(0.75,'rgba(255,255,255,0.18)');rg.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=rg;g.fillRect(0,0,32,32);
  var t=new THREE.CanvasTexture(c);t.needsUpdate=true;return t;
}
function starObject(){
  var N=4500,pos=new Float32Array(N*3),col=new Float32Array(N*3),rnd=lcg(120516),i;
  for(i=0;i<N;i++){
    var y=rnd()*0.999+0.004,x2=Math.sqrt(Math.max(0,1-y*y)),ph=rnd()*Math.PI*2,b=0.5+rnd()*0.5,t=rnd();
    pos[i*3]=Math.cos(ph)*x2*R;pos[i*3+1]=y*R;pos[i*3+2]=Math.sin(ph)*x2*R;
    col[i*3]=b*(t<0.12?1.0:0.88);col[i*3+1]=b*0.93;col[i*3+2]=b;
  }
  var g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.BufferAttribute(col,3));
  var m=new THREE.PointsMaterial({size:Math.min(4.5,2.0*(window.devicePixelRatio||1)),sizeAttenuation:false,
    map:starTex(),alphaTest:0.22,
    vertexColors:true,depthTest:false,depthWrite:false,fog:false,transparent:false});
  var p=new THREE.Points(g,m);p.name='skyStars';p.frustumCulled=false;p.renderOrder=-999;p.visible=false;
  return p;
}
function build(scene,camera){
  var g=new THREE.SphereGeometry(R,32,16,0,Math.PI*2,0,Math.PI*0.52);
  var m=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,
    uniforms:{uZen:{value:raw(0x2a63a8)},uMid:{value:raw(0x74a8d4)},uHor:{value:raw(0xdfe9ee)},
      uSunC:{value:raw(0xfffdf2)},uRim:{value:raw(0xffd39a)},uSunD:{value:dir(SZA,13)},uSunCos:{value:0.9997},
      uSunSoft:{value:0.0009},uSunI:{value:1.9},uGlow:{value:0.30},
      uWarm:{value:raw(0xfff3dc)},uSunH:{value:new THREE.Vector2(-0.607,0.795).normalize()},uBand:{value:0},uBandFall:{value:2.5}},
    side:THREE.BackSide,depthWrite:false,depthTest:false,fog:false,extensions:{derivatives:true}});
  mesh=new THREE.Mesh(g,m);
  mesh.name='skyDome';mesh.frustumCulled=false;mesh.renderOrder=-1000;
  stars=starObject();
  if(camera&&scene){if(!camera.parent)scene.add(camera);camera.add(mesh);camera.add(stars);hostRef=camera;}
  else {scene.add(mesh);scene.add(stars);hostRef=scene;}
  sceneRef=scene;uni=m.uniforms;
  return mesh;
}
function apply(mode){
  var P=PRESETS[mode]||PRESETS.day,u=uni;if(!u)return;
  lastMode=mode||'day';
  u.uZen.value.copy(raw(P.zen));u.uMid.value.copy(raw(P.mid));u.uHor.value.copy(raw(P.hor));
  u.uWarm.value.copy(raw(P.warm));u.uBand.value=P.band;u.uBandFall.value=P.bandFall;
  u.uSunC.value.copy(raw(P.sun));u.uRim.value.copy(raw(P.rim));u.uSunD.value.copy(dir(AZ,P.el));
  u.uSunH.value.set(u.uSunD.value.x,u.uSunD.value.z).normalize();
  u.uSunCos.value=Math.cos(P.size*Math.PI/180);u.uSunSoft.value=P.soft;u.uSunI.value=P.I;u.uGlow.value=P.glow;
  if(stars){stars.userData.want=!!P.stars;stars.visible=!!P.stars&&(!mesh||mesh.visible);}
}
/* 1205_PM_17: 태양·달의 수평 방위를 바꿔 건물 그림자 방향과 맞춘다. az=[x,z] 또는 null(기본 남서) */
function setAzimuth(az){
  AZ=(az&&az.length===2)?[az[0],az[1]]:SZA.slice();
  var u=uni;if(!u)return;
  var P=PRESETS[lastMode]||PRESETS.day,d=dir(AZ,P.el);
  u.uSunD.value.copy(d);u.uSunH.value.set(d.x,d.z).normalize();
}
window.SKY={
  set:function(scene,mode,camera){
    if(!scene)return null;
    camera=camera||window.camera;
    var host=(camera&&scene)?camera:scene;
    if(!mesh||mesh.parent!==host||sceneRef!==scene||(host!==scene&&host.parent!==scene)){
      if(mesh&&mesh.parent)mesh.parent.remove(mesh);
      if(stars&&stars.parent)stars.parent.remove(stars);
      build(scene,camera);}
    apply(mode||'day');return mesh;
  },
  isAttached:function(scene){return !!(mesh&&hostRef&&(hostRef===scene?mesh.parent===scene:hostRef.parent===scene));},
  setVisible:function(v){/* 흐림·비·눈 등 날씨 화면에서는 기존 배경을 그대로 보이도록 잠시 감춘다 */
    if(mesh)mesh.visible=!!v;
    if(stars)stars.visible=!!v&&!!stars.userData.want;
  },
  preset:function(mode){return PRESETS[mode]||null;},
  setSunAzimuth:function(az){setAzimuth(az);},/* 1205_PM_17: 그림자 모드에 맞춘 태양 방위 */
  version:'1205pm16'
};
})();
/* 1205_PM_31: 교통 CCTV 레이어(vendor/cctv.js)를 한 번만 붙인다.
   중계 주소(window.K3D_CCTV.proxy)가 없으면 cctv.js 는 화면에 아무것도 만들지 않으므로 기존 페이지는 그대로다. */
(function(){
  if(window.__cctvLoader)return;window.__cctvLoader=1;
  var s=(document.currentScript&&document.currentScript.src)||'';
  var base=s.replace(/sky\.js.*$/,'');
  function add(){
    if(document.getElementById('k3d-cctv-script'))return;
    var e=document.createElement('script');e.id='k3d-cctv-script';e.src=base+'cctv.js?v=2';e.async=true;e.onerror=function(){};
    (document.head||document.documentElement).appendChild(e);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add();
})();
