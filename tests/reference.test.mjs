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
// Schadt and Muller, Revue de Physique Appliquee 14 (1979) 265, tables I to III: six mixtures
// in 11 um cells, 20 C below the temperature where each turns clear, in red laser light.
// k11, k33, k (pN), response to voltage: extra and across, no, ne-no, volts for 10% and 90%,
// ms to darken and to clear, lean of the molecules.
const lab={
  a:[8.9,9.1,8.05,22.6,7.7,1.5141,.18,1.047,1.427,23.8,162,22.2],b:[7.9,14.8,8.12,13.9,6.9,1.5255,.22,1.382,1.890,27.5,96,23.2],
  c:[7.6,15.5,8.30,21.7,7.9,1.5031,.16,1.080,1.609,42.6,214,21.6],d:[8.8,17.1,8.45,13,5.5,1.5240,.19,1.463,2.054,59,176,24],
  e:[6.5,12.4,6.22,11,6.4,1.5185,.19,1.217,1.784,27,102,23.4],f:[7.2,16,7.72,7.3,5.8,1.47,.09,1.576,2.248,33.9,59,21.6]
};
const red={...data.light,nm:[632.8],pass:[1],block:[0]};
function sample([k11,k33,k,extra,across,no,more],pretilt,thickness){
  const c={...data.crystal,k11:k11*1e-12,k33:k33*1e-12,k22:(k33-4*(k-k11))/2*1e-12,parallel:across+extra,across,
    no:[no,0,0],ne:[no+more,0,0],viscosity:[[20,thickness],[30,thickness]],gap:11e-6,pretilt};
  const dir=Crystal.direction({...data,light:red,crystal:c},0,0),s=Crystal.cell(c),rest=Crystal.through(s,dir)[0];
  return {c,s,dark:()=>1-Crystal.through(s,dir)[0]/rest};
}
for(const [name,m] of Object.entries(lab)){
  const [v10,v90,darkens,clears,lean]=m.slice(7);
  test(`mixture ${name} of 1979 switches at the voltages measured`,()=>{
    const {c,s,dark}=sample(m,.3,.05),found=[];
    let last=0;
    for(let v=.8;found.length<2&&v<3.2;v+=.02){
      hold(c,s,v,3000);const now=dark();
      if(last<[.1,.9][found.length]&&now>=[.1,.9][found.length])found.push(v);
      last=now;
    }
    near(found[0],v10,.12,'10%');near(found[1],v90,.12,'90%');
  });
  test(`mixture ${name} of 1979 darkens about as fast as measured`,()=>{
    // The paper has no turning viscosity. It is fitted to the clearing time alone, and
    // the darkening time then follows from it.
    const time=thickness=>{
      const {c,s,dark}=sample(m,lean,thickness);let on=0,off=0;
      while(dark()<.9&&on<2000){Crystal.step(c,s,3,.0005);on++}
      hold(c,s,3,1000);
      while(dark()>.1&&off<4000){Crystal.step(c,s,0,.0005);off++}
      return [on/2,off/2];
    };
    let low=.01,high=.6;
    for(let i=0;i<9;i++){const g=Math.sqrt(low*high);if(time(g)[1]<clears)low=g;else high=g}
    const [on,off]=time(Math.sqrt(low*high));
    near(off,clears,.02,'fit');assert.ok(on>darkens*.9&&on<darkens*1.4,`${on} ms against ${darkens}`);
  });
}
test('the tilt satisfies the textbook balance, solved another way',()=>{
  // For molecules that do not twist, the voltage follows from the middle tilt alone, as an integral.
  const c={...data.crystal,twist:0},wall=c.pretilt*Math.PI/180;
  const e=t=>c.across+(c.parallel-c.across)*Math.sin(t)**2,k=t=>c.k11*Math.cos(t)**2+c.k33*Math.sin(t)**2;
  for(const volts of [1,1.2,1.5,2]){
    const s=Crystal.cell(c);hold(c,s,volts,20000);
    const top=middle(s),n=4000;let sum=0;
    for(let i=0;i<n;i++){
      const u=(i+.5)/n*Math.PI/2,t=wall+(top-wall)*Math.sin(u);
      sum+=Math.sqrt(k(t)/(1/e(t)-1/e(top)))/e(t)*(top-wall)*Math.cos(u)*Math.PI/2/n;
    }
    near(2*sum/Math.sqrt(8.8541878128e-12),volts,.005,volts+' V');
  }
});
test('the flow values give the figures published for 5CB',()=>{
  const [a1,a2,a3,a4,a5,a6]=data.crystal.flow; // arXiv 2508.14826, from Stewart's book
  near((a3+a4+a6)/2,.0204,.005,'along');near((a4+a5-a2)/2,.1052,.005,'across');
  near(Math.atan(Math.sqrt(a3/a2))*180/Math.PI,11.9,.01,'angle');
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
