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

  const crystal={...LCD_DATA.crystal},data={...LCD_DATA,crystal},scene={...LCD_DATA.scene,glass:stack.glass};
  const rest=Crystal.cell(crystal),cells=content.list.map(()=>Crystal.cell(crystal));
  let straight;
  let lampWay,roomWays,roomAims,lampAim=1,basis,states=new Float32Array(256*3*4),dirty=true,{volts,ways}=LCD_DATA.drive,power=Crystal.shared(volts,ways);

  // Entry light from the room comes from everywhere. Eight directions stand for it.
  function aim(){
    straight=Crystal.direction(data,0,0);
    lampWay=Crystal.direction(data,scene.angle,scene.from);
    roomWays=[25,50].flatMap(polar=>[45,135,225,315].map(a=>Crystal.direction(data,polar,a)));
    roomAims=[25,50].flatMap(polar=>Array(4).fill(aimed(polar,scene.aim)));
    const all=roomAims.reduce((a,b)=>a+b);roomAims=roomAims.map(v=>v/all);
    const {aims}=lamps();lampAim=aims.reduce((a,b)=>a+b)/aims.length;gl.uniform1fv(spot('aims'),new Float32Array(aims));
  }
  const mean=s=>{const all=roomWays.map(w=>Crystal.through(s,w));return all[0].map((_,i)=>all.reduce((t,v,j)=>t+v[i]*roomAims[j],0))};
  const three=s=>[Crystal.through(s,straight),Crystal.through(s,lampWay),mean(s)];
  const store=(index,spectra)=>spectra.forEach((v,row)=>basis.forEach((f,k)=>
    states[(row*256+index)*4+k]=v.reduce((s,x,i)=>s+x*f[i],0)));
  function prepare(){ // learn the colours of one full switch, on and off
    aim();
    const s=Crystal.cell(crystal),samples=[...three(s)];
    for(let i=0;i<500;i++){Crystal.step(crystal,s,i<250?3:0,.001);if(i%8===0)samples.push(...three(s))}
    basis=shapes(samples);
    const rows=[0,1,2].map(c=>{const m=new Float32Array(16);
      for(let j=0;j<terms;j++){for(let i=0;i<terms;i++)m[j*4+i]=seen(basis[i],basis[j])[c]}return m});
    ['red','green','blue'].forEach((n,c)=>gl.uniformMatrix4fv(spot(n),false,rows[c]));
    const [out,lamp,room]=three(rest),bright=(a,b)=>a.reduce((t,v,i)=>t+2*light.reflector*v*b[i]*light.Y[i]*share,0);
    const Y=scene.lampShare*lampAim*bright(lamp,out)+(1-scene.lampShare)*(bright(room,out)+light.surface);
    gl.uniform1f(spot('exposure'),brightness/Y);
    gl.uniform1f(spot('lampShare'),scene.lampShare);gl.uniform1f(spot('surface'),light.surface);
    store(255,three(rest));cells.forEach((s,i)=>store(i,three(s)));
    spread();dirty=true;
  }
  const golden=Math.PI*(3-Math.sqrt(5));
  // Points spread evenly over the lamp's disc, and what the reflector makes of each.
  function lamps(){
    const c=Math.sin(scene.angle*rad),x=c*Math.sin(scene.from*rad),y=c*Math.cos(scene.from*rad),r=Math.sin(scene.lamp/2*rad);
    const points=Array.from({length:taps[0]},(_,i)=>{const q=Math.sqrt((i+.5)/taps[0]);return [x+r*q*Math.cos(i*golden),y+r*q*Math.sin(i*golden)]});
    return {r,points,aims:points.map(p=>aimed(Math.asin(Math.min(1,Math.hypot(...p)))/rad,scene.aim))};
  }
  // Where the light seen at one spot came in, for each direction of lamp and room.
  function spread(){
    if(!canvas.width)return;
    const dot=canvas.width/scene.glassWidth,{r,points}=lamps();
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
    gl.uniform1f(spot('edge'),Math.max(1,patch));
  }
  // Which electrode is under each pixel, and how much of the pixel it fills.
  function layout(width){
    const k=width/content.width,height=Math.round(content.height*k);
    canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height);
    const sheet=new OffscreenCanvas(width,height),pen=sheet.getContext('2d',{willReadFrequently:true}),map=new Uint8Array(width*height*4);
    content.list.forEach((item,index)=>{
      pen.setTransform(1,0,0,1,0,0);pen.clearRect(0,0,width,height);pen.setTransform(k,0,0,k,0,0);
      content.paint(pen,item);
      const px=pen.getImageData(0,0,width,height).data;
      for(let i=0;i<px.length;i+=4){
        let part=index,share=px[i+3];
        if(!share)continue;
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
  const moved=new Set();
  // One thousandth of a second, or less.
  function step(show,seconds){
    content.list.forEach((item,i)=>{
      Crystal.step(crystal,cells[i],item.on(show)?power.on:power.off,seconds);
      if(!cells[i].settled)moved.add(i);
    });
  }
  function draw(){
    if(!moved.size&&!dirty)return false;
    for(const i of moved)store(i,three(cells[i]));
    moved.clear();dirty=false;
    gl.activeTexture(gl.TEXTURE1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,256,3,0,gl.RGBA,gl.FLOAT,states);
    gl.drawArrays(gl.TRIANGLES,0,3);
    return true;
  }
  prepare();
  return {layout,step,draw,scene,
    drive(changes){({volts,ways}={volts,ways,...changes});power=Crystal.shared(volts,ways)},
    light(changes){Object.assign(scene,changes);prepare()},
    // Thickness of the crystal, in thousandths of a mm. The molecules carry on from where they are.
    thickness(microns){crystal.gap=microns*1e-6;for(const s of [rest,...cells])s.settled=false;prepare()},
    rest(show){for(let i=0;i<1500;i++)step(show,.001)},
    // Figures for the page: contrast and switching times of one segment, straight on.
    measure(){
      const s=Crystal.cell(crystal),room=1-scene.lampShare;
      const y=()=>{const [o,l,r]=three(s),b=(a,c)=>a.reduce((t,v,i)=>t+2*light.reflector*v*c[i]*light.Y[i]*share,0);
        return scene.lampShare*lampAim*b(l,o)+room*(b(r,o)+light.surface)};
      const colour=()=>{const [o,l,r]=three(s),a=seen(l,o),b=seen(r,o);
        return a.map((v,i)=>scene.lampShare*lampAim*v+room*(b[i]+light.surface))};
      const bare=y(),paper=colour();
      for(let i=0;i<3000;i++)Crystal.step(crystal,s,power.off,.001);
      const up=[y()],down=[];
      for(let i=0;i<900;i++){Crystal.step(crystal,s,power.on,.001);up.push(y())}
      const dark=up.at(-1),ink=colour().map((v,i)=>v/paper[i]);
      for(let i=0;i<900;i++){Crystal.step(crystal,s,power.off,.001);down.push(y())}
      const span=up[0]-dark;
      return {on_volts:power.on,off_volts:power.off,ink,unlit:1-up[0]/bare,contrast:bare/dark,on:up.findIndex(v=>v<=dark+.1*span),off:down.findIndex(v=>v>=dark+.9*span)+1,shadow:reach(scene.angle,scene.glass),up,down};
    }};
}
return {create,parts:{reach,seen,aimed}}; // the parts are for bake/scene.mjs
})();
