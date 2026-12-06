/* 1205_PM_44 사진 모드 — 지도 UI 숨김 · 화면 PNG 저장 · 출처 문구 자동 합성
 *
 *  · 진입: 모바일 FAB·PC 컨트롤의 '📷' 버튼(또는 ESC 로 나가기)
 *  · 사진 모드에서는 캔버스만 남기고 모든 지도 UI(검색·패널·탭바·사이드 버튼·출처 바)를 숨긴다.
 *  · 저장: WebGL 캔버스를 오프스크린 2D 캔버스에 그린 뒤 하단에 지역명·출처·촬영 시각을 합성해
 *    '<지역명>_3D지도_<날짜>.png' 로 내려받는다. 저장 이미지에는 사진 모드 버튼(HTML)이 들어가지 않는다.
 *  · 외부 요청·사용자 위치 사용 없음(캔버스 픽셀과 로컬 시계만 사용).
 */
(function(){
'use strict';
if(window.__pm44) return;
window.__pm44=1;

var SERVICE='바로보기 3D 지도';
var CREDIT='© OpenStreetMap contributors (ODbL 1.0) · 건축물대장(공공데이터포털) · '+SERVICE;
var FONT='-apple-system,BlinkMacSystemFont,"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo","AppleGothic",sans-serif';
var on=false, busy=false, lastFile='';

/* ── 전역 객체 찾기(모바일 app.html·PC 지역 페이지 공통) ── */
function getR(){
  try{if(window.__renderer&&window.__renderer.domElement)return window.__renderer;}catch(e){}
  try{if(typeof renderer!=='undefined'&&renderer&&renderer.domElement){window.__renderer=renderer;return renderer;}}catch(e){}
  return null;
}
function getScene(){try{if(typeof scene!=='undefined')return scene;}catch(e){}return null;}
function getCam(){try{if(typeof camera!=='undefined')return camera;}catch(e){}return null;}

/* ── 지역명 ── */
function regionName(){
  var prov='',name='';
  try{if(typeof REG!=='undefined'&&REG){prov=String(REG.province||'').trim();name=String(REG.name||'').trim();}}catch(e){}
  if(name){
    if(prov&&name.indexOf(prov)<0&&name.indexOf(prov.split(' ')[0])<0)return prov+' '+name;
    return name;
  }
  var b=document.querySelector('.brand-badge');
  if(b&&b.textContent&&b.textContent.trim())return b.textContent.trim();
  var t=String(document.title||'');
  var m=t.split(' 3D')[0];
  if(m&&m.trim()&&m.indexOf('대한민국')<0)return m.trim();
  return '대한민국';
}

/* ── 파일명·시각 ── */
function p2(n){return n<10?'0'+n:''+n;}
function tzName(d){
  var m=-d.getTimezoneOffset();
  if(m===540)return 'KST';
  if(m%60===0)return 'UTC'+(m>=0?'+':'-')+Math.abs(m/60);
  return 'UTC'+(m>=0?'+':'-')+(Math.abs(m)/60).toFixed(1);
}
function stamp(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())+' '+p2(d.getHours())+':'+p2(d.getMinutes())+' '+tzName(d);}
function fileName(region,d){
  var r=String(region||'지도').replace(/[\\/:*?"<>|]/g,'').replace(/\s+/g,' ').trim()||'지도';
  return r+'_3D지도_'+d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())+'.png';
}

/* ── 하단 출처 바 합성 ── */
function wrapLines(ctx,text,maxW){
  var parts=String(text).split(' · '),lines=[],cur='',i,piece;
  for(i=0;i<parts.length;i++){
    piece=(cur?cur+' · ':'')+parts[i];
    if(cur&&ctx.measureText(piece).width>maxW){lines.push(cur);cur=parts[i];}
    else cur=piece;
  }
  if(cur)lines.push(cur);
  return lines;
}
function compose(ctx,W,H,region,now){
  var glW=arguments[5]||W;
  var pr=glW>0?W/glW:1;                      /* 장치 픽셀 / CSS 픽셀 */
  var cssW=glW>0?glW:W;
  var f=Math.max(12,Math.min(21,cssW*0.032))*pr;   /* 기본 글자 크기(장치 px) */
  var fCredit=f*0.84, fStamp=f*0.76, pad=Math.round(f*0.95), maxW=W-pad*2;
  var lines=[],scale;
  for(scale=1;scale>=0.7;scale-=0.05){
    ctx.font='600 '+(fCredit*scale).toFixed(1)+'px '+FONT;
    lines=wrapLines(ctx,CREDIT,maxW);
    if(lines.length<=2)break;
  }
  fCredit=fCredit*Math.max(scale,0.7);
  if(lines.length===2){                       /* 두 줄이면 폭이 비슷하게 나누어 고아 줄을 줄인다 */
    var parts=CREDIT.split(' · '),best=null,bestDiff=1e9;
    for(var k=1;k<parts.length;k++){
      var l1=parts.slice(0,k).join(' · '),l2=parts.slice(k).join(' · ');
      var w1=ctx.measureText(l1).width,w2=ctx.measureText(l2).width;
      if(w1<=maxW&&w2<=maxW&&Math.abs(w1-w2)<bestDiff){bestDiff=Math.abs(w1-w2);best=[l1,l2];}
    }
    if(best)lines=best;
  }
  var lh=fCredit*1.34, gap=Math.round(f*0.16);
  var barH=Math.round(pad*0.9+f*1.26+gap+lines.length*lh+pad*0.72);
  if(barH>H*0.42){barH=Math.round(H*0.42);}       /* 작은 화면에서 바가 과도해지지 않게 */

  ctx.save();
  /* 지도 위에서도 읽히도록 아래로 짙어지는 스크림 */
  var scrimH=Math.round(Math.min(H*0.42,barH+f*5));
  var g=ctx.createLinearGradient(0,H-scrimH,0,H);
  g.addColorStop(0,'rgba(15,23,42,0)');
  g.addColorStop(0.55,'rgba(15,23,42,0.34)');
  g.addColorStop(1,'rgba(15,23,42,0.70)');
  ctx.fillStyle=g;ctx.fillRect(0,H-scrimH,W,scrimH);
  ctx.fillStyle='rgba(15,23,42,0.52)';ctx.fillRect(0,H-barH,W,barH);
  ctx.fillStyle='rgba(255,255,255,0.22)';ctx.fillRect(0,H-barH,W,Math.max(1,Math.round(pr)));

  ctx.shadowColor='rgba(0,0,0,0.45)';ctx.shadowBlur=Math.max(2,f*0.16);
  ctx.textBaseline='alphabetic';
  var y=H-barH+Math.round(pad*0.9)+Math.round(f*0.98);

  /* 1줄: 지역명(굵게, 흰색) + 촬영 시각(오른쪽) */
  ctx.textAlign='left';ctx.fillStyle='#ffffff';
  ctx.font='800 '+f.toFixed(1)+'px '+FONT;
  ctx.fillText(region,W===0?0:pad,y);
  ctx.textAlign='right';ctx.fillStyle='rgba(255,255,255,0.90)';
  ctx.font='600 '+fStamp.toFixed(1)+'px '+FONT;
  ctx.fillText(stamp(now),W-pad,y);

  /* 2줄 이후: 출처 문구(전체 문자열 그대로) */
  ctx.textAlign='left';ctx.fillStyle='rgba(255,255,255,0.94)';
  ctx.font='600 '+fCredit.toFixed(1)+'px '+FONT;
  for(var i=0;i<lines.length;i++){
    var ly=y+gap+Math.round(lh*(i+1))-Math.round(lh*0.32);
    if(ly>H-Math.round(pad*0.30))break;
    ctx.fillText(lines[i],pad,ly);
  }

  /* 우상단 워터마크(반투명 서비스명) */
  ctx.textAlign='right';ctx.fillStyle='rgba(255,255,255,0.82)';
  ctx.shadowColor='rgba(15,23,42,0.55)';ctx.shadowBlur=Math.max(3,f*0.22);
  ctx.font='800 '+fStamp.toFixed(1)+'px '+FONT;
  ctx.fillText(SERVICE,W-pad,pad+Math.round(fStamp*0.95));
  ctx.restore();
}

/* ── 화면 캡처 ── */
function grab(cb){
  var r=getR();
  if(!r){toast('지도를 아직 불러오지 못했어요');return;}
  /* rAF 안에서 render 직후 동기 캡처: preserveDrawingBuffer 가 없어도 버퍼가 살아 있다 */
  var raf=window.requestAnimationFrame||function(fn){return setTimeout(fn,16);};
  raf(function(){
    var sc=getScene(),cam=getCam(),gl=r.domElement;
    try{if(sc&&cam)r.render(sc,cam);}catch(e){}
    var W=gl.width||gl.clientWidth,H=gl.height||gl.clientHeight;
    if(!W||!H){toast('화면 크기를 읽지 못했어요');return;}
    var cv=document.createElement('canvas');cv.width=W;cv.height=H;
    var ctx=cv.getContext('2d');
    ctx.drawImage(gl,0,0,W,H);
    if(isBlank(ctx,W,H)&&sc&&cam){          /* 첫 캡처가 비면 한 번 더 */
      try{r.render(sc,cam);}catch(e){}
      ctx.drawImage(gl,0,0,W,H);
    }
    var region=regionName(),now=new Date();
    compose(ctx,W,H,region,now,gl.clientWidth||W);
    cb(cv,fileName(region,now),region,now);
  });
}
function isBlank(ctx,W,H){
  try{
    var d=ctx.getImageData(0,0,W,H).data,step=Math.max(4,Math.round((W*H)/4000))*4,a=d[0],b=d[1],c=d[2];
    for(var i=0;i<d.length;i+=step){if(Math.abs(d[i]-a)>6||Math.abs(d[i+1]-b)>6||Math.abs(d[i+2]-c)>6)return false;}
    return true;
  }catch(e){return false;}
}

/* ── 내려받기 ── */
function save(cv,name){
  var done=function(blob){
    if(!blob){toast('이미지를 만들지 못했어요');return;}
    var u=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=u;a.download=name;a.rel='noopener';a.style.display='none';
    (document.body||document.documentElement).appendChild(a);
    a.click();
    setTimeout(function(){try{URL.revokeObjectURL(u);}catch(e){}if(a.parentNode)a.parentNode.removeChild(a);},4000);
    lastFile=name;
    toast('사진을 저장했어요 · '+name);
  };
  if(cv.toBlob)cv.toBlob(done,'image/png');
  else{done(null);}
}

/* ── UI ── */
var styleEl=null;
function injectStyle(){
  if(styleEl)return;
  styleEl=document.createElement('style');styleEl.id='pm44-style';
  styleEl.textContent=[
    /* 사진 모드: 캔버스와 사진 모드 오버레이만 남긴다 */
    'html.pm44-photo body>*:not(canvas):not(#gl):not(#pm-root){display:none!important}',
    'html.pm44-photo body #gl>*:not(canvas){display:none!important}',
    'html.pm44-photo #pmEntry{display:none!important}',
    '#pm-root{position:fixed;inset:auto 0 0 0;z-index:2147483000;pointer-events:none}',
    '#pm-entry{pointer-events:auto}',
    '#pm-root .pm-bar{position:fixed;right:calc(12px + env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));display:flex;gap:8px;pointer-events:auto}',
    '#pm-root .pm-bar button{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:46px;padding:0 18px;border:1px solid rgba(255,255,255,.28);border-radius:999px;background:rgba(15,23,42,.55);color:#fff;font:800 14px/1 '+FONT+';letter-spacing:.2px;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 6px 18px rgba(15,23,42,.28);cursor:pointer}',
    '#pm-root .pm-bar button:active{transform:scale(.96)}',
    '#pm-root .pm-bar #pm-shot{background:rgba(2,132,199,.78);border-color:rgba(255,255,255,.45);padding:0 22px}',
    '#pm-root .pm-bar button[disabled]{opacity:.6}',
    '#pm-root .pm-live{position:fixed;left:calc(10px + env(safe-area-inset-left,0px));bottom:calc(70px + env(safe-area-inset-bottom,0px));max-width:calc(100% - 20px);color:rgba(255,255,255,.88);font:600 10px/1.3 '+FONT+';text-shadow:0 1px 3px rgba(0,0,0,.7);pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#pm-root .pm-hint{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top,0px));transform:translateX(-50%);padding:8px 14px;border-radius:999px;background:rgba(15,23,42,.55);color:#fff;font:700 12px/1.2 '+FONT+';backdrop-filter:blur(6px);pointer-events:none;transition:opacity .5s ease;white-space:nowrap}',
    '#pm-root .pm-toast{position:fixed;left:50%;bottom:calc(80px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);padding:10px 16px;border-radius:12px;background:rgba(15,23,42,.86);color:#fff;font:700 13px/1.3 '+FONT+';pointer-events:none;max-width:86vw;text-align:center}'
  ].join('\n');
  (document.head||document.documentElement).appendChild(styleEl);
}
var root=null,hintEl=null,toastEl=null,toastT=0;
function ui(){
  if(root)return root;
  root=document.createElement('div');root.id='pm-root';
  root.innerHTML='<div class="pm-bar"><button type="button" id="pm-shot" aria-label="사진으로 저장">📷 촬영</button><button type="button" id="pm-exit" aria-label="사진 모드 나가기">✕ 나가기</button></div>'
    +'<div class="pm-live">© OpenStreetMap contributors (ODbL 1.0)</div>'
    +'<div class="pm-hint" style="display:none">📷 사진 모드 · 화면을 끌어 구도를 잡고 [촬영]</div>';
  document.body.appendChild(root);
  root.querySelector('#pm-shot').addEventListener('click',function(ev){ev.preventDefault();ev.stopPropagation();doShot();});
  root.querySelector('#pm-exit').addEventListener('click',function(ev){ev.preventDefault();ev.stopPropagation();exit();});
  hintEl=root.querySelector('.pm-hint');
  var live=root.querySelector('.pm-live');live.style.display='none';
  return root;
}
function toast(msg){
  if(!root)return;
  if(!toastEl){toastEl=document.createElement('div');toastEl.className='pm-toast';root.appendChild(toastEl);}
  toastEl.textContent=msg;toastEl.style.display='block';
  clearTimeout(toastT);toastT=setTimeout(function(){if(toastEl)toastEl.style.display='none';},3200);
}
function doShot(){
  if(busy)return;busy=true;
  var b=root&&root.querySelector('#pm-shot');
  if(b){b.disabled=true;b.textContent='저장 중…';}
  try{
    grab(function(cv,name){
      save(cv,name);
      busy=false;
      if(b){b.disabled=false;b.textContent='📷 촬영';}
    });
  }catch(e){
    busy=false;if(b){b.disabled=false;b.textContent='📷 촬영';}
    toast('사진을 저장하지 못했어요');
  }
}

/* ── 진입·나가기 ── */
function enter(){
  if(on)return;on=true;
  injectStyle();ui();
  document.documentElement.classList.add('pm44-photo');
  if(root.querySelector('.pm-live'))root.querySelector('.pm-live').style.display='block';
  hintEl.style.display='block';hintEl.style.opacity='1';
  setTimeout(function(){if(hintEl){hintEl.style.opacity='0';setTimeout(function(){if(hintEl)hintEl.style.display='none';},600);}},3400);
  try{window.dispatchEvent(new CustomEvent('pm44-enter'));}catch(e){}
  return true;
}
function exit(){
  if(!on)return;on=false;
  document.documentElement.classList.remove('pm44-photo');
  if(root){var l=root.querySelector('.pm-live');if(l)l.style.display='none';}
  if(hintEl)hintEl.style.display='none';
  if(toastEl)toastEl.style.display='none';
  try{window.dispatchEvent(new CustomEvent('pm44-exit'));}catch(e){}
}
function toggle(){on?exit():enter();}

/* ── 진입 버튼(모바일 FAB·PC 컨트롤에 붙인다) ── */
function mountEntry(){
  if(document.getElementById('pmEntry'))return;
  var b=document.createElement('button');b.type='button';b.id='pmEntry';
  b.setAttribute('aria-label','사진 모드로 보기');b.title='사진 모드 (지도 UI 숨기고 PNG 저장)';
  b.textContent='📷';
  var fab=document.getElementById('fab');
  var ctrl=document.getElementById('controls');
  if(fab){                       /* 모바일: 기존 FAB 열에 48px 원형 버튼으로 */
    b.style.cssText='';
    fab.appendChild(b);
  }else if(ctrl){                /* PC: 기존 컨트롤에 같은 모양 버튼 */
    b.className='ctrl-btn';
    b.textContent='📷 사진';
    ctrl.appendChild(b);
  }else{
    b.style.cssText='position:fixed;right:14px;bottom:calc(72px + env(safe-area-inset-bottom,0px));z-index:9999;width:48px;height:48px;border-radius:50%;border:1px solid rgba(15,23,42,.14);background:rgba(255,255,255,.94);font-size:19px;box-shadow:0 4px 14px rgba(15,23,42,.18);cursor:pointer';
    document.body.appendChild(b);
  }
  b.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();enter();});
}

/* ── 시작 ── */
function boot(){
  try{injectStyle();}catch(e){}
  try{mountEntry();}catch(e){}
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'&&on){exit();}
    else if((e.key==='p'||e.key==='P')&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!/^(INPUT|TEXTAREA|SELECT)$/.test((e.target&&e.target.tagName)||'')){toggle();}
  });
  /* 렌더러가 늦게 생기는 페이지 대비 */
  var tries=0,iv=setInterval(function(){tries++;if(getR()||tries>60)clearInterval(iv);},500);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);
else boot();

/* 테스트·자동화용 */
window.PhotoMode={
  enter:enter, exit:exit, toggle:toggle,
  shot:function(){doShot();},
  isOn:function(){return on;},
  region:regionName,
  credit:function(){return CREDIT;},
  lastFile:function(){return lastFile;},
  renderer:function(){return getR();}
};
})();
