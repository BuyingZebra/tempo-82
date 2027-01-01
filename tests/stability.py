"""Stability checks for TEMPO-82. The numbered ones were real faults found in
version 49, the rest are the owner's rules in CLAUDE.md.

  pip install playwright && playwright install chromium
  python3 tests/stability.py            (run from the repository root)
  python3 tests/stability.py 1          (a third of the checks. 2 and 3 run the rest)

PASS means the app behaves as wanted.
S1 was turned around on the owner's decision: closing the app resets the timers.
S2 now changes the date while the app is away, as happens on a phone.
"""
import functools, http.server, json, os, threading, pathlib, datetime, shutil, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_port}/'
HIDE = "v=>{Object.defineProperty(document,'hidden',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}"
results = []
sys.dont_write_bytecode = True
PART = int(sys.argv[1]) if len(sys.argv) > 1 else 0   # 1, 2 or 3 runs a third of the checks, so that they can run side by side
turn = 0

def launch(p):
    try: return p.chromium.launch()
    except Exception: return p.chromium.launch(channel='chrome')

def check(name, run):
    global turn
    turn += 1
    if PART and turn % 3 != PART % 3: return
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
def total(g): return g.evaluate('Timer.hundredths(performance.now())/100')

FULL = "()=>{Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError')}}"
WED = datetime.datetime(2026, 12, 23, 18, 0)
def at(ctx, when):
    g = page_of(ctx); g.clock.install(time=when); g.goto(URL); g.clock.run_for(500); return g
def away(g, when):
    g.evaluate(HIDE, True); g.clock.set_fixed_time(when); g.evaluate(HIDE, False); g.clock.run_for(500)
# The receipt is view-only. What can still be saved is the chosen exercise and a changed rest.
# Ticks come from version 88 and before, and are put into the stored receipt the way that did.
TICK = """rows=>{Days.save();const k=Days.current().storage,o=JSON.parse(localStorage[k]);
  for(const i of rows)Object.assign(o.exercises[i],{done:true,actual:[{amount:5,load:100}]});localStorage[k]=JSON.stringify(o)}"""
def tick(g, *rows): g.evaluate(TICK, list(rows))
def shown(g):
    """Opens the receipt: its ticks, the rests of the first three exercises, the message."""
    r = g.evaluate("""()=>{$('workoutName').click();const all=q=>[...document.querySelectorAll('#paper '+q)];
      return [all('.mark').map(m=>m.classList.contains('done')?'X':'-').join(''),
        all('.dose').slice(0,3).map(d=>d.lastChild.textContent.replace('REST ','')),all('.message').map(m=>m.textContent).join()]}""")
    g.evaluate('slip.close()'); return r
def choose(g): g.evaluate("$('nextExercise').click();$('restPlus').click()")   # the second exercise, 15 s more rest
def chosen(g): return g.evaluate('Days.current().selected')
def day(g): return g.evaluate("$('weekday').textContent")
def logs(g): return g.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('tempo82.log.')).sort()")

def relaunch(ctx):
    g = opened(ctx); g.click('#start'); g.wait_for_timeout(900); g.click('#split')
    g.evaluate("for(let i=0;i<4;i++)$('restPlus').click();$('restToggle').click()"); tick(g, 0); before = shown(g); g.close()
    h = opened(ctx)                      # same storage, new session: the app was closed
    rest = h.get_attribute('#restToggle', 'aria-label'); after = shown(h)
    return total(h) == 0 and h.evaluate('Laps.count()') == 0 and rest == 'Start rest' and before == after and after[0][0] == 'X', f'after relaunch: {total(h):.2f} s, rest key: {rest}, receipt {after}'

def stale(ctx):
    g = opened(ctx)
    g.click('#start'); g.wait_for_timeout(200); g.click('#start'); g.click('#reset')
    g.evaluate("()=>{Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError')}}")
    g.click('#start'); g.wait_for_timeout(1500); before = total(g)
    g.evaluate(HIDE, True); g.evaluate(HIDE, False)
    return total(g) >= before, f'{before:.2f} s before switching apps, {total(g):.2f} s after'

def rollover(ctx):
    g = at(ctx, WED); choose(g); tick(g, 0); used = chosen(g)
    away(g, WED + datetime.timedelta(days=7)); fresh, m = chosen(g), shown(g)
    g.evaluate("$('nextExercise').click()"); keys = logs(g)
    return (used, fresh, keys) == (1, 0, ['tempo82.log.2026-12-30']) and 'X' not in m[0], f'used Dec 23 and Dec 30, receipts {keys}, Dec 30 starts on exercise {fresh + 1} as {m[0]}'

def cycle(ctx):
    g = at(ctx, WED); choose(g); tick(g, 0); g.close()
    h = at(ctx, WED + datetime.timedelta(days=6, hours=2)); first = day(h)
    h.evaluate("$('dayPlus').click()"); a, i, m = day(h), chosen(h), shown(h); h.close()
    k = at(ctx, WED + datetime.timedelta(days=7)); b, j, n = day(k), chosen(k), shown(k)
    # The new week starts blank, with the rest of the plan: 15 s more was for that day only.
    return (first, a, b, i, j) == ('TUE', 'WED', 'WED', 1, 0) and m[0][0] == 'X' and 'X' not in n[0] and m[1][1] == '1:15' and n[1][1] == '1:00', f'Tuesday shows {a} {m[:2]}, next Wednesday {n[:2]}'

def midnight(ctx):
    g = at(ctx, WED.replace(hour=23, minute=57)); g.click('#start'); tick(g, 0)
    away(g, datetime.datetime(2026, 12, 24, 0, 20)); stays, t1 = day(g), total(g); choose(g); i, m, keys = chosen(g), shown(g), logs(g)
    away(g, datetime.datetime(2026, 12, 24, 7, 0)); later, t2 = day(g), total(g)
    return stays == 'WED' and i == 1 and m[0][0] == 'X' and keys == ['tempo82.log.2026-12-23'] and 1370 < t1 < 1400 and later == 'THU' and t2 == 0, f'00:20 {stays} exercise {i + 1} {m[0]} in {keys}, {t1:.0f} s, 07:00 {later} {t2:.0f} s'

def full(ctx):
    g = at(ctx, WED); said = []; g.on('dialog', lambda d: (said.append(d.message), d.accept()))
    was = shown(g)[1]; g.evaluate(FULL); choose(g); choose(g); i, now = chosen(g), shown(g)
    return i == 2 and now[1][0] == was[0] and now[1][1] != was[1] and now[1][2] != was[2] and 'Storage full' in now[2] and bool(said), f'rests {was} became {now[1]}, message: {now[2]}'

def shorter(ctx):
    g = at(ctx, WED); g.evaluate("for(let i=0;i<5;i++)$('nextExercise').click()")
    g.evaluate("()=>{const k='tempo82.log.2026-12-23',o=JSON.parse(localStorage[k]);o.exercises.length=2;localStorage[k]=JSON.stringify(o)}")
    m = shown(g); i = chosen(g); choose(g)
    return not g.faults and (len(m[0]), i, chosen(g)) == (2, 0, 1), f'{len(m[0])} exercises, back on number {i + 1}, errors: {g.faults[:1]}'

def shapes(ctx):
    good = '{"title":"Good Row","sets":2,"amount":5,"unit":"","side":"","load":10,"rest":60}'
    log, plans = 'tempo82.log.2026-12-23', 'tempo82.plans.v1'
    cases = [(log, v) for v in ['{"exercises":[null]}', '{"exercises":{"a":1}}', '5', '{"exercises":[{"title":5,"sets":1}]}', '{"exercises":[%s,{"title":"X"}],"selected":1}' % good]]
    cases += [(plans, v) for v in ['{"WEDNESDAY":[]}', '{"WEDNESDAY":[null]}', '{"WEDNESDAY":"x"}', '{"WEDNESDAY":[%s,null]}' % good]]
    bad = []
    for key, value in cases:
        g = at(ctx, WED); g.evaluate("([k,v])=>{localStorage.clear();localStorage[k]=v}", [key, value]); g.close()
        g = at(ctx, WED); g.evaluate("$('restPlus').click();$('workoutName').click()")
        copy = g.evaluate("k=>localStorage['tempo82.damaged.'+k.slice(8)]", key)
        kept = 'Good Row' not in value or 'GOOD ROW' in g.text_content('#paper')
        if g.faults or copy != value or not kept: bad.append((value, g.faults[:1], copy == value, kept))
        g.close()
    return not bad, f'{len(cases)} kinds of damage, problems: {bad}'

def swiping(ctx):
    g = page_of(ctx); g.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}})"); g.goto(URL); g.wait_for_timeout(500)
    g.evaluate("$('goTraining').click()"); g.wait_for_timeout(900); first = g.evaluate('Swipe.page()')
    h = page_of(ctx); h.add_init_script("String.prototype.match=()=>{throw new Error('broken')}")  # only the plan uses match at launch
    h.goto(URL); h.wait_for_timeout(500); h.evaluate("$('goTraining').click()"); h.wait_for_timeout(900); second = h.evaluate('Swipe.page()')
    h.evaluate("$('goChrono').click()"); h.wait_for_timeout(900)
    return (first, second, h.evaluate('Swipe.page()'), len(h.faults)) == (1, 1, 0, 1), f'storage blocked: page {first}, training broken: page {second} and back, {h.faults}'

def version49(ctx):
    row = lambda title, **k: {'title': title, 'sets': 4, 'amount': 5, 'unit': '', 'side': '', 'load': 140, 'rest': 150, 'routineVersion': 41, 'done': False, **k}
    log = {'selected': 1, 'exercises': [row('Back Squat', done=True, actual=[{'amount': 5, 'load': 142.5}] * 3 + [None]), row('Bench Press')]}
    plan = {'MONDAY': [row('Back Squat', load=155), row('Bench Press')]}
    old = {'tempo82.log.2026-12-21': log, 'tempo82.log.2026-12-14': log, 'tempo82.log.2026-12-26': log, 'tempo82.plans.v1': plan,
           'tempo82.training.v1': {'MONDAY': {'done': []}}, 'tempo82.migrated.v1': {'MONDAY': True}, 'tempo82.backup.v40.MONDAY': [], 'tempo82.visualAlarm.v1': {'enabled': False}, 'other.app': {}}
    g = at(ctx, WED); g.evaluate("o=>{localStorage.clear();for(const k in o)localStorage[k]=JSON.stringify(o[k])}", old); g.close()
    g = at(ctx, WED); left = {k: v for k, v in g.evaluate("Object.fromEntries(Object.entries(localStorage).map(([k,v])=>[k,JSON.parse(v)]))").items() if not k.startswith("kit.")}
    g.evaluate("$('dayMinus').click();$('dayMinus').click()"); d, name = day(g), g.get_attribute('#workoutName', 'aria-label')
    g.evaluate("$('restPlus').click()"); m = shown(g)[0]
    sets = g.evaluate("JSON.parse(localStorage['tempo82.log.2026-12-21']).exercises[0].actual"); g.close()
    g = at(ctx, WED + datetime.timedelta(days=5)); load = g.evaluate("[Days.current().exercises.length,Days.exercise().load]")
    keep = {k: old[k] for k in ('tempo82.log.2026-12-21', 'tempo82.log.2026-12-26', 'tempo82.plans.v1', 'tempo82.visualAlarm.v1', 'other.app')}
    alarm = g.get_attribute('#alarmToggle', 'aria-pressed')
    ok = left == keep and (d, name, m, load, alarm) == ('MON', 'BENCH PRESS, view workout log', 'X-', [2, 155], 'false') and sets == log['exercises'][0]['actual'] and not g.faults
    return ok, f'{d} {name} {m} sets {sets} next week {load}, kept {sorted(left)}'

def damaged(value):
    def run(ctx):
        g = opened(ctx)
        g.evaluate("""v=>{const d=new Date(),p=n=>String(n).padStart(2,'0');
          localStorage.setItem('tempo82.log.'+[d.getFullYear(),p(d.getMonth()+1),p(d.getDate())].join('-'),v)}""", value)
        g.faults.clear(); g.reload(); g.wait_for_timeout(500)
        g.evaluate("$('goTraining').click()"); g.wait_for_timeout(900)
        return not g.faults and g.evaluate('Swipe.page()') == 1, f"training opens: {g.evaluate('Swipe.page()') == 1}, errors: {g.faults[:1]}"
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

def site_of(folder, number, source=ROOT):
    """A copy of the app as release `number`."""
    site = pathlib.Path(folder, str(number))
    shutil.copytree(source, site, ignore=shutil.ignore_patterns('.git', 'reference', 'tests', 'bake'))
    if (site / 'kit.json').exists():
        app = json.loads((site / 'kit.json').read_text()); app['version'] = number
        (site / 'kit.json').write_text(json.dumps(app)); subprocess.run([sys.executable, str(site / 'kit/stamp.py')], check=True)
    # The server tells new from old by the time, in whole seconds.
    for file in site.rglob('*'): os.utime(file, (number * 1e6, number * 1e6))
    return str(site)
class Site:
    """Serves one release after another at the same address, or none, as without a connection."""
    def __init__(self, root):
        self.root, site = root, self
        class Handler(Quiet):
            def translate_path(self, path): return site.root + '/' + path.split('?')[0].lstrip('/')
        self.server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.url = f'http://127.0.0.1:{self.server.server_port}/'
NUMBER = "document.querySelector('#version,#buildVersion').textContent"
def look(g): g.wait_for_timeout(2000); return g.evaluate(NUMBER)
def back(g): g.evaluate(HIDE, True); g.evaluate(HIDE, False)

def release(ctx):
    with tempfile.TemporaryDirectory() as folder:
        made = {n: site_of(folder, n) for n in (901, 902, 903)}
        site = Site(made[901]); g = page_of(ctx); g.goto(site.url); seen = [look(g)]
        site.root = made[902]; back(g); seen.append(look(g))                    # untouched: loads
        g.click('#start'); site.root = made[903]; back(g); seen.append(look(g)) # running: waits
        g.click('#start'); seen.append(look(g))                                 # just touched: waits
        back(g); seen.append(look(g))                                           # left and returned: loads
        kept = total(g); site.root = '/nowhere'; g.reload(); offline = look(g); site.server.shutdown()
        return seen == ['Version: 9.0.' + n for n in '12223'] and offline == 'Version: 9.0.3' and kept > 2 and not g.faults, f'shown {seen}, stopwatch kept {kept:.2f} s, without a connection {offline} {g.faults}'

def before_kit(ctx):
    """Version 99 kept its own offline copy. The kit takes over from it, on a phone that has it installed."""
    with tempfile.TemporaryDirectory() as folder:
        old = pathlib.Path(folder, 'old'); old.mkdir()
        subprocess.run(f'git -C "{ROOT}" archive e766e70 | tar x -C "{old}"', shell=True, check=True)
        site = Site(site_of(folder, 99, old)); new = site_of(folder, 100)
        g = page_of(ctx); g.goto(site.url); seen = [look(g)]; g.reload()
        g.evaluate("caches.open('other-app 1')"); choose(g); tick(g, 0); g.click('#start'); g.wait_for_timeout(300)
        saved = "JSON.stringify(Object.entries(localStorage).filter(([k])=>k.startsWith('tempo82.')).sort())"; data = g.evaluate(saved)
        site.root = new; back(g); seen.append(look(g)); running = g.evaluate('Timer.running')   # running: stays
        g.click('#start'); time = total(g); back(g); seen.append(look(g)); same = g.evaluate(saved) == data and total(g) == time
        copies = g.evaluate('caches.keys()'); site.root = '/nowhere'; g.reload(); seen.append(look(g)); site.server.shutdown()
        ok = seen == ['V99', 'V99', 'Version: 1.0.0', 'Version: 1.0.0'] and running and same and len(copies) == 2 and 'other-app 1' in copies and not g.faults
        return ok, f'shown {seen}, last without a connection, saved data the same: {same}, copies {copies} {g.faults}'

def footer(ctx):
    """The version, the LCD link in the middle and the debug button, all under the case and the dots, and whole. The button shows the layout boxes."""
    bad = []; names = []
    for w, h in ((393, 793), (393, 660), (320, 568), (852, 393), (1280, 900), (1912, 948)):
        g = page_of(ctx); g.set_viewport_size({'width': w, 'height': h}); g.goto(URL); g.wait_for_timeout(500)
        ok = g.evaluate("""()=>{const at=s=>document.querySelector(s).getBoundingClientRect(),v=at('#version'),l=at('#lcdLink'),d=at('#debug'),c=at('#face .screen');
          return Math.abs(l.left+l.right-innerWidth)<1.5&&v.right<l.left&&l.right<d.left&&(c.width<240||Math.abs(v.left-c.left)<1.5)&&Math.abs(v.left+d.right-innerWidth)<1.5&&at('#goChrono').bottom<=l.top+.5
            &&Math.abs(v.top+v.bottom-d.top-d.bottom)<2&&v.top>at('.keys').bottom&&d.bottom<=innerHeight&&getComputedStyle($('debug')).color===getComputedStyle($('version')).color}""")
        g.click('#debug'); g.wait_for_timeout(600); names = g.evaluate("[...document.querySelectorAll('.kitLabel')].map(n=>n.textContent)")
        g.click('#debug'); g.wait_for_timeout(100)
        if not ok or not {'App', 'Stopwatch', 'LCD', 'Keys', 'Tabs', 'Footer'} <= set(names) or g.evaluate("!!document.getElementById('kitOverlay')") or g.faults: bad.append((w, h, ok, g.faults))
        g.close()
    return not bad, f'wrong at: {bad}, names {names}'

def areas(ctx):
    """Every key counts all over what is seen of it, the low ones on at least 55 px, and the room below them is theirs up to the big keys. They stay so when the app is used."""
    g = opened(ctx); bad = []; g.wait_for_function("$('stage').style.visibility===''")   # hidden until its pictures are there (screen.js)
    look = """([low,big])=>{const own=(x,y)=>document.elementFromPoint(x,y)?.closest('button')?.id,box=id=>$(id).getBoundingClientRect(),wrong=[];
      for(const k of document.querySelectorAll(`#${Swipe.page()?'trainer':'face'} .keycap`)){const r=k.getBoundingClientRect();
        for(const u of [.03,.5,.97])for(const v of [.03,.5,.97])if(own(r.left+r.width*u,r.top+r.height*v)!==k.id)wrong.push([k.id,u,v])}
      low.forEach((id,i)=>{const r=box(id),x=r.left+r.width/2,end=box(big[i]).top;let n=0;for(let y=r.top-30;y<end-1.5;y++)if(own(x,y)===id)n++;if(n<55||own(x,end-2)!==id)wrong.push([id,n])});return wrong}"""
    bad += g.evaluate(look, [['reset', 'recall'], ['split', 'start']]); g.evaluate("$('goTraining').click()"); g.wait_for_timeout(1000)
    for step in ('1', "$('restToggle').click()", "$('restToggle').classList.add('held')", "$('workoutName').click();slip.close()", "$('goChrono').click();$('goTraining').click()"):
        g.evaluate(step); g.wait_for_timeout(900); bad += g.evaluate(look, [['previousExercise', 'nextExercise'], ['restReset', 'restToggle']])
    return not bad and not g.faults, f'wrong: {bad} {g.faults}'

def turned(ctx):
    """An iPhone turned sideways and back leaves the page scrolled by 62 px. It is put back, and a press on NEXT counts for NEXT."""
    # Chromium never does this by itself, so the page is made to: taller, and moving along when scrolled.
    g = opened(ctx); g.evaluate("$('goTraining').click();if(Days.day===0)Days.step(1)"); g.wait_for_timeout(1000)
    g.evaluate("document.querySelector('main').style.cssText='position:absolute;height:'+innerHeight+'px';document.body.insertAdjacentHTML('beforeend','<div style=\"height:'+(innerHeight+62)+'px\"></div>')")
    own = "(()=>{const r=$('nextExercise').getBoundingClientRect();return [scrollY,document.elementFromPoint(r.left+r.width/2,at)?.closest('button')?.id]})()"
    at = g.evaluate("window.at=(r=>r.top+r.height/2)($('nextExercise').getBoundingClientRect())"); seen = []
    wrong = g.evaluate("window.scrollTo(0,62)," + own); g.wait_for_timeout(300); seen.append(g.evaluate(own))
    # Without a word about it: no scroll event, only the turn.
    g.evaluate("window.addEventListener('scroll',e=>e.stopImmediatePropagation(),true);window.scrollTo(0,62)"); g.wait_for_timeout(100)
    g.evaluate("window.dispatchEvent(new Event('resize'))"); g.wait_for_timeout(500); seen.append(g.evaluate(own))
    return wrong == [62, 'restToggle'] and seen == [[0, 'nextExercise']] * 2 and 'page was scrolled 0,62, put back to 0,0' in g.evaluate('Touches.text()') and not g.faults, f'moved {wrong}, then {seen} {g.faults}'

def debug(ctx):
    """The debug view shows only while everything is completely still: looked at in every frame of a slide, of a finger that slides the page, holds
    it halfway and lets go, and of a page left a little out of place. Only parts on the screen have a box. Its button copies the log, which
    has the press on NEXT and that it counted, and nothing of the workout."""
    ctx.grant_permissions(['clipboard-read', 'clipboard-write']); g = opened(ctx); bad = []; k = ctx.new_cdp_session(g)
    boxes = lambda: g.evaluate("$('kitOverlay').hidden?0:document.querySelectorAll('.kitBox').length")
    def touch(kind, x=None): k.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [] if x is None else [{'x': x, 'y': 280, 'id': 0}]})
    # Each frame, after the app has done its work for it: is the view on while a card is not exactly in its place, or on a part that is elsewhere?
    g.evaluate("""()=>{window.wrong=[];window.frames=0;(function f(){requestAnimationFrame(f);queueMicrotask(()=>{const o=document.getElementById('kitOverlay');frames++;if(!o||o.hidden)return;
      const d=$('deck'),x=d.scrollLeft%d.clientWidth,on=[...document.querySelectorAll('.instrument')].map(c=>c.getBoundingClientRect().left).find(l=>Math.abs(l)<d.clientWidth/2);
      const named=[...document.querySelectorAll('.kitBox')].find(b=>b.textContent==='Training'||b.textContent==='Stopwatch')?.getBoundingClientRect().left;
      if(x||$('face').getAnimations().length||named!==on)wrong.push([x,named,on])})})()}""")
    def still(name):
        n = boxes()
        if n < 9: bad.append((name, 'no view', n))
        other = g.evaluate("(()=>{const t=[...document.querySelectorAll('.kitLabel')].map(n=>n.textContent);return t.includes('Training')&&t.includes('Stopwatch')||[...document.querySelectorAll('.kitBox')].some(b=>{const r=b.getBoundingClientRect();return r.right<=1||r.left>=innerWidth-1})})()")
        if other: bad.append((name, 'a part that is not on the screen'))
    g.evaluate("$('goTraining').click();if(Days.day===0)Days.step(1)"); g.wait_for_timeout(1000); g.click('#nextExercise'); g.click('#debug'); g.wait_for_timeout(600); still('at rest')
    dots = g.evaluate("document.querySelectorAll('.kitTouch').length"); g.evaluate("$('goChrono').click()"); g.wait_for_timeout(1400); still('after a slide')
    touch('touchStart', 330); g.wait_for_timeout(60); touch('touchMove', 308); g.wait_for_timeout(40)   # a browser leaves the first 15 px out
    if boxes(): bad.append(('a finger that starts to slide', boxes()))
    for x in range(300, 160, -10): touch('touchMove', x); g.wait_for_timeout(12)
    g.wait_for_timeout(700); held = g.evaluate("$('deck').scrollLeft%$('deck').clientWidth")
    if boxes() or not held: bad.append(('held halfway', boxes(), held))
    touch('touchEnd'); g.wait_for_timeout(1500); still('after a swipe')
    g.evaluate("$('deck').style.scrollSnapType='none';$('deck').scrollLeft+=Swipe.page()?-3:3"); g.wait_for_timeout(700)
    if boxes(): bad.append(('3 px out of place', boxes()))
    g.evaluate("$('deck').style.scrollSnapType='';$('deck').scrollLeft=Swipe.page()*$('deck').clientWidth"); g.wait_for_timeout(600); still('back in place')
    wrong, frames = g.evaluate('[wrong.slice(0,4),frames]')
    if wrong or frames < 60: bad.append(('seen while it moved', wrong, frames))
    g.click('#kitCopy'); g.wait_for_timeout(200); log = g.evaluate('navigator.clipboard.readText()'); title = g.evaluate('Days.exercise().title')
    g.click('#debug'); g.reload(); g.wait_for_timeout(400); kept = '-> nextExercise counted' in g.evaluate('Touches.text()')
    ok = not bad and dots > 8 and 'on nextExercise, seen nextExercise' in log and '-> nextExercise counted' in log and title not in log and kept
    return ok and not g.faults, f'wrong: {bad}, touch areas {dots}, kept after a reload {kept} {g.faults}'

def parts(ctx):
    """Every part lies inside the one it belongs to. Moved, it takes along all that is on it, and leaves only its opening in the case."""
    import io; import numpy as np; from PIL import Image, ImageFilter
    g = page_of(ctx); g.set_viewport_size({'width': 900, 'height': 900}); g.goto(URL); g.wait_for_timeout(700); bad = []
    see = lambda: np.asarray(Image.open(io.BytesIO(g.screenshot())).convert('RGB')).astype(int)
    # Averages of 9 x 9 pixels: the browser may draw an edge half a pixel further while a part is away.
    soft = lambda a: np.asarray(Image.fromarray(a.astype('uint8')).filter(ImageFilter.BoxBlur(4))).astype(int)
    for page, card in enumerate(('#face', '#trainer')):
        if page: g.evaluate("$('goTraining').click()"); g.wait_for_timeout(1000)
        bad += g.evaluate("""card=>[...document.querySelectorAll(card+' [data-debug-label]')].flatMap(n=>{
          const a=n.getBoundingClientRect(),b=n.parentElement.closest('[data-debug-label]').getBoundingClientRect(),o=.6;
          return a.left>=b.left-o&&a.top>=b.top-o&&a.right<=b.right+o&&a.bottom<=b.bottom+o&&a.width&&a.height?[]:[n.dataset.debugLabel+' is outside '+n.parentElement.closest('[data-debug-label]').dataset.debugLabel]})""", card)
        rest = see(); hide = g.add_style_tag(content='.instrument>*{visibility:hidden!important}.instrument>* *{visibility:inherit!important}'); g.wait_for_timeout(150)
        empty = see(); hide.evaluate('n=>n.remove()'); g.wait_for_timeout(150); case = g.evaluate("c=>{const r=document.querySelector(c).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(v=>Math.round(v*2))}", card)
        for part in ('.instrument>header', '.screen', '.keys', '.keys .keycap:nth-child(4)'):
            sel = part.replace('.instrument', '') if part[0] == '.' and 'header' in part else part
            sel = card + (sel if sel[0] == '>' else ' ' + sel)
            box = g.evaluate("s=>{const n=document.querySelector(s),r=n.getBoundingClientRect();n.style.translate='-600px 0';LCD.relayout();return [r.left,r.top,r.right,r.bottom].map(v=>Math.round(v*2))}", sel)
            g.wait_for_timeout(200); gone = see(); x0, y0, x1, y1 = box
            spots = int((abs(soft(gone) - soft(empty)).max(2) > 10)[y0 + 2:y1 - 2, x0 + 2:x1 - 2].sum())
            # The rest of the card stays as it was, but for the shadow around the part, which goes along.
            off = abs(soft(gone) - soft(rest)).max(2) > 10; off[y0 - 36:y1 + 36, x0 - 36:x1 + 36] = False; off[:, :case[0]] = False
            if spots or off.sum(): bad.append((card, part, 'left behind', spots, 'changed elsewhere', int(off.sum())))
            g.evaluate("s=>{document.querySelector(s).style.translate='';LCD.relayout()}", sel); g.wait_for_timeout(150)
        back = int((abs(see() - rest).max(2) > 14).sum())
        if back: bad.append((card, 'not as before', back))
    return not bad and not g.faults, f'wrong: {bad} {g.faults}'

def press(ctx):
    """A key that goes down lies in the shadow of the case along its top, leaves the rest as it was, and comes back exactly. The places are those of the 3D scene."""
    import io; import numpy as np; from PIL import Image
    sys.path.insert(0, str(ROOT) + '/case/bake'); import places
    bad = [] if open(places.FILE).read() == places.css() else ['places.css is not up to date: python3 case/bake/places.py']
    g = opened(ctx); see = lambda: np.asarray(Image.open(io.BytesIO(g.screenshot())).convert('RGB')).astype(int)
    for page, keys in enumerate((('reset', 'recall', 'split', 'start'), ('previousExercise', 'nextExercise', 'restReset', 'restToggle', 'dayMinus', 'dayPlus', 'restMinus', 'restPlus'))):
        if page: g.evaluate("$('goTraining').click()"); g.wait_for_timeout(1000)
        for key in keys:
            up = see(); x0, y0, x1, y1 = g.evaluate("k=>{const r=$(k).getBoundingClientRect();$(k).classList.add('held');return [r.left,r.top,r.right,r.bottom].map(v=>Math.round(v*2))}", key)
            g.wait_for_timeout(200); down = see(); g.evaluate("k=>$(k).classList.remove('held')", key); g.wait_for_timeout(250); again = see()
            d = abs(down - up).max(2); h = y1 - y0; mid = slice(x0 + (x1 - x0) // 4, x1 - (x1 - x0) // 4); rows = lambda p, a, b: p[a:b, mid].mean((1, 2))
            # In the top fifth some of it is in clear shade; the lowest fifth, away from its edge, is not.
            shade = (rows(down, y0 + 6, y0 + h // 5) / rows(up, y0 + 6, y0 + h // 5)).min(); low = (rows(down, y1 - h // 5, y1 - 8) / rows(up, y1 - h // 5, y1 - 8)).mean()
            # A raised key loses light at its lower edge too, the small ones the most: the wall of their hole is the nearest. Above it, where no shadow falls, nothing on the case moves.
            raised = key not in ('split', 'start', 'restReset', 'restToggle'); above = d[y0 - 26:y0 - 8, x0:x1].max()
            far = d.copy(); far[y0 - 32:y1 + 32, x0 - 32:x1 + 32] = 0
            if d[y0:y1, x0:x1].max() < 20 or shade > .8 or low < (.4 if key[-4:] in ('inus', 'Plus') else .6 if raised else .95) or above > 14 or far.max() > 4 or abs(again - up).max() > 2: bad.append((key, round(float(shade), 2), round(float(low), 2), int(above), int(far.max()), int(abs(again - up).max())))
    return not bad and not g.faults, f'wrong: {bad} {g.faults}'

def tired(ctx):
    """A key acts once, the moment it is touched: held, slid off, with a palm on the screen, or hit by a shaking finger. Every key has room around it."""
    g = opened(ctx); k = ctx.new_cdp_session(g); bad = []
    g.evaluate("""()=>{window.L=[];for(const [o,f] of [[Stopwatch,'press'],[Rest,'toggle'],[Rest,'reset'],[Days,'step'],[Days,'selectBeside'],[Rest,'adjust']]){const was=o[f];o[f]=function(...a){L.push(f=='press'?a[0]:f);return was.apply(o,a)}}}""")
    def touch(kind, *at): k.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, x, y in at]})
    def did(name, want):
        got = g.evaluate('L.splice(0)'); g.wait_for_timeout(260)
        if got != want: bad.append((name, got, want))
    for page, key, act in ((0, 'start', 'start'), (0, 'split', 'split'), (1, 'restToggle', 'toggle'), (1, 'nextExercise', 'selectBeside'), (1, 'dayPlus', 'step'), (1, 'restPlus', 'adjust')):
        if page and g.evaluate('Swipe.page()') == 0: g.evaluate("$('goTraining').click()"); g.wait_for_timeout(1000)
        x, y = g.evaluate("k=>{const r=$(k).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}", key)
        touch('touchStart', (0, x, y)); did(key + ' touched', [act]); g.wait_for_timeout(600); touch('touchEnd'); did(key + ' let go late', [])
        touch('touchStart', (0, x, y)); touch('touchMove', (0, x - 30, y + 30)); touch('touchMove', (0, x - 90, y + 110)); touch('touchEnd'); did(key + ' slid off', [act])
        palm = (1, 200, 740)
        touch('touchStart', palm); touch('touchStart', palm, (0, x, y)); did(key + ' with a palm down', [act]); touch('touchEnd', (0, x, y)); g.wait_for_timeout(750); touch('touchEnd'); did(key + ' after the palm left', [])
        touch('touchStart', (0, x, y)); touch('touchEnd'); g.wait_for_timeout(60 if act in ('start', 'split', 'toggle') else 1); touch('touchStart', (0, x, y)); touch('touchEnd'); did(key + ' hit twice by a shake', [act])
        touch('touchStart', (0, x, y)); touch('touchEnd'); g.wait_for_timeout(260); touch('touchStart', (0, x, y)); touch('touchEnd'); did(key + ' pressed twice', [act, act])
        if g.evaluate("document.querySelectorAll('.held').length"): g.wait_for_timeout(200); bad += [(key, 'stays down')] if g.evaluate("document.querySelectorAll('.held').length") else []
        g.evaluate("k=>$(k).click()", key); did(key + ' by a screen reader', [act])
    # Tapped fast, every step counts.
    x, y = g.evaluate("(()=>{const r=$('nextExercise').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
    g.evaluate("""([x,y])=>{const b=$('nextExercise'),E=(t,at)=>{const e=new PointerEvent(t,{bubbles:true,pointerId:9,isPrimary:true,button:0,clientX:x,clientY:y});b.dispatchEvent(e)};
      window.fast=(async()=>{for(let i=0;i<8;i++){E('pointerdown');await new Promise(r=>setTimeout(r,70));E('pointerup');await new Promise(r=>setTimeout(r,60))}})()}""", [x, y]); g.evaluate('fast'); did('fast taps', ['selectBeside'] * 8)
    # Around each small key at least 44 px, the size of a fingertip, is that key's.
    for key in ('dayMinus', 'dayPlus', 'restMinus', 'restPlus'):
        w, h = g.evaluate("""k=>{const r=$(k).getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,far=(a,b)=>{let n=0;while(n<99&&document.elementFromPoint(x+a*n,y+b*n)?.closest('button')?.id===k)n++;return n-1};return [far(1,0)+far(-1,0),far(0,1)+far(0,-1)]}""", key)
        if min(w, h) < 44: bad.append((key, 'small', w, h))
    # RESET cannot be undone: only when let go, and not when slid off.
    g.evaluate("$('goChrono').click()"); g.wait_for_timeout(1000); x, y = g.evaluate("(()=>{const r=$('reset').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
    touch('touchStart', (0, x, y)); did('reset touched', []); g.wait_for_timeout(500); touch('touchEnd'); did('reset let go', ['reset'])
    touch('touchStart', (0, x, y)); touch('touchMove', (0, x + 40, y + 12)); touch('touchEnd'); did('reset slid on the key', ['reset'])
    touch('touchStart', (0, x, y)); touch('touchMove', (0, x, y - 40)); touch('touchMove', (0, x, y - 90)); touch('touchEnd'); did('reset slid off', [])
    touch('touchStart', palm); touch('touchStart', palm, (0, x, y)); touch('touchEnd', (0, x, y)); touch('touchEnd'); did('reset with a palm down', ['reset'])
    g.evaluate("$('reset').click()"); did('reset by a screen reader', ['reset'])
    return not bad and not g.faults, f'wrong: {bad[:6]} {g.faults}'

def blink(ctx):
    """RUN follows the time shown: paused it stays as it was, on or off, and goes on from there."""
    import io; import numpy as np; from PIL import Image
    g = opened(ctx); bad = []; x, y, w, h = g.evaluate("(()=>{const r=$('run').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
    lit = lambda: float(np.asarray(Image.open(io.BytesIO(g.screenshot(clip={'x': x, 'y': y, 'width': w, 'height': h}))).convert('L')).mean()) < 150
    for ms, want in ((0, True), (3200, True), (3700, False), (8499, True), (8510, False)):
        g.evaluate("ms=>{Timer.reset(0);const n=performance.now();Timer.start(n-ms);Timer.stop(n);Stopwatch.refresh()}", ms)
        g.wait_for_timeout(350); a = lit(); g.wait_for_timeout(600); b = lit()
        if (a, b) != (want, want): bad.append((ms, want, a, b))
    return not bad and not g.faults, f'wrong: {bad} {g.faults}'

def steps(ctx):
    """A key goes through its pictures one whole step at a time, down and up, never in between, and can turn around halfway."""
    g = opened(ctx); bad = []
    g.evaluate("""()=>{window.seen=k=>{const i=$(k).querySelector('i'),s=getComputedStyle(i),y=s.backgroundPositionY,o=+s.opacity;
      return y.startsWith('calc')||y.endsWith('%')?[parseFloat(y.replace(/^calc\\(/,''))*7/100,o]:[y,o]};
      window.watch=(k,ms,early)=>new Promise(done=>{const L=[],end=performance.now()+ms;$(k).classList.add('held');setTimeout(()=>$(k).classList.remove('held'),early);
      (function f(){L.push(seen(k));performance.now()<end?requestAnimationFrame(f):done(L)})()})}""")
    for page, keys in enumerate((('reset', 'recall', 'split', 'start'), ('previousExercise', 'nextExercise', 'restReset', 'restToggle', 'dayMinus', 'dayPlus', 'restMinus', 'restPlus'))):
        if page: g.evaluate("$('goTraining').click()"); g.wait_for_timeout(1000)
        for key in keys:
            for early in (140, 40):
                L = g.evaluate("([k,e])=>watch(k,e+260,e)", [key, early]); n = [round(p, 3) for p, _ in L]; top = n.index(max(n))
                whole = all(abs(p - round(p)) < .01 for p in n) and all(o == (1 if p else 0) for p, o in L)
                if not whole or n[-1] != 0 or n[:top] != sorted(n[:top]) or n[top:] != sorted(n[top:], reverse=True) or (early == 140 and max(n) != 7): bad.append((key, early, n))
    return not bad and not g.faults, f'wrong: {bad[:3]} {g.faults}'

def ground(ctx):
    """The background covers every screen, and no shadow on it is cut off, as the case's was at the labels below."""
    import io; import numpy as np; from PIL import Image
    bad = []
    for w, h in ((393, 793), (393, 660), (375, 553), (852, 393), (1280, 900), (1912, 948)):
        g = page_of(ctx); g.set_viewport_size({'width': w, 'height': h}); g.goto(URL); g.wait_for_timeout(500)
        g.add_style_tag(content='.instrument>*,#pages,#footer{visibility:hidden!important}.instrument{background:none!important}')
        for page in (0, 1):
            if page: g.evaluate("$('goTraining').click()"); g.wait_for_timeout(900)
            a = np.asarray(Image.open(io.BytesIO(g.screenshot())).convert('RGB')).astype(int)
            stage = round(g.evaluate("$('stage').getBoundingClientRect().bottom") * 2)
            near = a[stage - 5:stage + 5]; step = abs(near[2:] - 2 * near[1:-1] + near[:-2]).max()   # a line is a sudden break
            # Without the device there is only the charcoal, without a break: darkest in the lower right corner of the
            # screen, whatever its size, and along the top just the plain colour, which the iPhone puts behind its clock.
            off = g.add_style_tag(content='.instrument:before{display:none!important}'); a = np.asarray(Image.open(io.BytesIO(g.screenshot())).convert('RGB')).astype(int); off.evaluate('n=>n.remove()')
            edges = max(4 * abs(a[0] - [150, 147, 141]).max(), abs(a[-1, -1] - [101, 98, 93]).max(), abs(np.diff(a, axis=0)).max(), abs(np.diff(a, axis=1)).max())
            shown = g.evaluate("[...document.querySelectorAll('meta[name=theme-color]')].every(m=>m.content==getComputedStyle(document.documentElement).getPropertyValue('--ground-color'))")
            # The case's shadow is a picture: the iPhone draws a large box-shadow with a dark square at a corner.
            drawn = g.evaluate("[...document.querySelectorAll('.instrument')].some(n=>getComputedStyle(n).boxShadow!='none')")
            # Neighbouring points differ by up to 3 where the browser spreads the steps of a gradient.
            if drawn or not shown or step > 6 or edges > 3: bad.append((w, h, page, int(step), int(edges)))
        g.close()
    return not bad, f'lines found: {bad}'

def normal(ctx):
    g = opened(ctx); g.click('#start'); g.wait_for_timeout(1000); g.click('#split'); g.wait_for_timeout(300); g.click('#split'); g.click('#start')
    a = total(g); g.evaluate(HIDE, True); g.evaluate(HIDE, False); g.click('#recall'); g.click('#reset')
    g.click('#record'); g.wait_for_timeout(200); g.keyboard.press('Escape')
    g.click('#goTraining'); g.wait_for_timeout(900); g.click('#nextExercise'); g.click('#workoutName'); g.wait_for_timeout(200)
    return 1.2 < a < 2 and total(g) == 0 and not g.faults, f'timed {a:.2f} s, errors: {g.faults}'

with sync_playwright() as p:
    browser = launch(p)
    check('basic use has no errors', normal)
    check('a new release loads by itself, but never while the app is in use', release)
    check('a phone with version 99 moves to the kit with its data', before_kit)
    check('the footer is in place, and its button shows the layout', footer)
    check('a press counts on and around what is seen of a key, always', areas)
    check('a phone turned sideways and back does not move where a press counts', turned)
    check('the debug view shows only while nothing moves, and copies the log of touches', debug)
    check('every part lies in its parent and takes along what is on it', parts)
    check('a key that goes down lies in the shadow of the case', press)
    check('a key acts once, the moment it is touched, also by tired hands', tired)
    check('RUN stands still with the digits when paused', blink)
    check('a key moves by whole pictures, down and up', steps)
    check('the background has no line anywhere', ground)
    check('S1 closing the app resets the timers and keeps the receipt', relaunch)
    check('S2 an app left open for a week starts a fresh receipt', rollover)
    check('S3 a failed save never rewinds the stopwatch', stale)
    check('S4a an empty saved workout does not break training', damaged('{"exercises":[]}'))
    check('S4b a bad saved position does not break training', damaged('{"selected":99}'))
    check('S5 a damaged plan is kept, not overwritten', unreadable)
    check('S6 a running rest survives a reload', rest)
    check('S7 a shorter list saved by another copy does no harm', shorter)
    check('a receipt stays until its day comes around again', cycle)
    check('a workout past midnight stays on its day, hours away reopens on today', midnight)
    check('a failed save keeps the choices made and says so', full)
    check('other damaged records: training opens, a copy is kept', shapes)
    check('swiping works even when training cannot start', swiping)
    check('version 49 data opens, only replaced records are purged', version49)
    browser.close()
print(f'{sum(results)} of {len(results)} pass')
