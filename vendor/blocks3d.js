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
  /* alive(): 지역이 바뀌면 false → 남은 불러오기를 버린다 */
  window.addBlocks=function(root,code,xzf,add,alive){
    if((window.BLOCKREGIONS||[]).indexOf(code)<0)return;
    var dir=root+'blocks3d/'+code+'/',loader=new THREE.TextureLoader();window.__blocks=0;
    fetch(dir+'index.json').then(function(r){return r.json();}).then(function(list){
      var next=0;
      function one(){
        if(next>=list.length||(alive&&!alive()))return;
        var it=list[next++],rot=(180-it[3])*Math.PI/180;
        Promise.all([fetch(dir+it[0]+'.bin').then(function(r){if(!r.ok)throw 0;return r.arrayBuffer();}),
          new Promise(function(ok,no){loader.load(dir+it[0]+'.webp',ok,undefined,no);})]).then(function(a){
          if(alive&&!alive())return;
          var tex=a[1];tex.flipY=false;tex.needsUpdate=true;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
          var m=new THREE.Mesh(geometry(a[0],rot),new THREE.MeshBasicMaterial({map:tex,vertexColors:true,side:THREE.DoubleSide})),p=xzf(it[1],it[2]);
          m.position.set(p[0],0.1,p[1]);m.rotation.y=rot;add(m);window.__blocks++;
        }).catch(function(){}).then(one);
      }
      for(var k=0;k<4;k++)one();
    }).catch(function(){});
  };
})();
