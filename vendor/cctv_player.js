/* 1205_PM_31: ITS CCTV HLS 재생기 (모바일·PC 공용, 외부 CDN 없음)
 *
 * - Safari 처럼 HLS 를 네이티브로 재생하는 브라우저: <video src> 로 바로 재생
 * - Chrome·Edge·Android 처럼 MSE 가 되는 브라우저: 저장소에 동봉한 vendor/hls.light.min.js 로 재생
 *   (hls.js 는 처음 영상을 열 때 한 번만 받는다 — 페이지 로딩 비용 없음)
 * - 불러오는 중/오류/재시도 안내를 화면 안에 보여 주고, 닫으면 hls.destroy() 로
 *   미디어 소스·버퍼·이벤트를 모두 정리한다.
 * - 창작자 라이선스: vendor/hls.light.min.js = hls.js 1.7.4, Apache-2.0 (vendor/hls.LICENSE.txt, ATTRIBUTION.md)
 *
 * 공개 API
 *   CCTVPlayer.open({name, url, refresh, note})  영상 창 열기 (refresh: 최신 주소를 다시 받는 함수 선택)
 *   CCTVPlayer.close(reason)                     닫고 리소스 해제
 *   CCTVPlayer.isOpen()
 *   CCTVPlayer.state()                           검증용 상태 스냅숏
 */
(function(){
'use strict';
if(window.CCTVPlayer&&window.CCTVPlayer.version)return;

var SELF=(document.currentScript&&document.currentScript.src)||'';
var BASE=SELF.replace(/cctv_player\.js.*$/,'');
var HLS_SRC=BASE+'hls.light.min.js?v=1';
var STYLE_ID='k3d-cctv-player-style';

/* 검증·운영에서 읽는 상태. 값은 아래 동작에서만 바뀐다. */
var st={open:false,status:'idle',engine:'',name:'',url:'',error:'',attempts:0,
        openedAt:0,closedAt:0,destroys:0,frames:0,lastTime:0,live:false,recoveries:0,hlsCreated:0,hlsDisposed:0};

var root=null,panel=null,video=null,titleEl=null,stateEl=null,retryEl=null,playEl=null,liveEl=null,noteEl=null;
var hls=null,opts=null,hlsLoading=null,stallTimer=null,rafId=0,lastFrameAt=0,escHandler=null;

function px(n){return (n||0)+'px';}

function ensureStyle(){
  if(document.getElementById(STYLE_ID))return;
  var css=''+
  '#k3d-cctv-player{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,23,.78);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}'+
  '#k3d-cctv-player .k3d-cv-panel{width:min(720px,100%);max-height:calc(100% - 24px);display:flex;flex-direction:column;background:#0b1220;color:#e5e7eb;border:1px solid rgba(148,163,184,.35);border-radius:16px;overflow:hidden;box-shadow:0 18px 48px rgba(0,0,0,.5);font-family:-apple-system,BlinkMacSystemFont,"Noto Sans KR","Malgun Gothic",sans-serif}'+
  '#k3d-cctv-player .k3d-cv-head{display:flex;align-items:center;gap:8px;padding:10px 12px;background:#111c33;border-bottom:1px solid rgba(148,163,184,.25)}'+
  '#k3d-cctv-player .k3d-cv-title{flex:1;min-width:0;font-size:14px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
  '#k3d-cctv-player .k3d-cv-live{display:none;align-items:center;gap:4px;font-size:11px;font-weight:800;color:#fca5a5;white-space:nowrap}'+
  '#k3d-cctv-player .k3d-cv-live.on{display:inline-flex}'+
  '#k3d-cctv-player .k3d-cv-live i{width:7px;height:7px;border-radius:50%;background:#ef4444;display:inline-block}'+
  '#k3d-cctv-player .k3d-cv-x{min-width:44px;min-height:44px;border:0;border-radius:10px;background:rgba(148,163,184,.16);color:#e5e7eb;font-size:18px;line-height:1;cursor:pointer}'+
  '#k3d-cctv-player .k3d-cv-x:active{transform:scale(.95)}'+
  '#k3d-cctv-player .k3d-cv-stage{position:relative;background:#000;aspect-ratio:16/9;width:100%;max-height:min(62vh,420px)}'+
  '#k3d-cctv-player video{position:absolute;inset:0;width:100%;height:100%;background:#000;object-fit:contain;display:block}'+
  '#k3d-cctv-player .k3d-cv-overlay{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:18px;text-align:center;font-size:13px;line-height:1.5;color:#e2e8f0;background:rgba(2,6,23,.72)}'+
  '#k3d-cctv-player .k3d-cv-overlay.on{display:flex}'+
  '#k3d-cctv-player .k3d-cv-spin{width:28px;height:28px;border-radius:50%;border:3px solid rgba(148,163,184,.35);border-top-color:#38bdf8;animation:k3d-cv-spin .9s linear infinite}'+
  '@keyframes k3d-cv-spin{to{transform:rotate(360deg)}}'+
  '#k3d-cctv-player .k3d-cv-retry{display:none;min-height:44px;padding:0 18px;border:0;border-radius:22px;background:#0ea5e9;color:#fff;font-size:14px;font-weight:800;cursor:pointer}'+
  '#k3d-cctv-player .k3d-cv-retry.on{display:inline-block}'+
  '#k3d-cctv-player .k3d-cv-bar{display:flex;align-items:center;gap:8px;padding:8px 12px 10px;background:#0b1220}'+
  '#k3d-cctv-player .k3d-cv-btn{min-width:44px;min-height:44px;border:1px solid rgba(148,163,184,.35);border-radius:10px;background:rgba(148,163,184,.12);color:#e5e7eb;font-size:16px;cursor:pointer}'+
  '#k3d-cctv-player .k3d-cv-btn[disabled]{opacity:.45;cursor:default}'+
  '#k3d-cctv-player .k3d-cv-note{flex:1;min-width:0;font-size:11px;line-height:1.35;color:#94a3b8;text-align:right}'+
  '@media (max-width:640px){#k3d-cctv-player{padding:0;align-items:flex-end}#k3d-cctv-player .k3d-cv-panel{width:100%;max-height:100%;border-radius:16px 16px 0 0;padding-bottom:env(safe-area-inset-bottom,0px)}#k3d-cctv-player .k3d-cv-stage{max-height:52vh}}';
  var s=document.createElement('style');s.id=STYLE_ID;s.textContent=css;(document.head||document.documentElement).appendChild(s);
}

function el(tag,cls,attrs){
  var e=document.createElement(tag);
  if(cls)e.className=cls;
  if(attrs)for(var k in attrs){if(attrs.hasOwnProperty(k))e.setAttribute(k,attrs[k]);}
  return e;
}

function build(){
  ensureStyle();
  root=el('div','',{id:'k3d-cctv-player',role:'dialog','aria-modal':'true','aria-label':'CCTV 실시간 영상'});
  panel=el('div','k3d-cv-panel');
  var head=el('div','k3d-cv-head');
  titleEl=el('div','k3d-cv-title','');titleEl.id='k3d-cv-title';
  liveEl=el('span','k3d-cv-live');liveEl.innerHTML='<i></i>실시간';
  var x=el('button','k3d-cv-x',{type:'button','aria-label':'영상 닫기'});x.textContent='✕';
  x.onclick=function(){close('button');};
  head.appendChild(titleEl);head.appendChild(liveEl);head.appendChild(x);
  var stage=el('div','k3d-cv-stage');
  video=el('video','',{playsinline:'','muted':'','preload':'metadata'});
  video.muted=true;video.setAttribute('playsinline','');
  video.loop=true;   /* 저장소 안 샘플(6초 VOD)이 끝나면 이어서 재생. 실시간 스트림에는 영향 없음 */
  var ov=el('div','k3d-cv-overlay');
  ov.id='k3d-cv-overlay';
  var spin=el('div','k3d-cv-spin');spin.id='k3d-cv-spin';
  stateEl=el('div','','');stateEl.id='k3d-cv-state';
  retryEl=el('button','k3d-cv-retry',{type:'button'});retryEl.textContent='다시 시도';
  retryEl.onclick=function(){retry('button');};
  ov.appendChild(spin);ov.appendChild(stateEl);ov.appendChild(retryEl);
  stage.appendChild(video);stage.appendChild(ov);
  var bar=el('div','k3d-cv-bar');
  playEl=el('button','k3d-cv-btn',{type:'button','aria-label':'일시정지'});playEl.textContent='⏸';
  playEl.onclick=function(){togglePlay();};
  var re=el('button','k3d-cv-btn',{type:'button','aria-label':'다시 연결'});re.textContent='⟳';
  re.id='k3d-cv-reload';re.onclick=function(){retry('reload');};
  noteEl=el('span','k3d-cv-note','');
  noteEl.textContent='영상 제공: ITS 국가교통정보센터 CCTV';
  bar.appendChild(playEl);bar.appendChild(re);bar.appendChild(noteEl);
  panel.appendChild(head);panel.appendChild(stage);panel.appendChild(bar);
  root.appendChild(panel);
  root.addEventListener('click',function(e){if(e.target===root)close('backdrop');});
  document.body.appendChild(root);

  video.addEventListener('playing',function(){st.status='playing';setOverlay(false);setPlayLabel();markFrame();});
  video.addEventListener('pause',function(){setPlayLabel();});
  video.addEventListener('waiting',function(){if(st.status!=='error'){st.status='buffering';setNote('버퍼링 중…');}});
  video.addEventListener('timeupdate',function(){
    st.lastTime=video.currentTime;
    if(st.status==='buffering'&&video.readyState>=3&&!video.paused){st.status='playing';setOverlay(false);setNote('영상 제공: ITS 국가교통정보센터 CCTV');}
  });
  video.addEventListener('error',function(){
    if(st.engine==='native'&&video.error){renderError('native_media');}
  });
  escHandler=function(e){if(e.key==='Escape'||e.keyCode===27)close('escape');};
  document.addEventListener('keydown',escHandler,true);
}

function setNote(t){if(noteEl)noteEl.textContent=t;}

function setOverlay(show,msg,showRetry){
  var ov=document.getElementById('k3d-cv-overlay');
  if(!ov)return;
  ov.className='k3d-cv-overlay'+(show?' on':'');
  if(stateEl)stateEl.textContent=msg||'';
  if(retryEl)retryEl.className='k3d-cv-retry'+(show&&showRetry?' on':'');
  var sp=document.getElementById('k3d-cv-spin');
  if(sp)sp.style.display=(show&&!showRetry&&st.status==='loading')?'block':'none';
}

function setPlayLabel(){
  if(!playEl)return;
  var paused=!video||video.paused;
  playEl.textContent=paused?'▶':'⏸';
  playEl.setAttribute('aria-label',paused?'재생':'일시정지');
  playEl.setAttribute('aria-pressed',paused?'false':'true');
}

function markFrame(){
  if(!video)return;
  if(video.requestVideoFrameCallback){
    var cb=function(){
      if(!st.open||!video)return;
      st.frames++;lastFrameAt=Date.now();
      video.requestVideoFrameCallback(cb);
    };
    video.requestVideoFrameCallback(cb);
    return;
  }
  if(rafId)return;
  (function tick(){
    if(!st.open||!video)return;
    if(!video.paused){st.frames++;lastFrameAt=Date.now();}
    rafId=requestAnimationFrame(tick);
  })();
}

function stopFrame(){
  if(rafId){cancelAnimationFrame(rafId);rafId=0;}
  if(stallTimer){clearTimeout(stallTimer);stallTimer=null;}
}

function watchStall(){
  if(stallTimer)clearTimeout(stallTimer);
  stallTimer=setTimeout(function(){
    if(!st.open)return;
    /* 진짜 멈춤만 본다: 재생 중이고, 준비 상태가 낮고(버퍼 부족), 8초 넘게 프레임이 없을 때 */
    if(st.status==='playing'&&video&&!video.paused&&video.readyState<3&&Date.now()-lastFrameAt>8000){
      st.error='stalled';
      setNote('영상이 8초 넘게 멈춰 있어요');
      setOverlay(true,'영상이 잠시 멈췄어요. 다시 시도해 주세요.',true);
    }
    watchStall();
  },4000);
}

function nativeHlsSupport(){
  try{return !!video.canPlayType('application/vnd.apple.mpegurl');}catch(e){return false;}
}
/* Chrome 계열은 canPlayType 이 'maybe' 를 돌려주지만 HLS 를 직접 재생하지 못한다.
   네이티브 재생은 Safari·iOS 처럼 MSE 없이도 HLS 를 다루는 브라우저에만 쓴다. */
function preferNative(){
  if(!nativeHlsSupport())return false;
  try{
    var ua=navigator.userAgent||'';
    if(/Chrome|Chromium|Edg\//.test(ua)&&window.MediaSource)return false;
    if(window.MediaSource&&window.Hls&&Hls.isSupported())return false;
  }catch(e){}
  return true;
}

function loadHls(){
  if(window.Hls)return Promise.resolve(window.Hls);
  if(hlsLoading)return hlsLoading;
  hlsLoading=new Promise(function(resolve,reject){
    var s=document.createElement('script');
    s.src=HLS_SRC;s.async=true;
    s.onload=function(){if(window.Hls){resolve(window.Hls);}else{hlsLoading=null;reject(new Error('hls_missing'));}};
    s.onerror=function(){hlsLoading=null;reject(new Error('hls_load_failed'));};
    (document.head||document.documentElement).appendChild(s);
  });
  return hlsLoading;
}

function teardown(){
  stopFrame();
  if(hls){try{hls.destroy();}catch(e){}hls=null;st.hlsDisposed++;}
  if(video){
    try{video.pause();}catch(e){}
    try{video.removeAttribute('src');video.load();}catch(e){}
  }
  /* 세션 카운터: 닫을 때마다 하나씩 올라간다(검증에서 메모리 해제 확인용) */
  st.destroys++;
  st.status='closed';
}

function begin(url){
  if(!video)return;
  if(hls){try{hls.destroy();}catch(e){}hls=null;st.hlsDisposed++;}
  try{video.pause();}catch(e){}
  try{video.removeAttribute('src');video.load();}catch(e){}
  st.url=url||'';
  st.error='';
  setOverlay(true,'실시간 영상을 불러오는 중이에요…',false);
  setNote('영상 제공: ITS 국가교통정보센터 CCTV');
  if(!st.url){renderError('no_url');return;}

  if(preferNative()){
    st.engine='native';st.status='loading';
    video.src=st.url;
    var p=video.play();
    if(p&&p.catch)p.catch(function(){setPlayLabel();});
    setOverlay(false);
    return;
  }
  st.status='loading';
  loadHls().then(function(Hls){
    if(!st.open)return;
    if(!Hls.isSupported()){
      if(nativeHlsSupport()){st.engine='native';video.src=st.url;var q=video.play();if(q&&q.catch)q.catch(function(){});setOverlay(false);return;}
      renderError('unsupported');return;
    }
    st.engine='hls';
    st.hlsCreated++;
    hls=new Hls({
      enableWorker:true,
      lowLatencyMode:false,
      backBufferLength:10,
      maxBufferLength:8,
      maxMaxBufferLength:16,
      liveSyncDurationCount:3,
      manifestLoadingTimeOut:8000,
      manifestLoadingMaxRetry:1,
      levelLoadingTimeOut:8000,
      fragLoadingTimeOut:10000
    });
    hls.on(Hls.Events.MANIFEST_PARSED,function(){
      if(!st.open)return;
      st.status='buffering';                 /* 실제 재생은 'playing' 이벤트에서 확인한다 */
      setOverlay(true,'첫 화면을 받는 중이에요…',false);
      var p2=video.play();
      if(p2&&p2.catch)p2.catch(function(){setPlayLabel();});
      setPlayLabel();
    });
    hls.on(Hls.Events.LEVEL_LOADED,function(_,data){
      try{st.live=!!(data&&data.details&&data.details.live);}catch(e){}
      if(st.live&&liveEl)liveEl.className='k3d-cv-live on';
    });
    hls.on(Hls.Events.ERROR,function(_,data){
      if(!data||!data.fatal)return;
      st.error=(data.type||'')+':'+(data.details||'');
      if(data.type===Hls.ErrorTypes.NETWORK_ERROR){
        if(st.attempts<2){retry('network');}
        else{renderError('network');}
      }else if(data.type===Hls.ErrorTypes.MEDIA_ERROR){
        st.recoveries++;
        if(st.recoveries<=2){try{hls.recoverMediaError();setOverlay(true,'영상을 다시 맞추는 중이에요…',false);}catch(e){renderError('media');}}
        else{renderError('media');}
      }else{renderError('fatal');}
    });
    hls.loadSource(st.url);
    hls.attachMedia(video);
  }).catch(function(){renderError('hls_load');});
}

function retry(reason){
  if(!st.open)return;
  if(st.attempts>=3){renderError(st.error||'retry');return;}
  st.attempts++;
  st.recoveries=0;
  setOverlay(true,'영상 주소를 다시 받아 연결하는 중이에요…',false);
  var next;
  try{next=(typeof opts.refresh==='function')?opts.refresh(reason):null;}catch(e){next=null;}
  Promise.resolve(next).then(function(u){
    if(!st.open)return;
    begin(u||st.url);
  }).catch(function(){if(st.open)renderError('refresh');});
}

function renderError(code){
  st.status='error';
  var msg='실시간 영상을 재생하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
  if(code==='unsupported')msg='이 브라우저에서는 HLS 영상을 재생할 수 없어요.';
  else if(code==='network')msg='영상 서버와 연결하지 못했어요. 다시 시도해 주세요.';
  else if(code==='media')msg='영상 형식을 이 브라우저가 읽지 못했어요.';
  else if(code==='hls_load')msg='재생기(hls.js)를 불러오지 못했어요. 네트워크를 확인해 주세요.';
  else if(code==='no_url')msg='영상 주소가 아직 없어요. 다시 시도해 주세요.';
  setOverlay(true,msg,true);
  setNote('문제가 계속되면 잠시 뒤 다시 열어 주세요.');
}

function togglePlay(){
  if(!video)return;
  st.toggles=(st.toggles||0)+1;
  if(video.paused){var p=video.play();if(p&&p.catch)p.catch(function(){});}
  else{video.pause();}
  setPlayLabel();
  return st.toggles;
}

function open(o){
  o=o||{};
  if(!st.open){st.attempts=0;st.recoveries=0;st.frames=0;st.lastTime=0;st.toggles=0;st.openedAt=Date.now();}
  st.open=true;st.name=o.name||'CCTV';st.status='loading';st.error='';st.engine='';st.live=false;
  opts=o;
  if(!root)build();
  if(titleEl)titleEl.textContent=st.name;
  if(liveEl)liveEl.className='k3d-cv-live';
  if(playEl){playEl.disabled=false;}
  root.style.display='flex';
  try{root.focus();}catch(e){}
  markFrame();watchStall();
  begin(o.url);
  return state();
}

function close(reason){
  if(!st.open&&!root)return state();
  st.open=false;st.closedAt=Date.now();st.status='closed';
  teardown();
  if(root&&root.parentNode){root.parentNode.removeChild(root);root=null;}
  panel=video=titleEl=stateEl=retryEl=playEl=liveEl=noteEl=null;root=null;
  if(escHandler){document.removeEventListener('keydown',escHandler,true);escHandler=null;}
  opts=null;
  return state();
}

function state(){
  var v=video;
  var out={open:st.open,status:st.status,engine:st.engine,error:st.error,name:st.name,url:st.url,
    attempts:st.attempts,recoveries:st.recoveries,frames:st.frames,destroys:st.destroys,
    live:st.live,openedAt:st.openedAt,closedAt:st.closedAt,hlsCreated:st.hlsCreated,hlsDisposed:st.hlsDisposed,toggles:st.toggles||0,
    currentTime:0,duration:0,paused:true,readyState:0,videoWidth:0,videoHeight:0,
    hlsAttached:!!hls,hlsDestroyed:(st.hlsDisposed>=st.hlsCreated&&st.hlsCreated>0)};
  if(v){out.currentTime=+v.currentTime.toFixed(3);out.duration=isFinite(v.duration)?+v.duration.toFixed(3):0;
    out.paused=v.paused;out.readyState=v.readyState;out.videoWidth=v.videoWidth;out.videoHeight=v.videoHeight;
    try{out.buffered=v.buffered.length?+v.buffered.end(v.buffered.length-1).toFixed(3):0;}catch(e){out.buffered=0;}}
  return out;
}

window.CCTVPlayer={
  version:'1205pm31',
  open:open,
  close:close,
  isOpen:function(){return !!st.open;},
  state:state,
  _retry:retry,
  _togglePlay:togglePlay
};
})();
