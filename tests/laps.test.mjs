// The laps by themselves:  node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './load.mjs';
const fresh=(...marks)=>{const l=load('laps.js','Laps');marks.forEach(m=>l.mark(m));return l};

test('lap lengths add up to the total',()=>{
  const l=fresh(100,250,600);
  assert.deepEqual([0,1,2].map(i=>l.lengthOf(i)),[100,150,350]);
  assert.equal(l.current(640),40);
  assert.equal(l.best(),100);assert.equal(l.average(),200);
});
test('a new lap is held until released',()=>{
  const l=fresh();
  assert.equal(l.shown(),-1);
  assert.equal(l.mark(100),0);assert.equal(l.shown(),0);
  l.release();assert.equal(l.shown(),-1);assert.equal(l.count(),1);
});
test('recall steps back to the first lap, then ends',()=>{
  const l=fresh(1,2,3);l.release();
  const seen=[];
  while(l.recall(0))seen.push(l.shown());
  assert.deepEqual(seen,[2,1,0]);assert.equal(l.shown(),-1);
});
test('a review ends by itself and says so',async()=>{
  const l=fresh(1,2);l.release();
  await new Promise(done=>{l.onReturn=done;l.recall(Date.now()+20);assert.equal(l.shown(),1)});
  assert.equal(l.shown(),-1);
});
test('a review that ran out while away has ended',()=>{
  const l=fresh(1,2),until=Date.now()+60000;l.release();
  l.recall(until);l.comeBack(until-1);assert.equal(l.shown(),1);
  l.comeBack(until);assert.equal(l.shown(),-1);
});
test('clear forgets everything',()=>{
  const l=fresh(1,2);l.recall(0);l.clear();
  assert.equal(l.count(),0);assert.equal(l.shown(),-1);assert.equal(l.held,false);
});
test('saved laps come back as they were',()=>{
  const a=fresh(100,250),b=fresh();a.recall(0);a.recall(0);
  b.load(JSON.parse(JSON.stringify(a.save())),0);
  assert.equal(b.shown(),0);assert.equal(b.lengthOf(1),150);assert.equal(b.held,true);
});
test('refuses damaged laps and ignores an impossible review',()=>{
  const l=fresh();
  for(const bad of [{},{splits:'x'},{splits:[1,null]}])assert.equal(l.canLoad(bad),false);
  l.load({splits:[1],reviewIndex:7,held:false},0);assert.equal(l.shown(),-1);
});
