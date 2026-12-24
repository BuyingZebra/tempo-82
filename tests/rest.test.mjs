import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './load.mjs';
const fresh=ms=>{const r=load('rest.js','Rest');r.prepare(ms);return r};
test('counts down to a finish time, stops and resumes',()=>{
  const r=fresh(60000);
  r.toggle(1000);assert.equal(r.left(11000),50000);
  r.toggle(11000);assert.equal(r.running(),false);assert.equal(r.left(99000),50000);
  r.toggle(100000);assert.equal(r.left(110000),40000);
});
test('finishes once, then starts again from the preset',()=>{
  const r=fresh(60000);r.toggle(0);
  assert.equal(r.finish(59999),false);assert.equal(r.finish(60000),true);assert.equal(r.finish(60001),false);
  assert.equal(r.left(60001),0);
  r.toggle(70000);assert.equal(r.left(70000),60000);
});
test('reset keeps a running rest running',()=>{
  const r=fresh(60000);r.toggle(0);r.reset(20000);
  assert.equal(r.running(),true);assert.equal(r.left(20000),60000);
});
test('adjusting moves the countdown and the preset together',()=>{
  const r=fresh(60000);r.toggle(0);r.adjust(15000,10000);
  assert.equal(r.left(10000),65000);assert.equal(r.preset,75000);
});
test('cannot go below zero left, and the preset stays at 15 seconds or more',()=>{
  const r=fresh(20000);r.adjust(-15000,0);
  assert.equal(r.left(0),5000);assert.equal(r.preset,15000);
  assert.equal(r.canAdjust(-15000,0),false);assert.equal(r.canAdjust(15000,0),true);
});
test('only a rest that is still ahead is resumed',()=>{
  const r=fresh(60000);
  for(const bad of [null,{},{deadline:1000},{deadline:1e12}])assert.equal(r.canLoad(bad,1000),false);
  assert.equal(r.canLoad({deadline:31000},1000),true);
  r.load({deadline:31000});assert.equal(r.left(1000),30000);assert.equal(r.preset,60000);
});
