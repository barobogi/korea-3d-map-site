/* 1205_PM_45 산·구릉 지형 입체감 — 지역별 고도 격자(b/<코드>/terrain_m.json.gz)를 읽어
   지형 메시·건물 바닥 정합에 쓰는 공용 모듈. 데이터 원천: AWS Mapzen Terrain Tiles(SRTM·GMTED2010·ETOPO1),
   출처 표기는 ATTRIBUTION.md §2(지형 고도)와 같다. 위치(GPS)는 쓰지 않는다 — 격자는 지역 중심 기준 상대 좌표다. */
(function(){
  var T={loaded:false,ok:false,code:'',n:0,step:0,lon0:0,lat0:0,base:0,grid:null,
         clon:0,clat:0,kx:44100,kz:111000,R:0,detail:1,url:''};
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
  T.reset=function(){_p=null;T.ok=false;T.loaded=false;T.grid=null;T.n=0;T.mseg=0;};

  /* 지역 중심 기준 상대 고도(m). 격자 밖은 0(평지)으로 부드럽게 잇는다. */
  T.h=function(x,z){
    if(!T.ok)return 0;
    var u=((T.clon+x/T.kx)-T.lon0)/T.step, v=(T.lat0-(T.clat-z/T.kz))/T.step;
    if(u<0||v<0||u>T.n-1||v>T.n-1)return 0;
    var i=u>=T.n-1?T.n-2:(u|0), j=v>=T.n-1?T.n-2:(v|0), fx=u-i, fz=v-j, n=T.n, g=T.grid, k=j*n+i;
    var a=g[k],b=g[k+1],c=g[k+n],d=g[k+n+1];
    var h=((a*(1-fx)+b*fx)*(1-fz)+(c*(1-fx)+d*fx)*fz);
    var r=Math.sqrt(x*x+z*z);
    return h*(1-smooth(T.R*0.86,T.R*0.995,r));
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

  /* 지형 메시: 고도 격자를 그대로 올린 격자(법선 계산 → 햇빛 방향 음영) */
  T.groundGeometry=function(size,seg){
    seg=seg||96;T.mseg=seg;T.msize=size||20000;T.mhalf=(size||20000)/2;
    var g=new THREE.BufferGeometry(),half=size/2,P=[],C=[],I=[],i,j;
    var sun=new THREE.Vector3(0.55,0.40,0.50).normalize();
    for(j=0;j<=seg;j++){
      var z=-half+size*j/seg;
      for(i=0;i<=seg;i++){
        var x=-half+size*i/seg, h=T.h(x,z), e=T.base+h;
        var gr=T.gradient(x,z,Math.max(30,size/seg));
        var nx=-gr[0],nz=-gr[1],L=Math.sqrt(nx*nx+1+nz*nz);
        var nnx=nx/L,ny=1/L,nnz=nz/L;
        var dlit=Math.max(0,nnx*sun.x+ny*sun.y+nnz*sun.z);
        var slope=Math.sqrt(gr[0]*gr[0]+gr[1]*gr[1]);
        var sh=0.40+1.00*dlit;                    /* 경사 방향 음영 */
        sh*=1-0.22*Math.min(1,Math.max(0,(slope-0.35)/1.2)); /* 급한 면은 조금 어둡게 */
        var hash=Math.sin(x*0.0131+z*0.0173)*43758.5453; hash=hash-Math.floor(hash);
        sh*=0.95+0.10*hash;                       /* 원거리 단색 면이 밋밋하지 않게 미세 변화 */
        var r=ramp(e);
        /* 평평한 땅(도시·농지)은 따뜻한 회색, 경사면은 숲색 — 도시가 초원처럼 보이지 않게 */
        var flat=1-smooth01(0.03,0.22,slope);
        r=[r[0]*(1-flat*0.85)+0.84*flat*0.85,r[1]*(1-flat*0.85)+0.83*flat*0.85,r[2]*(1-flat*0.85)+0.76*flat*0.85];
        /* 기울기가 급한 곳은 바위색을 살짝 섞어 능선이 드러나게 한다 */
        var rock=Math.min(0.55,Math.max(0,(slope-0.45)*0.9));
        r=[r[0]*(1-rock)+0.50*rock,r[1]*(1-rock)+0.45*rock,r[2]*(1-rock)+0.40*rock];
        P.push(x,h-0.35,z);
        /* 버텍스 색은 선형 공간으로 넣는다(출력 sRGB 변환에서 밝아지지 않게) */
        C.push(Math.pow(Math.min(1,r[0]*sh),2.2),Math.pow(Math.min(1,r[1]*sh),2.2),Math.pow(Math.min(1,r[2]*sh),2.2));
      }
    }
    for(j=0;j<seg;j++)for(i=0;i<seg;i++){
      var a=j*(seg+1)+i,b=a+1,c=a+seg+1,d=c+1;
      I.push(a,c,b,b,c,d);
    }
    g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
    g.setIndex(I);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  };
  /* 1206_PM_70: 지면 레이어(녹지·숲·물)가 지형 메시와 '같은 면'을 쓰도록, 메시의 삼각분할 그대로 보간한다.
     지형 메시는 20000m 정사각을 seg 칸으로 나누고 대각선을 (i+1,j)-(i,j+1)로 긋는다(groundGeometry의 인덱스 순서).
     기존 지면은 T.h(217m 격자 이중선형)를 써서 메시와 최대 수 m 어긋났고, 그 차이만큼 지면이 지형에 묻혀
     완만한 구릉의 녹지가 사라졌다(경주 47130 실측). */
  T.meshH=function(x,z){
    if(!T.ok)return 0;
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
