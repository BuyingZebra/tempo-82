'use strict';
// Fits the instrument to the screen. Runs before anything is drawn.
(()=>{
const stage=$('stage');
function fit(){
  const w=stage.clientWidth,h=stage.clientHeight;
  const scale=Math.min(w/988,h/1660,.565);
  stage.style.setProperty('--s',scale);
  // Use a whole CSS pixel for the page boundary, even at fractional zoom.
  stage.style.setProperty('--track',Math.round(930*scale)+'px');
}
fit();
const refit=()=>{fit();LCD.relayout()};
if(window.ResizeObserver)new ResizeObserver(refit).observe(stage);else window.addEventListener('resize',refit);
})();

'use strict';
// Rasterize the existing reflector once; both cards share the same image.
(()=>{const image=new Image();image.onload=()=>{try{
const w=790,h=590,canvas=document.createElement('canvas');canvas.width=w*2;canvas.height=h*2;
const ctx=canvas.getContext('2d');ctx.scale(2,2);ctx.fillStyle='#b9c1b2';ctx.fillRect(0,0,w,h);
const tw=287.27,th=tw*image.naturalHeight/image.naturalWidth;
for(let y=0;y<h;y+=th)for(let x=0;x<w;x+=tw)ctx.drawImage(image,x,y,tw,th);
const layers=["#000000a5 .4px,#000000a1 3.8px,#0000009d 7.1px,#0000009a 10.4px,#0000008d 12.1px,#00000071 13.8px,#00000057 15.5px,#00000042 17.1px,#0000002f 18.8px,#0000001d 20.5px,#00000011 22.2px,#00000007 23.8px,#00000003 25.5px,#0000 50px","90deg,#000000a4 .4px,#00000098 2.1px,#0000007d 3.8px,#00000060 5.4px,#00000045 7.1px,#0000002e 8.8px,#0000001d 10.4px,#00000010 12.1px,#00000007 13.8px,#00000004 17.1px,#0000 50px","0deg,#0000000a .4px,#00000006 9px,#0000 45px","270deg,#0000000a .4px,#00000006 9px,#0000 45px"];
for(const layer of layers.reverse()){let stops=layer.split(',');let angle=180;if(stops[0].endsWith('deg'))angle=parseFloat(stops.shift());const coords=angle===90?[0,0,w,0]:angle===270?[w,0,0,0]:angle===0?[0,h,0,0]:[0,0,0,h];const length=angle===90||angle===270?w:h;const g=ctx.createLinearGradient(...coords);for(const stop of stops){const [color,px]=stop.trim().split(/\s+/);g.addColorStop(parseFloat(px)/length,color)}ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}
const url=canvas.toDataURL('image/png');const style=document.createElement('style');style.textContent='.glass{background:url("'+url+'") center/100% 100% no-repeat #b9c1b2}';document.head.append(style);
}catch(error){console.warn('Reflector bake fallback',error)}};image.src='lcd-grain.png';})();
