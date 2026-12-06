#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""1205_PM_25 전/후 캡처 + 이름표 겹침 쌍 0건 + 콘솔 오류 0건 실측.

사용:
  python3 tools/verify_road_labels.py --root . --tag after --out ../caps \
      --shot 11140:mobile:cityhall --shot 11140:pc:cityhall --shot 11680:pc:teheran

같은 카메라·뷰포트로 두 루트(기준/패치)를 번갈아 찍어 전/후를 비교한다.
"""
import argparse, asyncio, json, mimetypes, os, threading, time, urllib.parse
from playwright.sync_api import sync_playwright

VIEWS = {
    # 이름: (지역, 경도, 위도, 모바일 거리, 모바일 pitch, 모바일 yaw)
    'cityhall':  ('11140', 126.9795, 37.5655, 1150, 1.00, 2.40),
    'sejong':    ('11140', 126.9800, 37.5665, 900, 0.95, 0.40),
    'teheran':   ('11680', 127.0360, 37.5010, 1150, 1.00, 0.00),
    'gangnam':   ('11680', 127.0280, 37.4975, 620, 0.85, 0.45),
    'cityhall_close': ('11140', 126.9770, 37.5650, 420, 0.72, 0.45),
    'haeundae':  ('26350', 129.1580, 35.1590, 620, 0.85, 0.45),
}


def serve(root, port):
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
                fp = os.path.abspath(os.path.join(root, path.lstrip('/')))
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


def fps(page, ms=2500):
    return page.evaluate("""() => new Promise(res=>{let n=0,t0=performance.now();
      function f(){n++;if(performance.now()-t0<MS)requestAnimationFrame(f);else res(n*1000/(performance.now()-t0));}
      requestAnimationFrame(f);})""".replace('MS', str(ms)))


def shoot(base, shot, out, tag):
    code, kind, view = shot
    lon, lat = VIEWS[view][1], VIEWS[view][2]
    mdist = VIEWS[view][3] if len(VIEWS[view]) > 3 else 330
    mpitch = VIEWS[view][4] if len(VIEWS[view]) > 4 else 0.62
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
        try:
            page.wait_for_function('window.__rl_loaded===1', timeout=60000)
        except Exception:
            pass
        page.wait_for_timeout(2500)
        if mob:
            for _ in range(2):
                page.evaluate("""([lon,lat,d0,p0,y0])=>{var p=xz(lon,lat);tgt.set(p[0],12,p[1]);dist=d0;
                  pitch=p0;yaw=y0;goal=null;spin=false;LBL_KEY='';}""", [lon, lat, mdist, mpitch, myaw])
                page.wait_for_timeout(1500)
        else:
            page.evaluate("""([lon,lat,d0])=>{var p=toXZ(lon,lat);targetCam=null;targetLook=null;isOrbiting=false;
              currentLook.set(p[0],26,p[1]);var s=d0/430;camera.position.set(p[0]+210*s,330*s,p[1]+360*s);
              camera.lookAt(currentLook);camera.updateMatrixWorld(true);}""", [lon, lat, mdist])
        page.wait_for_timeout(5500)
        f = fps(page)
        audit = page.evaluate("() => window.__labelAudit ? window.__labelAudit() : null")
        stats = page.evaluate("""() => ({
            rl: window.__rl_loaded||0, roads: window.__rl_road_labels||0, st: window.__rl_station_labels||0,
            visR: window.__rl_roads||0, visS: window.__rl_stations||0, skip: window.__rl_skip||0,
            err: window.__roadlabels_err||window.__rl_error||null, idx: window.__rl_index||0,
            credit: !!document.getElementById('roadlabels-credit'),
            tri: window.__renderer ? window.__renderer.info.render.triangles : null,
            calls: window.__renderer ? window.__renderer.info.render.calls : null,
            bld: window.__bld||0 })""")
        logs = [m for m in logs if m[0] in ('error', 'pageerror') or str(m[0]).startswith('http')]
        name = '%s_%s_%s_%s.png' % (tag, kind, code, view)
        page.screenshot(path=os.path.join(out, name))
        rec = {'tag': tag, 'kind': kind, 'code': code, 'view': view, 'png': name,
               'fps': round(f, 1), 'secs': round(time.time() - t0, 1), **stats,
               'audit': {'count': (audit or {}).get('count'), 'labels': (audit or {}).get('labels'),
                         'stations': (audit or {}).get('stations'), 'roads': (audit or {}).get('roads'),
                         'landmarks': (audit or {}).get('landmarks'), 'pairs': (audit or {}).get('pairs')},
               'errors': logs}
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
    shots = [tuple(s.split(':')) for s in a.shot]
    r = run(os.path.abspath(a.root), a.tag, shots, os.path.abspath(a.out), a.port)
    with open(os.path.join(a.out, 'verify_%s.json' % a.tag), 'w', encoding='utf-8') as f:
        json.dump(r, f, ensure_ascii=False, indent=1)
