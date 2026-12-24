// The reference screen's crystal against known formulas and period measurements.
import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './load.mjs';
const data=load('reference/data.js','LCD_DATA'),Crystal=load('reference/crystal.js','Crystal');
const near=(a,b,part,what)=>assert.ok(Math.abs(a/b-1)<part,`${what}: ${a} against ${b}`);
const hold=(c,s,volts,ms)=>{for(let i=0;i<ms;i++)Crystal.step(c,s,volts,.001)};
const middle=s=>s.tilt[Crystal.layers/2];

test('starts to turn at the threshold voltage',()=>{
  const c={...data.crystal,pretilt:.05},limit=Crystal.threshold(c);
  const below=Crystal.cell(c),above=Crystal.cell(c);
  hold(c,below,limit*.93,20000);hold(c,above,limit*1.07,20000);
  assert.ok(middle(below)<.03,'still flat below');
  assert.ok(middle(above)>.3,'tipped above');
});
test('a small tilt relaxes at the rate its stiffness and viscosity give',()=>{
  const c={...data.crystal,pretilt:0,twist:0},s=Crystal.cell(c);
  s.tilt.forEach((_,i)=>s.tilt[i]=.02*Math.sin(Math.PI*i/Crystal.layers));
  s.settled=false;s.volts=0;
  const from=middle(s);hold(c,s,0,50);
  near(-.05/Math.log(middle(s)/from),Crystal.viscosity(c)*c.gap**2/(Math.PI**2*c.k11),.02,'time constant');
});
test('viscosity follows the measured table',()=>{
  for(const [celsius,v] of data.crystal.viscosity)near(Crystal.viscosity({...data.crystal,celsius}),v,.05,celsius+' C');
});
test('resting light matches the Gooch and Tarry formula',()=>{
  const light={...data.light,pass:data.light.pass.map(()=>1),block:data.light.block.map(()=>0)};
  for(const gap of [2.1e-6,4.8e-6,10e-6]){
    const d={...data,light,crystal:{...data.crystal,gap,pretilt:0}},dir=Crystal.direction(d,0,0);
    const got=Crystal.through(Crystal.cell(d.crystal),dir);
    dir.waves.forEach((w,i)=>{
      const u=2*gap*(w.ne-w.no)/w.m,lost=Math.sin(Math.PI/2*Math.sqrt(1+u*u))**2/(1+u*u);
      assert.ok(Math.abs(got[i]-.5*(1-lost))<.004,`${gap} ${w.m}: ${got[i]} against ${.5*(1-lost)}`);
    });
  }
});
test('switching at 3 V falls inside the times measured in 1979',()=>{
  // Schadt and Muller, table III: 11 um cells, tilted walls, six mixtures.
  const d={...data,crystal:{...data.crystal,gap:11e-6,pretilt:22}},dir=Crystal.direction(d,0,0),s=Crystal.cell(d.crystal);
  const shown=()=>{const t=Crystal.through(s,dir);return t.reduce((sum,v,i)=>sum+v*v*data.light.Y[i],0)};
  const rest=shown();let on=0,off=0;
  while(shown()>rest*.1){Crystal.step(d.crystal,s,3,.001);on++}
  hold(d.crystal,s,3,800);
  while(shown()<rest*.9){Crystal.step(d.crystal,s,0,.001);off++}
  assert.ok(on>=23&&on<=59,'on '+on);
  assert.ok(off>=59&&off<=214,'off '+off);
});
test('reads best from 6 o\'clock',()=>{
  const s=Crystal.cell(data.crystal);hold(data.crystal,s,2,800);
  const dark=from=>Crystal.through(s,Crystal.direction(data,19,from)).reduce((a,b)=>a+b);
  assert.ok(dark(180)<dark(0));
});
test('shared wires give the voltages in the PCF8562 data sheet',()=>{
  const near3=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' against '+b);
  const two=Crystal.shared(1,2),three=Crystal.shared(1,3);
  near3(two.on,.791);near3(two.off,.354);near3(three.on,.638);near3(three.off,.333);
});
test('the ink, before any glare, is at least as dark as in the M159 photo',()=>{
  // Glare can only make it paler.
  const s=Crystal.cell(data.crystal),dir=Crystal.direction(data,0,0);
  const bright=()=>Crystal.through(s,dir).reduce((sum,v,i)=>sum+v*v*data.light.Y[i],0);
  const paper=bright();hold(data.crystal,s,3,1000);
  assert.ok(bright()/paper<1/17.8);
});
test('the grain is as strong and as fine as in the M159 photo',()=>{
  const Grain=load('reference/grain.js','Grain'),{side,range}=Grain,tile=Grain.tile(data.grain);
  // Unevenness left after averaging over squares of this many mm, as measured.
  for(const [mm,measured] of [[.04,.0759],[.08,.0588],[.15,.0424]]){
    const n=Math.round(mm*data.grain.perMm),cells=[];
    for(let y=0;y+n<=side;y+=n)for(let x=0;x+n<=side;x+=n){
      let v=0;for(let j=0;j<n;j++)for(let i=0;i<n;i++)v+=tile[(y+j)*side+x+i];
      cells.push((v/n/n/127.5-1)*range);
    }
    const mean=cells.reduce((a,b)=>a+b)/cells.length;
    near(Math.sqrt(cells.reduce((s,v)=>s+(v-mean)**2,0)/cells.length),measured,.15,mm+' mm');
  }
});
test('flow speeds up upright molecules exactly as the formula says',()=>{
  // Upright between flat walls: tan(x)/x = turning viscosity / the share the flow takes up.
  const c={...data.crystal,pretilt:90,twist:0,parallel:data.crystal.across+1e-6},s=Crystal.cell(c),g=Crystal.viscosity(c);
  const [,a2,a3,a4,a5]=c.flow.map(v=>v*g/(c.flow[2]-c.flow[1])),taken=a2*a2/((a4+a5-a2)/2);
  let lo=.01,hi=Math.PI/2-1e-9;
  for(let i=0;i<90;i++){const m=(lo+hi)/2;if(Math.tan(m)/m<g/taken)lo=m;else hi=m}
  const rate=c.k33*(2*lo/c.gap)**2/(g-taken),lean=()=>Math.PI/2-middle(s);
  for(let i=1;i<Crystal.layers;i++)s.tilt[i]-=.01*Math.sin(Math.PI*i/Crystal.layers);
  s.settled=false;
  const run=()=>{for(let i=0;i<20;i++)Crystal.step(c,s,0,.0005)};
  run();const from=lean();run();
  near(Math.log(from/lean())/.01,rate,.02,'rate');
});
test('smaller time steps do not change the fade',()=>{
  const left=dt=>{const s=Crystal.cell(data.crystal);hold(data.crystal,s,3,600);
    for(let i=0;i<Math.round(.05/dt);i++)Crystal.step(data.crystal,s,0,dt);return middle(s)};
  near(left(.001),left(.00025),.05,'tilt after 50 ms');
});

test('the light version fades like the full crystal',()=>{
  const data=load('reference/data.js','LCD_DATA'),Crystal=load('reference/crystal.js','Crystal');
  const Fade=load(['reference/baked.js','reference/light.js'],'Light',{atob}).Fade;
  const c=data.crystal,s=Crystal.cell(c),light=Fade.create(),out=Crystal.direction(data,0,0);
  const bright=x=>{const t=Crystal.through(x,out);return t.reduce((n,v,i)=>n+v*v*data.light.Y[i],0)**(1/2.4)};
  const paper=bright(s),full=Crystal.cell(c);for(let i=0;i<600;i++)Crystal.step(c,full,data.drive.volts,.001);
  const ink=bright(full),half={full:[],light:[]};
  for(const on of [true,false]){let a,b;
    for(let ms=1;ms<=400;ms++){Crystal.step(c,s,on?data.drive.volts:0,.001);Fade.step(light,on,1);
      if(on===(paper-bright(s))/(paper-ink)>.5)a??=ms;if(on===light.colour[1]>.5)b??=ms}
    half.full.push(a);half.light.push(b)}
  half.full.forEach((ms,i)=>assert.ok(Math.abs(ms-half.light[i])<=8,`${half.full} against ${half.light}`));
});
