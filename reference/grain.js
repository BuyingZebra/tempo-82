'use strict';
// The reflector's speckle: a square tile of our own random grain, with the size,
// strength and lean toward bright flecks that were measured in the M159 photo.
const Grain=(()=>{
const side=1024,range=.6; // a stored 0 to 255 stands for -range to +range
function numbers(seed){ // evenly random and the same on every visit
  return ()=>{seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
}
// Blurs along one direction, joining the far edges so that tiles meet.
function blur(from,to,spread,step,line){
  const reach=Math.ceil(spread*3),weights=Array.from({length:2*reach+1},(_,i)=>Math.exp(-((i-reach)**2)/(2*spread*spread))),sum=weights.reduce((a,b)=>a+b);
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    let v=0;
    for(let k=-reach;k<=reach;k++)v+=from[j*line+((i+k)&(side-1))*step]*weights[k+reach];
    to[j*line+i*step]=v/sum;
  }
}
function tile({perMm,layers,stretch,strength,flecks}){
  const random=numbers(82),total=new Float32Array(side*side);
  for(const [size,share] of layers){
    const a=new Float32Array(side*side),b=new Float32Array(side*side);
    for(let i=0;i<a.length;i++)a[i]=random()+random()+random()+random()-2;
    blur(a,b,size*perMm*stretch,1,side);blur(b,a,size*perMm,side,1);
    const scale=Math.sqrt(share)/Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length);
    for(let i=0;i<a.length;i++)total[i]+=a[i]*scale;
  }
  // Bending the curve upward makes bright flecks reach further than dark ones.
  return Uint8Array.from(total,z=>Math.max(0,Math.min(255,Math.round(127.5+127.5*strength*(z+flecks*(z*z-1))/range))));
}
return {tile,side,range};
})();
