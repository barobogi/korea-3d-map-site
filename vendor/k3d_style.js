/* PC(H) 지역 페이지 공용 표현: 바닥(도로·물·녹지) + 건물 면 명암·층·창·그림자. 페이지의 같은 이름 함수를 덮어쓴다. */
(function(){
if(typeof THREE==='undefined'||typeof addPolygonToBuffer!=='function') return;
var SUN_X=0.55,SUN_Z=-0.42;
var BLD_VS='attribute vec3 color;attribute vec3 info;varying vec3 vC;varying vec3 vN;varying vec3 vI;varying float vY;varying float vD;void main(){vC=color;vN=normal;vI=info;vY=position.y;vec4 m=modelViewMatrix*vec4(position,1.0);vD=-m.z;gl_Position=projectionMatrix*m;}';
var BLD_FS=['precision highp float;varying vec3 vC;varying vec3 vN;varying vec3 vI;varying float vY;varying float vD;uniform vec3 fogC;',
 'float band(float x,float a,float b){float w=fwidth(x)+0.0001;return smoothstep(a-w,a+w,x)-smoothstep(b-w,b+w,x);}',
 'void main(){vec3 c=vC;',
 ' if(vN.y>0.5){c*=1.04;}else{',
 '  vec3 L=normalize(vec3(-0.55,0.0,0.72));float d=max(0.0,dot(normalize(vN),L));c*=0.70+0.30*d;c.b*=1.0+0.05*(1.0-d);',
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
function bldMaterial(){return new THREE.ShaderMaterial({vertexShader:BLD_VS,fragmentShader:BLD_FS,uniforms:{fogC:{value:rawColor(0xdfe9ee)}},side:THREE.DoubleSide,extensions:{derivatives:true}});}
function rawColor(h){var c=new THREE.Color();c.r=((h>>16)&255)/255;c.g=((h>>8)&255)/255;c.b=(h&255)/255;return c;}
function hull(p){p=p.slice().sort(function(a,b){return a[0]-b[0]||a[1]-b[1];});function cr(o,a,b){return (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);}
  var lo=[],up=[],i;for(i=0;i<p.length;i++){while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],p[i])<=0)lo.pop();lo.push(p[i]);}
  for(i=p.length-1;i>=0;i--){while(up.length>1&&cr(up[up.length-2],up[up.length-1],p[i])<=0)up.pop();up.push(p[i]);}lo.pop();up.pop();return lo.concat(up);}
function ribbon(pts,w,out){for(var i=0;i<pts.length-1;i++){var a=pts[i],b=pts[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(!L)continue;var nx=-dz/L*w/2,nz=dx/L*w/2,ex=dx/L*w*0.3,ez=dz/L*w*0.3,
  ax=a[0]-ex,az=a[1]-ez,bx=b[0]+ex,bz=b[1]+ez;out.push(ax+nx,0,az+nz,bx+nx,0,bz+nz,bx-nx,0,bz-nz,ax+nx,0,az+nz,bx-nx,0,bz-nz,ax-nx,0,az-nz);}}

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
  ['landuse','green','water'].forEach(function(k){L[k]=[];(G[k]||[]).forEach(function(a){fill(L[k],a);n++;});});
  var W={stream:9,svc:4,minor:7,road:13,major:21};
  ['stream','svc','minor','road','major'].forEach(function(k){L[k]=[];L[k+'_e']=[];(G[k]||[]).forEach(function(a){var q=P(a);ribbon(q,W[k],L[k]);if(k==='road'||k==='major')ribbon(q,W[k]+3,L[k+'_e']);n++;});});
  [['landuse',0xe3e2da],['green',0xbfdcaa],['water',0x9cc9ec],['stream',0x9cc9ec],['svc',0xf7f7f4],['minor',0xffffff],['road_e',0xd6d4cc],['major_e',0xe3bd66],['road',0xffffff],['major',0xfcdc86]].forEach(function(d,i){
    if(!L[d[0]]||!L[d[0]].length)return;var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(L[d[0]]),3));
    var m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:d[1],side:THREE.DoubleSide,depthWrite:false}));m.renderOrder=-19+i;scene.add(m);});
  window.__ground=n;
};
window.addPolygonToBuffer=function(ring,h,base,pos,norm,col,edgePos){
  var c=[],i;for(i=0;i<ring.length;i++){var p=toXZ(ring[i][0],ring[i][1]);c.push(new THREE.Vector2(p[0],p[1]));}
  if(c.length<3)return;var A=0;for(i=0;i<c.length;i++){var a=c[i],b=c[(i+1)%c.length];A+=a.x*b.y-b.x*a.y;}
  var f=[];try{f=THREE.ShapeUtils.triangulateShape(c,[]);}catch(e){return;}
  var UV=pos.uv||(pos.uv=[]),SHD=pos.shd||(pos.shd=[]);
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
  var hs=Math.min(h,60),pts=[];c.forEach(function(v){pts.push([v.x,v.y],[v.x+SUN_X*hs,v.y+SUN_Z*hs]);});var u=hull(pts);
  for(i=1;i<u.length-1;i++)SHD.push(u[0][0],0,u[0][1],u[i][0],0,u[i][1],u[i+1][0],0,u[i+1][1]);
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
  var sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pos.shd),3));
  var sm=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({color:0x4a5568,transparent:true,opacity:0.20,depthWrite:false,side:THREE.DoubleSide,stencilWrite:true,stencilRef:1,stencilFunc:THREE.NotEqualStencilFunc,stencilZPass:THREE.ReplaceStencilOp}));
  sm.renderOrder=-1;buildingGroup.add(sm);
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
  /* 먼 곳은 빈 화면을 지나며 날아가지 않고 가까이로 바로 옮긴 뒤 짧게 다가간다 */
  if(targetCam&&targetLook){scene.rotation.y=0;if(currentLook.distanceTo(targetLook)>1500){camera.position.copy(targetCam).add(new THREE.Vector3(0,200,300));currentLook.copy(targetLook);camera.lookAt(currentLook);}}};
var _mk=window.createLandmarkMarkers;
window.createLandmarkMarkers=function(){_mk();markerObjects.forEach(function(m){m.group.children.slice(0,3).forEach(function(ch,i){ch.scale.set(0.45,0.45,0.45);if(i<2)ch.position.y*=0.45;});
  var sp=m.group.children[3];if(sp){sp.position.y=42;sp.scale.set(96,24,1);}});};
})();
