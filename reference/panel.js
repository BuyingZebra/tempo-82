'use strict';
// The panel. It gives every electrode its own crystal, then follows room light through
// the glass: in past the crystal, off the reflector, and out past the crystal again.
// Light comes in at a slant, so it enters beside the place it leaves. That is the shadow.
const Panel=(()=>{
const terms=4, taps=[24,64], rad=Math.PI/180;
const {light,stack}=LCD_DATA, waves=light.nm.length;

// How far sideways light travels between the crystal and the reflector, in mm.
const reach=(polar,glass)=>{const s=Math.sin(polar*rad),t=(mm,n)=>mm*Math.tan(Math.asin(s/n));
  return t(glass,stack.glassIndex)+t(stack.polarizer,stack.polarizerIndex)};

// A few colour shapes that together rebuild every spectrum the crystal can make.
function shapes(samples){
  const m=Array.from({length:waves},(_,i)=>Float64Array.from({length:waves},(_,j)=>samples.reduce((s,v)=>s+v[i]*v[j],0)));
  const found=[];
  for(let k=0;k<terms;k++){
    let v=Float64Array.from({length:waves},(_,i)=>1+.3*Math.sin(i*(k+1)+k));
    for(let turn=0;turn<400;turn++){
      for(const f of found){const d=v.reduce((s,x,i)=>s+x*f[i],0);v=v.map((x,i)=>x-d*f[i])}
      const w=v.map((_,i)=>m[i].reduce((s,x,j)=>s+x*v[j],0)),l=Math.hypot(...w)||1;
      v=w.map(x=>x/l);
    }
    found.push(v);
  }
  return found;
}
// How much of the light from one direction the reflector sends straight up to the eye.
// 1 is what an even reflector would send; over all directions the mean stays 1.
function aimed(polar,aim){
  const t=light.scatter,i=Math.max(1,t.findIndex(([d])=>d>=polar)),[a,b]=t[i-1],[c,d]=t[i];
  return 1+aim*((b+(d-b)*(polar-a)/(c-a))/aimed.mean-1);
}
aimed.mean=1;
aimed.mean=Array.from({length:900},(_,i)=>aimed((i+.5)/10,1)*Math.sin((i+.5)/5*rad)).reduce((a,b)=>a+b)*rad/10;
const xyz=[light.X,light.Y,light.Z];
const toScreen=[[3.2406,-1.5372,-.4986],[-.9689,1.8758,.0415],[.0557,-.2040,1.0570]];
// A white sheet under the same light must come out as Y = 1.
const share=1/light.Y.reduce((a,b)=>a+b);
function seen(a,b){ // two passes to linear screen colour
  const XYZ=xyz.map(w=>a.reduce((s,v,i)=>s+2*light.reflector*v*b[i]*w[i]*share,0));
  return toScreen.map(r=>r[0]*XYZ[0]+r[1]*XYZ[1]+r[2]*XYZ[2]);
}
const golden=Math.PI*(3-Math.sqrt(5));
// Points spread evenly over the lamp's disc, and what the reflector makes of each.
function lamps(scene){
  const c=Math.sin(scene.angle*rad),x=c*Math.sin(scene.from*rad),y=c*Math.cos(scene.from*rad),r=Math.sin(scene.lamp/2*rad);
  const points=Array.from({length:taps[0]},(_,i)=>{const q=Math.sqrt((i+.5)/taps[0]);return [x+r*q*Math.cos(i*golden),y+r*q*Math.sin(i*golden)]});
  return {points,aims:points.map(p=>aimed(Math.asin(Math.min(1,Math.hypot(...p)))/rad,scene.aim))};
}
// The light that a crystal lets out to the eye and in from lamp and room.
function sight(crystal,scene){
  const data={...LCD_DATA,crystal},eye=Crystal.direction(data,0,0),lamp=Crystal.direction(data,scene.angle,scene.from);
  // Entry light from the room comes from everywhere. Eight directions stand for it.
  const room=[25,50].flatMap(polar=>[45,135,225,315].map(a=>({way:Crystal.direction(data,polar,a),part:aimed(polar,scene.aim)})));
  const all=room.reduce((t,r)=>t+r.part,0),{aims}=lamps(scene),lampAim=aims.reduce((a,b)=>a+b)/aims.length,one=new Float64Array(waves);
  const three=s=>{
    const mean=new Float64Array(waves);
    for(const {way,part} of room){Crystal.through(s,way,one);for(let i=0;i<waves;i++)mean[i]+=one[i]*part/all}
    return [Crystal.through(s,eye),Crystal.through(s,lamp),mean];
  };
  const both=(a,b)=>a.reduce((t,v,i)=>t+2*light.reflector*v*b[i]*light.Y[i]*share,0);
  return {three,aims,lampAim,bright:([out,l,r])=>scene.lampShare*lampAim*both(l,out)+(1-scene.lampShare)*(both(r,out)+light.surface)};
}
// Figures for the page: contrast and switching times of one segment, straight on.
function measure(crystal,scene,{volts,ways}){
  const s=Crystal.cell(crystal),power=Crystal.shared(volts,ways),{three,bright,lampAim}=sight(crystal,scene),y=()=>bright(three(s));
  const colour=()=>{const [o,l,r]=three(s),a=seen(l,o),b=seen(r,o);
    return a.map((v,i)=>scene.lampShare*lampAim*v+(1-scene.lampShare)*(b[i]+light.surface))};
  const bare=y(),paper=colour();
  for(let i=0;i<3000;i++)Crystal.step(crystal,s,power.off,.001);
  const up=[y()],down=[];
  for(let i=0;i<900;i++){Crystal.step(crystal,s,power.on,.001);up.push(y())}
  const dark=up.at(-1),ink=colour().map((v,i)=>v/paper[i]);
  for(let i=0;i<900;i++){Crystal.step(crystal,s,power.off,.001);down.push(y())}
  const span=up[0]-dark;
  return {on_volts:power.on,off_volts:power.off,ink,unlit:1-up[0]/bare,contrast:bare/dark,on:up.findIndex(v=>v<=dark+.1*span),off:down.findIndex(v=>v>=dark+.9*span)+1,shadow:reach(scene.angle,scene.glass),up,down};
}
const vertex=`#version 300 es
in vec2 at;void main(){gl_Position=vec4(at,0.,1.);}`;
const fragment=`#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D map,states;uniform vec4 lamp[${taps[0]}],room[${taps[1]}];uniform float aims[${taps[0]}];uniform float edge,shade,rough;uniform sampler2D grain;uniform float grainSize;
uniform mat4 red,green,blue;uniform float lampShare,surface,exposure;uniform ivec2 size;
out vec4 colour;
vec4 state(int row,ivec2 p){
  // Up to two parts can meet inside a pixel, each filling its own share.
  vec4 m=texelFetch(map,clamp(p,ivec2(0),size-1),0);
  vec4 v=texelFetch(states,ivec2(255,row),0)*(1.-m.g-m.a);
  v+=texelFetch(states,ivec2(int(m.r*255.+.5),row),0)*m.g;
  return m.a>0.?v+texelFetch(states,ivec2(int(m.b*255.+.5),row),0)*m.a:v;
}
// Between pixels, so that a small shift moves the shadow smoothly.
vec4 between(int row,vec2 p){
  vec2 q=p-.5,f=fract(q);ivec2 i=ivec2(floor(q));
  return mix(mix(state(row,i),state(row,i+ivec2(1,0)),f.x),mix(state(row,i+ivec2(0,1)),state(row,i+ivec2(1,1)),f.x),f.y);
}
// Light must first clear the frame that stands around the glass.
float clears(vec2 q){
  vec2 d=min(q,vec2(size)-q);
  return mix(1.,clamp(d.x/edge+.5,0.,1.)*clamp(d.y/edge+.5,0.,1.),shade);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,float(size.y)-gl_FragCoord.y);
  vec4 leaving=state(0,ivec2(p)),a=vec4(0.),b=vec4(0.);
  for(int i=0;i<${taps[0]};i++)a+=between(1,p+lamp[i].xy)*clears(p+lamp[i].zw)*aims[i];
  for(int i=0;i<${taps[1]};i++)b+=state(2,ivec2(p+room[i].xy))*clears(p+room[i].zw);
  vec4 entering=a*(lampShare/${taps[0]}.)+b*((1.-lampShare)/${taps[1]}.);
  vec3 c=vec3(dot(entering,red*leaving),dot(entering,green*leaving),dot(entering,blue*leaving));
  // The reflector lies straight below the eye. Its unevenness is in the light it returns.
  c*=1.+rough*(texture(grain,p*grainSize).r*2.-1.);
  c=max((c+surface*(1.-lampShare))*exposure,0.);
  colour=vec4(mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)),1.);
}`;

function create(canvas,content,brightness){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
  if(!gl)throw Error('This page needs WebGL 2.');
  const part=(type,code)=>{const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
  const program=gl.createProgram();
  gl.attachShader(program,part(gl.VERTEX_SHADER,vertex));gl.attachShader(program,part(gl.FRAGMENT_SHADER,fragment));
  gl.linkProgram(program);gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.bindAttribLocation(program,0,'at');gl.vertexAttribPointer(gl.getAttribLocation(program,'at'),2,gl.FLOAT,false,0,0);
  const spot=name=>gl.getUniformLocation(program,name);
  const texture=unit=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)};
  texture(0);texture(1);texture(2);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,Grain.side,Grain.side,0,gl.RED,gl.UNSIGNED_BYTE,Grain.tile(LCD_DATA.grain));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
  gl.uniform1i(spot('grain'),2);
  gl.uniform1i(spot('map'),0);gl.uniform1i(spot('states'),1);

  const crystal={...LCD_DATA.crystal},scene={...LCD_DATA.scene,glass:stack.glass};
  // Segments that have been switched alike are alike, so they share one crystal.
  let rest=Crystal.cell(crystal),cells=content.list.map(()=>rest);
  const still=new Map(); // the finished crystal at each voltage
  let sees,samples,basis,states=new Float32Array(256*3*4),dirty=true,{volts,ways}=LCD_DATA.drive,power=Crystal.shared(volts,ways);
  const store=(index,spectra)=>spectra.forEach((v,row)=>basis.forEach((f,k)=>
    states[(row*256+index)*4+k]=v.reduce((s,x,i)=>s+x*f[i],0)));
  const show=(s,parts)=>{const light=s.light=sees.three(s);s.shown={tilt:s.tilt.slice(),turn:s.turn.slice()};for(const i of parts)store(i,light)};
  const alike=()=>{const groups=new Map();cells.forEach((s,i)=>groups.has(s)?groups.get(s).push(i):groups.set(s,[i]));return groups};
  function prepare(){ // learn the colours of one full switch, on and off
    sees=sight(crystal,scene);gl.uniform1fv(spot('aims'),new Float32Array(sees.aims));
    if(!samples){
      const s=Crystal.cell(crystal),keep=()=>samples.push({tilt:s.tilt.slice(),turn:s.turn.slice()});samples=[];keep();
      for(let i=0;i<500;i++){Crystal.step(crystal,s,i<250?3:0,.001);if(i%8===0)keep()}
    }
    basis=shapes(samples.flatMap(sees.three));
    const rows=[0,1,2].map(c=>{const m=new Float32Array(16);
      for(let j=0;j<terms;j++){for(let i=0;i<terms;i++)m[j*4+i]=seen(basis[i],basis[j])[c]}return m});
    ['red','green','blue'].forEach((n,c)=>gl.uniformMatrix4fv(spot(n),false,rows[c]));
    gl.uniform1f(spot('exposure'),brightness/sees.bright(sees.three(rest)));
    gl.uniform1f(spot('lampShare'),scene.lampShare);gl.uniform1f(spot('surface'),light.surface);
    store(255,sees.three(rest));for(const [s,parts] of alike())show(s,parts);
    spread();dirty=true;
  }
  let around;
  // Where the light seen at one spot came in, for each direction of lamp and room.
  function spread(){
    if(!canvas.width)return;
    const dot=canvas.width/scene.glassWidth,{points}=lamps(scene);
    const toward=(x,y)=>{const polar=Math.asin(Math.min(1,Math.hypot(x,y)))/rad,l=Math.hypot(x,y)||1,d=reach(polar,scene.glass)*dot;
      // Up through as much glass again in front, then through air to the top of the frame.
      const top=d+reach(polar,stack.glass)*dot+scene.frame*Math.tan(Math.min(polar,85)*rad)*dot;
      return [x/l*d,-y/l*d,x/l*top,-y/l*top]};
    const fine=LCD_DATA.grain.perMm/(dot*Grain.side*scene.grainSize);
    gl.uniform1f(spot('grainSize'),fine);gl.uniform1f(spot('rough'),scene.grain*Grain.range);
    gl.uniform1f(spot('shade'),scene.frameShade);
    // Each point stands for its share of the lamp or the sky, so its edge is that wide.
    // Otherwise the frame's shadow falls apart into steps.
    const rays=points.map(p=>toward(...p)),middle=n=>rays.reduce((s,v)=>s+v[n],0)/rays.length,mx=middle(2),my=middle(3);
    const patch=Math.max(...rays.map(v=>Math.hypot(v[2]-mx,v[3]-my)))*.4;
    gl.uniform4fv(spot('lamp'),new Float32Array(rays.flat()));
    // An even sky, seen from a flat sheet, is an even disc. More points go where the reflector favours them.
    const rings=Array.from({length:2000},(_,i)=>aimed(Math.asin((i+.5)/2000)/rad,scene.aim)*(i+.5)),total=rings.reduce((a,b)=>a+b),sky=[];
    for(let i=0,sum=0,n=0;n<taps[1];i++)for(sum+=rings[i]??total;n<taps[1]&&sum>=(n+.5)/taps[1]*total;n++)
      sky.push(toward((i+.5)/2000*Math.cos(n*golden),(i+.5)/2000*Math.sin(n*golden)));
    gl.uniform4fv(spot('room'),new Float32Array(sky.flat()));
    // How far a segment's light and shadow reach from it, in pixels: left, up, right, down.
    const all=[...rays,...sky],far=n=>all.map(v=>v[n]);
    around=[Math.max(0,...far(0)),Math.max(0,...far(1)),-Math.min(0,...far(0)),-Math.min(0,...far(1))].map(v=>Math.ceil(v)+2);
    gl.uniform1f(spot('edge'),Math.max(1,patch));
  }
  // Where each part is, in glass units, found once on a small sheet.
  let places,boxes;
  function find(){
    if(places)return;
    const scale=.25,sheet=new OffscreenCanvas(Math.ceil(content.width*scale),Math.ceil(content.height*scale)),pen=sheet.getContext('2d',{willReadFrequently:true});
    places=content.list.map(item=>{
      pen.setTransform(1,0,0,1,0,0);pen.clearRect(0,0,sheet.width,sheet.height);pen.setTransform(scale,0,0,scale,0,0);content.paint(pen,item);
      const {data}=pen.getImageData(0,0,sheet.width,sheet.height);let l=sheet.width,t=sheet.height,r=0,b=0;
      for(let i=3;i<data.length;i+=4)if(data[i]){const at=i>>2,x=at%sheet.width,y=(at-x)/sheet.width;l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1)}
      return [l-1,t-1,r+1,b+1].map(v=>v/scale); // one more each way, for ink too faint to register
    });
  }
  // Which electrode is under each pixel, and how much of the pixel it fills.
  function layout(width){
    const k=width/content.width,height=Math.round(content.height*k);
    canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height);
    const map=new Uint8Array(width*height*4),sheet=new OffscreenCanvas(width,height),pen=sheet.getContext('2d',{willReadFrequently:true});
    find();
    boxes=places.map(([l,t,r,b])=>[Math.max(0,Math.floor(l*k)-1),Math.max(0,Math.floor(t*k)-1),Math.min(width,Math.ceil(r*k)+1),Math.min(height,Math.ceil(b*k)+1)]);
    content.list.forEach((item,index)=>{
      const [l,t,r,b]=boxes[index],w=r-l;
      pen.setTransform(1,0,0,1,0,0);pen.clearRect(l,t,w,b-t);pen.setTransform(k,0,0,k,0,0);
      content.paint(pen,item);
      const px=pen.getImageData(l,t,w,b-t).data;
      pen.setTransform(1,0,0,1,0,0);pen.clearRect(l,t,w,b-t);
      for(let n=3;n<px.length;n+=4){
        let part=index,share=px[n];
        if(!share)continue;
        const at=n>>2,i=((t+Math.floor(at/w))*width+l+at%w)*4;
        // Keep the two largest shares, the larger one first.
        if(share>map[i+1]){[part,map[i],share,map[i+1]]=[map[i],part,map[i+1],share]}
        if(share>map[i+3]){map[i+2]=part;map[i+3]=share}
        map[i+3]=Math.min(map[i+3],255-map[i+1]);
      }
    });
    gl.activeTexture(gl.TEXTURE0);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,map);
    gl.uniform2i(spot('size'),width,height);
    spread();dirty=true;
  }
  // One thousandth of a second, or less.
  function step(show,seconds){
    const fresh=new Map(),live=new Set();
    content.list.forEach((item,i)=>{
      const volts=item.on(show)?power.on:power.off;let s=cells[i];
      if(s.volts!==volts||!s.settled){
        if(s.volts!==volts){ // it leaves the others and goes on with those switched the same way now
          const key=s.name??=++names;let to=fresh.get(key+' '+volts);
          if(!to)fresh.set(key+' '+volts,to={...s,name:0,volts,settled:false,tilt:s.tilt.slice(),turn:s.turn.slice()});
          s=cells[i]=to;s.name||=++names;
        }
        live.add(s);
      }
    });
    for(const s of live)Crystal.step(crystal,s,s.volts,seconds);
    for(const s of live)if(s.settled){
      // Finished: from here on it is the same as any other at this voltage.
      const end=still.get(s.volts);
      if(end)cells.forEach((c,i)=>{if(c===s)cells[i]=end});else still.set(s.volts,s);
    }
  }
  let names=0;
  const least=1e-4; // radians. A smaller turn changes no visible shade
  const differs=(s,was)=>{for(let i=0;i<s.tilt.length;i++)if(Math.abs(s.tilt[i]-was.tilt[i])>least||Math.abs(s.turn[i]-was.turn[i])>least)return true;return false};
  const painted=[]; // the crystal state each part was last painted with
  function draw(){
    const moving=cells.some(s=>!s.settled),areas=[],height=canvas.height;
    for(const [s,parts] of alike()){
      if(!s.shown||differs(s,s.shown))show(s,[]);
      for(const i of parts){
        if(!dirty&&(painted[i]===s.shown||!differs(s.shown,painted[i])))continue;
        store(i,s.light);painted[i]=s.shown;
        if(dirty)continue;
        // Repaint only what this part can change. Areas that meet become one.
        const b=boxes[i];let a=[Math.max(0,b[0]-around[0]),Math.max(0,b[1]-around[1]),Math.min(canvas.width,b[2]+around[2]),Math.min(height,b[3]+around[3])];
        for(let n=0;n<areas.length;n++){const o=areas[n];if(a[0]<o[2]&&o[0]<a[2]&&a[1]<o[3]&&o[1]<a[3]){a=[Math.min(a[0],o[0]),Math.min(a[1],o[1]),Math.max(a[2],o[2]),Math.max(a[3],o[3])];areas.splice(n,1);n=-1}}
        areas.push(a);
      }
    }
    if(dirty)areas.push([0,0,canvas.width,height]);
    dirty=false;
    if(areas.length){
      gl.activeTexture(gl.TEXTURE1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,256,3,0,gl.RGBA,gl.FLOAT,states);
      gl.enable(gl.SCISSOR_TEST);
      for(const [l,t,r,b] of areas){gl.scissor(l,height-b,r-l,b-t);gl.drawArrays(gl.TRIANGLES,0,3)}
    }
    return moving||areas.length>0;
  }
  prepare();
  return {layout,step,draw,scene,
    drive(changes){({volts,ways}={volts,ways,...changes});power=Crystal.shared(volts,ways)},
    light(changes){
      const changed=Object.keys(changes).filter(k=>scene[k]!==changes[k]);Object.assign(scene,changes);
      // Only these change what the crystal lets through. The rest is where the light lands.
      if(changed.some(k=>['angle','from','lamp','lampShare','aim'].includes(k)))prepare();else{spread();dirty=true}
    },
    // Thickness of the crystal, in thousandths of a mm. The molecules carry on from where they are.
    thickness(microns){
      crystal.gap=microns*1e-6;samples=null;still.clear();rest=Crystal.cell(crystal);
      for(const s of new Set(cells))s.settled=false;prepare();
    },
    rest(show){for(let i=0;i<1500;i++)step(show,.001)},
    setting:()=>[{...crystal},{...scene},{volts,ways}]};
}
// How bright one segment looks. For bake/samples.mjs.
const brightness=(crystal,scene)=>{const {three,bright}=sight(crystal,scene);return s=>bright(three(s))};
return {create,measure,brightness};
})();
