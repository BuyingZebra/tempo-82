'use strict';
// The light version: the look of the reference from ready-made pictures. It knows only
// the numbers in baked.js. A dark part multiplies the light twice, by its ink and by its
// shadow, so each part has one picture that is multiplied onto the background.
const Light=(()=>{
// How a segment fades. Two numbers per segment, moved on once per millisecond.
const Fade=(()=>{
  const {size:n,low,high,scales,tables}=LCD_BAKED.fade,raw=Uint8Array.from(atob(tables),c=>c.charCodeAt(0)),view=new DataView(raw.buffer);
  const table=scales.map((scale,t)=>Float32Array.from({length:n*n},(_,i)=>view.getInt16((t*n*n+i)*2,true)/32767*scale));
  const spot=(v,k)=>Math.max(0,Math.min(n-1.0001,(v-low[k])/(high[k]-low[k])*(n-1)));
  const rest=2*Math.PI/180;
  return {
    create:()=>({middle:rest,quarter:rest,on:false,moving:false,since:0,dark:0,colour:[0,0,0]}),
    step(s,on,ms){
      if(on!==s.on){s.on=on;s.moving=true;s.since=0}
      if(!s.moving)return false;
      const A=table[on?2:0],B=table[on?3:1],[r,g,b0]=s.colour;
      for(let k=0;k<=ms;k++){
        const u=spot(s.middle,0),v=spot(s.quarter-.72*s.middle,1),i=u|0,j=v|0,f=u-i,h=v-j,at=i*n+j;
        const a=(1-f)*(1-h),b=(1-f)*h,c=f*(1-h),d=f*h,read=t=>a*t[at]+b*t[at+1]+c*t[at+n]+d*t[at+n+1];
        if(k===ms){for(let c=0;c<3;c++)s.colour[c]=Math.max(0,Math.min(1,read(table[4+c])));s.dark=Math.max(...s.colour);break}
        const x=read(A),y=read(B);s.middle+=x;s.quarter+=y;
      }
      // A segment that looks clear still remembers its last pulse, so give it time.
      if((s.since+=ms)>=800){s.moving=false;s.dark=on?1:0;s.colour.fill(s.dark);if(!on)s.middle=s.quarter=rest}
      return !s.moving||Math.abs(s.colour[0]-r)+Math.abs(s.colour[1]-g)+Math.abs(s.colour[2]-b0)>.002;
    }
  };
})();
const shown=v=>v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055;
const css=(c,a=1)=>`rgb(${c.map(v=>(Math.max(0,Math.min(1,v))*255).toFixed(1)).join(' ')} / ${a})`;
const sheetOf=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};

function create(canvas,content,speckle){
  const pen=canvas.getContext('2d',{alpha:false}),B=LCD_BAKED;
  const parts=content.list.map(item=>({item,fade:Fade.create()}));
  let k=1,base,ready=false;

  // Paper, grain and the frame's shadow. They never move.
  // `speckle` is the ready-made grain: 0 to 255 for -range to +range.
  function background(w,h){
    base=sheetOf(w,h);
    const p=base.getContext('2d',{alpha:false}),side=speckle.width,speck=sheetOf(side,side),t=speck.getContext('2d',{willReadFrequently:true});
    t.drawImage(speckle,0,0);const image=t.getImageData(0,0,side,side);
    const steps=Array.from({length:256},(_,v)=>B.paper.map(c=>255*shown(c*(1+B.grain.range*(v/127.5-1)))));
    for(let i=0;i<side*side;i++){const c=steps[image.data[i*4]];image.data[i*4]=c[0]+.5;image.data[i*4+1]=c[1]+.5;image.data[i*4+2]=c[2]+.5;image.data[i*4+3]=255}
    t.putImageData(image,0,0);
    const across=B.grain.width*k; // one tile on the screen
    p.imageSmoothingQuality='high';
    for(let y=0;y<h;y+=across)for(let x=0;x<w;x+=across)p.drawImage(speck,x,y,across,across);
    const ring=new Path2D();ring.rect(-w,-h,3*w,3*h);ring.rect(0,0,w,h);
    p.globalCompositeOperation='multiply';p.translate(-4*w,0);
    for(const shade of [B.frame.lamp,B.frame.room]){
      p.shadowColor=css(shade.tint);p.shadowBlur=2*shade.spread*k;
      p.shadowOffsetX=shade.at[0]*k+4*w;p.shadowOffsetY=shade.at[1]*k;p.fill(ring,'evenodd');
    }
  }
  // One part's picture: white where it changes nothing.
  function picture({x,y,w,h},items){
    const sheet=sheetOf(w,h),ink=sheet.getContext('2d'),result=sheetOf(w,h),p=result.getContext('2d',{alpha:false});
    ink.setTransform(k,0,0,k,-x,-y);ink.globalCompositeOperation='lighter';for(const item of items)content.paint(ink,item);
    p.fillStyle='#fff';p.fillRect(0,0,w,h);p.globalCompositeOperation='multiply';
    for(const shade of [B.lamp,B.room]){
      p.shadowColor=css(shade.tint);p.shadowBlur=2*shade.spread*k;
      p.shadowOffsetX=shade.at[0]*k+2*w;p.shadowOffsetY=shade.at[1]*k;p.drawImage(sheet,-2*w,0);
    }
    p.shadowColor='transparent';
    ink.setTransform(1,0,0,1,0,0);ink.globalCompositeOperation='source-in';ink.fillStyle=css(B.ink);ink.fillRect(0,0,w,h);
    p.drawImage(sheet,0,0);
    return result;
  }
  // Where each part is, found once on a small sheet.
  function find(){
    const s=.25,sheet=sheetOf(Math.ceil(content.width*s),Math.ceil(content.height*s)),p=sheet.getContext('2d',{willReadFrequently:true});
    for(const part of parts){
      p.setTransform(1,0,0,1,0,0);p.clearRect(0,0,sheet.width,sheet.height);p.setTransform(s,0,0,s,0,0);content.paint(p,part.item);
      const {data}=p.getImageData(0,0,sheet.width,sheet.height);let l=1e9,t=1e9,r=0,b=0;
      for(let i=3;i<data.length;i+=4)if(data[i]){const q=i>>2,x=q%sheet.width,y=(q-x)/sheet.width;l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1)}
      part.box=[l/s,t/s,r/s,b/s];
    }
  }
  function layout(width){
    if(!parts[0].box)find();
    k=width/content.width;const w=canvas.width=width,h=canvas.height=Math.round(content.height*k),pad=2.6*B.room.spread+2;
    for(const part of parts){
      const mates=part.item.group?parts.filter(o=>o.item.group===part.item.group):[part];
      const [l,t]=[0,1].map(i=>Math.min(...mates.map(o=>o.box[i]))),[r,b]=[2,3].map(i=>Math.max(...mates.map(o=>o.box[i])));part.x=Math.max(0,Math.floor((l-pad)*k));part.y=Math.max(0,Math.floor((t-pad)*k));
      part.w=Math.min(w,Math.ceil((r+pad)*k))-part.x;part.h=Math.min(h,Math.ceil((b+pad)*k))-part.y;part.picture=part.colours=null;part.whole={};
    }
    background(w,h);
    // Parts that are always lit belong to the background.
    const p=base.getContext('2d');p.setTransform(1,0,0,1,0,0);p.shadowColor='transparent';p.globalCompositeOperation='multiply';
    for(const part of parts)if(part.item.fixed)p.drawImage(picture(part,[part.item]),part.x,part.y);
    ready=false;
  }
  const moved=new Set();
  function step(show,ms){for(const part of parts)if(!part.item.fixed&&Fade.step(part.fade,part.item.on(show),ms))moved.add(part)}
  function repaint(x,y,w,h){
    pen.save();pen.beginPath();pen.rect(x,y,w,h);pen.clip();
    pen.drawImage(base,x,y,w,h,x,y,w,h);pen.globalCompositeOperation='multiply';
    for(const part of parts){
      const {dark}=part.fade;
      if(part.item.fixed||!dark||part.x>=x+w||part.y>=y+h||part.x+part.w<=x||part.y+part.h<=y)continue;
      // Touching parts at rest are one picture, or their joints would show.
      const mates=part.item.group&&parts.filter(o=>o.item.group===part.item.group);
      if(mates&&!mates.some(o=>o.fade.moving)){
        const lit=mates.filter(o=>o.fade.dark),lead=mates[0];
        if(part===lit[0]){const all=lit.map(o=>parts.indexOf(o)).join();pen.globalAlpha=1;pen.drawImage(lead.whole[all]??=picture(lead,lit.map(o=>o.item)),lead.x,lead.y)}
        continue;
      }
      part.picture??=picture(part,[part.item]);
      if(dark-Math.min(...part.fade.colour)<.015){pen.globalAlpha=dark;pen.drawImage(part.picture,part.x,part.y);continue}
      // On the way, red, green and blue are not equally dark, so each has its own picture.
      part.colours??=['#0ff','#f0f','#ff0'].map(others=>{const c=sheetOf(part.w,part.h),p=c.getContext('2d',{alpha:false});p.drawImage(part.picture,0,0);p.globalCompositeOperation='lighten';p.fillStyle=others;p.fillRect(0,0,part.w,part.h);return c});
      part.colours.forEach((c,i)=>{pen.globalAlpha=part.fade.colour[i];pen.drawImage(c,part.x,part.y)});
    }
    pen.restore();
  }
  function draw(){
    if(!ready){repaint(0,0,canvas.width,canvas.height);ready=true;moved.clear();return true}
    if(!moved.size)return false;
    // Areas that meet are painted as one.
    const areas=[];
    for(const {x,y,w,h} of moved){
      let a=[x,y,x+w,y+h];
      for(let i=0;i<areas.length;i++){const b=areas[i];if(a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3]){a=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];areas.splice(i,1);i=-1}}
      areas.push(a);
    }
    for(const [l,t,r,b] of areas)repaint(l,t,r-l,b-t);
    moved.clear();return true;
  }
  return {layout,step,draw,rest(show){step(show,1500);ready=false}};
}
return {create,Fade};
})();
