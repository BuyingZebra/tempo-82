// Works out the colours and shadow of the calculated scene and writes ../baked.js.
// node scene.mjs <file with the line from fade.py> <file for the grain>
import {readFileSync,writeFileSync} from 'node:fs';
import {load} from '../../tests/load.mjs';
const data=load('reference/data.js','LCD_DATA'),Crystal=load('reference/crystal.js','Crystal');
const {light,crystal,scene,stack}=data,rad=Math.PI/180,appBrightness=.52;
const Panel=load(['reference/data.js','reference/crystal.js','reference/panel.js'],'Panel');
const Grain=load('reference/grain.js','Grain');
const {reach,seen,aimed}=Panel.parts;
const off=Crystal.cell(crystal),on=Crystal.cell(crystal);for(let i=0;i<3000;i++)Crystal.step(crystal,on,data.drive.volts,.001);
const up=Crystal.direction(data,0,0);
// Many directions for the lamp and the room, each with its weight and landing place.
const unit=790/scene.glassWidth,golden=Math.PI*(3-Math.sqrt(5));
const ray=(x,y,weight)=>{const s=Math.hypot(x,y),polar=Math.asin(s)/rad,l=s||1,d=reach(polar,stack.glass)*unit,top=2*d+scene.frame*Math.tan(Math.min(polar,85)*rad)*unit;
  return {polar,from:(Math.atan2(x,y)/rad+360)%360,weight:weight*aimed(polar,1),at:[-x/l*d,y/l*d],frame:[-x/l*top,y/l*top]}};
const c=Math.sin(scene.angle*rad),r=Math.sin(scene.lamp/2*rad),disc=(n,make)=>Array.from({length:n},(_,i)=>make(Math.sqrt((i+.5)/n),i*golden));
const lamp=disc(60,(q,a)=>ray(c*Math.sin(scene.from*rad)+r*q*Math.cos(a),c*Math.cos(scene.from*rad)+r*q*Math.sin(a),scene.lampShare/60));
const room=disc(160,(q,a)=>ray(q*Math.cos(a),q*Math.sin(a),(1-scene.lampShare)/160));
const colour=(rays,entry,leave)=>{const out=Crystal.through(leave,up),sum=[0,0,0];
  for(const w of rays){w[entry]??=Crystal.through(entry==='on'?on:off,Crystal.direction(data,w.polar,w.from));seen(w[entry],out).forEach((v,i)=>sum[i]+=v*w.weight)}return sum};
const glare=(1-scene.lampShare)*light.surface,add=(...v)=>v[0].map((_,i)=>v.reduce((t,x)=>t+x[i],0)),g=[glare,glare,glare];
const L0=colour(lamp,'off',off),L1=colour(lamp,'on',off),R0=colour(room,'off',off),R1=colour(room,'on',off);
const paper=add(L0,R0,g),shaded=add(L1,R0,g),deep=add(L1,R1,g),ink=add(colour(lamp,'on',on),colour(room,'on',on),g);
const exposure=appBrightness/(.2126*paper[0]+.7152*paper[1]+.0722*paper[2]);
const screen=v=>{v=Math.max(0,v*exposure);return v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055};
const share=(a,b)=>a.map((v,i)=>+(screen(v)/screen(b[i])).toFixed(4)),two=v=>v.map(x=>+x.toFixed(2));
// Where the light lands on average and how far it spreads to each side.
const place=(rays,key)=>{const w=rays.reduce((t,v)=>t+v.weight,0),m=[0,1].map(i=>rays.reduce((t,v)=>t+v[key][i]*v.weight,0)/w);
  // The spread that puts half the light inside the same circle as a soft round blur does.
  const far=rays.map(v=>[Math.hypot(v[key][0]-m[0],v[key][1]-m[1]),v.weight]).sort((a,b)=>a[0]-b[0]);let sum=0;
  return {at:two(m),spread:+(far.find(v=>(sum+=v[1])>=w/2)[0]/1.177).toFixed(2)}};
const {look}=data,part=(v,f)=>v.map(x=>-x*f); // the frame's shadow at the strength we chose
const once=add(paper,part(L0,look.frameShade)),twice=add(once,part(R0,look.frameShade));
const baked={paper:paper.map(v=>+(v*exposure).toFixed(4)),
  lamp:{...place(lamp,'at'),tint:share(shaded,paper)},room:{...place(room,'at'),tint:share(deep,shaded)},ink:share(ink,deep),
  frame:{lamp:{...place(lamp,'frame'),tint:share(once,paper)},room:{...place(room,'frame'),tint:share(twice,once)}},
  grain:{range:+(Grain.range*look.grain).toFixed(4),width:+(Grain.side/data.grain.perMm*look.grainSize*unit).toFixed(2)},
  fade:JSON.parse(readFileSync(process.argv[2],'utf8'))};
writeFileSync(new URL('../baked.js',import.meta.url),`'use strict';
// Written by bake/scene.mjs from the calculated scene. Do not edit. Lengths are in glass units.
const LCD_BAKED=${JSON.stringify(baked)};
`);
console.log(JSON.stringify({...baked,fade:0}));
// The grain as raw bytes, made smaller by averaging, for grain.py.
const tile=Grain.tile(data.grain),n=512,f=Grain.side/n,small=new Uint8Array(n*n);
for(let y=0;y<n;y++)for(let x=0;x<n;x++){let v=0;for(let j=0;j<f;j++)for(let i=0;i<f;i++)v+=tile[(y*f+j)*Grain.side+x*f+i];small[y*n+x]=Math.round(v/f/f)}
writeFileSync(process.argv[3],small);
