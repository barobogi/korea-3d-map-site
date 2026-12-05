/* 지도 데이터(tiles_1000m, ground_m.json)는 용량 때문에 .gz 로 올린다. fetch 를 감싸 받아서 풀어 준다. */
(function(){
  var raw=window.fetch.bind(window),RE=/(tiles_1000m\/[^?#]+\.json|ground_m\.json|bridges_m\.json)(\?[^#]*)?$/;
  window.fetch=function(input,init){
    if(typeof input!=='string'||!RE.test(input))return raw(input,init);
    var url=input.replace(RE,function(m,p,q){return p+'.gz'+(q||'');});
    return raw(url,init).then(function(r){
      if(!r.ok)return raw(input,init);
      return r.arrayBuffer().then(function(buf){
        var h=new Uint8Array(buf,0,Math.min(2,buf.byteLength));
        var body=(h[0]===31&&h[1]===139)?new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip')):buf;
        return new Response(body,{status:200,headers:{'Content-Type':'application/json'}});
      });
    });
  };
})();
