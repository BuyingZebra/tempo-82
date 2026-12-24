'use strict';
// The page around the reference screen: its own stopwatch, controls and figures.
// It never reads or changes anything the app has saved.
(async()=>{
const $=id=>document.getElementById(id);
const canvas=$('screen');
const show={time:0,lap:0,laps:0,running:false};
let panel,last=0,asked=false,left=0;

await document.fonts.load('700 36px SairaLegends');
const appBrightness=.52; // the app's glass, as a share of white
try{panel=Panel.create(canvas,Content,appBrightness)}
catch(error){$('problem').textContent='The reference screen could not start. '+error.message;$('problem').hidden=false;return}
window.reference={panel,show}; // for the checks

// The clock is the time since Start was pressed, whatever the drawing is doing.
let began=0,banked=0; // ms
const clock=now=>banked+(show.running?Math.max(0,now-began):0);
function frame(now){
  asked=false;
  // The crystal follows in steps of a thousandth of a second. After a long wait it only
  // needs the last part. What was older has all but faded.
  left+=Math.max(0,now-last);last=Math.max(last,now);
  const steps=Math.floor(left);left-=steps;
  for(let to=Math.min(steps,120);to>0;to--){show.time=Math.floor(clock(now-to+1)/10);panel.step(show,.001)}
  if(panel.draw()||show.running||steps===0)wake();
}
function wake(){if(asked||document.hidden)return;asked=true;requestAnimationFrame(frame)}
function kick(){if(!asked)last=performance.now();wake()}

$('start').onclick=()=>{
  const now=performance.now();
  if(show.running){banked=clock(now);show.running=false;show.time=Math.floor(banked/10)}else{began=now;show.running=true}
  $('start').textContent=show.running?'Stop':'Start';kick();
};
$('lap').onclick=()=>{show.lap=show.time=Math.floor(clock(performance.now())/10);show.laps=(show.laps+1)%100;kick()};
$('reset').onclick=()=>{banked=0;Object.assign(show,{time:0,lap:0,laps:0,running:false});$('start').textContent='Start';kick()};
document.addEventListener('visibilitychange',kick);

const isShare=id=>['lampShare','frameShade','grain','grainSize','aim'].includes(id);
for(const id of ['angle','from','lamp','lampShare','glass','glassWidth','frame','frameShade','grain','grainSize','aim','volts','ways']){
  const input=$(id),write=()=>input.previousElementSibling.textContent=input.value+input.dataset.unit;
  const read=()=>{if(!(id in LCD_DATA.drive))input.value=isShare(id)?panel.scene[id]*100:panel.scene[id];write()};
  input.value=LCD_DATA.drive[id];read();
  let due=0;
  input.oninput=()=>{write();cancelAnimationFrame(due);due=requestAnimationFrame(()=>{
    if(id in LCD_DATA.drive)panel.drive({[id]:+input.value});
    else panel.light({[id]:isShare(id)?input.value/100:+input.value});
    results();kick();
  })};
}
for(const um of LCD_DATA.thicknesses){
  const key=document.createElement('button');key.textContent=um;
  key.setAttribute('aria-pressed',um===Math.round(LCD_DATA.crystal.gap*1e6));
  key.onclick=()=>{for(const k of $('gaps').children)k.setAttribute('aria-pressed',k===key);panel.thickness(um);results();kick()};
  $('gaps').append(key);
}
// Worked out beside the page, one at a time. Only the newest setting matters.
const worker=new Worker('figures.js');let busy=false,again=false;
function results(){if(busy){again=true;return}busy=true;worker.postMessage(panel.setting())}
worker.onmessage=({data})=>{busy=false;if(again){again=false;results()}else figures(data)};
function figures(m){
  const works=m.contrast>1.5;
  $('results').replaceChildren(...[
    ['Darkens in',works?m.on+' ms':'Too little voltage'],['Clears in',works?m.off+' ms':'–'],
    ['Background against ink',m.contrast.toFixed(1)+' : 1'],['Shadow offset',m.shadow.toFixed(2)+' mm'],
    ['Lit segments get',m.on_volts.toFixed(2)+' V'],['Unlit segments get',m.off_volts.toFixed(2)+' V']
  ].map(([name,value])=>{const d=document.createElement('div'),t=document.createElement('dt'),v=document.createElement('dd');t.textContent=name;v.textContent=value;d.append(t,v);return d}));
  const share=v=>v.map(x=>Math.round(x*100)).join(', ')+'%',change=Math.abs(m.unlit*100);
  $('photo').replaceChildren(...[['','Calculated','Photo'],
    ['Background against ink',m.contrast.toFixed(0)+' : 1',LCD_PHOTO.contrast.toFixed(0)+' : 1'],
    ['Ink’s red, green, blue, as a share of the background',share(m.ink),share(LCD_PHOTO.ink)],
    ['Unlit segments differ by',change<.05?'nothing':change.toFixed(1)+'%',LCD_PHOTO.unlit]
  ].map((cells,row)=>{const tr=document.createElement('tr');tr.append(...cells.map((text,i)=>{const c=document.createElement(row&&i?'td':'th');c.textContent=text;return c}));return tr}));
  // 0 to 300 ms with power, then 300 to 600 ms without it.
  const top=m.up[0],x=t=>10+t*.5,y=v=>10+(v/top)*90;
  const line=[...m.up.slice(0,301).map((v,i)=>[x(i),y(top-v)]),...m.down.slice(0,300).map((v,i)=>[x(301+i),y(top-v)])]
    .map(([a,b])=>a.toFixed(1)+' '+(110-b).toFixed(1)).join('L');
  $('fade').innerHTML=`<path d="M10 100H310M160 8V100" stroke="#a79f92"/><path d="M${line}" fill="none" stroke="#cf4424" stroke-width="2"/>
    <text x="12" y="115">Power on</text><text x="162" y="115">Power off</text><text x="310" y="115" text-anchor="end">0.6 s</text><text x="12" y="127">Higher is darker</text>`;
}
$('photoLink').href=LCD_PHOTO.link;
$('sources').append(...LCD_SOURCES.map(([name,value,kind,from,link])=>{
  const d=document.createElement('div'),b=document.createElement('b'),v=document.createElement('span'),s=document.createElement('span'),k=document.createElement('i');
  d.className='source';b.textContent=name;v.textContent=value;k.textContent=kind[0].toUpperCase()+kind.slice(1)+'. ';k.className=kind;
  let origin=document.createTextNode(from);
  if(link){origin=document.createElement('a');origin.href=link;origin.textContent=from}
  s.append(k,origin);d.append(b,v,s);return d;
}));
function size(){
  const wide=Math.round(canvas.clientWidth*(window.devicePixelRatio||1));
  if(!wide||wide===canvas.width)return;
  panel.layout(wide);
}
size();new ResizeObserver(()=>{size();kick()}).observe($('window'));
panel.rest(show);results();kick();
document.documentElement.dataset.ready='yes';
})();
