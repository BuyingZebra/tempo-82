# Run in the app's folder before each release: python kit/stamp.py
# Takes the name, the version and the files from kit.json. Writes the version in the footer, and marks every
# file with its content: in index.html, so that a browser never puts a new page together with an old file it
# has kept, and in sw.js, which takes a release only if every file is the right one.
import glob,hashlib,json,os,re
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
app=json.load(open('kit.json'));number=app['version'];assert type(number) is int and number>0,'the version is a plain number, like 14'
# Counted as 14, shown as 0.1.4: the last two figures stand by themselves. 100 is 1.0.0, 241 is 2.4.1, 1000 is 10.0.0.
shown=f'{number//100}.{number//10%10}.{number%10}'
label=app.get('label','Version: {shown}').format(shown=shown,number=number)
files=sorted({f.replace(os.sep,'/') for wanted in [*app['files'],'kit/*.js','kit/*.css'] for f in glob.glob(wanted)}-{'sw.js'})
mark=lambda *some:hashlib.sha256(b''.join(open(f,'rb').read() for f in some)).hexdigest()[:8]
page=open('index.html').read()
page,n=re.subn(r'(id="version">)[^<]*',rf'\g<1>{label}',page);assert n==1,'the page needs one id="version"'
page=re.sub(r'\b(href|src)="([\w./-]+)(?:\?v=\w+)?"',lambda m:f'{m[1]}="{m[2]}?v={mark(m[2])}"' if m[2] in files else m[0],page)
# Pictures and such share one mark, for code that fetches them itself: data-mark, if the page has one.
page=re.sub(r'data-mark="\w*"',f'data-mark="{mark(*[f for f in files if not re.search(r"[.](html|css|js)$",f)])}"',page)
open('index.html','w').write(page)
open('sw.js','w').write(f"importScripts('kit/offline.js');\n// Written by kit/stamp.py, not by hand.\nOffline.start({json.dumps(app['name'])},{json.dumps({f:mark(f) for f in files},indent=1)}{',' + json.dumps(app['before']) if 'before' in app else ''});\n")
