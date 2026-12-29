"""Guards the look and the drawing cost of TEMPO-82 against an earlier version.

  git worktree add /tmp/base e8152cd     (version 49, or any later approved version)
  python3 tests/compare.py /tmp/base .

Look: counts pixels that differ by more than 2 levels, on both screens at
iPhone size and on a desktop. Up to 5 is browser noise. View and explain anything else.
Cost: time spent repainting while a clock runs. It must stay under 1%.
Before version 49 it was high, and the app used 9% battery in 10 minutes.
"""
import sys, io, json, os, tempfile, functools, http.server, threading
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def serve(path):
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=os.path.abspath(path)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{s.server_port}/'
base, new = serve(sys.argv[1]), serve(sys.argv[2])
VIEWS = {'iphone': (393, 793, 3), 'desktop': (1280, 900, 1)}
HELD = """if(typeof Timer==='undefined'){base=83450;splits=[1234];held=true;refresh()}  // version 50 and earlier
else{Timer.set(83450,0);Laps.mark(1234);Stopwatch.refresh()}"""
ARGS = ['--enable-gpu-rasterization', '--use-angle=swiftshader']
bad = 0

def shots(url, view):
    w, h, dpr = VIEWS[view]
    c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, service_workers='block')
    g = c.new_page(); g.clock.set_fixed_time('2026-12-23T18:00:00'); g.goto(url); g.wait_for_timeout(900)
    # The number differs with every release, and version 99 and before only showed it once stored.
    g.evaluate("document.querySelector('#version,#buildVersion').textContent='V00'")
    out = {'stopwatch': g.screenshot()}
    g.evaluate(HELD); g.wait_for_timeout(300); out['held lap'] = g.screenshot()
    g.evaluate("document.querySelector('#start').classList.add('held')"); g.wait_for_timeout(200); out['key down'] = g.screenshot()
    g.evaluate("document.querySelector('#start').classList.remove('held')")
    g.evaluate("$('goTraining').click()"); g.wait_for_timeout(1200); out['training'] = g.screenshot()
    g.evaluate("$('workoutName').click()"); g.wait_for_timeout(400); out['log'] = g.screenshot()
    c.close()
    return {k: np.asarray(Image.open(io.BytesIO(v)).convert('RGB')).astype(int) for k, v in out.items()}

def cost(url, steps):
    c = b.new_context(viewport={'width': 412, 'height': 880}, device_scale_factor=2, service_workers='block')
    g = c.new_page(); g.goto(url); g.wait_for_timeout(700)
    for s in steps: g.evaluate(s); g.wait_for_timeout(900)
    path = os.path.join(tempfile.gettempdir(), 'tempo-trace.json')
    b.start_tracing(page=g, path=path, categories=['cc', 'devtools.timeline']); g.wait_for_timeout(2000); b.stop_tracing()
    c.close()
    return sum(e.get('dur', 0) for e in json.load(open(path))['traceEvents'] if e['name'] == 'RasterTask') / 20000

with sync_playwright() as p:
    try: b = p.chromium.launch(args=ARGS)
    except Exception: b = p.chromium.launch(channel='chrome', args=ARGS)
    for view in VIEWS:
        old, now = shots(base, view), shots(new, view)
        for name in old:
            d = np.abs(old[name] - now[name]).max(2); n = int((d > 2).sum()); bad += n > 5
            print(f"{'SAME ' if n <= 5 else 'DIFF '}{view:8} {name:10} {n} pixels, largest {d.max()}", flush=True)
            if n > 5:
                f = f"/tmp/tempo-{view}-{name.replace(' ', '-')}.png"
                Image.fromarray(np.concatenate([old[name], now[name], np.clip(np.repeat(d[..., None], 3, 2) * 4, 0, 255)], 1).astype('uint8')).save(f); print('      old, new, difference:', f)
    go, back = "$('goTraining').click()", "$('goChrono').click()"
    long = "for(let i=0;i<4;i++)$('restPlus').click();$('restToggle').click()"
    for name, steps in {'stopwatch running': ["$('start').click()"], 'rest running': [go, long],
                        'rest after swiping away and back': [go, long, back, go],
                        'rest after opening the log': [go, long, "$('workoutName').click()", "slip.close()"]}.items():
        v = cost(new, steps); bad += v >= 1
        print(f"{'OK   ' if v < 1 else 'HIGH '}{name}: {v:.1f}% repainting", flush=True)
    b.close()
sys.exit(bool(bad))
