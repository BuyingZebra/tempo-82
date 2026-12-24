// Records how the reference LCD's segments darken and clear, and writes it into fade.js.
//   node reference/bake/fade.mjs          (from the repository root, about 20 seconds)
import {readFileSync,writeFileSync} from 'node:fs';
import {isMainThread,parentPort,Worker,workerData} from 'node:worker_threads';
import {load} from '../../tests/load.mjs';
const patterns=['1111110','0110000','1101101','1111001','0110011','1011011','1011111','1110000','1111111','1111011'];
export function crystal(){
  const {data,Crystal,Panel}=load(['reference/data.js','reference/crystal.js','reference/panel.js'],'({data:LCD_DATA,Crystal,Panel})');
  const c=data.crystal,bright=Panel.brightness(c,{...data.scene,glass:data.stack.glass}),shown=s=>bright(s)**(1/2.4);
  const copy=s=>({...s,tilt:s.tilt.slice(),turn:s.turn.slice()}),clear=Crystal.cell(c),full=Crystal.cell(c);
  for(let i=0;i<2000;i++)Crystal.step(c,full,data.drive.volts,.001);
  const paper=shown(clear),ink=shown(full);
  return {begin:on=>copy(on?full:clear),dark:s=>Math.max(0,Math.min(1,(paper-shown(s))/(paper-ink))),
    // `ms` with power on or off
    run(s,on,ms){for(let i=0;i<ms;i++)Crystal.step(c,s,on?data.drive.volts:0,.001)}};
}
export const lit=(n,k)=>patterns[(n%10+10)%10][k]==='1';
// One recording: `way` is 1 counting up, -1 counting down. Seven segments each.
const jobs={
  curves(){ // every 5 ms after a change: darkening, then clearing
    const {begin,run,dark}=crystal();
    return [true,false].flatMap(on=>{const s=begin(!on);return Array.from({length:60},(_,i)=>{if(i)run(s,on,5);return dark(s)})});
  },
  hundredths(way){ // the endless blur, at each number
    const {begin,run,dark}=crystal(),out=[];
    for(let k=0;k<7;k++){const s=begin(false);for(let i=0;i<60;i++)run(s,lit(way*i,k),10);
      for(let i=0;i<10;i++){run(s,lit(way*i,k),5);out[((way*i+10)%10)*7+k]=dark(s);run(s,lit(way*i,k),5)}}
    return out;
  },
  tenths(way){ // one second of them, at each hundredth the clock shows
    const {begin,run,dark}=crystal(),out=[];
    for(let k=0;k<7;k++){const s=begin(lit(-way,k));for(let i=0;i<20;i++)run(s,lit(way*i,k),100);
      for(let i=0;i<100;i++){const n=(way*Math.floor(i/10)+10)%10,on=lit(n,k);run(s,on,5);out[(n*10+(way>0?i%10:9-i%10))*7+k]=dark(s);run(s,on,5)}}
    return out;
  },
  start(way){ // the first 40 hundredths after standing still at each number
    const {begin,run,dark}=crystal(),out=[];
    for(let n=0;n<10;n++)for(let k=0;k<7;k++){const s=begin(lit(n,k));
      for(let i=0;i<40;i++){const on=lit(n+way*(i+1),k);run(s,on,5);out[(n*40+i)*7+k]=dark(s);run(s,on,5)}}
    return out;
  }
};
if(!isMainThread&&workerData?.job)parentPort.postMessage(jobs[workerData.job](workerData.way));
else if(process.argv[1]===new URL(import.meta.url).pathname){
  const list=[['curves'],['hundredths',1],['hundredths',-1],['tenths',1],['tenths',-1],['start',1],['start',-1]];
  const parts=await Promise.all(list.map(([job,way])=>new Promise((done,fail)=>new Worker(new URL(import.meta.url),{workerData:{job,way}}).on('message',done).on('error',fail))));
  const bytes=Uint8Array.from(parts.flat(),v=>Math.round(v*255)),code=readFileSync('fade.js','utf8');
  writeFileSync('fade.js',code.replace(/const recorded='[^']*'/,`const recorded='${Buffer.from(bytes).toString('base64')}'`));
  console.log(parts.map(p=>p.length).join(' '),'values');
}
