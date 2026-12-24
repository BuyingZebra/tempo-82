'use strict';
// The LCD: how digits, words and marks are drawn on the glass. It is told what to
// show and knows nothing about time, laps or exercises.
const LCD=(()=>{
// Each cell keeps all seven electrodes in place, including the inactive ones.
const parts = [
  'M9 6L16 0H70L77 6L60 22H26Z',
  'M79 8L86 15V76L75 88L64 77V24Z',
  'M75 92L86 104V165L79 172L64 156V103Z',
  'M9 174L26 158H60L77 174L70 180H16Z',
  'M11 92L22 103V156L7 172L0 165V104Z',
  'M7 8L22 24V77L11 88L0 76V15Z',
  'M13 90L25 79H61L73 90L61 101H25Z'
];
const patterns=['1111110','0110000','1101101','1111001','0110011','1011011','1011111','1110000','1111111','1111011'];
function svg(tag,parent,attributes={}){
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [name,value] of Object.entries(attributes))node.setAttribute(name,value);
  parent.append(node);
  return node;
}
// Fixed LCD annunciators. Render the same dot matrix on every operating system.
const glyphs={
  '.':'00000000000606',
  J:'0702020212120c',K:'11121418141211',M:'111b1515111111',Q:'0e11111115120d',
  V:'11111111110a04',W:'1111111515150a',X:'11110a040a1111',Z:'1f01020408101f',
  '/':'01010204081010','-':'0000001f000000','&':'0c12140815120d',
  A:'0e11111f111111',B:'1e11111e11111e',C:'0f10101010100f',D:'1e11111111111e',
  E:'1f10101e10101f',F:'1f10101e101010',G:'0f10101311110f',H:'1111111f111111',
  I:'0e04040404040e',L:'1010101010101f',N:'11191915131311',O:'0e11111111110e',
  P:'1e11111e101010',R:'1e11111e141211',S:'0f10100e01011e',T:'1f040404040404',
  U:'1111111111110e',Y:'11110a04040404',
  0:'0e11131519110e',1:'040c040404040e',2:'0e11010204081f',3:'1e01010e01011e',
  4:'02060a121f0202',5:'1f10101e01011e',6:'0e10101e11110e',7:'1f010204080808',
  8:'0e11110e11110e',9:'0e11110f01010e'
};
// Every part of the LCD has a stable identity. A label owns its character
// cells, each cell owns 35 dots. Only changes in drive state reach the DOM.
function electrode(node,instant=false){
  let on;
  if(!instant)node.classList.add('part');
  return {node, get on(){return on}, drive(value){
    if(on===value)return;
    on=value;
    node.classList.toggle('out',!value);
    node.style.opacity=value?'1':'var(--off)';
  }};
}
// A printed word is one shape. It clears, then the next word comes on.
function legendWord(node){
  let word,timer;
  node.classList.add('part','word');
  return text=>{
    if(text===word)return;
    const first=word===undefined;
    word=text;
    clearTimeout(timer);
    const show=()=>{node.textContent=word;node.classList.remove('out')};
    if(first||stillLCD.matches)return show();
    node.classList.add('out');
    timer=setTimeout(show,offMs);
  };
}
// One continuous grid. The unlit grid stays fixed beneath both lines.
const dotPath=(x,y)=>'M'+x+' '+y+'h.94v.94h-.94z';
const stillLCD=matchMedia('(prefers-reduced-motion: reduce)');
function matrixLabel(node,capacity){
  const columns=capacity*6-1,rows=19;
  const plate=svg('svg',node,{viewBox:'0 0 '+columns+' '+rows,'aria-hidden':'true'});
  svg('path',plate,{class:'ghost',d:Array.from({length:columns*rows},
    (_,i)=>dotPath(i%columns,Math.floor(i/columns))).join('')});
  const pixels=svg('path',plate);
  let previous;
  return {write(lines){
    const key=lines.join('\n');
    if(previous===key)return;
    const next=new Set();
    lines.forEach((line,index)=>{
      const left=(capacity-line.length)*3;
      const top=lines.length===1?6:1+index*10;
      [...line].forEach((letter,cell)=>{
        const mask=glyphs[letter];
        if(!mask)return;
        for(let y=0;y<7;y++){
          const bits=parseInt(mask.slice(y*2,y*2+2),16);
          for(let x=0;x<5;x++)if(bits&(16>>x))next.add((top+y)*columns+left+cell*6+x);
        }
      });
    });
    pixels.setAttribute('d',[...next].map(i=>dotPath(i%columns,Math.floor(i/columns))).join(''));
    previous=key;
  }};
}

// A solid container is one shape per word, with the letters cut out of it.
// Changing the word switches the shape off, then the next word's shape on.
const offMs=64;
function solidBadge(node,minChars=5,options={}){
  const {width:fixedWidth,height=60,radius=5,left=18,textHeight=badgeTextHeight,blink=true}=options;
  node.replaceChildren();
  const plate=svg('svg',node,{height,'aria-hidden':'true'});
  const blank=svg('rect',plate,{class:'blank',height,rx:radius});
  const shape=svg('path',plate,{class:'shape','fill-rule':'evenodd'});
  const dot=textHeight/7, pixel=dot*.94;
  let word,drawn,timer;
  function draw(){
    const cells=Math.max(minChars,word.length)*6-1,width=fixedWidth??(cells*dot+2*left);
    const start=Math.floor((cells-(word.length*6-1))/2);
    const r=radius,w=width,h=height;
    let d=`M${r} 0H${w-r}a${r} ${r} 0 0 1 ${r} ${r}V${h-r}a${r} ${r} 0 0 1 -${r} ${r}H${r}a${r} ${r} 0 0 1 -${r} -${r}V${r}a${r} ${r} 0 0 1 ${r} -${r}z`;
    [...word].forEach((letter,cell)=>{
      const mask=glyphs[letter]||'';
      for(let y=0;y<mask.length/2;y++){
        const bits=parseInt(mask.slice(y*2,y*2+2),16);
        for(let x=0;x<5;x++)if(bits&(16>>x))
          d+=`M${left+(start+cell*6+x)*dot} ${(height-textHeight)/2+y*dot}h${pixel}v${pixel}h-${pixel}z`;
      }
    });
    plate.setAttribute('viewBox','0 0 '+width+' '+height);
    plate.setAttribute('width',width);
    blank.setAttribute('width',width);
    shape.setAttribute('d',d);
    drawn=word;
  }
  function update(){
    const on=!timer;
    if(on&&drawn!==word)draw();
    node.classList.toggle('off',!on);
  }
  return {node,write(next,spoken=next){
    if(next===word)return;
    const first=word===undefined;
    word=next;
    clearTimeout(timer);
    timer=first||!blink||stillLCD.matches?0:setTimeout(()=>{timer=0;update()},offMs);
    update();
    node.setAttribute('aria-label',spoken);
  }};
}

const badgeTextHeight=35;
function splitBadge(node,counter){
  const group=svg('g',counter,{transform:'translate(20 0) skewX(-6)'});
  const cells=[];
  let previous,animation;
  function blink(){
    animation?.cancel();
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    animation=counter.animate([{opacity:1,easing:'step-end'},{offset:.5,opacity:0,easing:'step-end'},{opacity:1}],
      {duration:500,iterations:3});
  }
  return {node,counter,blink,write(number){
    if(previous===number)return;
    // Keep the lap window fixed even when the count passes 99.
    if(number.length!==previous?.length){
      counter.setAttribute('viewBox','0 0 '+(95*number.length+5)+' 180');
      while(cells.length<number.length)cells.push(digitCell(group,95*cells.length,80,180));
      cells.forEach((cell,i)=>cell.group.style.display=i<number.length?'':'none');
    }
    for(let i=0;i<number.length;i++)cells[i].show(number[i]);
    node.setAttribute('aria-label','LAP '+number);
    previous=number;
  }};
}
function digitCell(group,x,width,height,instant){
    const g=svg('g',group);
    const segments=parts.map(d=>electrode(svg('path',g,{d}),instant));
    let last;
    const place=(x,w)=>g.setAttribute('transform','translate('+x+' '+(180-height)+') scale('+w/86+' '+height/180+')');
    place(x,width);
    return {place,group:g,segments,show(n){
      if(n===last)return;
      last=n;
      const pattern=patterns[n]||'0000000';
      segments.forEach((segment,i)=>segment.drive(pattern[i]==='1'));
    }};
  }
// A clock face. Every digit, with its unlit segments and soft shadow, is drawn
// once for its place on the glass and then reused. A tick copies only the
// digits that changed, so nothing else on the page is drawn again.
const segmentShapes=parts.map(d=>new Path2D(d));
function timeDisplay(element,units){
  const canvas=document.createElement('canvas');
  canvas.className='digits';
  canvas.setAttribute('aria-hidden','true');
  element.after(canvas);
  const pen=canvas.getContext('2d');
  const slant=Math.tan(-Math.PI/30);
  let hourCount=0, previous=-1, shown=[], places=[], box=null;

  // The slots of the 752 x 180 master. Hundredths are smaller copies on the
  // same baseline. Extra hour digits widen the master to the left.
  function arrange(){
    const extra=(hourCount-1)*95;
    places=Array.from({length:hourCount},(_,i)=>({x:3+i*95-extra,scale:1}));
    [138,233,370,465,602,674].forEach((x,i)=>places.push({x,scale:i<4?1:.75}));
    if(!units)return;
    // Center each legend on its digits, allowing for the display slant.
    const mid=20-90*Math.tan(Math.PI/30);
    const centers=[43-extra/2,225.5,457.5];
    units.forEach((unit,i)=>{
      unit.style.left=((mid+centers[i]+extra)/(752+extra)*100)+'%';
    });
  }
  // Draws shapes on a spare sheet, then lays that down once with its shadow.
  function picture(area,draw){
    const sheet=document.createElement('canvas'),result=document.createElement('canvas');
    sheet.width=result.width=area.w;sheet.height=result.height=area.h;
    const ink=sheet.getContext('2d');
    ink.fillStyle=box.color;
    // Glass coordinates, slanted, in whole screen pixels from this area.
    ink.setTransform(box.unit,0,box.unit*slant,box.unit,box.x-area.x+20*box.unit,box.y-area.y);
    draw(ink);
    const out=result.getContext('2d');
    if(box.shadow){
      out.shadowColor='#17211535';
      out.shadowOffsetX=1.5*box.pixel;out.shadowOffsetY=2.6*box.pixel;out.shadowBlur=2*box.pixel;
    }
    out.drawImage(sheet,0,0);
    return result;
  }
  function areaOf(left,top,width,height){
    const pad=6*box.pixel, edge=y=>20+y*slant;
    const x=Math.floor(box.x+(left+edge(top+height))*box.unit-pad), y=Math.floor(box.y+top*box.unit-pad);
    return {x,y,w:Math.ceil(box.x+(left+width+edge(top))*box.unit+pad)-x,h:Math.ceil(box.y+(top+height)*box.unit+pad)-y};
  }
  function digit(place,n){
    return place.pictures[n]??=picture(place.area,ink=>{
      ink.translate(place.x,180-180*place.scale);
      ink.scale(80*place.scale/86,place.scale);
      segmentShapes.forEach((shape,i)=>{
        ink.globalAlpha=patterns[n][i]==='1'?1:box.off;
        ink.fill(shape);
      });
    });
  }
  function layout(){
    if(!hourCount)return;
    // Lifting the canvas out and back makes the browser reconsider its layer.
    canvas.style.display='none';void element.clientWidth;canvas.style.display='';
    const rect=element.getBoundingClientRect(),parent=canvas.offsetParent?.getBoundingClientRect();
    if(!rect.width||!parent)return;
    const css=getComputedStyle(element),dpr=window.devicePixelRatio||1;
    const local=element.clientWidth||parseFloat(css.width);
    const pixel=rect.width/local*dpr;
    const extra=(hourCount-1)*95,wide=752+extra;
    const unit=Math.min(rect.width/wide,rect.height/180)*dpr;
    // Line the picture up with whole screen pixels to keep its edges exact.
    const margin=Math.ceil(8*pixel);
    const left=Math.floor(rect.left*dpr)-margin,top=Math.floor(rect.top*dpr)-margin;
    box={unit,pixel,color:css.color,off:parseFloat(css.getPropertyValue('--off')),
      shadow:css.getPropertyValue('--projection').trim()!=='none',
      x:rect.left*dpr+(rect.width*dpr-wide*unit)/2+extra*unit-left,
      y:rect.top*dpr+(rect.height*dpr-180*unit)/2-top};
    canvas.width=Math.ceil(rect.right*dpr)+margin-left;
    canvas.height=Math.ceil(rect.bottom*dpr)+margin-top;
    // Placed by transform alone, since browsers round left, top and size.
    canvas.style.width=canvas.width+'px';
    canvas.style.height=canvas.height+'px';
    canvas.style.transform=`matrix(${1/pixel},0,0,${1/pixel},${(left-parent.left*dpr)/pixel},${(top-parent.top*dpr)/pixel})`;
    for(const place of places){
      place.area=areaOf(place.x,180-180*place.scale,80*place.scale,180*place.scale);
      place.pictures=[];
    }
    const all={x:0,y:0,w:canvas.width,h:canvas.height};
    box.marks=picture(all,ink=>{
      for(const [cx,cy] of [[110,57],[110,126],[341,57],[341,126],[574,167]]){
        ink.beginPath();ink.arc(cx,cy,12,0,2*Math.PI);ink.fill();
      }
    });
    shown=[];
    if(previous>=0)draw(previous);
  }
  function draw(cs){
    const digits=[...String(Math.floor(cs/360000))].map(Number);
    digits.push(Math.floor(cs/60000)%6,Math.floor(cs/6000)%10,Math.floor(cs/1000)%6,
      Math.floor(cs/100)%10,Math.floor(cs/10)%10,cs%10);
    let x1=Infinity,x2=0;
    digits.forEach((n,i)=>{
      if(n===shown[i])return;
      const {area}=places[i];
      x1=Math.min(x1,area.x);x2=Math.max(x2,area.x+area.w);
    });
    if(x2<=x1)return;
    x1=Math.max(0,x1);x2=Math.min(canvas.width,x2);
    // Slanted neighbours share columns, so repaint whatever meets the strip.
    pen.save();
    pen.beginPath();pen.rect(x1,0,x2-x1,canvas.height);pen.clip();
    pen.clearRect(x1,0,x2-x1,canvas.height);
    digits.forEach((n,i)=>{
      const place=places[i],{area}=place;
      if(area.x<x2&&area.x+area.w>x1)pen.drawImage(digit(place,n),area.x,area.y);
    });
    pen.drawImage(box.marks,x1,0,x2-x1,canvas.height,x1,0,x2-x1,canvas.height);
    pen.restore();
    shown=digits;
  }
  const face={node:element,layout,write(cs){
    if(cs===previous)return;
    previous=cs;
    const count=String(Math.floor(cs/360000)).length;
    if(count!==hourCount){
      hourCount=count;
      arrange();
      layout();
    }else if(box)draw(cs);
    else layout();
  }};
  clocks.push(face);
  return face;
}

function secondScale(node){
  const ticks=Array.from({length:60},(_,i)=>{
    // Each group begins with one long mark followed by four short marks.
    const major=i%5===0;
    return electrode(svg('rect',node,{
      x:i*5.34,y:major?0:13,width:3.4,height:major?35:22
    }));
  });
  let previous=-1;
  return {node,ticks,write(second){
    if(second===previous)return;
    ticks.forEach((tick,i)=>tick.drive(i<=second));
    previous=second;
  }};
}
// Same 80 x 180 master and 95-unit pitch as the lap clock. Reserve a
// hundreds cell even for light weights. Wider saved values scale as a group.
function targetDisplay(node,capacity){
  const face=svg('svg',node,{'aria-hidden':'true'});
  const row=svg('g',face,{transform:'translate(19 0) skewX(-6)'});
  const cells=[];
  const point=svg('circle',row,{cy:167,r:12});
  const special=svg('text',face,{x:150,y:118,'text-anchor':'middle','font-size':78});
  const legend=document.createElement('div');
  node.append(legend);
  const word=legendWord(legend);
  return (value,unit)=>{
    const custom=value==='MAX';
    row.style.display=custom?'none':'';
    special.textContent=custom?value:'';
    const [whole,fraction='']=value.split('.');
    const digits=whole.padStart(capacity,' ')+fraction;
    const width=custom?300:95*digits.length+4+(fraction?42:0);
    face.setAttribute('viewBox','0 0 '+width+' 180');
    face.setAttribute('width',Math.min(224,width*113/180));
    point.style.display=fraction?'':'none';
    const boundary=digits.length-fraction.length;
    point.setAttribute('cx',boundary*95+13);
    while(cells.length<digits.length)cells.push(digitCell(row,0,80,180));
    cells.forEach((cell,i)=>{
      cell.group.style.display=i<digits.length?'':'none';
      if(i>=digits.length)return;
      cell.place(i*95+(i>=boundary?42:0),80);
      cell.show(digits[i]);
    });
    word(unit);
    legend.classList.toggle('ghost',!value);
    node.setAttribute('aria-label',value?value+' '+unit:(node.id==='weightTarget'?'No weight':''));
    node.setAttribute('role','img');
  };
}
// Clock pictures are made for the exact pixel size on screen.
const clocks=[];
return {
  clock:timeDisplay,        // h:mm:ss.cc
  target:targetDisplay,     // a number with its unit
  label:matrixLabel,        // two lines of dots
  badge:solidBadge,         // a word cut out of a solid shape
  lapWindow:splitBadge,
  scale:secondScale,        // 60 marks
  part:electrode,           // any single shape, on or off
  canDraw:letter=>!!glyphs[letter],
  relayout(){clocks.forEach(clock=>clock.layout())}
};
})();
