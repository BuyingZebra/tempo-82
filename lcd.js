'use strict';
// The LCD: how digits, words and marks are drawn on the glass, as a copy of the reference LCD.
// `Fade` says how they switch. It is told what to show and knows nothing about time, laps or exercises.
const LCD=(()=>{
// The shadow on the reflector, in glass units, measured from the reference LCD: the lamp's,
// then the room's. style.css has the same two in --projection.
const shadows=[{x:2.81,y:6.69,blur:1.42,color:'rgb(0 64 101/.144)'},{x:0,y:0,blur:7.25,color:'rgb(0 64 101/.032)'}];
// How far a shadow can be seen from its shape.
const reach={left:10,up:10,right:14,down:16}, margins=22;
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
  parent?.append(node);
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
function electrode(node){
  let on;
  return {node, get on(){return on}, drive(value){
    if(on===value)return;
    on=value;
    node.setAttribute('class',value?'lit':'unlit');
  }};
}
// A printed word is one shape. It clears, then the next word comes on.
function legendWord(node){
  let word,timer;
  node.classList.add('word');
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
const offMs=80;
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
function digitCell(group,x,width,height){
    const g=svg('g',group);
    const segments=parts.map(d=>electrode(svg('path',g,{d})));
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
// Parts that switch often: the clocks and the second marks. Pictures with their shadows are
// made once for their place on the glass and then reused. A tick copies only what changed.
// Groups are the digits, each of seven cells. A cell's darkness goes from 0 to 1.
const segmentShapes=parts.map(d=>new Path2D(d));
const segmentBoxes=[[6,0,71,22],[64,8,22,80],[64,92,22,80],[9,158,68,22],[0,92,22,80],[0,8,22,80],[13,79,60,22]];
const slant=Math.tan(-Math.PI/30);
const least=.002; // a smaller change of darkness cannot be seen
function surface(element,className){
  const canvas=document.createElement('canvas');
  canvas.className=className;
  canvas.setAttribute('aria-hidden','true');
  element.after(canvas);
  const pen=canvas.getContext('2d');
  // form: wide, tall, extra and shift in its own units, slant, groups [[{box,draw}]], marks (always lit).
  let form=null, groups=[], box=null, values=[], names=[];
  let fading=null, frame=0, rasterKey=null;

  // Draws shapes on a spare sheet, then lays that down with the lamp's and the room's shadow.
  function picture(area,shapes){
    const sheet=document.createElement('canvas'),result=document.createElement('canvas');
    sheet.width=result.width=area.w;sheet.height=result.height=area.h;
    const ink=sheet.getContext('2d');
    ink.fillStyle=box.color;
    for(const [draw,dark] of shapes){
      // Glass coordinates, slanted, in whole screen pixels from this area.
      ink.setTransform(box.unit,0,box.unit*form.slant,box.unit,box.x-area.x+form.shift*box.unit,box.y-area.y);
      ink.globalAlpha=dark;
      draw(ink);
    }
    const out=result.getContext('2d');
    if(box.shadow)for(const {x,y,blur,color} of shadows){
      // The sheet itself lies outside the picture, so only its shadow lands here.
      out.shadowColor=color;
      out.shadowOffsetX=x*box.pixel+2*area.w;out.shadowOffsetY=y*box.pixel;out.shadowBlur=2*blur*box.pixel;
      out.drawImage(sheet,-2*area.w,0);
    }
    out.shadowColor='transparent';
    out.drawImage(sheet,0,0);
    return result;
  }
  function areaOf([left,top,width,height]){
    const pad=side=>reach[side]*box.pixel, edge=y=>form.shift+y*form.slant;
    const x=Math.max(0,Math.floor(box.x+(left+edge(top+height))*box.unit-pad('left'))), y=Math.max(0,Math.floor(box.y+top*box.unit-pad('up')));
    return {x,y,w:Math.min(canvas.width,Math.ceil(box.x+(left+width+edge(top))*box.unit+pad('right')))-x,
      h:Math.min(canvas.height,Math.ceil(box.y+(top+height)*box.unit+pad('down')))-y};
  }
  const join=(a,b)=>{const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);return {x,y,w:Math.max(a.x+a.w,b.x+b.w)-x,h:Math.max(a.y+a.h,b.y+b.h)-y}};
  function layout(){
    if(!form)return;
    // Lifting the canvas out and back makes the browser reconsider its layer.
    canvas.style.display='none';void element.clientWidth;canvas.style.display='';
    const rect=element.getBoundingClientRect(),parent=canvas.offsetParent?.getBoundingClientRect();
    if(!rect.width||!parent)return;
    const css=getComputedStyle(element),dpr=window.devicePixelRatio||1;
    const local=element.clientWidth||parseFloat(css.width);
    const pixel=rect.width/local*dpr;
    const {wide,tall,extra}=form;
    const unit=Math.min(rect.width/wide,rect.height/tall)*dpr;
    // Line the picture up with whole screen pixels to keep its edges exact.
    const margin=Math.ceil(margins*pixel);
    const left=Math.floor(rect.left*dpr)-margin,top=Math.floor(rect.top*dpr)-margin;
    const nextBox={unit,pixel,color:css.color,shadow:css.getPropertyValue('--projection').trim()!=='none',
      x:rect.left*dpr+(rect.width*dpr-wide*unit)/2+extra*unit-left,
      y:rect.top*dpr+(rect.height*dpr-tall*unit)/2-top};
    const width=Math.ceil(rect.right*dpr)+margin-left;
    const height=Math.ceil(rect.bottom*dpr)+margin-top;
    const key=JSON.stringify([width,height,nextBox]);
    const reuse=box!==null&&rasterKey===key;
    if(!reuse){canvas.width=width;canvas.height=height;}
    box=nextBox;
    rasterKey=key;
    // Placed by transform alone, since browsers round left, top and size.
    canvas.style.width=canvas.width+'px';
    canvas.style.height=canvas.height+'px';
    canvas.style.transform=`matrix(${1/pixel},0,0,${1/pixel},${(left-parent.left*dpr)/pixel},${(top-parent.top*dpr)/pixel})`;
    // Preserve the existing layer reset, but keep the raster and its cached pictures
    // when the exact physical geometry and appearance have not changed.
    if(reuse){paint();return;}
    groups=form.groups.map(parts=>{
      const cells=parts.map(part=>({area:areaOf(part.box),draw:part.draw,shown:-1}));
      return {cells,area:cells.map(cell=>cell.area).reduce(join),pictures:new Map()};
    });
    box.marks=form.marks&&picture({x:0,y:0,w:canvas.width,h:canvas.height},[[form.marks,1]]);
    paint();
  }
  // A finished digit is one picture, and so is a digit that `names` says will come again.
  function paint(){
    if(!box||!values.length)return;
    let changed=null,n=0;
    const add=area=>{changed=changed?join(changed,area):area};
    groups.forEach((group,g)=>{
      for(const cell of group.cells){
        const dark=values[n++];
        if(dark===cell.shown||Math.abs(dark-cell.shown)<least&&dark!==0&&dark!==1)continue;
        cell.shown=dark;
        add(cell.area);
      }
      const whole=names[g]||(group.cells.every(cell=>cell.shown===0||cell.shown===1)&&group.cells.map(cell=>cell.shown).join(''));
      // One picture and seven overlap a little differently, so change over all at once.
      if(!whole!==!group.whole)add(group.area);
      group.whole=whole;
    });
    if(!changed)return;
    const {x,y,w,h}=changed,apart=a=>a.x>=x+w||a.x+a.w<=x||a.y>=y+h||a.y+a.h<=y;
    // Neighbours and their shadows share the space, so repaint whatever meets it.
    pen.save();
    pen.beginPath();pen.rect(x,y,w,h);pen.clip();
    pen.clearRect(x,y,w,h);
    if(box.marks)pen.drawImage(box.marks,x,y,w,h,x,y,w,h);
    for(const {cells,area,pictures,whole} of groups){
      if(apart(area))continue;
      if(whole){
        if(!pictures.has(whole))pictures.set(whole,picture(area,cells.map(cell=>[cell.draw,cell.shown])));
        pen.drawImage(pictures.get(whole),area.x,area.y);
      }else for(const cell of cells){
        if(!cell.shown||apart(cell.area))continue;
        pen.globalAlpha=cell.shown;
        pen.drawImage(cell.picture??=picture(cell.area,[[cell.draw,1]]),cell.area.x,cell.area.y);
        pen.globalAlpha=1;
      }
    }
    pen.restore();
  }
  // Fades run by themselves until the last one has finished, then nothing runs.
  function fade(){
    frame=0;
    const passed=performance.now()-fading.began;
    let busy=false;
    values=fading.wanted.map((on,i)=>{
      const ms=fading.from[i]+passed;
      busy||=ms<Fade.length;
      return Fade.after(ms,on);
    });
    paint();
    if(busy)frame=requestAnimationFrame(fade);
  }
  return {
    layout,
    get values(){return values},
    use(next){form=next;box=null;values=[];names=[]},
    // Exactly this darkness, now.
    set(next,known=[]){
      cancelAnimationFrame(frame);frame=0;
      values=next;names=known;
      if(box)paint();else layout();
    },
    // From what the glass shows to these parts lit, in the crystal's own time. `ages` tells
    // how many ms ago a part was switched, if that was before now.
    settle(wanted,ages=[]){
      if(stillLCD.matches||values.length!==wanted.length)return this.set(wanted.map(Number));
      cancelAnimationFrame(frame);
      names=[];
      fading={wanted,began:performance.now(),from:wanted.map((on,i)=>values[i]===+on&&!ages[i]?Fade.length:Math.max(ages[i]||0,Fade.reached(values[i],on)))};
      fade();
    }
  };
}
// A clock. While it counts, how dark each segment is follows from the reading alone, so
// nothing is lost when a picture comes late.
function timeDisplay(element,units){
  const glass=surface(element,'digits');
  let hourCount=0, previous=-1, way=0, read=0;
  let from=null; // where the counting began: its reading, digits, and the glass if it was not at rest

  // The slots of the 752 x 180 master. Hundredths are smaller copies on the
  // same baseline. Extra hour digits widen the master to the left.
  function arrange(){
    const extra=(hourCount-1)*95;
    const places=Array.from({length:hourCount},(_,i)=>({x:3+i*95-extra,scale:1}));
    [138,233,370,465,602,674].forEach((x,i)=>places.push({x,scale:i<4?1:.75}));
    glass.use({wide:752+extra,tall:180,extra,shift:20,slant,
      groups:places.map(({x,scale})=>segmentShapes.map((shape,i)=>({
        box:segmentBoxes[i].map((v,k)=>k%2?(k===1?180-180*scale:0)+v*scale:(k?0:x)+v*80/86*scale),
        draw(ink){ink.translate(x,180-180*scale);ink.scale(80*scale/86,scale);ink.fill(shape)}
      }))),
      marks(ink){
        for(const [cx,cy] of [[110,57],[110,126],[341,57],[341,126],[574,167]]){
          ink.beginPath();ink.arc(cx,cy,12,0,2*Math.PI);ink.fill();
        }
      }});
    if(!units)return;
    // Center each legend on its digits, allowing for the display slant.
    const mid=20-90*Math.tan(Math.PI/30);
    const centers=[43-extra/2,225.5,457.5];
    units.forEach((unit,i)=>{
      unit.style.left=((mid+centers[i]+extra)/(752+extra)*100)+'%';
    });
  }
  const digits=cs=>[...String(Math.floor(cs/360000)).padStart(hourCount,'0').slice(-hourCount)].map(Number)
    .concat(Math.floor(cs/60000)%6,Math.floor(cs/6000)%10,Math.floor(cs/1000)%6,Math.floor(cs/100)%10,Math.floor(cs/10)%10,cs%10);
  // How long each digit stays, in hundredths.
  let stayCache=[], stayHours=-1;
  const stays=()=>{
    if(stayHours!==hourCount){
      stayHours=hourCount;
      stayCache=[...Array.from({length:hourCount},(_,i)=>360000*10**(hourCount-1-i)),60000,6000,1000,100,10,1];
    }
    return stayCache;
  };
  const lit=(n,k)=>patterns[n][k]==='1';
  const segments=(list,make)=>list.flatMap((n,place)=>Array.from({length:7},(_,k)=>make(n,k,place)));
  const still=cs=>segments(digits(cs),(n,k)=>lit(n,k));

  // Hundredths since a digit last changed. It may have been there from the beginning.
  const age=(cs,stay)=>way>0?cs%stay:stay-1-cs%stay;
  // A prior digit can be extracted directly, without allocating a complete clock reading.
  const before=(cs,ago,place)=>{
    const prior=Math.max(0,cs-way*(ago+1));
    const radix=place===hourCount||place===hourCount+2?6:10;
    return Math.floor(prior/stays()[place])%radix;
  };
  // For each segment, how many ms ago it was switched, or 0 if that is long over.
  function switched(cs){
    const stay=stays(),since=way*(cs-from.cs);
    return segments(digits(cs),(n,k,place)=>{
      const ago=age(cs,stay[place]);
      return ago<30&&ago<since&&lit(n,k)!==lit(before(cs,ago,place),k)?ago*10+5:0;
    });
  }
  function counting(cs){
    const since=way*(cs-from.cs),now=digits(cs),stay=stays(),tenth=now.length-2;
    // Between changes of the seconds, only the last two digits move.
    const quiet=age(cs,100)>=30&&since>130&&Math.floor(cs/100)===second;
    const values=segments(quiet?now.slice(tenth):now,(n,k,at)=>{
      const place=quiet?at+tenth:at;
      if(place>tenth)return !since?+lit(n,k):since<=40&&!from.glass?Fade.start(way,from.digits[place],since,k):Fade.hundredth(way,n,k);
      const ago=age(cs,stay[place]);
      if(ago>=since)return +lit(n,k);
      if(place===tenth&&since-ago>10)return Fade.tenth(way,cs,k);
      const on=lit(n,k);
      return ago<30&&on!==lit(before(cs,ago,place),k)?Fade.after(ago*10+5,on):+on;
    });
    // What was on the glass before gives way as any change does.
    if(from.glass&&since<30)return values.map((v,i)=>{
      const was=from.glass[i],ms=since*10+5;
      return v+(was-v)*(was>v?Fade.after(ms,false):1-Fade.after(ms,true));
    });
    if(since>40){
      names=Array(tenth+2);
      names[tenth+1]=way+' '+now[tenth+1];
      if(since>130)names[tenth]=way+' '+cs%100;
    }
    if(quiet)return glass.values.slice(0,tenth*7).concat(values);
    second=age(cs,100)>=30&&since>130?Math.floor(cs/100):-1;
    return values;
  }
  let names=[], second=-1; // the second whose digits have settled
  // `direction`: 1 while it counts up, -1 while it counts down, 0 while it stands still.
  const face={node:element,layout:glass.layout,write(cs,direction=0){
    if(stillLCD.matches)direction=0;
    if(cs===previous&&direction===way)return;
    const now=performance.now(),count=String(Math.floor(cs/360000)).length;
    // Follows on from the last reading, however long ago that was.
    const follows=way!==0&&Math.abs(way*(cs-previous)-(now-read)/10)<10;
    names=[];
    if(count!==hourCount){
      hourCount=count;second=-1;
      arrange();
      if(from)from={cs:from.cs,digits:digits(from.cs)};
    }
    if(direction){
      if(!follows||direction!==way){
        const start=direction!==way&&cs!==previous&&Math.abs(cs-previous)<10?previous:cs;
        const rests=glass.values.length&&still(start).every((on,i)=>+on===glass.values[i]);
        from={cs:start,digits:digits(start),glass:rests||!glass.values.length?null:glass.values};
        way=direction;second=-1;
      }
      glass.set(counting(cs),names);
    }else{
      // Stopped: go on from the picture of this very moment.
      let ages;
      if(follows&&glass.values.length){glass.set(counting(cs),names);ages=switched(cs)}
      way=0;from=null;
      glass.settle(still(cs),ages);
    }
    previous=cs;read=now;
  }};
  clocks.push(face);
  return face;
}

function secondScale(node){
  const glass=surface(node,'digits marks');
  glass.use({wide:319,tall:35,extra:0,shift:0,slant:0,groups:Array.from({length:60},(_,i)=>{
    // Each group begins with one long mark followed by four short marks.
    const major=i%5===0,at=[i*5.34,major?0:13,3.4,major?35:22];
    return [{box:at,draw(ink){ink.fillRect(...at)}}];
  })});
  let previous=-1;
  const scale={node,layout:glass.layout,write(second){
    if(second===previous)return;
    glass.settle(Array.from({length:60},(_,i)=>i<=second));
    previous=second;
  }};
  clocks.push(scale);
  return scale;
}
// A dark plate with a word cut out of it. The reflector and the plate's own shadow show
// through, as they do on the glass. The corner plate also has a window.
const corner={width:280,height:140,size:36,x:77.5,y:82.5,spacing:1.8,
  path:'M0 0H280V128A12 12 0 0 1 268 140H12A12 12 0 0 1 0 128ZM167 16H251A12 12 0 0 1 263 28V112A12 12 0 0 1 251 124H167A12 12 0 0 1 155 112V28A12 12 0 0 1 167 16Z'};
const small={width:156,height:48,size:29,x:78,y:34.1,spacing:1.5,
  path:'M5 0H151A5 5 0 0 1 156 5V43A5 5 0 0 1 151 48H5A5 5 0 0 1 0 43V5A5 5 0 0 1 5 0Z'};
let plates=0;
function wordPlate(node,{width,height,path,size,x,y,spacing}){
  const id='cut'+plates++,sheet=svg('svg'),mask=svg('mask',sheet,{id});
  sheet.setAttribute('class','plate');sheet.setAttribute('aria-hidden','true');
  sheet.setAttribute('viewBox','0 0 '+width+' '+height);
  svg('rect',mask,{width,height,fill:'#fff'});
  const word=svg('text',mask,{x,y,'font-size':size,'letter-spacing':spacing,'text-anchor':'middle'});
  svg('path',sheet,{d:path,'fill-rule':'evenodd',mask:`url(#${id})`});
  node.prepend(sheet);
  return {write(text){word.textContent=text}};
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
  corner:node=>wordPlate(node,corner),  // a word cut out of a dark plate
  tab:node=>wordPlate(node,small),
  scale:secondScale,        // 60 marks
  part:electrode,           // any single shape, on or off
  canDraw:letter=>!!glyphs[letter],
  relayout(){clocks.forEach(clock=>clock.layout())}
};
})();
