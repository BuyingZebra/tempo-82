// The stopwatch by itself:  node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './load.mjs';
const fresh=()=>load('timer.js','Timer');

test('counts only while running, and resumes where it stopped',()=>{
  const t=fresh();
  assert.equal(t.hasTime(),false);
  t.start(1000);assert.equal(t.elapsed(3500),2500);
  t.stop(3500);assert.equal(t.elapsed(9000),2500);
  t.start(10000);assert.equal(t.elapsed(10500),3000);
});
test('keeps fractions of a hundredth between stop and resume',()=>{
  const t=fresh();
  t.start(0);t.stop(15);t.start(100);t.stop(115);
  assert.equal(t.hundredths(200),3);
});
test('reset is only offered when stopped, and returns to zero',()=>{
  const t=fresh();
  t.start(0);assert.equal(t.canReset(),false);
  t.stop(500);assert.equal(t.canReset(),true);
  t.reset(600);assert.equal(t.elapsed(9999),0);assert.equal(t.hasTime(),false);
});
test('counts time away even when the page clock paused',()=>{
  const t=fresh();
  t.start(0);t.leave(2000,50000);
  assert.equal(t.comeBack(2100,110000),60000);
  assert.equal(t.elapsed(2100),62000);
});
test('a second leaving signal does not move the moment of leaving',()=>{
  const t=fresh();
  t.start(0);t.leave(1000,10000);t.leave(1500,10500);
  assert.equal(t.comeBack(1600,15000),5000);
  assert.equal(t.elapsed(1600),6000);
  assert.equal(t.comeBack(1700,99000),0);
});
test('never runs backwards when the time of day is changed',()=>{
  const t=fresh();
  t.start(0);t.leave(2000,50000);
  assert.equal(t.comeBack(2500,10000),0);
  assert.equal(t.elapsed(2500),2500);
});
test('a stopped timer gains nothing while away',()=>{
  const t=fresh();
  t.start(0);t.stop(700);t.leave(800,1000);t.comeBack(900,61000);
  assert.equal(t.elapsed(5000),700);
});
test('a saved timer continues, stopped or running',()=>{
  const a=fresh(),b=fresh();
  a.start(0);b.load(a.save(1000,20000),5,23000);
  assert.equal(b.elapsed(5),4000);assert.equal(b.running,true);
  a.stop(1000);b.load(a.save(1000,20000),5,23000);
  assert.equal(b.elapsed(500),1000);assert.equal(b.running,false);
});
test('refuses a damaged record',()=>{
  const t=fresh();
  for(const bad of [{},{ms:-1,stamp:1},{ms:'5',stamp:1},{ms:5}])assert.equal(t.canLoad(bad),false);
  assert.equal(t.canLoad({ms:5,stamp:1}),true);
});
