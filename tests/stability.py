"""Stability checks for TEMPO-82. Each check reproduces one finding in AUDIT.md.

  pip install playwright && playwright install chromium
  python3 tests/stability.py            (run from the repository root)

PASS means the app behaves as wanted. On version 49 the numbered checks FAIL.
"""
import functools, http.server, threading, pathlib, datetime
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_port}/'
HIDE = "v=>{Object.defineProperty(document,'hidden',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}"
results = []

def launch(p):
    try: return p.chromium.launch()
    except Exception: return p.chromium.launch(channel='chrome')

def check(name, run):
    ctx = browser.new_context(viewport={'width': 393, 'height': 793}, device_scale_factor=2)
    try: ok, detail = run(ctx)
    except Exception as e: ok, detail = False, 'crashed: ' + str(e).split('\n')[0][:140]
    ctx.close(); results.append(ok)
    print(('PASS ' if ok else 'FAIL ') + name + '\n       ' + str(detail), flush=True)

def page_of(ctx):
    g = ctx.new_page(); g.faults = []
    g.on('pageerror', lambda e: g.faults.append(str(e)))
    return g
def opened(ctx):
    g = page_of(ctx); g.goto(URL); g.wait_for_timeout(500); return g
def total(g): return g.evaluate('hundredths(performance.now())/100')

def relaunch(ctx):
    g = opened(ctx); g.click('#start'); g.wait_for_timeout(900); g.click('#split'); g.close()
    h = opened(ctx)                      # same storage, new session: iOS closing the app
    return total(h) > .8 and h.evaluate('splits.length') == 1, f"after relaunch: {total(h):.2f} s, {h.evaluate('splits.length')} laps"

def stale(ctx):
    g = opened(ctx)
    g.click('#start'); g.wait_for_timeout(200); g.click('#start'); g.click('#reset')
    g.evaluate("()=>{Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError')}}")
    g.click('#start'); g.wait_for_timeout(1500); before = total(g)
    g.evaluate(HIDE, True); g.evaluate(HIDE, False)
    return total(g) >= before, f'{before:.2f} s before switching apps, {total(g):.2f} s after'

def rollover(ctx):
    g = page_of(ctx); start = datetime.datetime(2026, 12, 23, 18, 0)
    g.clock.install(time=start); g.goto(URL); g.clock.run_for(500)
    g.clock.set_fixed_time(start + datetime.timedelta(days=7))
    g.evaluate(HIDE, True); g.evaluate(HIDE, False); g.clock.run_for(500)
    g.evaluate("document.querySelector('#nextExercise').click()")
    keys = g.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('tempo82.log.'))")
    return keys == ['tempo82.log.2026-12-30'], f'opened Dec 23, used Dec 30, saved to {keys}'

def damaged(value):
    def run(ctx):
        g = opened(ctx)
        g.evaluate("""v=>{const d=new Date(),p=n=>String(n).padStart(2,'0');
          localStorage.setItem('tempo82.log.'+[d.getFullYear(),p(d.getMonth()+1),p(d.getDate())].join('-'),v)}""", value)
        g.faults.clear(); g.reload(); g.wait_for_timeout(500)
        g.evaluate("$('goTraining').click()"); g.wait_for_timeout(900)
        return not g.faults and g.evaluate('page') == 1, f"training opens: {g.evaluate('page') == 1}, errors: {g.faults[:1]}"
    return run

def unreadable(ctx):
    g = opened(ctx)
    g.evaluate("localStorage.setItem('tempo82.plans.v1','{\"MONDAY\":[{\"title\":\"Back Squ')")
    g.reload(); g.wait_for_timeout(500); g.evaluate("$('restPlus').click()"); g.wait_for_timeout(100)
    kept = g.evaluate("Object.values(localStorage).some(v=>v.includes('Back Squ')&&!v.endsWith('}'))")
    return kept, 'damaged plan text still recoverable: ' + str(kept)

def rest(ctx):
    g = opened(ctx); g.evaluate("$('goTraining').click()"); g.wait_for_timeout(900)
    g.evaluate("for(let i=0;i<4;i++)$('restPlus').click();$('restToggle').click()"); g.wait_for_timeout(700)
    g.reload(); g.wait_for_timeout(500)
    label = g.get_attribute('#restToggle', 'aria-label')
    return label == 'Stop rest', f'rest key after reload: {label}'

def normal(ctx):
    g = opened(ctx); g.click('#start'); g.wait_for_timeout(1000); g.click('#split'); g.wait_for_timeout(300); g.click('#split'); g.click('#start')
    a = total(g); g.evaluate(HIDE, True); g.evaluate(HIDE, False); g.click('#recall'); g.click('#reset')
    g.click('#record'); g.wait_for_timeout(200); g.keyboard.press('Escape')
    g.click('#goTraining'); g.wait_for_timeout(900); g.click('#nextExercise'); g.click('#openLog'); g.wait_for_timeout(200)
    return 1.2 < a < 2 and total(g) == 0 and not g.faults, f'timed {a:.2f} s, errors: {g.faults}'

with sync_playwright() as p:
    browser = launch(p)
    check('basic use has no errors', normal)
    check('S1 stopwatch survives the app being closed', relaunch)
    check('S2 an app left open moves to the new week', rollover)
    check('S3 a failed save never rewinds the stopwatch', stale)
    check('S4a an empty saved workout does not break training', damaged('{"exercises":[]}'))
    check('S4b a bad saved position does not break training', damaged('{"selected":99}'))
    check('S5 a damaged plan is kept, not overwritten', unreadable)
    check('S6 a running rest survives a reload', rest)
    browser.close()
print(f'{sum(results)} of {len(results)} pass')
