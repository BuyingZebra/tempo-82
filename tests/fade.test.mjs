// The app's recorded fade against the full crystal of the reference LCD, run side by side.
import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './load.mjs';
import {crystal,lit} from '../reference/bake/fade.mjs';
const Fade=load('fade.js','Fade',{atob}),real=crystal();

test('a change takes the crystal’s time',()=>{
  for(const on of [true,false]){
    const s=real.begin(!on);
    for(let ms=0;ms<295;ms+=7){
      assert.ok(Math.abs(Fade.after(ms,on)-real.dark(s))<.03,`${on} after ${ms} ms`);
      real.run(s,on,7);
    }
    assert.equal(Fade.after(300,on),+on);
  }
});
test('the hundredths blur like the full crystal, from the first one on',()=>{
  for(const way of [1,-1])for(const n of [0,3,7])for(let k=0;k<7;k++){
    const s=real.begin(lit(n,k));
    for(let i=1;i<=60;i++){
      const now=((n+way*i)%10+10)%10;
      real.run(s,lit(now,k),5);
      const shown=i<=40?Fade.start(way,n,i,k):Fade.hundredth(way,now,k);
      assert.ok(Math.abs(shown-real.dark(s))<.03,`${way} from ${n}, ${i}, segment ${k}: ${shown} against ${real.dark(s)}`);
      real.run(s,lit(now,k),5);
    }
  }
});
test('the tenths fade like the full crystal',()=>{
  for(const way of [1,-1])for(let k=0;k<7;k++){
    const s=real.begin(lit(0,k));
    for(let i=0;i<300;i++){
      const cs=((way*i+(way>0?0:9))%100+100)%100,on=lit(Math.floor(cs/10),k);
      real.run(s,on,5);
      if(i>=200)assert.ok(Math.abs(Fade.tenth(way,cs,k)-real.dark(s))<.03,`${way} ${cs} segment ${k}`);
      real.run(s,on,5);
    }
  }
});
test('a stopped digit clears its blur like the full crystal',()=>{
  let sum=0,count=0,worst=0;
  for(const n of [1,2,4,6,8])for(let k=0;k<7;k++){
    const s=real.begin(false);
    for(let i=-49;i<=0;i++)real.run(s,lit(n+i,k),10);
    const on=lit(n,k),from=Fade.reached(real.dark(s),on);
    for(let ms=0;ms<200;ms+=10){
      const miss=Math.abs(Fade.after(from+ms,on)-real.dark(s));
      sum+=miss;count++;worst=Math.max(worst,miss);real.run(s,on,10);
    }
  }
  assert.ok(sum/count<.02,'mean '+sum/count);assert.ok(worst<.32,'worst '+worst);
});
