import test from 'node:test';
import assert from 'node:assert/strict';
import {load,memory,plain} from './load.mjs';
const start=records=>{
  memory.room=true;
  const localStorage=memory(records),sessionStorage=memory();
  return {box:localStorage,session:sessionStorage,Store:load('store.js','Store',{localStorage,sessionStorage})};
};
test('reads back what it wrote',()=>{
  const {Store}=start();
  assert.equal(Store.write('tempo82.a',{x:1}),true);
  assert.deepEqual(plain(Store.read('tempo82.a')),{x:1});assert.deepEqual(plain(Store.read('tempo82.b')),{});
});
test('copies a damaged record before it can be replaced',()=>{
  for(const bad of ['{"x":','5','[1]','null']){
    const {Store,box}=start({'tempo82.a':bad});
    assert.deepEqual(plain(Store.read('tempo82.a')),{});
    Store.write('tempo82.a',{x:2});
    assert.equal(box['tempo82.damaged.a'],bad);
  }
});
test('locks a damaged record while there is no room for its copy',()=>{
  const {Store,box}=start({'tempo82.a':'{"x":'});
  let told=0;Store.onFail=()=>told++;
  memory.room=false;Store.read('tempo82.a');memory.room=true;
  assert.equal(Store.write('tempo82.a',{x:2}),false);assert.equal(told,1);assert.equal(box['tempo82.a'],'{"x":');
  Store.read('tempo82.a');assert.equal(Store.write('tempo82.a',{x:2}),true);
});
test('a failed save says so',()=>{
  const {Store}=start();let told=0;Store.onFail=()=>told++;
  memory.room=false;assert.equal(Store.write('tempo82.a',{}),false);assert.equal(told,1);
});
test('session records are separate, and nothing removes one',()=>{
  const {Store,box,session}=start();
  Store.writeSession('s',{a:1});assert.deepEqual(plain(Store.readSession('s')),{a:1});assert.equal(Object.keys(box).length,0);
  Store.writeSession('s',null);assert.equal(Object.keys(session).length,0);
});
