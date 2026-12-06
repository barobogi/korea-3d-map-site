#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""1205_PM_38 전/후 캡처 + 콘솔 오류 0 + 프레임 측정.

사용:
  python3 tools/verify_transit.py --root . --out ../caps --tag after \
      --shot 11140:mobile:cityhall --shot 11140:pc:cityhall [--shot 11110:mobile:gwanghwamun]

같은 카메라·뷰포트로 두 루트(기준/패치)를 번갈아 찍어 전/후를 비교한다.
"""
import argparse, asyncio, json, mimetypes, os, sys, threading, time, urllib.parse
from playwright.sync_api import sync_playwright

VIEWS = {
    # 이름: (지역, 경도, 위도, 모바일 dist, PC 거리)
    'cityhall':   ('11140', 126.9770, 37.5650),
    'euljiro':    ('11140', 126.9910, 37.5660),
    'gwanghwamun':('11110', 126.9769, 37.5759),
    'gangnam':    ('11680', 127.0280, 37.4975),
    'haeundae':   ('26350', 129.1580, 35.1590),
    'cityhall_close': ('11140', 126.9770, 37.5650, 120),
    'plaza_close':    ('11140', 126.97743, 37.56611, 70),
    'plaza_side':     ('11140', 126.97743, 37.56611, 42, 0.42, 3.6),
    'cityhall_mid':   ('11140', 126.9770, 37.5650, 210, 0.70, 2.4),
    'gwanghwamun_mid':('11110', 126.9769, 37.5759, 200, 0.72, 2.3),
    'haeundae_mid':   ('26350', 129.1580, 35.1590, 210, 0.70, 2.4),
    'plaza_top':      ('11140', 126.97743, 37.56611, 40, 1.25, 0.5),
    'jonggak_close':  ('11110', 126.9832, 37.5700, 110),
}


def serve(root, port):
    """한 스레드(asyncio)로 정적 파일을 내보낸다. 스레드 수 제한이 낮은 환경에서도 안전."""
    root = os.path.abspath(root)
    ready = threading.Event()

    def run():
        loop = asyncio.new_event_loop(); asyncio.set_event_loop(loop)
        async def handle(reader, writer):
            try:
                head = await reader.readuntil(b'\r\n\r\n')
                line = head.split(b'\r\n')[0].decode('latin1')
                parts = line.split()
                path = urllib.parse.unquote(parts[1].split('?')[0]) if len(parts) > 1 else '/'
                if path.endswith('/'):
                    path += 'index.html'
                fp = os.path.join(root, path.lstrip('/'))
                fp = os.path.abspath(fp)
                if not fp.startswith(root) or not os.path.isfile(fp):
                    writer.write(b'HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n')
                else:
                    with open(fp, 'rb') as f:
                        data = f.read()
                    ctype = mimetypes.guess_type(fp)[0] or 'application/octet-stream'
                    if fp.endswith('.js'): ctype = 'application/javascript'
                    if fp.endswith('.json') or fp.endswith('.json.gz'): ctype = 'application/json'
                    writer.write(('HTTP/1.1 200 OK\r\nContent-Length: %d\r\nContent-Type: %s\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n' % (len(data), ctype)).encode() + data)
                await writer.drain()
            except Exception:
                pass
            finally:
                try: writer.close()
                except Exception: pass
        srv = loop.run_until_complete(asyncio.start_server(handle, '127.0.0.1', port, backlog=128, limit=4 << 20))
        ready.set(); loop.run_forever()

    threading.Thread(target=run, daemon=True).start()
    ready.wait(5)
    return True


def fps(page, ms=3000):
    return page.evaluate("""() => new Promise(res=>{let n=0,t0=performance.now();
      function f(){n++;if(performance.now()-t0<arguments.callee.ms)requestAnimationFrame(f);else res(n*1000/(performance.now()-t0));}
      requestAnimationFrame(f);})""".replace('arguments.callee.ms', str(ms)))


def shoot(base, shot, out, tag):
    code, kind, view = shot
    lon, lat = VIEWS[view][1], VIEWS[view][2]
    mdist = VIEWS[view][3] if len(VIEWS[view]) > 3 else 430
    mpitch = VIEWS[view][4] if len(VIEWS[view]) > 4 else (1.02 if mdist < 100 else 0.62)
    myaw = VIEWS[view][5] if len(VIEWS[view]) > 5 else 2.15
    mob = kind == 'mobile'
    w, h = (375, 812) if mob else (1280, 800)
    with sync_playwright() as p:
        br = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
                                     '--disable-dev-shm-usage', '--js-flags=--max-old-space-size=384'])
        ctx = br.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, device_scale_factor=1)
        ctx.add_init_script("try{localStorage.setItem('hm_ob_v1','1');localStorage.setItem('hm_sp_v1','1');}catch(e){}")
        page = ctx.new_page()
        logs = []
        page.on('console', lambda m: logs.append([m.type, m.text[:300]]))
        page.on('pageerror', lambda e: logs.append(['pageerror', str(e)[:300]]))
        page.on('response', lambda r: logs.append(['http%d' % r.status, r.url[-100:]]) if r.status >= 400 else None)
        t0 = time.time()
        path = ('/mobile/app.html?r=' + code) if mob else ('/b/%s/' % code)
        page.goto(base + path, wait_until='domcontentloaded', timeout=120000)
        if mob:
            page.wait_for_function('window.__bld>0', timeout=150000)
        else:
            page.wait_for_function('window.buildingGroup && window.buildingGroup.children.length>0', timeout=150000)
        page.wait_for_timeout(3500)
        if mob:
            page.evaluate("""([lon,lat,d0,p0,y0])=>{var p=xz(lon,lat);tgt.set(p[0],d0<100?5:16,p[1]);dist=d0;
              pitch=p0;yaw=y0;goal=null;spin=false;LBL_KEY='';}""", [lon, lat, mdist, mpitch, myaw])
        else:
            page.evaluate("""([lon,lat,d0])=>{var p=toXZ(lon,lat);targetCam=null;targetLook=null;isOrbiting=false;
              currentLook.set(p[0],26,p[1]);var s=d0/430;camera.position.set(p[0]+210*s,330*s,p[1]+360*s);
              camera.lookAt(currentLook);camera.updateMatrixWorld(true);}""", [lon, lat, mdist])
        page.wait_for_timeout(6000)
        f = fps(page)
        stats = page.evaluate("""() => ({
            e:window.__transit_entrances||0,s:window.__transit_stations||0,b:window.__transit_buses||0,
            tt:window.__transit_tris||0,skip:window.__transit_skip||0,err:window.__transit_error||null,
            idx:window.__transit_index||0,tri:window.__renderer?window.__renderer.info.render.triangles:null,
            calls:window.__renderer?window.__renderer.info.render.calls:null,
            bld:window.__bld||0,credit:!!document.getElementById('transit-credit')})""")
        logs = [m for m in logs if m[0] in ('error', 'pageerror') or str(m[0]).startswith('http')]
        name = '%s_%s_%s_%s.png' % (tag, kind, code, view)
        page.screenshot(path=os.path.join(out, name))
        rec = {'tag': tag, 'kind': kind, 'code': code, 'view': view, 'png': name,
               'fps': round(f, 1), 'secs': round(time.time() - t0, 1), **stats, 'errors': logs}
        br.close()
        return rec


def run(root, tag, shots, out, port):
    serve(root, port)
    base = 'http://127.0.0.1:%d' % port
    res = []
    for shot in shots:
        for attempt in (1, 2):
            try:
                rec = shoot(base, shot, out, tag)
                print(json.dumps(rec, ensure_ascii=False), flush=True)
                res.append(rec)
                break
            except Exception as ex:
                print(json.dumps({'tag': tag, 'shot': shot, 'attempt': attempt, 'error': str(ex)[:200]}, ensure_ascii=False), flush=True)
                time.sleep(2)
    return res


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--root', required=True)
    ap.add_argument('--tag', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--shot', action='append', required=True)
    ap.add_argument('--port', type=int, default=8791)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    shots = []
    for s in a.shot:
        code, kind, view = s.split(':')
        shots.append((code, kind, view))
    r = run(os.path.abspath(a.root), a.tag, shots, os.path.abspath(a.out), a.port)
    with open(os.path.join(a.out, 'verify_%s.json' % a.tag), 'w', encoding='utf-8') as f:
        json.dump(r, f, ensure_ascii=False, indent=1)
