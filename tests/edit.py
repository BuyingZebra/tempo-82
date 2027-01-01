"""Holding a number until it blinks, and changing it with PREV and NEXT: with real touches, and every way found to get it stuck.

  python3 tests/edit.py            (run from the repository root)
  python3 tests/edit.py 1          (every other check. 2 runs the rest)
"""
import functools, http.server, threading, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent; HALF = sys.argv[1] if len(sys.argv) > 1 else ''
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
checks = []
def check(name, **more):
    def keep(run): checks.append((name, more, run)); return run
    return keep
class Phone:
    """A finger on the page. Monday's Bench Press: 4 sets of 5, 135 LB, 150 s."""
    def __init__(self, page): self.g = page; self.cdp = page.context.new_cdp_session(page)
    def js(self, text): return self.g.evaluate(text)
    def wait(self, ms): self.g.wait_for_timeout(ms)
    def at(self, id): return self.js(f"(()=>{{const r=$('{id}').getBoundingClientRect();return {{x:r.left+r.width/2,y:r.top+r.height/2}}}})()")
    def touch(self, kind, *points): self.cdp.send('Input.dispatchTouchEvent', {'type': 'touch' + kind, 'touchPoints': list(points)})
    def press(self, id, ms): self.touch('Start', self.at(id)); self.wait(ms); self.touch('End'); self.wait(60)
    def hold(self, id): self.press(id, 650)
    def tap(self, id): self.press(id, 40)
    def choose(self, title): self.js(f"while(Days.exercise().title!=='{title}')Days.selectBeside(1)")
    def now(self): return self.js("(ex=>[ex.sets,ex.amount,ex.load,ex.rest])(Days.exercise())")
    def seen(self): return self.js("['setsTarget','amountTarget','weightTarget'].map(i=>$(i).getAttribute('aria-label').split(' ')[0]).join()")
    def blinks(self): return self.js("[...document.querySelectorAll('.number')].filter(n=>n.firstElementChild.getAnimations().length).map(n=>n.id).join()")
    def title(self): return self.js('Days.exercise().title')
def same(got, want, what=''): assert got == want, f'{what} {got}, wanted {want}'

@check('hold WEIGHT: it blinks, and NEXT and PREV count by 5, seen at once')
def _(p):
    p.hold('weightTarget'); same(p.blinks(), 'weightTarget'); p.tap('nextExercise'); p.tap('nextExercise'); same(p.seen(), '04,05,145'); p.wait(100)
    for _ in range(3): p.tap('previousExercise'); p.wait(60)
    same(p.now(), [4, 5, 130, 150]); same(p.title(), 'Bench Press')
@check('hold SETS and REPS: by 1')
def _(p): p.hold('setsTarget'); p.tap('previousExercise'); p.hold('amountTarget'); same(p.blinks(), 'amountTarget'); p.tap('nextExercise'); same(p.seen(), '03,06,135')
@check('a tap does nothing, and after a hold it ends it; PREV and NEXT are themselves again')
def _(p):
    p.tap('setsTarget'); same(p.blinks(), ''); p.hold('setsTarget'); same(p.blinks(), 'setsTarget'); p.tap('setsTarget'); same(p.blinks(), '')
    p.tap('nextExercise'); same(p.title(), 'Single-Arm DB Row'); p.choose('Bench Press'); same(p.now(), [4, 5, 135, 150])
@check('a tap on another number ends it too')
def _(p): p.hold('setsTarget'); p.tap('weightTarget'); same(p.blinks(), '')
@check('5 seconds of nothing end it, each press starts them again')
def _(p): p.hold('setsTarget'); p.wait(3500); p.tap('nextExercise'); p.wait(3500); same(p.blinks(), 'setsTarget'); p.wait(1700); same(p.blinks(), ''); p.tap('nextExercise'); same(p.title(), 'Single-Arm DB Row')
@check('NEXT held goes on, and stops when it is let go')
def _(p): p.hold('weightTarget'); p.press('nextExercise', 1500); a = p.now()[2]; assert 165 <= a <= 195, a; p.wait(500); same(p.now()[2], a)
@check('a finger still on the number does not let it end')
def _(p): p.touch('Start', p.at('setsTarget')); p.wait(6500); same(p.blinks(), 'setsTarget'); p.touch('End'); p.wait(200); same(p.blinks(), 'setsTarget')
@check('a swipe that begins on a number moves the page and starts nothing')
def _(p):
    a = p.at('setsTarget'); p.touch('Start', a)
    for k in range(1, 9): p.touch('Move', {'x': a['x'] + 28 * k, 'y': a['y']}); p.wait(16)
    p.touch('End'); p.wait(900); same(p.js('Swipe.page()'), 0); same(p.blinks(), ''); same(p.js('Edit.on()'), False)
@check('never below 1 set, 1 repetition and 0 LB; no weight is seen as 0')
def _(p):
    for n in ('setsTarget', 'amountTarget', 'weightTarget'): p.hold(n); p.press('previousExercise', 4200 if n == 'weightTarget' else 1300)
    same(p.now()[:3], [1, 1, 0]); same(p.seen(), '01,01,0'); p.tap('weightTarget'); same(p.js("$('weightTarget').getAttribute('aria-label')"), 'No weight')
@check('an exercise without a weight can be given one')
def _(p): p.choose('Stair Machine'); p.hold('weightTarget'); same(p.blinks(), 'weightTarget'); p.tap('nextExercise'); same(p.now()[2], 5)
@check('minutes by 1, metres by 5, seconds by 5')
def _(p):
    p.choose('Stair Machine'); p.hold('amountTarget'); p.tap('nextExercise'); same(p.now()[1], 7); p.tap('amountTarget'); p.choose('Suitcase Carry'); p.hold('amountTarget'); p.tap('nextExercise'); same(p.now()[1], 35)
    p.js("Days.show(3)"); p.choose('Dead Hang'); p.hold('amountTarget'); p.tap('previousExercise'); same(p.now()[1], 25)
@check('a rest goes on while a number is changed, and START and RESET still work')
def _(p):
    p.tap('restToggle'); p.hold('weightTarget'); p.tap('nextExercise'); same(p.js('Rest.running()'), True); p.tap('restToggle'); same(p.js('Rest.running()'), False); same(p.blinks(), 'weightTarget')
    p.tap('restReset'); same(p.js('Rest.remaining'), 150000); p.tap('nextExercise'); same(p.now(), [4, 5, 145, 150])
@check('the rest runs out while a number is changed: the bell blinks, and goes on until it is answered')
def _(p):
    p.js('Rest.prepare(900)'); p.tap('restToggle'); p.hold('weightTarget'); p.wait(700); p.tap('nextExercise'); same(p.now()[2], 140)
    same(p.js("$('alarmToggle').classList.contains('complete')"), True); p.tap('restReset'); same(p.js("$('alarmToggle').classList.contains('complete')"), False)
@check('looking ahead during a rest: RESET takes the rest of the exercise that is shown')
def _(p):
    p.js('Rest.prepare(900)'); p.tap('restToggle'); p.tap('nextExercise'); same(p.js('Rest.running()'), True); p.wait(1000); p.tap('restReset'); same(p.js('[Rest.remaining,Days.exercise().title]'), [90000, 'Single-Arm DB Row'])
@check('another day, the other page, the receipt and leaving the app all end it')
def _(p):
    for end in ("$('dayPlus').click();$('dayMinus').click()", "$('workoutName').click();slip.close()", "window.dispatchEvent(new Event('blur'))"):
        p.choose('Bench Press'); p.hold('setsTarget'); same(p.js('Edit.on()'), True); p.js(end); p.wait(250); same(p.js('Edit.on()'), False, end)
    p.hold('setsTarget'); p.js("$('goChrono').click()"); p.wait(300); same(p.js('Edit.on()'), False)
@check('the receipt has the new numbers, also after opening the app again')
def _(p):
    p.hold('weightTarget'); p.tap('previousExercise'); p.hold('setsTarget'); p.tap('previousExercise'); p.tap('setsTarget'); p.g.reload(); p.wait(600)
    p.js("$('goTraining').click();Days.show(1)"); p.choose('Bench Press'); same(p.seen(), '03,05,130'); p.js("$('workoutName').click()"); t = p.js("$('paper').textContent"); assert '3 x 5' in t and '130 LB' in t, t[:200]
@check('only today: the saved plan is not touched, and REST - and + change today as well')
def _(p): p.hold('weightTarget'); p.tap('nextExercise'); p.tap('weightTarget'); p.tap('restPlus'); same(p.now(), [4, 5, 140, 165]); same(p.js("localStorage.getItem('tempo82.plans.v1')"), None); same(p.js("Plan.forDay('MONDAY').find(t=>t.title==='Bench Press').load"), 135)
@check('Sunday has nothing to change')
def _(p): p.js('Days.show(0)'); p.hold('setsTarget'); same(p.js('Edit.on()'), False)
@check('two fingers: one holds the number, another is on NEXT')
def _(p):
    a, b = {**p.at('weightTarget'), 'id': 0}, {**p.at('nextExercise'), 'id': 1}; p.touch('Start', a); p.wait(650); p.touch('Start', a, b); p.wait(60); p.touch('End', a); p.wait(60); p.touch('End'); p.wait(100); same(p.now()[2], 140); same(p.blinks(), 'weightTarget')
@check('with the keyboard: Enter begins and ends it')
def _(p): p.js("$('setsTarget').focus()"); p.g.keyboard.press('Enter'); same(p.blinks(), 'setsTarget'); p.g.keyboard.press('Enter'); same(p.blinks(), '')
@check('a full phone: one message per press, the number stays changed')
def _(p):
    said = []; p.g.on('dialog', lambda d: (said.append(d.message), d.accept())); p.hold('weightTarget'); p.js("Storage.prototype.setItem=()=>{throw new Error('full')};0"); p.press('nextExercise', 1200); same(len(said), 1); same(p.now()[2], 140)

with sync_playwright() as play:
    browser = play.chromium.launch(); good = total = 0
    for k, (name, more, run) in enumerate(checks):
        if HALF and k % 2 != int(HALF) % 2: continue
        ctx = browser.new_context(viewport={'width': 402, 'height': 812}, has_touch=True, is_mobile=True); g = ctx.new_page(); faults = []
        g.on('pageerror', lambda e: faults.append(str(e))); g.goto(f'http://127.0.0.1:{server.server_port}/'); g.wait_for_function("$('stage').style.visibility===''")
        g.evaluate("$('goTraining').click();Days.show(1)"); g.wait_for_timeout(900); p = Phone(g); p.choose('Bench Press'); p.wait(100)
        try: run(p)
        except Exception as e: faults.append(str(e).split('\n')[0][:220])
        ctx.close(); total += 1; good += not faults
        print(('PASS ' if not faults else 'FAIL ') + name + ('' if not faults else '\n       ' + '; '.join(faults)), flush=True)
    browser.close()
print(f'{good} of {total} pass')
