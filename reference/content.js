'use strict';
// What the screen shows, in the glass's own 790 x 590 units. Shapes are ours. Each one
// is an electrode with a number, and is either driven or not.
const Content=(()=>{
const digit=['M9 6L16 0H70L77 6L60 22H26Z','M79 8L86 15V76L75 88L64 77V24Z','M75 92L86 104V165L79 172L64 156V103Z',
  'M9 174L26 158H60L77 174L70 180H16Z','M11 92L22 103V156L7 172L0 165V104Z','M7 8L22 24V77L11 88L0 76V15Z','M13 90L25 79H61L73 90L61 101H25Z'];
const patterns=['1111110','0110000','1101101','1111001','0110011','1011011','1011111','1110000','1111111','1111011'];
const letters={S:'0f10100e01011e',T:'1f040404040404',A:'0e11111f111111',R:'1e11111e141211',O:'0e11111111110e',P:'1e11111e101010'};
const slant=-Math.tan(Math.PI/30);
const list=[]; // {path, on(state)}
const add=(path,on)=>list.push({path,on});
const moved=(d,m)=>{const p=new Path2D();p.addPath(typeof d==='string'?new Path2D(d):d,m);return p};
const always=()=>true;

// A clock: h mm ss cc in a 752 x 180 box, fitted to a rectangle.
function clock(left,top,width,height,read){
  const unit=Math.min(width/752,height/180);
  const base=new DOMMatrix([1,0,0,1,left+(width-752*unit)/2,top+(height-180*unit)/2]).scale(unit)
    .multiply(new DOMMatrix([1,0,slant,1,20,0]));
  [[3,1],[138,1],[233,1],[370,1],[465,1],[602,.75],[674,.75]].forEach(([x,scale],place)=>{
    const m=base.multiply(new DOMMatrix([80*scale/86,0,0,scale,x,180-180*scale]));
    digit.forEach((d,part)=>add(moved(d,m),s=>patterns[digits(read(s))[place]][part]==='1'));
  });
  const marks=new Path2D();
  for(const [cx,cy] of [[110,57],[110,126],[341,57],[341,126],[574,167]]){marks.moveTo(cx+12,cy);marks.arc(cx,cy,12,0,2*Math.PI)}
  add(moved(marks,base),always);
}
const digits=cs=>[Math.floor(cs/360000)%10,Math.floor(cs/60000)%6,Math.floor(cs/6000)%10,Math.floor(cs/1000)%6,
  Math.floor(cs/100)%10,Math.floor(cs/10)%10,cs%10];

// START and STOP share one plate. Dots used by one word only have their own electrode.
function badge(left,top){
  const cells=word=>{
    const set=new Set(),start=Math.floor((29-(word.length*6-1))/2);
    [...word].forEach((letter,cell)=>{for(let y=0;y<7;y++){const bits=parseInt(letters[letter].slice(y*2,y*2+2),16);
      for(let x=0;x<5;x++)if(bits&(16>>x))set.add((start+cell*6+x)+','+y)}});
    return set;
  };
  const start=cells('START'),stop=cells('STOP'),plate=new Path2D(),onlyStart=new Path2D(),onlyStop=new Path2D();
  plate.roundRect(left,top,181,60,5);
  for(const at of new Set([...start,...stop])){
    const [x,y]=at.split(',').map(Number),box=[left+18+x*5,top+12.5+y*5,4.7,4.7];
    plate.rect(...box);
    if(!stop.has(at))onlyStart.rect(...box);
    if(!start.has(at))onlyStop.rect(...box);
  }
  add(plate,always);
  // A letter is a gap in the plate, so its dots are off while the word shows.
  add(onlyStart,s=>s.running);
  add(onlyStop,s=>!s.running);
}
function words(){ // drawn as text: {text, x, y, cut}
  return [['H',67.4],['MIN',218.2],['SEC',444.7]].map(([text,x])=>({text,x,y:345,size:35}));
}
function build(){
  badge(38,45);
  for(let i=0;i<60;i++){
    const major=i%5===0,k=505/319,p=new Path2D();
    const x=247+i*5.34*k,foot=new Path2D(),lit=s=>i<=Math.floor(s.time/100)%60;
    // Each mark has a short foot of its own, so the scale can stay whole.
    p.rect(x,47.3+(major?0:13)*k,3.4*k,(major?28.2:15.2)*k);
    foot.rect(x,47.3+29*k,3.4*k,6*k);
    add(p,lit);add(foot,s=>s.scale||lit(s));
  }
  clock(31,146,728,175,s=>s.time);
  clock(338,440,418,100,s=>s.lap);
  const tag=new Path2D();
  tag.roundRect(20,428,280,140,[0,0,12,12]);tag.roundRect(175,444,108,108,12);
  add(tag,always);list.at(-1).cut={text:'LAP',x:20,y:480,size:36,width:155};
  const lap=new DOMMatrix([1,0,0,1,175+13.375,444+16.5]).scale(75/180*(195*75/180>81.25?81.25/(195*75/180):1)).multiply(new DOMMatrix([1,0,slant,1,20,0]));
  [0,95].forEach((x,place)=>digit.forEach((d,part)=>
    add(moved(d,lap.multiply(new DOMMatrix([80/86,0,0,1,x,0]))),s=>patterns[Math.floor(s.laps/(place?1:10))%10][part]==='1')));
  const line=new Path2D('M20 412H770V556A12 12 0 0 1 758 568H328A12 12 0 0 1 316 556V412');
  add(line,always);list.at(-1).stroke=3;
  add(null,always);list.at(-1).words=words();
}
// Paints one electrode. `pen` is already scaled to glass units.
function paint(pen,item){
  const type=w=>{pen.font=`700 ${w.size}px SairaLegends, Saira, Arial, sans-serif`;pen.letterSpacing=w.size*.05+'px';pen.textBaseline='alphabetic';
    const m=pen.measureText(w.text),middle=(m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)/2;
    return [w.width?w.x+(w.width-m.width)/2:w.x,w.y+w.size/2+middle]};
  if(item.words)for(const w of item.words){const at=type(w);pen.fillText(w.text,...at)}
  else if(item.stroke){pen.lineWidth=item.stroke;pen.stroke(item.path)}
  else pen.fill(item.path,'evenodd');
  if(item.cut){pen.globalCompositeOperation='destination-out';const at=type(item.cut);pen.fillText(item.cut.text,...at);pen.globalCompositeOperation='source-over'}
}
build();
return {list,paint,width:790,height:590};
})();
