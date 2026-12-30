// A release is only taken if every file is the one that was stamped.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
const at=file=>new URL('../'+file,import.meta.url),read=file=>readFileSync(at(file),'utf8');
const mark=file=>createHash('sha256').update(readFileSync(at(file))).digest('hex').slice(0,8);
const page=read('index.html'),app=JSON.parse(read('kit.json')),files=JSON.parse(read('sw.js').match(/,(\{[^]*?\n\})/)[1]);

test('every mark is up to date (if not: python3 kit/stamp.py)',()=>{
  for(const [file,given] of Object.entries(files))assert.equal(given,mark(file),file);
  for(const [,file,given] of page.matchAll(/"([\w./-]+\.(?:css|js))(?:\?v=(\w+))?"/g))assert.equal(given,mark(file),file);
});
const shown=String(app.version).padStart(3,'0').replace(/(\d)(\d)$/,'.$1.$2');
test('the version is the one in kit.json',()=>assert.ok(page.includes(`id="version">Version: ${shown}<`)));
test('every file of the app is in the offline copy, and the reference LCD is not',()=>{
  const inside=folder=>readdirSync(at(folder||'.')).filter(file=>/\.(css|js|webp|woff|png|webmanifest)$/.test(file)).map(file=>folder+file);
  assert.deepEqual(Object.keys(files).sort(),['index.html',...['','kit/','case/'].flatMap(inside).filter(file=>file!=='sw.js')].sort());
});
