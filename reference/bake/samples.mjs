// Runs the full crystal under random switching and writes how it moved, for fade.py.
// node samples.mjs <folder> train <seed> | test <ms per digit>,<segment>,<ms>
import {writeFileSync} from 'node:fs';
import {load} from '../../tests/load.mjs';
const [,,folder,mode,arg]=process.argv;
const data=load('reference/data.js','LCD_DATA'),Crystal=load('reference/crystal.js','Crystal'),{light,crystal,scene}=data;
const out=Crystal.direction(data,0,0),lamp=Crystal.direction(data,scene.angle,scene.from),room=[[25,45],[50,225]].map(([p,a])=>Crystal.direction(data,p,a));
const {seen}=load(['reference/data.js','reference/crystal.js','reference/panel.js'],'Panel').parts;
const bright=s=>{const u=Crystal.through(s,out),a=seen(Crystal.through(s,lamp),u),b=room.map(w=>seen(Crystal.through(s,w),u));
  return a.map((v,i)=>scene.lampShare*v+(1-scene.lampShare)*((b[0][i]+b[1][i])/2+light.surface))}; // red, green, blue
const full=Crystal.cell(crystal);for(let i=0;i<3000;i++)Crystal.step(crystal,full,3,.001);
const shown=c=>c.map(v=>Math.max(v,0)**(1/2.4)),paper=shown(bright(Crystal.cell(crystal))),ink=shown(bright(full));
const dark=s=>shown(bright(s)).map((v,i)=>(paper[i]-v)/(paper[i]-ink[i]));
const s=Crystal.cell(crystal),lean=()=>[s.tilt[16],(s.tilt[8]+s.tilt[24])/2],rows=[];
let seed=+arg.split(',')[0]*7919+1;const random=()=>(seed=seed*48271%2147483647)/2147483647;
// One row per ms: on, the two leans before, the two after, darkness of red, green and blue (every other ms).
function run(ms,drive){for(let i=0;i<ms;i++){const on=drive(i)?1:0,was=lean();Crystal.step(crystal,s,on?3:0,.001);
  rows.push([on,...was,...lean(),...(i%2?[-9,-9,-9]:dark(s))])}}
const patterns=['1111110','0110000','1101101','1111001','0110011','1011011','1011111','1110000','1111111','1111011'];
if(mode==='test'){const [per,segment,ms]=arg.split(',').map(Number);run(ms,i=>patterns[Math.floor(i/per)%10][segment]==='1')}
else if(+arg<10){let on=1,left=300;run(5000,()=>{if(left--<=0){on=1-on;left=Math.floor(10*Math.exp(random()*3.7))}return on})} // slow switching
else{let on=0,left=5,share=.5;run(5000,i=>{if(i%700===0)share=.15+.75*random();if(left--<=0){on=random()<share?1:0;left=9}return on})} // fast switching
writeFileSync(`${folder}/${mode}_${arg}.json`,JSON.stringify(rows));
