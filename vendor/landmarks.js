/* 대표 랜드마크 저폴리 모형 10종 (피망 1205_PM_05 제작). 모형 자리의 상자 건물은 숨긴다. */
window.LANDMARKS=[{"id":"geunjeongjeon","ht":24,"name":"경복궁 근정전","lng":126.976991,"lat":37.578547,"h":182.3,"r":34},{"id":"gwanghwamun","ht":20,"name":"광화문","lng":126.976816,"lat":37.575928,"h":181.5,"r":34},{"id":"namsan-tower","ht":237,"name":"남산서울타워 (N서울타워)","lng":126.9882,"lat":37.5512,"h":0.0,"r":30},{"id":"lotte-world-tower","ht":555,"name":"롯데월드타워","lng":127.102659,"lat":37.512542,"h":157.4,"r":62},{"id":"paldalmun","ht":16,"name":"수원 화성 팔달문","lng":127.016761,"lat":37.2776,"h":179.1,"r":34},{"id":"bulguksa","ht":13,"name":"불국사 (대웅전·청운교/백운교)","lng":129.332064,"lat":35.790153,"h":170.7,"r":36},{"id":"cheomseongdae","ht":9,"name":"경주 첨성대","lng":129.218985,"lat":35.834702,"h":0.0,"r":16},{"id":"gwangan-bridge","ht":116,"name":"광안대교","lng":129.128037,"lat":35.145616,"h":37.2,"r":70},{"id":"marine-city","ht":300,"name":"해운대 마린시티 (두산위브더제니스 3개동)","lng":129.145434,"lat":35.156714,"h":110.0,"r":95},{"id":"seongsan-ilchulbong","ht":179,"name":"성산일출봉","lng":126.940818,"lat":33.458889,"h":0.0,"r":360}];
window.lmHit=function(ring){var x=0,y=0,i;for(i=0;i<ring.length;i++){x+=ring[i][0];y+=ring[i][1];}x/=ring.length;y/=ring.length;
  return LANDMARKS.some(function(l){var dx=(x-l.lng)*88800,dy=(y-l.lat)*111000;return dx*dx+dy*dy<l.r*l.r;});};
function lmGeometry(buf){
  var dv=new DataView(buf),jl=dv.getUint32(12,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,jl))),bin=20+jl+8,pr=j.meshes[0].primitives[0];
  function view(i){var a=j.accessors[i],v=j.bufferViews[a.bufferView];return {at:bin+(v.byteOffset||0)+(a.byteOffset||0),n:a.count,t:a.componentType,stride:v.byteStride||0};}
  var P=view(pr.attributes.POSITION),N=view(pr.attributes.NORMAL),C=view(pr.attributes.COLOR_0),I=view(pr.indices),pos=[],col=[],k,s=[-0.45,0.75,0.48];
  var rot=this&&this.rot||0,cr=Math.cos(rot),sr=Math.sin(rot);
  for(k=0;k<I.n;k++){var v=I.t===5125?dv.getUint32(I.at+k*4,true):dv.getUint16(I.at+k*2,true),po=P.at+v*(P.stride||12),no=N.at+v*(N.stride||12),co=C.at+v*(C.stride||4);
    pos.push(dv.getFloat32(po,true),dv.getFloat32(po+4,true),dv.getFloat32(po+8,true));
    var nx=dv.getFloat32(no,true),ny=dv.getFloat32(no+4,true),nz=dv.getFloat32(no+8,true),wx=nx*cr+nz*sr,wz=-nx*sr+nz*cr;
    var lit=0.66+0.42*Math.max(0,wx*s[0]+ny*s[1]+wz*s[2]);
    for(var c=0;c<3;c++){var raw=C.t===5121?dv.getUint8(co+c)/255:C.t===5123?dv.getUint16(co+c*2,true)/65535:dv.getFloat32(co+c*4,true);col.push(Math.min(1,Math.pow(raw,1/2.2)*lit));}}
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pos),3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(col),3));return g;}
window.addLandmarks=function(base,clon,clat,xzf,add){
  LANDMARKS.forEach(function(l){var dx=(l.lng-clon)*88800,dy=(l.lat-clat)*111000;if(dx*dx+dy*dy>14000*14000)return;
    fetch(base+'models/'+l.id+'.glb').then(function(r){if(!r.ok)throw 0;return r.arrayBuffer();}).then(function(b){
      var rot=(180-l.h)*Math.PI/180,m=new THREE.Mesh(lmGeometry.call({rot:rot},b),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})),p=xzf(l.lng,l.lat);
      m.position.set(p[0],0,p[1]);m.rotation.y=rot;add(m);window.__landmarks=(window.__landmarks||0)+1;}).catch(function(){});});};
/* 높은 모형 근처 명소로 갈 때 카메라를 얼마나 더 물릴지 (1 = 그대로) */
window.lmZoom=function(lon,lat){var k=1;LANDMARKS.forEach(function(l){var dx=(lon-l.lng)*88800,dy=(lat-l.lat)*111000;if(dx*dx+dy*dy<200*200)k=Math.max(k,Math.min(4,l.ht/90));});return k;};
