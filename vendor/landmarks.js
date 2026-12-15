/* 대표 랜드마크 저폴리 모형 27종 (1205_PM_05 10종 + 1205_PM_09 9종 + 1209_PM_06 탑·특수 8종). 모형 자리의 상자 건물은 숨긴다. */
window.LANDMARKS=[
  {"id":"geunjeongjeon","ht":24,"name":"경복궁 근정전","lng":126.976991,"lat":37.578547,"h":182.3,"r":34},
  {"id":"gwanghwamun","ht":20,"name":"광화문","lng":126.976816,"lat":37.575928,"h":181.5,"r":34},
  {"id":"namsan-tower","ht":237,"name":"남산서울타워 (N서울타워)","lng":126.9882,"lat":37.5512,"h":0.0,"r":30},
  {"id":"lotte-world-tower","ht":555,"name":"롯데월드타워","lng":127.102659,"lat":37.512542,"h":157.4,"r":62},
  {"id":"paldalmun","ht":16,"name":"수원 화성 팔달문","lng":127.016761,"lat":37.2776,"h":179.1,"r":34},
  {"id":"bulguksa","ht":13,"name":"불국사 (대웅전·청운교/백운교)","lng":129.332064,"lat":35.790153,"h":170.7,"r":36},
  {"id":"cheomseongdae","ht":10,"name":"경주 첨성대","lng":129.218985,"lat":35.834702,"h":164.0,"r":7},
  {"id":"gwangan-bridge","ht":116,"name":"광안대교","lng":129.128037,"lat":35.145616,"h":37.2,"r":70},
  {"id":"marine-city","ht":300,"name":"해운대 마린시티 (두산위브더제니스 3개동)","lng":129.145434,"lat":35.156714,"h":110.0,"r":95},
  {"id":"seongsan-ilchulbong","ht":179,"view":{"d":1500,"p":0.28,"dy":0},"name":"성산일출봉","lng":126.940818,"lat":33.458889,"h":0.0,"r":360},
  /* 1214_PM_01 자연 명소: 지역 중심에서 먼 곳(성산 69km·한라산 15km·울산바위·독도 90km)도
     모형·카메라 물림 기준으로 쓴다. far=1 은 addLandmarks 의 14km 거리 컷을 100km 로 넓힌다.
     nom=1 은 모형 glb 가 없는 항목(지형 패치가 형태를 맡는다 — 요청 자체를 하지 않는다). */
  {"id":"suncheonman","ht":4,"nom":1,"far":1,"view":{"d":2300,"p":0.30,"dy":30},"name":"순천만습지","lng":127.510322,"lat":34.885202,"h":0.0,"r":260},
  {"id":"hallasan","ht":1947,"nom":1,"far":1,"view":{"d":4200,"p":0.22,"dy":0},"name":"한라산 백록담","lng":126.5292,"lat":33.3616,"h":0.0,"r":700},
  {"id":"ulsanbawi","ht":873,"far":1,"y0":-117,"view":{"d":1800,"p":0.24,"dy":0},"name":"울산바위","lng":128.46802,"lat":38.19772,"h":0.0,"r":210},
  {"id":"dokdo","ht":168,"far":1,"view":{"d":1100,"p":0.18,"dy":0},"name":"독도","lng":131.8647,"lat":37.24208,"h":180,"r":420},
  {"id":"posco-tower-songdo","ht":305,"name":"포스코타워-송도 (동북아무역타워)","lng":126.6442,"lat":37.389311,"h":129.3,"r":41},
  {"id":"hanbit-tower","ht":93,"name":"대전 엑스포과학공원 한빛탑","lng":127.388049,"lat":36.37664,"h":0.0,"r":22},
  {"id":"83-tower","ht":202,"name":"대구 83타워 (이월드)","lng":128.566419,"lat":35.853159,"h":147.3,"r":30},
  {"id":"ulsan-bridge","ht":206,"name":"울산대교","lng":129.3883,"lat":35.5117,"h":86.6,"r":70},
  {"id":"ieung-bridge","ht":9,"name":"세종 이응다리 (금강보행교)","lng":127.2858,"lat":36.4839,"h":0.0,"r":240},
  {"id":"alpensia-ski-jump","ht":97,"name":"평창 알펜시아 스키점프대 (K125)","lng":128.680144,"lat":37.662223,"h":45.6,"r":120},
  {"id":"gyeore-house","ht":47,"name":"독립기념관 겨레의집","lng":127.222985,"lat":36.783507,"h":129.0,"r":72},
  {"id":"pungnammun","ht":15,"name":"전주 풍남문","lng":127.147575,"lat":35.813436,"h":160.5,"r":30},
  {"id":"jinnamgwan","ht":15,"name":"여수 진남관","lng":127.736803,"lat":34.741574,"h":121.7,"r":36},
  {"id":"dabotap","ht":10,"name":"경주 불국사 다보탑","lng":129.332221,"lat":35.789996,"h":170.7,"r":7},
  {"id":"wongaksa","ht":12,"name":"서울 원각사지 십층석탑","lng":126.988215,"lat":37.571412,"h":174.2,"r":9},
  {"id":"mireuksa","ht":15,"name":"익산 미륵사지 석탑","lng":127.030570,"lat":36.012400,"h":180.0,"r":10},
  {"id":"cheonmachong","ht":13,"name":"경주 천마총","lng":129.210501,"lat":35.838578,"h":180.0,"r":27},
  {"id":"muryeong","ht":8,"name":"공주 무령왕릉","lng":127.113940,"lat":36.462140,"h":180.0,"r":14},
  {"id":"donggung","ht":15,"name":"경주 동궁과 월지","lng":129.226649,"lat":35.834585,"h":180.0,"r":105,"wm":false},
  {"id":"seokguram","ht":8,"name":"경주 석굴암","lng":129.349248,"lat":35.794795,"h":105.0,"r":12}
];
window.lmHit=function(ring){var x=0,y=0,i;for(i=0;i<ring.length;i++){x+=ring[i][0];y+=ring[i][1];}x/=ring.length;y/=ring.length;
  if(LANDMARKS.some(function(l){var dx=(x-l.lng)*88800,dy=(y-l.lat)*111000;return dx*dx+dy*dy<l.r*l.r;}))return true;
  /* 1209_PM_06 성문·성곽 모형 자리의 상자 건물도 숨긴다 */
  var HS=window.HERITAGE_CLEAR||[];
  for(i=0;i<HS.length;i++){var s=HS[i],hx=(x-s.lng)*88800,hy=(y-s.lat)*111000;if(hx*hx+hy*hy<s.r*s.r)return true;}
  return false;};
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
  LANDMARKS.forEach(function(l){var dx=(l.lng-clon)*88800,dy=(l.lat-clat)*111000,d2=dx*dx+dy*dy;
    /* 1214_PM_01: 자연 명소(far)는 지역 중심에서 멀어도 읽는다(성산 69km·독도 90km). 그 밖은 종전 14km. */
    var lim=l.far?100000:14000;if(d2>lim*lim)return;
    /* 1214_PM_01: 지형 패치가 형태를 맡는 항목(nom)은 glb 요청을 하지 않는다(404·중복 기하 방지) */
    if(l.nom)return;
    /* 1209_PM_06: 성문 모형으로 대체하는 랜드마크 glb 는 받지 않는다(같은 자리 중복 방지) */
    if((window.HERITAGE_REPLACE||[]).indexOf(l.id)>=0)return;
    /* 1209_PM_06: 전각 모형이 대신 세우는 랜드마크 glb 는 받지 않는다(같은 자리 중복 방지) */
    if((window.PALACE_REPLACE||[]).indexOf(l.id)>=0)return;
    fetch(base+'models/'+l.id+'.glb').then(function(r){if(!r.ok)throw 0;return r.arrayBuffer();}).then(function(b){
      var rot=(180-l.h)*Math.PI/180,m=new THREE.Mesh(lmGeometry.call({rot:rot},b),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})),p=xzf(l.lng,l.lat);
      m.position.set(p[0],((window.Terrain3D&&(Terrain3D.meshH||Terrain3D.h)(p[0],p[1]))||0)+(l.y0||0),p[1]);m.rotation.y=rot;
      /* 1209_PM_06: 걷기 충돌 표시. 통과할 수 없는 탑·석굴 모형은 상자 모형 색인(1209_PM_02)이 읽도록 표시한다.
         동궁과 월지처럼 넓은 수면·호안이 한 덩어리인 구역은 l.wm=false 로 표시하지 않는다(산책로가 끊긴다). */
      if(l.wm!==false)m.userData.wmSolid=true;
      add(m);window.__landmarks=(window.__landmarks||0)+1;}).catch(function(){});});};
/* 1214_PM_01: 자연 명소(산·화산·섬)는 그 형태 전체가 한 화면에 들어오는 거리·각도로 본다.
   view={d:카메라 거리(m), p:내려보기(라디안), dy:목표점 높이 보정(m)} */
window.lmView=function(lon,lat){var v=null;LANDMARKS.forEach(function(l){var dx=(lon-l.lng)*88800,dz=(lat-l.lat)*111000;
  if(dx*dx+dz*dz<200*200&&l.view)v=l.view;});return v;};
/* 높은 모형 근처 명소로 갈 때 카메라를 얼마나 더 물릴지 (1 = 그대로) */
window.lmZoom=function(lon,lat){var k=1;LANDMARKS.forEach(function(l){var dx=(lon-l.lng)*88800,dy=(lat-l.lat)*111000;if(dx*dx+dy*dy<200*200)k=Math.max(k,Math.min(4,l.ht/90));});return k;};
