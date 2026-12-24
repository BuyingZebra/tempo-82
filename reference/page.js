'use strict';
// The page around the reference screen: its own stopwatch, controls and figures.
// It never reads or changes anything the app has saved.
(async()=>{
const $=id=>document.getElementById(id);
const canvas=$('screen');
// A canvas keeps the first kind of drawing it is given, so the app's drawing has its own.
const flatCanvas=canvas.cloneNode();flatCanvas.id='';flatCanvas.style.cssText='display:none;width:100%;border-radius:4px';
flatCanvas.setAttribute('aria-label','The same content as the app draws it');canvas.after(flatCanvas);
const show={time:0,lap:0,laps:0,running:false};
const lightCanvas=flatCanvas.cloneNode();lightCanvas.setAttribute('aria-label','The same content as the light version draws it');flatCanvas.after(lightCanvas);
const speckle=new Image();speckle.src='grain.png';
let panel,light,view='full',rate=1,last=0,asked=false,left=0;

await Promise.all([document.fonts.load('700 36px SairaLegends'),speckle.decode()]);
const appBrightness=.52; // the app's glass, as a share of white
try{panel=Panel.create(canvas,Content,appBrightness)}
catch(error){$('problem').textContent='The reference screen could not start. '+error.message;$('problem').hidden=false;return}
window.reference={panel,show}; // for the checks
panel.light(LCD_DATA.look);

function drawFlat(){ // the app's colours, unlit strength and shadow, from style.css
  const w=flatCanvas.width,k=w/Content.width,pen=flatCanvas.getContext('2d');
  const a=125*Math.PI/180,W=Content.width,H=Content.height,l=(Math.abs(W*Math.sin(a))+Math.abs(H*Math.cos(a)))/2;
  pen.setTransform(k,0,0,k,0,0);
  const g=pen.createLinearGradient(W/2-Math.sin(a)*l,H/2+Math.cos(a)*l,W/2+Math.sin(a)*l,H/2-Math.cos(a)*l);
  g.addColorStop(0,'#b4bf9f');g.addColorStop(.4,'#bdc9ab');g.addColorStop(1,'#aeba9a');
  pen.fillStyle=g;pen.fillRect(0,0,W,H);
  const layer=new OffscreenCanvas(w,flatCanvas.height),ink=layer.getContext('2d');
  const one=new OffscreenCanvas(w,flatCanvas.height),shape=one.getContext('2d');
  ink.fillStyle=shape.fillStyle=shape.strokeStyle='#1c291f';
  for(const item of Content.list){
    shape.setTransform(1,0,0,1,0,0);shape.clearRect(0,0,w,one.height);shape.setTransform(k,0,0,k,0,0);
    Content.paint(shape,item);
    ink.globalAlpha=item.on(show)?1:.088;ink.drawImage(one,0,0);
  }
  pen.setTransform(1,0,0,1,0,0);
  pen.shadowColor='#17211535';pen.shadowOffsetX=1.5*k;pen.shadowOffsetY=2.6*k;pen.shadowBlur=2*k;
  pen.drawImage(layer,0,0);pen.shadowColor='transparent';
}
function frame(now){
  asked=false;
  const passed=Math.min(now-last,50)*rate;last=now;
  // The crystal moves in steps of a thousandth of a second, with the clock.
  left+=passed;
  const steps=Math.floor(left);left-=steps;
  if(view==='light'){
    for(let todo=steps;todo>0;todo-=5){const ms=Math.min(5,todo);if(show.running)show.exact+=.1*ms;show.time=Math.floor(show.exact||0);light.step(show,ms)}
  }else for(let i=0;i<steps;i++){if(show.running)show.exact+=.1;show.time=Math.floor(show.exact||0);panel.step(show,.001)}
  const changed=view==='flat'?(drawFlat(),show.running):view==='light'?light.draw():panel.draw();
  if(show.running||changed||steps===0)wake();
}
function wake(){if(asked||document.hidden)return;asked=true;requestAnimationFrame(frame)}
function kick(){last=performance.now();wake()}

$('start').onclick=()=>{show.exact??=0;show.running=!show.running;$('start').textContent=show.running?'Stop':'Start';kick()};
$('lap').onclick=()=>{show.lap=show.time;show.laps=(show.laps+1)%100;kick()};
$('reset').onclick=()=>{Object.assign(show,{time:0,exact:0,lap:0,laps:0,running:false});$('start').textContent='Start';kick()};
const toggle=(id,act)=>$(id).onclick=()=>{const on=$(id).getAttribute('aria-pressed')!=='true';$(id).setAttribute('aria-pressed',on);act(on);kick()};
// One screen at a time: the calculated one, the app's own drawing, or the light version.
const screens={full:canvas,flat:flatCanvas,light:lightCanvas};
for(const id of ['flat','light'])$(id).onclick=()=>{
  view=view===id?'full':id;
  for(const other of ['flat','light'])$(other).setAttribute('aria-pressed',view===other);
  for(const [name,c] of Object.entries(screens))c.style.display=name===view?'block':'none';
  size();if(view==='light')light.rest(show);if(view==='full')panel.rest(show);kick();
};
toggle('slow',on=>rate=on?.1:1);
toggle('close',on=>{$('window').classList.toggle('close',on);flatCanvas.style.width=lightCanvas.style.width=on?'400%':'100%';size()});
document.addEventListener('visibilitychange',kick);

const isShare=id=>['lampShare','frameShade','grain','grainSize','aim'].includes(id);
const fill=[];
for(const id of ['angle','from','lamp','lampShare','glass','glassWidth','frame','frameShade','grain','grainSize','aim','volts','ways']){
  const input=$(id),write=()=>input.previousElementSibling.textContent=input.value+input.dataset.unit;
  const read=()=>{if(!(id in LCD_DATA.drive))input.value=isShare(id)?panel.scene[id]*100:panel.scene[id];write()};
  input.value=LCD_DATA.drive[id];read();fill.push(read);
  let due=0;
  input.oninput=()=>{write();cancelAnimationFrame(due);due=requestAnimationFrame(()=>{
    if(id in LCD_DATA.drive)panel.drive({[id]:+input.value});
    else panel.light({[id]:isShare(id)?input.value/100:+input.value});
    results();kick();
  })};
}
// The calculated scene, with or without what we soften on purpose.
for(const [id,look] of [['ours',LCD_DATA.look],['measured',{}]])$(id).onclick=()=>{
  for(const other of ['ours','measured'])$(other).setAttribute('aria-pressed',other===id);
  panel.light({...LCD_DATA.scene,...look});fill.forEach(read=>read());results();kick();
};
for(const um of LCD_DATA.thicknesses){
  const key=document.createElement('button');key.textContent=um;
  key.setAttribute('aria-pressed',um===Math.round(LCD_DATA.crystal.gap*1e6));
  key.onclick=()=>{for(const k of $('gaps').children)k.setAttribute('aria-pressed',k===key);panel.thickness(um);results();kick()};
  $('gaps').append(key);
}
function results(){
  const m=panel.measure(),works=m.contrast>1.5;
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
  const wide=Math.min(3200,Math.round(screens[view].clientWidth*(window.devicePixelRatio||1)));
  if(!wide||wide===screens[view].width)return;
  if(view==='light')(light??=Light.create(lightCanvas,Content,speckle)).layout(wide);
  else{panel.layout(wide);flatCanvas.width=canvas.width;flatCanvas.height=canvas.height}
}
size();new ResizeObserver(()=>{size();kick()}).observe($('window'));
panel.rest(show);results();kick();
document.documentElement.dataset.ready='yes';
})();
