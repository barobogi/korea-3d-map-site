/* 1205_PM_22 밤 가로등 공용 모듈 (피망)
   - 도로 중심선(지면 폴리곤 데이터)을 따라 결정론적으로 가로등을 배치한다.
   - 그리기: 기둥·팔·등갓 InstancedMesh 1개 + 발광 글로우 Points 1개 + 지면 글로우 InstancedMesh 1개 = 밤에만 drawcall 3.
   - 낮에는 그룹을 숨겨 drawcall 0, 저사양 모드에서는 개수 절반·글로우 축소·지면 글로우 끔.
   - 건물 창 불빛은 셰이더(k3d_style.js·features.js)가 맡고, 이 모듈은 가로등만 맡는다.
   - 외부 이미지·API 를 쓰지 않는다. 글로우 텍스처는 캔버스로 그린다. */
(function(){
if(typeof THREE==='undefined'||window.NightLights)return;
'use strict';
var WID={major:21,road:13,minor:7},SPACE={major:34,road:46,minor:66};
var CAP={pc:900,mobile:560},RMAX={pc:5200,mobile:4600};
var variant='pc',roads=null,group=null,fixtures=null,glow=null,pool=null;
var low=false,mode='day',night=0,built=0,baseCount=0,sceneRef=null;

function hash1(i,j){var v=Math.sin(i*12.9898+j*78.233)*43758.5453;return v-Math.floor(v);}

function glowTex(){
  var c=document.createElement('canvas');c.width=64;c.height=64;
  var g=c.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(255,240,205,1)');gr.addColorStop(0.22,'rgba(255,220,158,0.72)');
  gr.addColorStop(0.55,'rgba(255,198,124,0.20)');gr.addColorStop(1,'rgba(255,186,96,0)');
  g.fillStyle=gr;g.fillRect(0,0,64,64);
  var t=new THREE.CanvasTexture(c);t.minFilter=THREE.LinearFilter;t.magFilter=THREE.LinearFilter;return t;
}
/* 상자 여러 개를 한 지오메트리로 합친다(정점 색으로 기둥/등갓 색을 함께 담는다). */
function boxGeo(parts){
  var P=[],C=[],V=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],
  F=[[0,1,2],[0,2,3],[5,4,7],[5,7,6],[4,0,3],[4,3,7],[1,5,6],[1,6,2],[3,2,6],[3,6,7],[4,5,1],[4,1,0]];
  parts.forEach(function(q){
    var hx=q[3]/2,hy=q[4]/2,hz=q[5]/2;
    F.forEach(function(f){for(var k=0;k<3;k++){var p=V[f[k]];P.push(q[0]+p[0]*hx,q[1]+p[1]*hy,q[2]+p[2]*hz);C.push(q[6],q[7],q[8]);}});
  });
  var g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
  g.computeBoundingSphere();
  return g;
}
function dispose(){
  if(group&&group.parent)group.parent.remove(group);
  [fixtures,pool].forEach(function(m){if(m){m.geometry.dispose();m.material.dispose();}});
  if(glow){if(glow.geometry)glow.geometry.dispose();if(glow.material){if(glow.material.map)glow.material.map.dispose();glow.material.dispose();}}
  fixtures=glow=pool=null;group=null;built=0;baseCount=0;
}
/* 도로 중심선을 따라 후보 위치를 만든다(양쪽 인도 교대, 도로 폭/2+1.3m 바깥). */
function place(){
  var out=[],max=RMAX[variant]||5200,m2=max*max,ri,i;
  for(ri=0;ri<roads.length;ri++){
    var pts=roads[ri][0],kind=roads[ri][1],w=WID[kind]||10,sp=SPACE[kind]||56;
    if(!pts||pts.length<2)continue;
    var carry=sp*hash1(ri,3);
    for(i=0;i<pts.length-1;i++){
      var ax=pts[i][0],az=pts[i][1],bx=pts[i+1][0],bz=pts[i+1][1],dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz);
      if(L<1.5)continue;
      var nx=-dz/L,nz=dx/L,off=w*0.5+1.3,t=carry,k=Math.round(carry/sp);
      while(t<L){
        var f=t/L,x=ax+dx*f,z=az+dz*f;
        if(x*x+z*z<=m2){
          var sd=(k&1)?1:-1;
          out.push([x+nx*off*sd,z+nz*off*sd,-nx*sd,-nz*sd]);
        }
        t+=sp*(0.8+0.4*hash1(ri*97+k,11));k++;
      }
      carry=t-L;
    }
  }
  return out;
}
/* 5m 격자로 중복을 없애고, 상한을 넘으면 위치 해시 순서로 고르게 솎는다(부분 점등도 전역에 퍼지게). */
function thin(cands,cap){
  var seen={},u=[],i,key;
  for(i=0;i<cands.length;i++){
    var c=cands[i];key=Math.round(c[0]/5)+'_'+Math.round(c[1]/5);
    if(seen[key])continue;seen[key]=1;u.push(c);
  }
  if(u.length<=cap)return u;
  u.sort(function(a,b){return hash1(Math.round(a[0]),Math.round(a[1]))-hash1(Math.round(b[0]),Math.round(b[1]));});
  var out=[],step=u.length/cap;
  for(i=0;i<cap;i++)out.push(u[Math.floor(i*step)]);
  return out;
}
/* 저사양 모드가 이미 켜진 채로 지면을 만들 수 있으므로, 만들 때 한 번 상태를 읽는다. */
function syncLow(){if(window.LowPower&&window.LowPower.isLow)low=!!window.LowPower.isLow();}
function build(){
  var S=sceneRef||window.scene;
  if(!S||!roads||!roads.length)return;
  syncLow();
  dispose();
  var cap=CAP[variant]||900,P=thin(place(),cap);
  built=P.length;
  if(!built)return;
  group=new THREE.Group();group.name='nightlights';group.visible=false;
  var g=boxGeo([[0,4.3,0,0.36,8.6,0.36,0.13,0.15,0.17],[0.9,8.45,0,1.76,0.24,0.24,0.19,0.21,0.24],[1.72,8.28,0,0.86,0.32,0.48,1.0,0.93,0.74]]);
  var mat=new THREE.MeshBasicMaterial({vertexColors:true});mat.userData.noTint=1;
  fixtures=new THREE.InstancedMesh(g,mat,P.length);fixtures.frustumCulled=false;
  var o=new THREE.Object3D(),gp=[],i;
  for(i=0;i<P.length;i++){
    var q=P[i];
    o.position.set(q[0],0,q[1]);o.rotation.set(0,Math.atan2(-q[3],q[2]),0);o.scale.set(1,1,1);o.updateMatrix();
    fixtures.setMatrixAt(i,o.matrix);
    gp.push(q[0]+q[2]*1.72,8.28,q[1]+q[3]*1.72);
  }
  fixtures.instanceMatrix.needsUpdate=true;
  group.add(fixtures);
  var pm=new THREE.PointsMaterial({size:variant==='mobile'?16:18,map:glowTex(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,sizeAttenuation:true,color:0xffd9a3});
  pm.userData.noTint=1;
  var pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(gp,3));
  glow=new THREE.Points(pg,pm);glow.frustumCulled=false;glow.renderOrder=3;group.add(glow);
  var cg=new THREE.CircleGeometry(1,8);cg.rotateX(-Math.PI/2);
  var cm=new THREE.MeshBasicMaterial({color:0xffbf74,transparent:true,opacity:0.22,blending:THREE.AdditiveBlending,depthWrite:false});
  cm.userData.noTint=1;
  pool=new THREE.InstancedMesh(cg,cm,P.length);pool.frustumCulled=false;pool.renderOrder=1;
  for(i=0;i<P.length;i++){
    var r=P[i];
    o.position.set(r[0],0.06,r[1]);o.rotation.set(0,0,0);o.scale.set(5.0,1,5.0);o.updateMatrix();
    pool.setMatrixAt(i,o.matrix);
  }
  pool.instanceMatrix.needsUpdate=true;
  group.add(pool);
  S.add(group);
  baseCount=P.length;
  apply();
}
function apply(){
  if(!group)return;
  var f=(mode==='night'?1:(mode==='dusk'?0.55:0))*Math.min(1,Math.max(0,night));
  if(low)f*=0.5;
  var vis=f>0.02;
  group.visible=vis;
  if(!vis)return;
  var keep=Math.max(1,Math.round(baseCount*f));
  fixtures.count=keep;
  glow.geometry.setDrawRange(0,keep);
  pool.visible=!low;
  pool.count=low?0:keep;
  glow.material.size=(variant==='mobile'?16:18)*(low?0.7:1);
  glow.material.opacity=low?0.72:1;
  pool.material.opacity=0.20*Math.min(1,night);
}
function stats(){
  var vis=!!(group&&group.visible);
  return {variant:variant,lights:built,drawn:vis?fixtures.count:0,mode:mode,night:night,low:low,
    calls:vis?2+(low?0:1):0,tris:vis?fixtures.count*36:0};
}
window.NightLights={
  init:function(o){
    o=o||{};
    if(o.variant==='mobile'||o.variant==='pc')variant=o.variant;
    if(o.scene)sceneRef=o.scene;
    syncLow();
    if(!roads&&window.__nlGround)roads=window.__nlGround;
    if(roads&&!group)build();
  },
  setGround:function(list,sc){
    if(!list||!list.length)return;
    if(sc)sceneRef=sc;
    roads=list;window.__nlGround=list;build();
  },
  setMode:function(m,n){mode=m;night=(typeof n==='number')?n:(m==='night'?1:(m==='dusk'?0.35:0));apply();},
  setLow:function(v){low=!!v;apply();},
  stats:stats,
  __place:place
};
})();
