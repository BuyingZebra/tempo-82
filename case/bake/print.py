"""Takes the flat prints of print.html for scene.py. Needs Playwright. See scene.py."""
import functools,http.server,os,sys,threading
from playwright.sync_api import sync_playwright
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
ROOT=os.path.dirname(os.path.abspath(__file__))+'/../..'
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT));threading.Thread(target=s.serve_forever,daemon=True).start()
REM=200  # pixels for 1rem. As many as in the picture, or the browser rounds the places
with sync_playwright() as p:
    b=p.chromium.launch()
    for name in('blank','case','chrono','train'):
        g=b.new_page(viewport={'width':2000,'height':3300});g.goto(f'http://127.0.0.1:{s.server_port}/case/bake/print.html#{name}')
        g.add_style_tag(content=f'html{{font-size:{REM}px}}');g.wait_for_function("document.title==='ready'");g.wait_for_timeout(300)
        g.screenshot(path=f'{sys.argv[1]}/print-{name}.png',clip={'x':0,'y':0,'width':9.38*REM,'height':16.1*REM});g.close()
    b.close()
