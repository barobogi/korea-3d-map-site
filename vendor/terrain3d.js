/* 1205_PM_45 산·구릉 지형 입체감 — 지역별 고도 격자(b/<코드>/terrain_m.json.gz)를 읽어
   지형 메시·건물 바닥 정합에 쓰는 공용 모듈. 데이터 원천: AWS Mapzen Terrain Tiles(SRTM·GMTED2010·ETOPO1),
   출처 표기는 ATTRIBUTION.md §2(지형 고도)와 같다. 위치(GPS)는 쓰지 않는다 — 격자는 지역 중심 기준 상대 좌표다.

   1214_PM_01 자연 명소 로컬 고해상 지형 패치(terrain_lm_*.json.gz) 추가:
   지역 격자(1/512°, 181~217m 칸)는 지역 폭의 4분의 1만 덮고, 성산일출봉·한라산 정상·울산바위·독도처럼
   지역 중심에서 수 km~수십 km 떨어진 자연 명소는 격자 밖이라 높이 0(평지)이 됐다. 그래서 명소 주변만
   Copernicus GLO-30(30m) 으로 다시 떠 20~50m 칸 격자를 따로 싣고, 지역 격자보다 먼저 읽는다.
   가장자리는 지역 격자 높이로 부드럽게 잇고(블렌드), 기본 메시에서 그 자리 칸은 비워 패치 메시가 덮는다. */
(function(){
  var T={loaded:false,ok:false,code:'',n:0,step:0,lon0:0,lat0:0,base:0,grid:null,
         clon:0,clat:0,kx:44100,kz:111000,R:0,detail:1,url:'',patches:[]};
  var _p=null;

  function b64i16(s){
    var bin=atob(s),n=bin.length,u=new Uint8Array(n);
    for(var i=0;i<n;i++)u[i]=bin.charCodeAt(i);
    return new Int16Array(u.buffer);
  }
  function smooth(a,b,x){var t=(x-a)/(b-a);t=t<0?0:(t>1?1:t);return t*t*(3-2*t);}
  function smooth01(a,b,x){var t=(x-a)/(b-a);t=t<0?0:(t>1?1:t);return t*t*(3-2*t);}

  /* opts={url,clon,clat,kx,kz} — 페이지의 지역 중심·축척을 그대로 받는다 */
  T.load=function(opts){
    if(_p)return _p;
    _p=new Promise(function(res){
      if(!opts||!opts.url){T.loaded=true;return res(T);}
      T.url=opts.url;T.clon=opts.clon;T.clat=opts.clat;T.kx=opts.kx||44100;T.kz=opts.kz||111000;
      fetch(opts.url).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(j){
        T.grid=b64i16(j.h);T.n=j.n|0;T.step=j.step;T.lon0=j.lon0;T.lat0=j.lat0;T.base=j.base||0;T.code=j.code||'';
        var hl=(T.n-1)/2*T.step*T.kx, hb=(T.n-1)/2*T.step*T.kz;
        T.R=Math.min(hl,hb);
        T.ok=!!(T.n>1&&T.grid&&T.grid.length===T.n*T.n&&T.step>0);
        T.loaded=true;res(T);
      }).catch(function(){T.loaded=true;T.ok=false;res(T);});
    });
    return _p;
  };
  T.ready=function(){return _p||Promise.resolve(T);};
  T.isReady=function(){return !!T.ok;};
  /* 지역을 바꿀 때(모바일 ?r=) 이전 격자를 버리고 새로 읽는다 */
  T.reset=function(){_p=null;T.ok=false;T.loaded=false;T.grid=null;T.n=0;T.mseg=0;T.patches=[];};

  /* ── 1214_PM_01: 명소 로컬 고해상 지형 패치 ────────────────────────────────
     list = [{id, file, sea(0/1), wet(0/1), blend(0~0.5)}] — data/regions.json 의 지역 항목에서 온다.
     파일 형식은 terrain_m 과 같다(상대고도 int16, lon0·lat0 = 서북단, 하나의 도 단위 step). */
  T.loadPatches=function(base,list){
    if(!list||!list.length)return Promise.resolve(T);
    return Promise.all(list.map(function(d){
      return fetch(base+(d.file||('terrain_lm_'+d.id+'.json'))).then(function(r){
        if(!r.ok)throw 0;return r.json();
      }).then(function(j){
        var p={id:d.id||j.id,n:j.n|0,step:j.step,lon0:j.lon0,lat0:j.lat0,pbase:j.base||0,
               mul:1/(j.hq||1),
               grid:b64i16(j.h),sea:!!d.sea,wet:!!d.wet,bare:!!d.bare,
               blend:(d.blend==null?0.06:d.blend),cell:j.cell||0,source:j.source||''};
        if(!(p.n>1&&p.grid&&p.grid.length===p.n*p.n&&p.step>0))return;
        p.dx=p.step*T.kx;p.dz=p.step*T.kz;
        p.x0=(p.lon0-T.clon)*T.kx;p.z0=-(p.lat0-T.clat)*T.kz;
        p.x1=p.x0+(p.n-1)*p.dx;p.z1=p.z0+(p.n-1)*p.dz;
        p.yoff=p.pbase-T.base;                       /* 지역 격자 기준과 어긋나면 보정 */
        p.mg=Math.max(2,p.blend*(p.n-1));            /* 가장자리 블렌드 폭(격자 칸) */
        T.patches.push(p);
      }).catch(function(){});
    })).then(function(){return T;});
  };
  T.hasPatches=function(){return !!(T.patches&&T.patches.length);};

  /* 지역 격자만의 높이(패치 없음) — 가장자리 블렌드의 기준값 */
  T.hb=function(x,z){
    if(!T.ok)return 0;
    var u=((T.clon+x/T.kx)-T.lon0)/T.step, v=(T.lat0-(T.clat-z/T.kz))/T.step;
    if(u<0||v<0||u>T.n-1||v>T.n-1)return 0;
    var i=u>=T.n-1?T.n-2:(u|0), j=v>=T.n-1?T.n-2:(v|0), fx=u-i, fz=v-j, n=T.n, g=T.grid, k=j*n+i;
    var a=g[k],b=g[k+1],c=g[k+n],d=g[k+n+1];
    var h=((a*(1-fx)+b*fx)*(1-fz)+(c*(1-fx)+d*fx)*fz);
    var r=Math.sqrt(x*x+z*z);
    return h*(1-smooth(T.R*0.86,T.R*0.995,r));
  };
  /* 패치 가장자리가 잇는 바깥 값 — 바다에 선 명소(sea)는 해수면(절대 0m), 나머지는 지역 격자 */
  T.hout=function(p,x,z){return p.sea?-T.base:T.hb(x,z);};
  /* 이 점이 놓인 패치의 격자 칸(m) — 0 이면 패치 밖. 지면 폴리곤 세분화·띄움 폭에 쓴다. */
  T.patchCell=function(x,z){
    for(var i=0;i<T.patches.length;i++){var p=T.patches[i];
      if(x>=p.x0&&x<=p.x1&&z>=p.z0&&z<=p.z1)return p.cell||30;}
    return 0;
  };
  /* 패치 위 지면·도로를 조금 더 띄운다(패치 격자가 성겨 지면이 지형을 뚫는 것 방지) */
  T.lift=function(x,z){
    if(!T.patchCell(x,z))return 0;
    /* 경사가 급할수록 지면 폴리곤이 지형을 파고들지 않게 더 띄운다(완만한 곳은 0.5m) */
    var gr=T.gradient(x,z,60), sl=Math.sqrt(gr[0]*gr[0]+gr[1]*gr[1]);
    return 0.5+Math.min(6,2.0*sl);
  };
  /* 패치 높이(상대고도). 패치 사각형 밖이면 null */
  T.ph=function(p,x,z){
    var u=(x-p.x0)/p.dx, v=(z-p.z0)/p.dz, n=p.n;
    if(u<0||v<0||u>n-1||v>n-1)return null;
    var i=u>=n-1?n-2:(u|0), j=v>=n-1?n-2:(v|0), fx=u-i, fz=v-j, k=j*n+i, g=p.grid;
    var hp=((g[k]*(1-fx)+g[k+1]*fx)*(1-fz)+(g[k+n]*(1-fx)+g[k+n+1]*fx)*fz)*p.mul+p.yoff;
    var t=Math.min(u,v,n-1-u,n-1-v)/p.mg;
    if(t>=1)return hp;
    if(t<0)t=0;
    var w=t*t*(3-2*t);
    return hp*w+T.hout(p,x,z)*(1-w);
  };
  /* 패치 메시가 실제로 그려지는 면 그대로의 높이 — 지면·도로·건물을 메시에 정확히 얹기 위해.
     메시 정점은 hh-0.35 에 있고, 삼각분할은 (i+1,j)-(i,j+1) 대각선(groundGeometry 와 같다). */
  T.phm=function(p,x,z){
    var u=(x-p.x0)/p.dx, v=(z-p.z0)/p.dz, n=p.n;
    if(u<0||v<0||u>n-1||v>n-1)return null;
    var i=u>=n-1?n-2:(u|0), j=v>=n-1?n-2:(v|0), fx=u-i, fz=v-j;
    function hg(a,b){
      var hh=p.grid[b*n+a]*p.mul+p.yoff;
      var t=Math.min(a,b,n-1-a,n-1-b)/p.mg;
      if(t>=1)return hh;
      if(t<0)t=0;
      var w=t*t*(3-2*t);
      return w<1?hh*w+T.hout(p,p.x0+a*p.dx,p.z0+b*p.dz)*(1-w):hh;
    }
    var h;
    if(fx+fz<=1){var ha=hg(i,j),hb=hg(i+1,j),hc=hg(i,j+1);h=ha+fx*(hb-ha)+fz*(hc-ha);}
    else{var hd=hg(i+1,j+1),hb2=hg(i+1,j),hc2=hg(i,j+1);h=hd+(1-fx)*(hc2-hd)+(1-fz)*(hb2-hd);}
    return h-0.35;
  };
  T.patchAt=function(x,z){
    for(var i=0;i<T.patches.length;i++){var p=T.patches[i];
      if(x>=p.x0&&x<=p.x1&&z>=p.z0&&z<=p.z1)return p;}
    return null;
  };
  /* 갯벌(조수) 정도 — wet 표시한 패치 안에서 해발 3m 이하는 1, 7m 이상은 0 으로 부드럽게 잇는다.
     (해발 5m 를 딱 자르면 2~5m 갯벌에서 칸마다 값이 뒤집혀 줄무늬가 된다.) */
  T.wetness=function(x,z){
    for(var i=0;i<T.patches.length;i++){var p=T.patches[i];
      if(!p.wet)continue;
      var h=T.ph(p,x,z);
      if(h===null)continue;
      var e=T.base+h, t=(e-3.0)/4.0;
      return t<=0?1:(t>=1?0:1-t*t*(3-2*t));
    }
    return 0;
  };
  /* 갯벌 여부(나무 배치 등 참·거짓 판정) */
  T.wet=function(x,z){return T.wetness(x,z)>=0.5;};
  /* 나무가 없는 지형(화산 암봉)으로 표시한 패치 안인가 */
  T.bare=function(x,z){
    for(var i=0;i<T.patches.length;i++){var p=T.patches[i];
      if(!p.bare)continue;
      if(x>=p.x0&&x<=p.x1&&z>=p.z0&&z<=p.z1)return true;}
    return false;
  };
  /* 지역 중심 기준 상대 고도(m). 패치가 있으면 패치가 우선, 없으면 지역 격자. */
  T.h=function(x,z){
    if(T.patches.length){
      for(var i=0;i<T.patches.length;i++){var h=T.ph(T.patches[i],x,z);if(h!==null)return h;}
    }
    return T.hb(x,z);
  };
  /* 절대 고도(m) — 색 띠·보고용 */
  T.elev=function(x,z){return T.base+T.h(x,z);};
  T.gradient=function(x,z,e){e=e||30;return[(T.h(x+e,z)-T.h(x-e,z))/(2*e),(T.h(x,z+e)-T.h(x,z-e))/(2*e)];};

  /* 건물·블록 바닥 정합: 발자국(폴리곤)의 최저 고도보다 foundation 만큼 더 내려 세우고,
     윗면은 발자국 최고 고도 + 높이 로 둔다 → 경사면에서도 허공에 뜨거나 파묻히지 않는다. */
  T.foot=function(pts,height,foundation){
    var lo=Infinity,hi=-Infinity,i,p,h;
    for(i=0;i<pts.length;i++){
      p=pts[i];h=T.h(p.x!==undefined?p.x:p[0],p.y!==undefined?p.y:p[1]);
      if(h<lo)lo=h;if(h>hi)hi=h;
    }
    if(!isFinite(lo)){lo=0;hi=0;}
    var f=(foundation===undefined?2.0:foundation);
    return {bottom:lo-f,top:hi+height,lo:lo,hi:hi,relief:hi-lo};
  };

  /* 고도 띠: 낮은 곳은 모래·녹지, 300m 이상은 숲, 900m 이상 고산 갈색, 1,200m 이상 바위색 */
  function ramp(e){
    if(e<2)return[0.86,0.83,0.70];
    if(e<60)return[0.80,0.83,0.66];
    if(e<150)return[0.72,0.79,0.58];
    if(e<300)return[0.62,0.73,0.48];
    if(e<500)return[0.53,0.66,0.42];
    if(e<700)return[0.44,0.58,0.37];
    if(e<900)return[0.40,0.49,0.34];
    if(e<1100)return[0.50,0.47,0.38];
    if(e<1400)return[0.60,0.54,0.46];
    return[0.72,0.68,0.62];
  }

  /* 지면 레이어(도로·녹지·물)도 같은 햇빛 방향 음영을 쓰게 하는 계수 */
  var SUN=new THREE.Vector3(0.55,0.40,0.50).normalize();
  T.shade=function(x,z,e){
    if(!T.ok)return 1;
    var gr=T.gradient(x,z,e||140);
    var nx=-gr[0],nz=-gr[1],L=Math.sqrt(nx*nx+1+nz*nz);
    var d=Math.max(0,(nx*SUN.x+SUN.y+nz*SUN.z)/L);
    var slope=Math.sqrt(gr[0]*gr[0]+gr[1]*gr[1]);
    return (0.40+1.00*d)*(1-0.22*Math.min(1,Math.max(0,(slope-0.35)/1.2)));
  };
  /* 레이어 색(16진) × 음영 → 선형 공간 RGB */
  T.tint=function(hex,x,z){
    var c=T._c||(T._c=new THREE.Color());
    c.setHex(hex);
    var s=T.shade(x,z);
    return [Math.min(1,c.r*s),Math.min(1,c.g*s),Math.min(1,c.b*s)];
  };

  /* 지형 한 점의 버텍스 색(선형 공간) — 기본 메시와 패치 메시가 같은 식을 쓴다 */
  T.vcol=function(x,z,h,e,cs,quiet){
    var sun=SUN;
    var gr=T.gradient(x,z,cs);
    var nx=-gr[0],nz=-gr[1],L=Math.sqrt(nx*nx+1+nz*nz);
    var nnx=nx/L,ny=1/L,nnz=nz/L;
    var dlit=Math.max(0,nnx*sun.x+ny*sun.y+nnz*sun.z);
    var r;
    if(quiet){
      /* 1214_PM_01 명소 패치 메시: 격자 칸이 30~60m 로 촘촘해, 기본 메시용 '평지/경사' 색 섞기(flat)를
         쓰면 경사 추정이 칸마다 흔들려 줄무늬가 된다. 패치에서는 고도 띠(±6m 완만)와 넓은 창(120m)의
         바위색만 쓰고, 음영 대비도 낮춘다. */
      var r0=ramp(e-6),r1=ramp(e),r2=ramp(e+6);
      r=[(r0[0]+r1[0]+r2[0])/3,(r0[1]+r1[1]+r2[1])/3,(r0[2]+r1[2]+r2[2])/3];
      /* 갯벌(순천만): 지형 자체를 흙색으로 칠한다 — 지면 폴리곤과 지형이 같은 색이어야
         완만한 갯벌에서 두 면이 어긋나도 줄무늬가 보이지 않는다. */
      var wt=T.wetness?T.wetness(x,z):0;
      if(wt>0){var wm=0.76*wt;r=[r[0]*(1-wm)+0.62*wm,r[1]*(1-wm)+0.57*wm,r[2]*(1-wm)+0.45*wm];}
      var gw=T.gradient(x,z,120), sw=Math.sqrt(gw[0]*gw[0]+gw[1]*gw[1]);
      var rock=Math.min(0.45,Math.max(0,(sw-0.55)*0.8));
      r=[r[0]*(1-rock)+0.50*rock,r[1]*(1-rock)+0.45*rock,r[2]*(1-rock)+0.40*rock];
      var sh2=0.60+0.40*dlit;
      return [Math.pow(Math.min(1,r[0]*sh2),2.2),Math.pow(Math.min(1,r[1]*sh2),2.2),Math.pow(Math.min(1,r[2]*sh2),2.2)];
    }
    var slope=Math.sqrt(gr[0]*gr[0]+gr[1]*gr[1]);
    var sh=0.40+1.00*dlit;
    sh*=1-0.22*Math.min(1,Math.max(0,(slope-0.35)/1.2));
    var hash=Math.sin(x*0.0131+z*0.0173)*43758.5453; hash=hash-Math.floor(hash);
    sh*=0.95+0.10*hash;
    r=ramp(e);
    var flat=1-smooth01(0.03,0.22,slope);
    r=[r[0]*(1-flat*0.85)+0.84*flat*0.85,r[1]*(1-flat*0.85)+0.83*flat*0.85,r[2]*(1-flat*0.85)+0.76*flat*0.85];
    var rock2=Math.min(0.55,Math.max(0,(slope-0.45)*0.9));
    r=[r[0]*(1-rock2)+0.50*rock2,r[1]*(1-rock2)+0.45*rock2,r[2]*(1-rock2)+0.40*rock2];
    return [Math.pow(Math.min(1,r[0]*sh),2.2),Math.pow(Math.min(1,r[1]*sh),2.2),Math.pow(Math.min(1,r[2]*sh),2.2)];
  };

  /* 지형 메시: 고도 격자를 그대로 올린 격자(법선 계산 → 햇빛 방향 음영) */
  T.groundGeometry=function(size,seg){
    seg=seg||96;T.mseg=seg;T.msize=size||20000;T.mhalf=(size||20000)/2;
    var g=new THREE.BufferGeometry(),half=size/2,P=[],C=[],I=[],i,j;
    for(j=0;j<=seg;j++){
      var z=-half+size*j/seg;
      for(i=0;i<=seg;i++){
        var x=-half+size*i/seg, h=T.h(x,z), e=T.base+h;
        var c=T.vcol(x,z,h,e,Math.max(30,size/seg));
        P.push(x,h-0.35,z);
        C.push(c[0],c[1],c[2]);
      }
    }
    var cell=size/seg;
    for(j=0;j<seg;j++)for(i=0;i<seg;i++){
      /* 1214_PM_01: 명소 패치가 덮는 칸은 비운다 — 패치 메시가 그 자리를 채운다 */
      if(T.patches.length){
        var cx=-half+cell*(i+0.5), cz=-half+cell*(j+0.5);
        if(T.patchAt(cx,cz))continue;
      }
      var a=j*(seg+1)+i,b=a+1,c2=a+seg+1,d=c2+1;
      I.push(a,c2,b,b,c2,d);
    }
    g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
    g.setIndex(I);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  };
  /* 1214_PM_01 명소 패치 메시 — 패치 격자 그대로 + 바깥 한 겹(기본 메시 칸)을 덮는 칼라.
     칼라 높이는 지역 격자 높이(살짝 아래)로 두어 기본 메시와 겹쳐도 z-싸움 없이 이어진다. */
  T.patchGeometries=function(){
    var out=[];
    T.patches.forEach(function(p){
      var n=p.n, dx=p.dx, dz=p.dz, cell=Math.max(20,Math.min(60,p.cell||30));
      var ce=Math.max(3,Math.ceil(300/Math.max(dx,dz)));      /* 칼라 = 300m(기본 메시 한 칸) */
      var N=n+2*ce, i, j, k=0;
      var Y=new Float32Array(N*N), R=new Float32Array(N*N), G=new Float32Array(N*N), B=new Float32Array(N*N);
      for(j=0;j<N;j++){
        var z=p.z0+(j-ce)*dz;
        for(i=0;i<N;i++,k++){
          var x=p.x0+(i-ce)*dx, hh, below=0;
          if(i>=ce&&i<ce+n&&j>=ce&&j<ce+n){
            var u=i-ce, v=j-ce, gk=v*n+u, gr=p.grid;
            hh=gr[gk]*p.mul+p.yoff;
            var t=Math.min(u,v,n-1-u,n-1-v)/p.mg, w=t>=1?1:(t<=0?0:t*t*(3-2*t));
            if(w<1)hh=hh*w+T.hout(p,x,z)*(1-w);
          }else{
            hh=T.hout(p,x,z);below=0.35;   /* 칼라는 기본 메시보다 35cm 아래 — 겹쳐도 z-싸움 없음 */
          }
          var c=T.vcol(x,z,hh,T.base+hh,Math.max(cell*2,90),true);
          Y[k]=hh-0.35-below;R[k]=c[0];G[k]=c[1];B[k]=c[2];
        }
      }
      /* 색을 한 칸(3x3) 평균해 칸마다 색이 어긋나 생기는 미세한 물결(모아레)을 없앤다 */
      var R2=new Float32Array(N*N), G2=new Float32Array(N*N), B2=new Float32Array(N*N);
      for(j=0;j<N;j++)for(i=0;i<N;i++){
        var sr=0,sg=0,sb=0,cnt=0;
        for(var jj=Math.max(0,j-1);jj<=Math.min(N-1,j+1);jj++)for(var ii=Math.max(0,i-1);ii<=Math.min(N-1,i+1);ii++){
          var q=jj*N+ii;sr+=R[q];sg+=G[q];sb+=B[q];cnt++;}
        var m=j*N+i;R2[m]=sr/cnt;G2[m]=sg/cnt;B2[m]=sb/cnt;
      }
      var P=new Float32Array(N*N*3), C=new Float32Array(N*N*3), I=[];
      for(k=0;k<N*N;k++){
        P[k*3]=p.x0+(k%N-ce)*dx;P[k*3+1]=Y[k];P[k*3+2]=p.z0+(((k/N)|0)-ce)*dz;
        C[k*3]=R2[k];C[k*3+1]=G2[k];C[k*3+2]=B2[k];
      }
      for(j=0;j<N-1;j++)for(i=0;i<N-1;i++){
        var a=j*N+i,b=a+1,c2=a+N,d=c2+1;   /* 행 간격은 N (a+N+1 로 두면 칸이 한 칸씩 밀려 대각선 줄무늬가 된다) */
        I.push(a,c2,b,b,c2,d);
      }
      var g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
      g.setIndex(I);g.computeVertexNormals();g.computeBoundingSphere();
      out.push(g);
    });
    return out;
  };
  /* 1214_PM_01 패치 수면 — 바다에 선 명소(성산일출봉·독도)의 수면 판.
     기본 바닥 판(0xe8ebe3)은 지역 상대고도 0 에 깔리므로, 해수면(절대 0m)을 따로 깐다. */
  T.patchSeaGeometries=function(){
    var out=[];
    T.patches.forEach(function(p){
      if(!p.sea)return;
      var g=new THREE.PlaneGeometry(60000,60000,24,24);
      g.rotateX(-Math.PI/2);
      /* 수면은 해발 0m 보다 0.6m 위 — 고도 0m 인 갯벌·암초 바닥이 수면을 뚫고 모래색으로 보이지 않게 */
      g.translate((p.x0+p.x1)/2,-T.base+0.6,(p.z0+p.z1)/2);
      out.push(g);
    });
    return out;
  };
  /* 1206_PM_70: 지면 레이어(녹지·숲·물)가 지형 메시와 '같은 면'을 쓰도록, 메시의 삼각분할 그대로 보간한다.
     지형 메시는 20000m 정사각을 seg 칸으로 나누고 대각선을 (i+1,j)-(i,j+1)로 긋는다(groundGeometry의 인덱스 순서).
     기존 지면은 T.h(217m 격자 이중선형)를 써서 메시와 최대 수 m 어긋났고, 그 차이만큼 지면이 지형에 묻혀
     완만한 구릉의 녹지가 사라졌다(경주 47130 실측). */
  T.meshH=function(x,z){
    if(!T.ok)return 0;
    if(T.patches.length){
      for(var q=0;q<T.patches.length;q++){var ph=T.phm(T.patches[q],x,z);if(ph!==null)return ph;}
    }
    if(!T.mseg)return T.h(x,z);
    var cell=T.msize/T.mseg,half=T.mhalf;
    var u=(x+half)/cell,v=(z+half)/cell;
    var i=Math.floor(u),j=Math.floor(v),fx=u-i,fz=v-j;
    function hg(a,b){return T.h(-half+a*cell,-half+b*cell);}
    if(fx+fz<=1){var ha=hg(i,j),hb=hg(i+1,j),hc=hg(i,j+1);return ha+fx*(hb-ha)+fz*(hc-ha);}
    var hd=hg(i+1,j+1),hb2=hg(i+1,j),hc2=hg(i,j+1);
    return hd+(1-fx)*(hc2-hd)+(1-fz)*(hb2-hd);
  };
  /* 조명을 다시 받지 않고(과노출 방지) 구운 음영을 그대로 쓴다 — 저사양에도 부담이 적다 */
  T.material=function(){
    return new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:true});
  };
  /* 저사양: 지형 격자 해상도만 낮춘다(건물·바닥 정합 값은 그대로) */
  T.low=function(){try{return !!(window.LowPower&&window.LowPower.isLow&&window.LowPower.isLow());}catch(e){return false;}};
  T.segments=function(base){return T.low()?Math.max(24,Math.round((base||96)*0.5)):(base||96);};

  window.Terrain3D=T;
})();
