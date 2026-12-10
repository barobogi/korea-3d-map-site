/* 피망 블록(지역별 명소 모형) 불러오기. 모형 자리의 상자 건물은 숨긴다. 데이터: blocks3d/boxes.js, blocks3d/<코드>/ */
(function(){
  var B=window.BLOCKBOX||[],grid={},KEY=function(a,b){return Math.floor(a*500)+','+Math.floor(b*500);};
  B.forEach(function(b){var rot=(180-b[2])*Math.PI/180,e={lng:b[0],lat:b[1],c:Math.cos(rot),s:Math.sin(rot),box:[b[3],b[4],b[5],b[6]],code:String(b[7])};
    for(var i=-1;i<=1;i++)for(var j=-1;j<=1;j++){var k=KEY(b[0]+i*0.002,b[1]+j*0.002);(grid[k]=grid[k]||[]).push(e);}});
  var base=window.lmHit;
  window.lmHit=function(ring){
    if(base&&base(ring))return true;
    var x=0,y=0,i;for(i=0;i<ring.length;i++){x+=ring[i][0];y+=ring[i][1];}x/=ring.length;y/=ring.length;
    var L=grid[KEY(x,y)];if(!L)return false;
    var cur=window.CODE||(location.pathname.match(/\/b\/(\d{5})/)||[])[1];
    return L.some(function(e){if(e.code!==cur)return false;var dx=(x-e.lng)*88800,dz=-(y-e.lat)*111000,u=dx*e.c-dz*e.s,v=dx*e.s+dz*e.c;return u>e.box[0]&&u<e.box[2]&&v>e.box[1]&&v<e.box[3];});
  };
  function geometry(buf,rot){
    var dv=new DataView(buf),scale=dv.getFloat32(0,true),nv=dv.getUint32(4,true),n=dv.getUint32(8,true),io=12+nv*10,P=new Float32Array(n*3),U=new Float32Array(n*2),C=new Float32Array(n*3),cr=Math.cos(rot),sr=Math.sin(rot);
    for(var i=0;i<n;i++){var o=12+dv.getUint16(io+i*2,true)*10;
      P[i*3]=dv.getInt16(o,true)*scale;P[i*3+1]=dv.getInt16(o+2,true)*scale;P[i*3+2]=dv.getInt16(o+4,true)*scale;
      U[i*2]=dv.getInt16(o+6,true)/4096;U[i*2+1]=dv.getInt16(o+8,true)/4096;}
    for(var t=0;t<n;t+=3){var a=t*3,ux=P[a+3]-P[a],uy=P[a+4]-P[a+1],uz=P[a+5]-P[a+2],vx=P[a+6]-P[a],vy=P[a+7]-P[a+1],vz=P[a+8]-P[a+2],
      nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,L=Math.hypot(nx,ny,nz)||1;nx/=L;ny/=L;nz/=L;
      var wx=nx*cr+nz*sr,wz=-nx*sr+nz*cr,lit=ny>0.7?1.1:0.84+0.3*Math.max(0,wx*-0.65+wz*0.7);
      for(var k=0;k<9;k++)C[a+k]=lit;}
    var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('uv',new THREE.BufferAttribute(U,2));g.setAttribute('color',new THREE.BufferAttribute(C,3));return g;
  }
  /* alive(): 지역이 바뀌면 false → 남은 불러오기를 버린다
     1205_PM_34(휴대폰 전용, `window.NEARLOAD` 가 있을 때만):
       · 화면 중심(NEARLOAD.target())에서 가까운 모형부터 받는다.
       · 멀어진 모형은 지오메트리·텍스처를 dispose 하고, 다시 가까워지면 그 모형만 재요청한다.
     NEARLOAD 가 없으면 예전과 똑같이 index.json 순서대로 받는다(PC 지역 페이지). */
  window.addBlocks=function(root,code,xzf,add,alive){
    if((window.BLOCKREGIONS||[]).indexOf(code)<0)return;
    var dir=root+'blocks3d/'+code+'/',loader=new THREE.TextureLoader();window.__blocks=0;
    var NL=window.NEARLOAD;
    fetch(dir+'index.json').then(function(r){return r.json();}).then(function(list){
      var recs=list.map(function(it,i){var p=xzf(it[1],it[2]);return {it:it,i:i,x:p[0],z:p[1],d:0,state:0,m:null};})
        /* 1209_PM_06: 문화재 모형이 서는 자리의 일반 블록 모형은 세우지 않는다 */
        .filter(function(rec){return !(window.heritagePointHit&&window.heritagePointHit(rec.it[1],rec.it[2]));})
        /* 1209_PM_06: 전각·지붕형 문화재 모형이 서는 자리의 일반 블록 모형도 세우지 않는다 */
        .filter(function(rec){return !(window.palacePointHit&&window.palacePointHit(rec.it[1],rec.it[2]));})
        /* 고분 모형(천마총·무령왕릉)을 통째로 덮는 같은 자리 블록은 세우지 않는다 */
        .filter(function(rec){return !(window.LANDMARKS||[]).some(function(l){if(l.id!=='cheonmachong'&&l.id!=='muryeong')return false;var dx=(rec.it[1]-l.lng)*88800,dz=(rec.it[2]-l.lat)*111000;return dx*dx+dz*dz<15*15;});});
      if(NL&&NL.on&&NL.target){
        var T=NL.target();
        recs.forEach(function(rec){rec.d=Math.hypot(rec.x-T.x,rec.z-T.z);});
        recs.sort(function(a,b){return a.d-b.d;});
      }
      var queue=recs.slice(),next=0,inflight=0;
      var HS=window.HERITAGE_CLEAR||[];
      function clearHit(it){
        /* 1209_PM_06: 성문·성곽 모형이 들어서는 자리의 옛 블록 모형은 받지 않는다 */
        for(var i=0;i<HS.length;i++){var s=HS[i],dx=(it[1]-s.lng)*88800,dz=(it[2]-s.lat)*111000;
          /* 모형 상자가 반경 안에 걸치면 제외(모형 원점 거리 + 모형 지름 여유) */
          if(dx*dx+dz*dz<s.r*s.r)return true;}
        return false;
      }
      function loadRec(rec){
        if(rec.state!==0)return;
        if(clearHit(rec.it)){rec.state=3;return;}
        rec.state=1;
        var it=rec.it,rot=(180-it[3])*Math.PI/180;
        Promise.all([fetch(dir+it[0]+'.bin').then(function(r){if(!r.ok)throw 0;return r.arrayBuffer();}),
          new Promise(function(ok,no){loader.load(dir+it[0]+'.webp',ok,undefined,no);})]).then(function(a){
          if(alive&&!alive()){rec.state=0;return;}
          var tex=a[1];tex.flipY=false;tex.needsUpdate=true;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
          var m=new THREE.Mesh(geometry(a[0],rot),new THREE.MeshBasicMaterial({map:tex,vertexColors:true,side:THREE.DoubleSide})),p=[rec.x,rec.z];
          m.position.set(p[0],0.1+((window.Terrain3D&&(Terrain3D.meshH||Terrain3D.h)(p[0],p[1]))||0),p[1]);m.rotation.y=rot;
          rec.m=m;rec.state=2;add(m);window.__blocks++;
          window.__blocksResident=(window.__blocksResident||0)+1;
        }).catch(function(){rec.state=0;}).then(function(){inflight--;pump();});
      }
      function pump(){
        while(inflight<4&&next<queue.length&&(!alive||alive())){
          var rec=queue[next++];
          if(rec.state!==0)continue;
          inflight++;loadRec(rec);
        }
      }
      if(NL&&NL.on&&NL.target){
        window.__blocksNear={
          recs:recs,
          /* 유지 반경 R 밖(1.15R)의 모형을 해제하고, 0.85R 안으로 들어온 모형은 다시 받는다 */
          sweep:function(R){
            var T=NL.target(),Rout=R*1.15,Rin=R*0.85,un=0,re=[];
            recs.forEach(function(rec){
              rec.d=Math.hypot(rec.x-T.x,rec.z-T.z);
              if(rec.state===2&&rec.d>Rout){
                var m=rec.m;
                if(m){if(m.parent)m.parent.remove(m);if(m.geometry)m.geometry.dispose();
                  if(m.material){if(m.material.map)m.material.map.dispose();m.material.dispose();}}
                rec.m=null;rec.state=0;window.__blocks--;window.__blocksResident=Math.max(0,(window.__blocksResident||1)-1);
                window.__blocksDisposed=(window.__blocksDisposed||0)+1;un++;
              }else if(rec.state===0&&rec.d<Rin)re.push(rec);
            });
            if(re.length){
              re.sort(function(a,b){return a.d-b.d;});
              queue=queue.concat(re.slice(0,6));pump();
            }
            return un;
          },
          stats:function(){return {total:recs.length,resident:window.__blocksResident||0,disposed:window.__blocksDisposed||0};}
        };
        window.__blocksDisposed=0;
      }
      pump();
    }).catch(function(){});
  };
})();
