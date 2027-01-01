"""Tries to break the three pings at the end of a rest. It listens to the sound itself, not to what the code meant to do.

  python3 tests/alarm.py            (run from the repository root)
  python3 tests/alarm.py 1          (every other check. 2 runs the rest)

A phone that is locked, or an app that is not on the screen, is frozen by the phone: no web page can sound then. What is
checked is that nothing goes wrong on the way back. What an iPhone does with sound is imitated: none without a touch.
"""
import functools, http.server, threading, pathlib, sys
from playwright.sync_api import sync_playwright
sys.dont_write_bytecode = True
ROOT = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else __file__).resolve(); ROOT = ROOT if ROOT.is_dir() else ROOT.parent.parent
HALF = sys.argv[1] if len(sys.argv) > 1 else ''
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_port}/'

LISTEN = """()=>{
  // Every beep that reaches the loudspeaker, as the time it began.
  window.heard=[];window.locks=0;window.blocked=false;window.asked=0;
  const connect=AudioNode.prototype.connect,seen=new WeakSet();
  AudioNode.prototype.connect=function(to,...more){
    if(to instanceof AudioDestinationNode){
      const ear=this.context.createAnalyser(),wave=new Float32Array(512);ear.fftSize=512;connect.call(this,ear);
      let last=-1e9,before=-1;
      const t=setInterval(()=>{const now=this.context.currentTime;if(this.context.state!=='running'||now===before)return;before=now;
        ear.getFloatTimeDomainData(wave);if(!wave.some(v=>Math.abs(v)>.008))return;
        const at=performance.now();if(at-last>30)heard.push(Math.round(at));last=at},6);
      setTimeout(()=>clearInterval(t),15000);
    }
    return connect.call(this,to,...more)};
  // As on an iPhone: waking the sound waits for the next touch.
  const resume=AudioContext.prototype.resume,waiting=[];
  AudioContext.prototype.resume=function(){return blocked?new Promise(ok=>waiting.push(()=>resume.call(this).then(ok))):resume.call(this)};
  window.touched=()=>{blocked=false;for(const go of waiting.splice(0))go()};
  // The screen lock, slow to come, as it can be.
  Object.defineProperty(navigator,'wakeLock',{value:{request:async()=>{asked++;await new Promise(ok=>setTimeout(ok,60));
    if(document.hidden)throw new Error('hidden');locks++;const lock={released:false,release:async()=>{if(!lock.released){lock.released=true;locks--}}};(window.held??=[]).push(lock);return lock}}});
  window.hide=v=>{Object.defineProperty(document,'hidden',{value:v,configurable:true});if(v)for(const l of window.held??[])l.release();document.dispatchEvent(new Event('visibilitychange'))};
}"""
checks = []
def check(name, pings, **more):
    """pings: how many beeps must be heard in all. lock: how many screen locks are left at the end."""
    def keep(run): checks.append((name, pings, more, run)); return run
    return keep
def start(g, ms): g.evaluate("ms=>Rest.prepare(ms)", ms); g.tap('#restToggle')
def wait(g, ms): g.wait_for_timeout(ms)

@check('a rest that runs out', 3)
def _(g): start(g, 600); wait(g, 200); assert g.evaluate('locks') == 1, 'the screen may go off'; wait(g, 1500); assert g.evaluate("$('alarmToggle').classList.contains('complete')"), 'the bell is still'
@check('two rests, one right after the other', 6)
def _(g): start(g, 500); wait(g, 1300); start(g, 500); wait(g, 1600)
@check('the next rest started while it still pings: the old pings end, the new ones come', (4, 5))
def _(g): start(g, 500); wait(g, 560); start(g, 900); wait(g, 2100)
@check('a tap anywhere during the pings, and then the next rest: nothing left over sounds at its start', 3)
def _(g):
    start(g, 500); wait(g, 560); g.touchscreen.tap(200, 75); wait(g, 900); g.evaluate('heard.length=0')
    start(g, 900); wait(g, 2200)
@check('15 seconds more, just before the end: no pings', 0)
def _(g): start(g, 600); wait(g, 350); g.tap('#restPlus'); wait(g, 1500); assert g.evaluate('Rest.running()'), 'the rest stopped'
@check('15 seconds more, twice, and then it runs out', 3)
def _(g):
    start(g, 600); wait(g, 250); g.tap('#restPlus'); wait(g, 150); g.tap('#restPlus'); wait(g, 100)
    g.evaluate('Rest.deadline-=30000'); g.evaluate('Training.watch?.()'); wait(g, 1700)
@check('15 seconds less, with less than that to go: the rest goes on', 3)
def _(g): start(g, 900); wait(g, 300); g.tap('#restMinus'); wait(g, 1800)
@check('stopped just before the end: no pings', 0)
def _(g): start(g, 600); wait(g, 400); g.tap('#restToggle'); wait(g, 1300)
@check('reset just before the end: it starts over, no pings', 0)
def _(g): start(g, 600); g.evaluate('Rest.setPreset(15000)'); wait(g, 350); g.tap('#restReset'); wait(g, 1300)
@check('the next exercise during a rest', 3)
def _(g): start(g, 900); wait(g, 200); g.tap('#nextExercise'); wait(g, 200); g.tap('#previousExercise'); wait(g, 1700)
@check('another day during a rest: the rest is off, no pings', 0)
def _(g): start(g, 900); wait(g, 200); g.tap('#dayPlus'); wait(g, 1700)
@check('the stopwatch page during a rest, and the stopwatch used', 3)
def _(g): start(g, 1900); g.evaluate("$('goChrono').click()"); wait(g, 900); g.tap('#start'); wait(g, 2200)
@check('the receipt open when it runs out', 3)
def _(g): start(g, 900); wait(g, 200); g.tap('#workoutName'); wait(g, 2000)
@check('the receipt open when it runs out, closed later: no second time, and the bell blinks', 3)
def _(g):
    start(g, 700); wait(g, 150); g.tap('#workoutName'); wait(g, 1700); g.keyboard.press('Escape'); wait(g, 700)
    assert g.evaluate("$('alarmToggle').classList.contains('complete')"), 'the bell is still'
@check('the bell off during the rest', 0)
def _(g):
    bell = "['on','off'].map(n=>getComputedStyle(document.querySelector('#alarmIcon .'+n)).opacity).join()"
    assert g.evaluate(bell) == '1,0', 'the bell is crossed out'
    start(g, 800); wait(g, 150); g.tap('#alarmToggle'); assert g.evaluate(bell) == '0,1', 'the bell is not crossed out'; wait(g, 1700)
@check('the bell off and on again during the rest', 3)
def _(g): start(g, 1100); wait(g, 150); g.tap('#alarmToggle'); wait(g, 200); g.tap('#alarmToggle'); wait(g, 1900)
@check('the bell off while it pings: silent at once', (1, 2))
def _(g): start(g, 500); wait(g, 620); g.tap('#alarmToggle'); wait(g, 1300)
@check('the app left and back in time', 3)
def _(g): start(g, 1500); wait(g, 200); g.evaluate('hide(true)'); wait(g, 400); g.evaluate('hide(false)'); wait(g, 2100)
@check('the phone locked until long after the end: no late pings, also not at the next touch, and the bell blinks', 0)
def _(g):
    start(g, 1500); wait(g, 200); g.evaluate("()=>{hide(true);Rest.deadline-=60000;hide(false)}"); wait(g, 900)
    assert g.evaluate("$('alarmToggle').classList.contains('complete')"), 'the bell is still'
    g.touchscreen.tap(200, 75); wait(g, 900)
@check('a call silenced the sound, and no touch before the end: no pings at a touch much later', 0)
def _(g):
    start(g, 900); wait(g, 200); g.evaluate("()=>{const s=Chime.sound;return s.suspend().then(()=>{blocked=true})}"); wait(g, 2600)
    g.evaluate('touched()'); g.touchscreen.tap(200, 75); wait(g, 1000)
@check('a call silenced the sound, and the app is back before the end', 3)
def _(g):
    start(g, 1900); wait(g, 200); g.evaluate("()=>{hide(true);return Chime.sound.suspend()}"); wait(g, 200); g.evaluate('hide(false)'); wait(g, 2600)
@check('the phone closed the sound for good: it is made anew', 3)
def _(g): start(g, 400); wait(g, 1300); g.evaluate('Chime.sound.close()'); wait(g, 200); g.evaluate('heard.length=0'); start(g, 600); wait(g, 1700)
@check('in and out of the app quickly, many times: one screen lock, let go at the end', 3)
def _(g):
    start(g, 2200); wait(g, 20)
    for _ in range(5): g.evaluate('hide(true)'); wait(g, 15); g.evaluate('hide(false)'); wait(g, 25)
    wait(g, 300); n = g.evaluate('locks'); assert n == 1, f'{n} screen locks'; wait(g, 2600)
@check('started with the keyboard', 3)
def _(g): g.evaluate("Rest.prepare(700)"); g.focus('#restToggle'); g.keyboard.press('Enter'); wait(g, 1900)
@check('the finger stays on START until after the end', (0, 3))
def _(g): g.evaluate('Rest.prepare(500)'); x = g.locator('#restToggle').bounding_box(); g.mouse.move(x['x'] + 40, x['y'] + 40); g.mouse.down(); wait(g, 1500); g.mouse.up(); wait(g, 900)
@check('the finger slides off START', 3)
def _(g): g.evaluate('Rest.prepare(900)'); x = g.locator('#restToggle').bounding_box(); g.mouse.move(x['x'] + 40, x['y'] + 40); g.mouse.down(); g.mouse.move(20, 300, steps=4); g.mouse.up(); wait(g, 2000)

@check('RESET while it pings: silent at once', (1, 2))
def _(g): start(g, 500); wait(g, 620); g.tap('#restReset'); wait(g, 1300)
@check('the next exercise while it pings: silent at once, and the bell is still', (1, 2))
def _(g): start(g, 500); wait(g, 620); g.tap('#nextExercise'); wait(g, 1300); assert not g.evaluate("$('alarmToggle').classList.contains('complete')"), 'the bell blinks'
@check('15 seconds less with hardly more than that to go: it runs out at once', 3)
def _(g): start(g, 30000); g.evaluate("Rest.deadline=Date.now()+15400"); g.tap('#restMinus'); wait(g, 1700)
@check('the rest set to nothing without running: no pings, and the bell is still', 0)
def _(g): g.evaluate('Rest.prepare(15000)'); g.tap('#restMinus'); wait(g, 900); assert g.evaluate('Rest.remaining') == 0 and not g.evaluate("$('alarmToggle').classList.contains('complete')"), 'the bell blinks'
@check('behind another window on a computer', 3)
def _(g): start(g, 1200); wait(g, 200); g.evaluate('hide(true)'); wait(g, 2000)
@check('the page loaded again during a rest, with a touch after it', 3)
def _(g): start(g, 3000); wait(g, 200); g.reload(); wait(g, 700); g.touchscreen.tap(200, 75); wait(g, 3300)
@check('a new release waits until the bell has been answered', 3)
def _(g): start(g, 500); g.evaluate('app_touched=false'); wait(g, 1700); assert g.evaluate('Rest.over'), 'it would load now'

with sync_playwright() as p:
    browser = p.chromium.launch(); good = total = 0
    for k, (name, pings, more, run) in enumerate(checks):
        if HALF and k % 2 != int(HALF) % 2: continue
        ctx = browser.new_context(viewport={'width': 393, 'height': 793}, has_touch=True); g = ctx.new_page(); faults = []
        g.on('pageerror', lambda e: faults.append(str(e))); g.add_init_script(f'({LISTEN})()')
        g.goto(URL); g.wait_for_timeout(350); g.evaluate("$('goTraining').click()"); g.wait_for_timeout(700)
        try: run(g)
        except Exception as e: faults.append(str(e).split('\n')[0][:160])
        heard = g.evaluate('heard.map(t=>t-heard[0])'); low, high = pings if isinstance(pings, tuple) else (pings, pings)
        running = g.evaluate('Rest.running()'); locks = g.evaluate('locks')
        if not low <= len(heard) <= high: faults.append(f'heard {len(heard)} {heard}, wanted {pings}')
        if locks != int(running): faults.append(f'{locks} screen locks while the rest is {"on" if running else "over"}')
        ctx.close(); total += 1; good += not faults
        print(('PASS ' if not faults else 'FAIL ') + name + ('' if not faults else '\n       ' + '; '.join(faults)), flush=True)
    browser.close()
print(f'{good} of {total} pass')
