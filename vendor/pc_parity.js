/* 1205_PM_36 PC·휴대폰 기능 통일 — 검색·분류·투어·정보를 표준 지역 페이지 255곳에 같은 수준으로 붙인다.
   - 새 파일 하나(vendor/pc_parity.js)와 k3d_style.js 로더만 추가한다. b/<지역>/index.html 은 건드리지 않는다.
   - 휴대폰(mobile/features.js)과 같은 분류 규칙·같은 검색 결과 수·같은 투어 간격을 쓴다.
   - 새 외부 요청 없음: 사이트가 이미 쓰는 data/poi_index.json·data/regions.json 만 같은 출처에서 읽는다.
   - 사용자 위치를 읽거나 보내지 않고, 아무것도 저장하지 않는다(localStorage 미사용).
*/
(function(){
'use strict';
if(window.__pcParityLoaded) return;
window.__pcParityLoaded=1;
var SELF=(document.currentScript&&document.currentScript.src)||'';
/* 1221_PM_02: 주소 검색 공용 모듈(vendor/addrsearch.js)을 같은 vendor 폴더에서 불러온다 */
if(!window.ADDR){var _as=document.createElement('script');_as.src=new URL('../vendor/addrsearch.js?v=1',SELF||location.href).href;_as.async=true;_as.onload=function(){var i=$('searchInput');if(i&&i.value.trim()&&window.filterBlocks){try{window.filterBlocks();}catch(e){}}};document.head.appendChild(_as);}
function $(id){return document.getElementById(id);}
function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function css(txt){if($('pc-parity-style'))return;var s=document.createElement('style');s.id='pc-parity-style';s.textContent=txt;document.head.appendChild(s);}

/* ── 휴대폰 features.js 와 같은 분류 규칙(정규식 원문 동일) ── */
var GROUPS=[
  ['all','전체',null],
  ['hist','역사·문화',/역사|문화|유적|고분|사찰|왕릉|박물|미술|도서/],
  ['nature','공원·자연',/공원|자연|(?<!유)산(?!업)|수변|섬|하천|해변|여가/],
  ['trans','교통',/교통|교량|역(?!사)/],
  ['shop','상권·시장',/상권|시장|상업|거리|쇼핑/],
  ['pub','공공·교육',/공공|행정|교육|체육|의료|과학|청사/],
  ['tour','관광·명소',/관광|명소|광장|전통|골목|전망|랜드마크/]
];
function inEtc(c){return !GROUPS.some(function(g){return g[2]&&g[0]!=='etc'&&g[2].test(c);});}
GROUPS.push(['etc','기타',{test:inEtc}]);
var GCOL={hist:0xb45309,nature:0x16a34a,trans:0x2563eb,shop:0xea580c,pub:0x7c3aed,tour:0xdb2777,etc:0xdb2777};
var GHEX={hist:'#b45309',nature:'#16a34a',trans:'#2563eb',shop:'#ea580c',pub:'#7c3aed',tour:'#db2777',etc:'#db2777'};
function grpKey(b){
  var c=String((b&&b.cat)||'').split('/')[0];
  for(var i=1;i<GROUPS.length;i++){var g=GROUPS[i];if(g[2]&&g[2].test(c))return g[0];}
  return 'etc';
}

/* 표준 페이지는 `const BLOCKS`·`const CENTER_LON` 처럼 전역 어휘 스코프에 선언한다.
   window 속성이 아니므로 typeof 로 읽는다(다른 스크립트에서도 같은 전역 어휘 스코프를 본다). */
function blocks(){return (typeof BLOCKS!=='undefined'&&BLOCKS)?BLOCKS:[];}
function centerLon(){return (typeof CENTER_LON!=='undefined'&&isFinite(CENTER_LON))?+CENTER_LON:127.08;}
function centerLat(){return (typeof CENTER_LAT!=='undefined'&&isFinite(CENTER_LAT))?+CENTER_LAT:37.54;}
/* markerObjects 도 `let` 전역 어휘 선언이라 window 속성이 아니다. */
function markerList(){return (typeof markerObjects!=='undefined'&&markerObjects)?markerObjects:null;}

var state={group:'all',q:'',idx:null,regions:null,load:null,cur:null};
var here=(location.pathname.match(/\/b\/(\d{5})\//)||[])[1]||'';

/* ── 스타일 ── */
var STYLE=[
'#hm-chips{display:none!important}',
'#btnShare{display:none!important}',
'#pc-catbar{display:flex;flex-wrap:wrap;gap:6px;padding:8px 12px;border-bottom:1px solid rgba(15,23,42,.08)}',
'#pc-catbar button{flex:0 0 auto;min-height:44px;padding:0 12px;border:1px solid rgba(15,23,42,.16);border-radius:18px;background:#f8fafc;color:#334155;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-family:inherit}',
'#pc-catbar button i{width:9px;height:9px;border-radius:50%;display:inline-block}',
'#pc-catbar button[aria-pressed="true"]{background:#0f172a;color:#fff;border-color:#0f172a}',
'#pc-catbar button.off{opacity:.45}',
'.search-box{position:relative}',
'#pc-clear{position:absolute;right:18px;top:50%;transform:translateY(-50%);width:26px;height:26px;min-width:26px;border:0;border-radius:50%;background:#e2e8f0;color:#334155;font-size:14px;font-weight:800;line-height:1;cursor:pointer;display:none}',
'#pc-clear.on{display:block}',
'#nation{display:none!important}',
'#pc-results{display:none;padding:2px 2px 12px}',
'#pc-results .h{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 4px 6px;font-size:12px;font-weight:800;color:#334155}',
'#pc-results .h small{font-weight:600;color:#64748b}',
'#pc-results .sec{font-size:11px;font-weight:800;color:#0369a1;padding:8px 4px 4px}',
'#pc-results a.res{display:block;margin:6px 0;padding:10px 12px;border:1px solid rgba(15,23,42,.1);border-radius:10px;background:#f8fafc;text-decoration:none;color:#0f172a;font-size:12.5px;font-weight:700}',
'#pc-results a.res:hover,#pc-results a.res:focus{background:#e0f2fe;border-color:#0284c7;outline:none}',
'#pc-results a.res .m{font-weight:400;color:#64748b;font-size:11px;margin-top:2px}',
'#pc-results .none{font-size:12px;color:#64748b;padding:8px 4px}',
'#pc-results .arnote{padding:8px 6px 10px;color:#526077;font-size:11.5px;line-height:1.5}',
'#pc-results a.res.near{background:#fffdf5;border-color:#fde68a}',
'#pc-results a.res .arbadge{display:inline-block;font-size:10px;font-weight:800;padding:0 6px;border-radius:9px;border:1px solid #cbd5e1;vertical-align:1px}',
'#pc-results a.res.exact .arbadge{background:#dcfce7;color:#166534;border-color:#86efac}',
'#pc-results a.res.near .arbadge{background:#fef3c7;color:#92400e;border-color:#fcd34d}',
'#pc-tourbar{position:fixed;left:50%;transform:translateX(-50%);bottom:44px;z-index:52;width:min(92vw,420px);background:rgba(255,255,255,.97);border:1px solid rgba(2,132,199,.35);border-radius:14px;box-shadow:0 12px 30px rgba(15,23,42,.2);padding:10px 12px 8px;display:none}',
'#pc-tourbar.on{display:block}',
'#pc-tourbar .tb-top{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;font-weight:800;color:#0f172a}',
'#pc-tourbar .tb-top .cat{font-weight:600;color:#b45309;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:45%}',
'#pc-tourbar .tb-rail{height:5px;border-radius:3px;background:#e2e8f0;margin:8px 0 8px;overflow:hidden}',
'#pc-tourbar .tb-rail i{display:block;height:100%;width:0;background:#0284c7;border-radius:3px;transition:width .3s ease}',
'#pc-tourbar .tb-btns{display:flex;gap:6px}',
'#pc-tourbar .tb-btns button{flex:1;min-height:36px;border:1px solid rgba(15,23,42,.16);border-radius:9px;background:#f8fafc;color:#1e293b;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit}',
'#pc-tourbar .tb-btns button:hover{background:#0284c7;color:#fff;border-color:#0284c7}',
'body.pc-touring #block-detail{display:none!important}',
'#pc-detail-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}',
'#pc-detail-actions button{min-height:44px;padding:0 12px;border:1px solid #7dd3fc;border-radius:18px;background:#f0f9ff;color:#0369a1;font-weight:700;cursor:pointer;font-size:12px;font-family:inherit}',
'#pc-detail-actions button:hover{background:#0284c7;color:#fff;border-color:#0284c7}',
'#pc-info{position:fixed;inset:0;z-index:80;background:rgba(15,23,42,.42);display:none;align-items:center;justify-content:center;padding:24px}',
'#pc-info.on{display:flex}',
'#pc-info .card{width:min(92vw,460px);max-height:82vh;overflow:auto;background:#fff;color:#1f2a37;border-radius:16px;box-shadow:0 20px 50px rgba(15,23,42,.35);font-family:-apple-system,BlinkMacSystemFont,"Noto Sans KR","Malgun Gothic",sans-serif}',
'#pc-info .hd{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid rgba(15,23,42,.08);font-size:15px;font-weight:800;color:#0369a1;position:sticky;top:0;background:#fff}',
'#pc-info .hd button{width:36px;height:36px;border:0;border-radius:50%;background:#f1f5f9;color:#334155;font-size:18px;cursor:pointer;line-height:1}',
'#pc-info .bd{padding:12px 16px 18px;font-size:12.5px;line-height:1.65;color:#334155}',
'#pc-info h4{margin:14px 0 6px;font-size:12px;color:#0f172a}',
'#pc-info a{color:#0369a1;font-weight:700;text-decoration:none}',
'#pc-info a:hover{text-decoration:underline}',
'#pc-info ul{margin:4px 0 0;padding-left:18px}',
'#pc-info .k{display:inline-block;min-width:74px;font-weight:700;color:#475569}',
'#pc-toast{position:fixed;left:50%;transform:translate(-50%,10px);bottom:96px;z-index:78;max-width:min(92vw,420px);background:rgba(30,41,59,.96);color:#fff;font-size:13px;font-weight:700;padding:10px 14px;border-radius:12px;opacity:0;pointer-events:none;transition:opacity .2s ease,transform .2s ease}',
'#pc-toast.on{opacity:1;transform:translate(-50%,0)}'
].join('\n');

var toastT=null;
function toast(msg){
  var t=$('pc-toast');
  if(!t){t=el('div');t.id='pc-toast';t.setAttribute('role','status');document.body.appendChild(t);}
  t.textContent=msg;t.classList.add('on');
  clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('on');},1900);
}

/* ── 전국 색인·지역 목록: 한 번만 읽는다 ── */
function loadData(){
  if(state.load) return state.load;
  function j(u){return fetch(u,{credentials:'same-origin'}).then(function(r){if(!r.ok)throw new Error(String(r.status));return r.json();});}
  var base=new URL('../data/',SELF||location.href);
  state.load=Promise.all([
    j(new URL('poi_index.json',base).href).catch(function(){return {items:[]};}),
    j(new URL('regions.json',base).href).catch(function(){return {regions:[]};}),
    j(new URL('poi_osm.json',base).href).catch(function(){return {items:[]};})
  ]).then(function(a){state.idx=(a[0]&&a[0].items)||[];state.regions=(a[1]&&a[1].regions)||[];state.osm=(a[2]&&a[2].items)||[];return state;})
   .catch(function(){state.idx=[];state.regions=[];return state;});
  return state.load;
}
function regionName(code){var r=(state.regions||[]).filter(function(x){return x.code===code;})[0];return r?r.name:code;}

/* ── 분류 칩 ── */
function buildCatbar(){
  var box=document.querySelector('#sidebar .search-box');
  if(!box||$('pc-catbar')) return;
  var bar=el('div');bar.id='pc-catbar';bar.setAttribute('role','group');bar.setAttribute('aria-label','분류별 보기');
  var all=blocks(),count={};
  all.forEach(function(b){var k=grpKey(b);count[k]=(count[k]||0)+1;});
  GROUPS.forEach(function(g){
    var n=g[0]==='all'?all.length:(count[g[0]]||0);
    if(g[0]!=='all'&&!n) return;
    var b=el('button');b.type='button';b.setAttribute('data-k',g[0]);
    b.setAttribute('aria-pressed',g[0]===(state.group==='all'?'all':state.group)?'true':'false');
    if(g[0]!=='all'){var i=el('i');i.style.background=GHEX[g[0]];b.appendChild(i);}
    b.appendChild(document.createTextNode(g[1]+' '+n));
    b.onclick=function(){state.group=g[0];paintCatbar();applyFilter();};
    bar.appendChild(b);
  });
  box.parentNode.insertBefore(bar,box.nextSibling);
  paintCatbar();
}
function paintCatbar(){
  Array.prototype.forEach.call(document.querySelectorAll('#pc-catbar button'),function(b){
    b.setAttribute('aria-pressed',b.getAttribute('data-k')===state.group?'true':'false');
  });
}
function paintMarkers(){
  var mk=markerList();if(!mk) return;
  mk.forEach(function(m){
    var k=grpKey(m.block||{});
    (m.group.children||[]).slice(0,3).forEach(function(ch){if(ch.material&&ch.material.color)ch.material.color.setHex(GCOL[k]||GCOL.etc);});
  });
}

/* ── 검색: 이 지역 목록 + 전국 명소 + 지역(시·군·구) ── */
function placeLink(code,no,mobileLink){
  if(mobileLink) return '../../mobile/app.html?r='+encodeURIComponent(code)+'&p='+encodeURIComponent(no);
  return '../'+code+'/?p='+encodeURIComponent(no);
}
function regionLink(code){return '../../b/'+code+'/';}
function renderResults(localList,q){
  var list=$('blockList');if(!list) return;
  var box=$('pc-results');
  if(!box){box=el('div');box.id='pc-results';}
  if(box.parentNode!==list) list.appendChild(box);
  box.className='';
  box.innerHTML='';
  if(q.length<1){box.style.display='none';return;}
  box.style.display='block';
  var head=el('div','h');
  head.innerHTML='<span>'+esc(q)+' 검색</span><small>이 지역 '+localList.length+'곳</small>';
  box.appendChild(head);
  if(!localList.length) box.appendChild(el('div','none','이 지역에는 일치하는 명소가 없어요.'));
  if(q.length<2) return;
  var wait=el('div','none','전국에서 찾는 중…');box.appendChild(wait);
  loadData().then(function(){
    if((($('searchInput')||{}).value||'').trim().toLowerCase()!==q) return;
    if(!box.isConnected) return;
    var rr=(state.regions||[]).filter(function(r){return ((r.name||'')+' '+(r.province||'')+' '+(r.code||'')).toLowerCase().indexOf(q)>=0;});
    var hit=(state.idx||[]).filter(function(x){return x[0]!==here&&((x[2]||'')+' '+regionName(x[0])+' '+(x[3]||'')).toLowerCase().indexOf(q)>=0;});
    box.innerHTML='';
    var h2=el('div','h');
    h2.innerHTML='<span>'+esc(q)+' 전국 검색</span><small>이 지역 '+localList.length+' · 지역 '+rr.length+' · 다른 지역 명소 '+hit.length+'</small>';
    box.appendChild(h2);
    if(!localList.length) box.appendChild(el('div','none','이 지역에는 일치하는 명소가 없어요.'));
    if(rr.length){
      box.appendChild(el('div','sec','지역 '+rr.length+'곳'));
      rr.slice(0,8).forEach(function(r){
        var a=el('a','res');a.href=(r.code===here?(location.pathname+location.search):regionLink(r.code));
        a.setAttribute('data-kind','region');
        a.innerHTML='🏙 '+esc(r.name)+(r.status==='open'?'':' <span style="color:#64748b;font-weight:600">· 준비 중</span>')
          +'<div class="m">'+esc(r.province||'')+' · '+esc(r.code)+(r.status==='open'?' · 3D 지원':'')+'</div>';
        box.appendChild(a);
      });
    }
    /* 1225 루 #5159: 역·시설(OSM)도 이 화면 결과에 보이게 한다. 이 지역 것도 포함, 이름·별칭·영문명이 같은 곳은 위 목록과 겹치지 않게 뺀다 */
    var seen={};localList.forEach(function(b){seen[String((b&&b.name)||'').replace(/\s/g,'').toLowerCase()]=1;});hit.forEach(function(x){seen[String(x[2]||'').replace(/\s/g,'').toLowerCase()]=1;});
    var oh=(state.osm||[]).filter(function(x){return (String(x[1]||'')+' '+String(x[5]||'')+' '+String(x[7]||'')).toLowerCase().indexOf(q)>=0&&!seen[String(x[1]||'').replace(/\s/g,'').toLowerCase()];}).sort(function(a,b){return (a[0]===here?0:1)-(b[0]===here?0:1);}).slice(0,30);
    if(oh.length){var em=list.querySelector('.ls55-empty');if(em){var b0=em.querySelector('b'),s0=em.querySelector('span');var qq=(($('searchInput')||{}).value||'').trim();if(b0)b0.textContent='\u2018'+qq+'\u2019 시설·역 '+oh.length+'곳이 있어요';if(s0)s0.textContent='아래 시설·역 결과를 눌러 보세요.';}
      var sm=h2.querySelector('small');if(sm)sm.textContent=sm.textContent+' · 시설·역 '+oh.length;
      var bc2=$('blockCount');if(bc2){bc2.textContent=localList.length+' +'+oh.length;var lb='명소 '+localList.length+'곳, 시설·역 '+oh.length+'곳';bc2.setAttribute('aria-label',lb);bc2.title=lb;}}
    if(oh.length&&!localList.length){var nn=box.querySelector('.none');if(nn)nn.textContent='이 지역 명소 목록에는 없지만, 아래 시설·역 결과가 있어요.';}
    if(oh.length){box.appendChild(el('div','sec','시설·역 '+oh.length+'곳'));oh.forEach(function(x){var a=el('a','res');a.href=(x[0]===here?location.pathname:'../'+x[0]+'/')+'?at='+x[3]+','+x[4]+'&an='+encodeURIComponent(x[1])+'&ac='+encodeURIComponent(x[2])+(x[8]?'&ad='+encodeURIComponent(x[8]):'');a.setAttribute('data-kind','facility');a.innerHTML='🚉 '+esc(x[1])+'<div class="m">'+esc(regionName(x[0]))+' · '+esc(x[2])+'</div>';box.appendChild(a);});}
    box.appendChild(el('div','sec','다른 지역 명소 '+hit.length+'곳'+(hit.length>40?' (40곳 표시)':'')));
    if(!hit.length) box.appendChild(el('div','none','다른 지역에도 없어요.'));
    hit.slice(0,40).forEach(function(x){
      var a=el('a','res');a.href=placeLink(x[0],x[1]);
      a.setAttribute('data-kind','place');
      a.innerHTML='📍 '+esc(x[2])+'<div class="m">'+esc(regionName(x[0]))+(x[3]?' · '+esc(x[3]):'')+'</div>';
      box.appendChild(a);
    });
  });
  return box;
}

/* 1221_PM_02 주소 검색: 도로명·건물번호가 모두 같을 때만 '일치', 아니면 '일치하는 주소 없음' + '인근 후보' */
function openAddr(e,exact){
  var nm=e.name||(e.road+' '+e.num+(e.sub?'-'+e.sub:''));
  var cat=(exact?'주소 일치':'인근 후보')+(e.kind?' · '+e.kind:'');
  var b={no:e.no||'addr',name:nm,cat:cat,addr:ADDR.fullAddr(e),coords:[e.lon,e.lat]};
  if(e.region!==here){location.href='../'+e.region+'/?at='+e.lon+','+e.lat+'&an='+encodeURIComponent(nm)+'&ac='+encodeURIComponent(cat)+'&ad='+encodeURIComponent(b.addr);return;}
  if(e.no){var blk=blocks().filter(function(x){return String(x.no)===String(e.no);})[0];if(blk){/* 명소 블록도 '주소 일치'/'인근 후보' 표시를 붙여 상세 카드를 연다 */window.flyToBlock({no:blk.no,name:blk.name,cat:cat,addr:b.addr,coords:blk.coords});return;}}
  window.flyToBlock(b);
}
function applyAddrFilter(A,q){
  var list=$('blockList');if(!list) return [];
  /* 주소 모드에서는 지역 명소 목록을 비운다(k3d_style의 '검색 결과가 없어요' 빈 상자가 끼지 않도록 renderBlockList를 거치지 않고 직접 비움) */
  list.innerHTML='';var bc=$('blockCount');if(bc)bc.textContent='';
  var box=$('pc-results');
  if(!box){box=el('div');box.id='pc-results';}
  box.className='addr';
  if(box.parentNode!==list) list.appendChild(box);
  box.style.display='block';
  box.innerHTML='<div class="h"><span>주소 검색</span><small>'+esc(A.road+' '+A.numText)+'</small></div><div class="none">주소를 찾는 중…</div>';
  var seq=(window.__pcAddrSeq=(window.__pcAddrSeq||0)+1);
  var c=$('pc-clear');if(c)c.classList.toggle('on',q.length>0);
  if(!window.ADDR||!ADDR.find) return [];
  ADDR.find(q,{region:here,nearLimit:8}).then(function(r){
    if(seq!==window.__pcAddrSeq||(($('searchInput')||{}).value||'').trim().toLowerCase()!==q)return;
    box.innerHTML='';if(!r)return;
    function row(e,exact){
      var a=el('a','res '+(exact?'exact':'near'));a.href='#';a.setAttribute('data-exact',exact?'1':'0');a.setAttribute('data-kind','address');
      a.innerHTML='<span class="arbadge">'+(exact?'일치':'인근 후보')+'</span> '+esc(e.name||(e.road+' '+e.num+(e.sub?'-'+e.sub:'')))
        +'<div class="m">'+esc(ADDR.fullAddr(e)+(exact?'':' · '+ADDR.diffLabel(r.q,e))+(e.kind?' · '+e.kind:''))+'</div>';
      a.onclick=function(ev){ev.preventDefault();openAddr(e,exact);};
      box.appendChild(a);
    }
    var hd=el('div','h');hd.innerHTML='<span>주소 검색</span><small>'+esc(A.road+' '+A.numText)+'</small>';box.appendChild(hd);
    if(r.exact.length){
      var s0=el('div','sec','일치하는 주소 '+r.exact.length+'곳');s0.setAttribute('role','status');box.appendChild(s0);
      r.exact.forEach(function(e){row(e,true);});
    }else{
      var n=el('div','sec none','일치하는 주소 없음');n.setAttribute('role','status');n.style.color='#b91c1c';n.style.fontSize='13px';box.appendChild(n);
      box.appendChild(el('div','arnote','‘'+A.road+' '+A.numText+'’과 도로명·건물번호가 모두 맞는 주소가 색인에 없어요.'+(r.nearby.length?' 아래는 같은 도로의 인근 후보이며 정확 일치가 아닙니다.':'')));
      if(r.nearby.length){
        box.appendChild(el('div','sec','인근 후보 '+r.nearby.length+'곳'+(r.uncapped>r.nearby.length?' ('+r.uncapped+'곳 중 번호가 가까운 순)':'')));
        r.nearby.forEach(function(e){row(e,false);});
      }else box.appendChild(el('div','arnote','‘'+A.road+'’ 도로 자료가 이 지역 지도 색인에 아직 없어요. 실제 주소는 있어도 색인에 없을 수 있어요.'));
    }
    try{box.scrollIntoView({block:'start'});}catch(e){}
  }).catch(function(){if(seq===window.__pcAddrSeq)box.innerHTML='<div class="none">주소 색인을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.</div>';});
  return [];
}
function applyFilter(){
  var inp=$('searchInput');if(inp)state.q=inp.value||'';
  var q=(state.q||'').trim().toLowerCase();
  /* 1221_PM_02: "도로명 + 건물번호" 모양이면 이름(포함) 검색을 하지 않고 주소 색인으로만 찾는다 */
  var addrQ=(window.ADDR&&q&&ADDR.parse(q))||null;
  if(addrQ) return applyAddrFilter(addrQ,q);
  var all=blocks();
  var list=all.filter(function(b){
    if(state.group!=='all'&&grpKey(b)!==state.group) return false;
    return !q||((b.name||'')+' '+(b.cat||'')+' '+(b.addr||'')).toLowerCase().indexOf(q)>=0;
  });
  if(typeof window.renderBlockList==='function'){try{window.renderBlockList(list);}catch(e){}}
  var on={};list.forEach(function(b){on[b.no]=1;});
  var mk=markerList();if(mk) mk.forEach(function(m){if(m.group)m.group.visible=!!on[m.block&&m.block.no];});
  renderResults(list,q);
  var c=$('pc-clear');if(c)c.classList.toggle('on',q.length>0);
  return list;
}
window.filterBlocks=applyFilter;

function buildSearch(){
  var input=$('searchInput');
  if(!input||input.getAttribute('data-pc')==='1') return;
  input.setAttribute('data-pc','1');
  input.placeholder='전국 명소·지역·주소 검색 (예: 신탄진로 811)';
  input.setAttribute('aria-label','전국 명소·지역·주소 검색');
  var wrap=input.parentNode;
  var clr=el('button',null,'×');clr.id='pc-clear';clr.type='button';clr.setAttribute('aria-label','검색어 지우기');
  clr.onclick=function(){input.value='';state.q='';applyFilter();input.focus();};
  wrap.appendChild(clr);
  document.addEventListener('keydown',function(e){
    /* 결과 카드에 포커스가 있어도 Esc 로 검색을 닫고 검색창으로 돌아온다 */
    if(e.key!=='Escape') return;
    var a=document.activeElement;
    if(a&&a.classList&&a.classList.contains('res')){e.preventDefault();input.focus();}
  });
  input.addEventListener('keydown',function(e){
    var links=document.querySelectorAll('#pc-results a.res');
    if(e.key==='Escape'){input.value='';state.q='';applyFilter();return;}
    if(e.key==='ArrowDown'&&links.length){e.preventDefault();links[0].focus();}
    if(e.key==='Enter'&&links.length){e.preventDefault();var ax=document.querySelector('#pc-results.addr');if(ax){var ok=ax.querySelector('a.res[data-exact="1"]');if(ok)ok.click();return;}links[0].click();}
  });
}

/* ── 투어: 휴대폰과 같은 15곳·5초, PC에는 진행바·이전·일시정지·다음 ── */
var tour={route:[],i:0,timer:null,playing:false};
function tourRoute(){
  var left=blocks().slice(),out=[],x=centerLon(),y=centerLat();
  if(!left.length) return out;
  while(left.length&&out.length<15){
    var bi=0,bd=1e9;
    left.forEach(function(l,i){var c=l.coords||[0,0];var d=Math.hypot(c[0]-x,c[1]-y);if(d<bd){bd=d;bi=i;}});
    var n=left.splice(bi,1)[0];if(!n||!n.coords) continue;
    out.push(n);x=n.coords[0];y=n.coords[1];
  }
  return out;
}
function tourBar(){
  var bar=$('pc-tourbar');
  if(bar) return bar;
  bar=el('div');bar.id='pc-tourbar';bar.setAttribute('role','group');bar.setAttribute('aria-label','드론 투어 조작');
  var top=el('div','tb-top');
  var lab=el('span',null,'');lab.id='pc-tb-label';
  var cat=el('span','cat','');cat.id='pc-tb-cat';
  top.appendChild(lab);top.appendChild(cat);
  var rail=el('div','tb-rail');var fill=el('i');fill.id='pc-tb-prog';rail.appendChild(fill);
  var btns=el('div','tb-btns');
  [['prev','⏮ 이전'],['pause','⏸ 일시정지'],['next','⏭ 다음'],['stop','✕ 종료']].forEach(function(d){
    var b=el('button',null,d[1]);b.type='button';b.setAttribute('data-a',d[0]);
    b.onclick=function(e){e.stopPropagation();
      if(d[0]==='prev')tourPrev();
      else if(d[0]==='next')tourNext();
      else if(d[0]==='pause')tourPause();
      else stopTour();
    };
    btns.appendChild(b);
  });
  bar.appendChild(top);bar.appendChild(rail);bar.appendChild(btns);
  document.body.appendChild(bar);
  return bar;
}
function tourPaint(){
  var bar=tourBar(),n=tour.route.length;
  var cur=tour.route[tour.i]||{};
  $('pc-tb-label').textContent='투어 '+(n?(tour.i%n+1):0)+'/'+n+(cur.name?' · '+cur.name:'');
  $('pc-tb-cat').textContent=cur.cat||'';
  $('pc-tb-prog').style.width=(n?Math.round(((tour.i%n)+1)/n*100):0)+'%';
  var pb=bar.querySelector('[data-a="pause"]');if(pb)pb.textContent=tour.playing?'⏸ 일시정지':'⏵ 재개';
  bar.classList.add('on');
}
function tourGo(){
  var n=tour.route.length;if(!n) return;
  var b=tour.route[tour.i%n];
  if(typeof window.flyToBlock==='function') window.flyToBlock(b);
  tourPaint();
}
function tourNext(){if(!tour.route.length)return;tour.i=(tour.i+1)%tour.route.length;tourGo();}
function tourPrev(){if(!tour.route.length)return;tour.i=(tour.i-1+tour.route.length)%tour.route.length;tourGo();}
function tourPause(){
  if(!tour.route.length) return;
  tour.playing=!tour.playing;
  if(tour.playing){clearInterval(tour.timer);tour.timer=setInterval(tourNext,5000);}
  else{clearInterval(tour.timer);tour.timer=null;}
  tourPaint();
}
function startTour(){
  tour.route=tourRoute();
  if(!tour.route.length){toast('이 지역에는 명소가 없어요');return;}
  tour.i=0;tour.playing=true;document.body.classList.add('pc-touring');
  clearInterval(tour.timer);tour.timer=setInterval(tourNext,5000);
  var btn=$('btnTour');if(btn)btn.textContent='■ 정지';
  tourGo();
}
function stopTour(){
  clearInterval(tour.timer);tour.timer=null;tour.playing=false;document.body.classList.remove('pc-touring');
  var bar=$('pc-tourbar');if(bar)bar.classList.remove('on');
  var btn=$('btnTour');if(btn)btn.textContent='▶ 투어';
}
function buildTour(){
  var old=$('btnTour');
  if(!old||old.getAttribute('data-pc')==='1') return;
  var nb=old.cloneNode(true);nb.setAttribute('data-pc','1');
  old.parentNode.replaceChild(nb,old);
  nb.onclick=function(){if(tour.timer||tour.playing){stopTour();}else{startTour();}};
  window.addEventListener('pointerdown',function(e){if((tour.timer||tour.playing)&&e.target&&e.target.tagName==='CANVAS')stopTour();},true);
  window.addEventListener('keydown',function(e){
    if(!(tour.timer||tour.playing)) return;
    var t=e.target&&(e.target.tagName||'');if(t==='INPUT'||t==='TEXTAREA') return;
    if(e.key==='ArrowRight'){e.preventDefault();tourNext();}
    else if(e.key==='ArrowLeft'){e.preventDefault();tourPrev();}
    else if(e.key===' '){e.preventDefault();tourPause();}
    else if(e.key==='Escape'){stopTour();}
  });
}

/* ── 정보: 상세 패널 동작 + 출처·조작 안내 패널 ── */
function copyText(txt,okMsg){
  var done=function(){toast(okMsg||'복사했어요');};
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(done,function(){prompt('아래 내용을 복사하세요',txt);});}
  else prompt('아래 내용을 복사하세요',txt);
}
function sharePlace(b){
  if(!b) return;
  var u=location.origin+location.pathname+'?p='+encodeURIComponent(b.no);
  window.__shareUrl=u;
  if(navigator.share){navigator.share({title:(b.name||'명소')+' · 3D 지도',url:u}).catch(function(e){if(!e||e.name!=='AbortError')copyText(u,'링크를 복사했어요');});}
  else copyText(u,'링크를 복사했어요');
}
function buildDetail(){
  var d=$('block-detail');
  if(!d||$('pc-detail-actions')) return;
  var row=el('div');row.id='pc-detail-actions';
  var s=el('button',null,'📤 공유');s.type='button';s.onclick=function(){sharePlace(state.cur);};
  var c=el('button',null,'🔗 링크 복사');c.type='button';c.onclick=function(){if(!state.cur)return;var u=location.origin+location.pathname+'?p='+encodeURIComponent(state.cur.no);window.__shareUrl=u;copyText(u,'링크를 복사했어요');};
  var a=el('button',null,'📋 주소 복사');a.type='button';a.onclick=function(){if(!state.cur||!state.cur.addr){toast('주소가 없어요');return;}copyText(state.cur.addr,'주소를 복사했어요');};
  row.appendChild(s);row.appendChild(c);row.appendChild(a);
  d.appendChild(row);
}
function buildInfo(){
  if($('pc-info')) return;
  var box=el('div');box.id='pc-info';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','정보');
  var card=el('div','card');
  var hd=el('div','hd');hd.appendChild(document.createTextNode('정보'));
  var x=el('button',null,'×');x.type='button';x.setAttribute('aria-label','정보 닫기');x.onclick=function(){closeInfo();};
  hd.appendChild(x);
  var bd=el('div','bd');
  var code=here||'11110',name=regionName(code);
  bd.innerHTML=''+
   '<h4>출처·라이선스</h4>'+
   '건물 정보: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> (ODbL 1.0) · 건축물대장 표제부(공공데이터포털 15134735, 이용허락범위 제한 없음)<br>'+
   '<a href="../../terms.html#sources">출처·라이선스 전문</a> · <a href="../../privacy.html">개인정보 처리방침</a> · <a href="../../mobile/app.html?r='+encodeURIComponent(code)+'">휴대폰 화면으로 열기</a>'+
   '<h4>화면 조작</h4>'+
   '<ul><li>드래그: 회전 · 휠/두 손가락: 확대·축소</li><li>명소를 누르면 그 위치로 이동하고 상세가 열립니다</li><li>▶ 투어: 이 지역 명소 15곳을 5초 간격으로 안내 (←/→ 이동, Space 일시정지, Esc 종료)</li><li>☀️ 낮 → 🌇 노을 → 🌙 밤, ↺ 자동 회전, 📐 2D/3D 시점</li></ul>'+
   '<h4>개인정보</h4>'+
   '이 화면은 사용자의 위치 정보를 요청·저장·전송하지 않습니다. 화면 설정(저사양 모드)만 브라우저에 저장됩니다.';
  card.appendChild(hd);card.appendChild(bd);box.appendChild(card);
  box.addEventListener('click',function(e){if(e.target===box)closeInfo();});
  document.body.appendChild(box);
}
function openInfo(){var b=$('pc-info');if(!b)return;b.classList.add('on');var c=b.querySelector('button');if(c)c.focus();}
function closeInfo(){var b=$('pc-info');if(b)b.classList.remove('on');}
function buildControls(){
  var c=$('controls');if(!c) return;
  if(!$('pcInfoBtn')){
    var inf=el('button','ctrl-btn','ⓘ 정보');inf.id='pcInfoBtn';inf.type='button';
    inf.setAttribute('aria-label','정보·출처·조작 안내');inf.onclick=openInfo;
    c.appendChild(inf);
  }
  if(!$('pcTiltBtn')){
    var t=el('button','ctrl-btn','📐 2D/3D');t.id='pcTiltBtn';t.type='button';
    t.setAttribute('aria-label','2D 위에서 보기와 3D 입체 보기 전환');
    t.onclick=function(){
      t.setAttribute('data-top',t.getAttribute('data-top')==='1'?'0':'1');
      var top=t.getAttribute('data-top')==='1';
      var lk=(typeof currentLook!=='undefined'&&currentLook)?currentLook:new THREE.Vector3(0,20,0);
      if(typeof targetCam==='undefined'||typeof targetLook==='undefined') return;
      if(top){targetCam=new THREE.Vector3(lk.x,1600,lk.z+1);targetLook=new THREE.Vector3(lk.x,0,lk.z);t.textContent='🗺 2D';}
      else{targetCam=new THREE.Vector3(lk.x,430,lk.z+700);targetLook=new THREE.Vector3(lk.x,25,lk.z);t.textContent='📐 2D/3D';}
      toast(top?'위에서 보기 (2D)':'입체로 보기 (3D)');
    };
    c.appendChild(t);
  }
}

/* flyToBlock 을 감싸 현재 명소를 기억한다(공유·주소 복사용). 페이지·k3d_style 래퍼 뒤에 붙는다. */
function wrapFly(){
  if(!window.flyToBlock||window.flyToBlock.__pcParity) return;
  var f=window.flyToBlock;
  var w=function(b){state.cur=b||null;try{f(b);}catch(e){}};
  w.__pcParity=1;window.flyToBlock=w;
}

function boot(){
  if(window.__pcParityReady) return true;
  if(!(blocks().length&&$('blockList')&&$('searchInput')&&$('blockCount'))) return false;
  window.__pcParityReady=1;
  try{css(STYLE);}catch(e){}
  try{buildCatbar();}catch(e){}
  try{buildSearch();}catch(e){}
  try{buildTour();tourBar();}catch(e){}
  try{buildControls();}catch(e){}
  try{buildDetail();}catch(e){}
  try{buildInfo();}catch(e){}
  try{wrapFly();}catch(e){}
  state.q=(($('searchInput')||{}).value||'');
  applyFilter();
  paintMarkers();
  var d=$('block-detail');
  if(d) d.addEventListener('pointerdown',function(){setTimeout(function(){state.cur=state.cur||null;},0);});
  window.__pcParity={version:'1.0',groups:GROUPS.length,ready:true};
  return true;
}
if(document.readyState==='complete'){setTimeout(boot,0);}
window.addEventListener('load',function(){setTimeout(boot,0);});
var tries=0,iv=setInterval(function(){tries++;if(boot()||tries>40)clearInterval(iv);},250);
})();
