'use strict';
// The liquid crystal. It is told a voltage and works out how the molecules turn and
// how much light they let through. It knows nothing about digits or the page.
const Crystal=(()=>{
const vacuum=8.8541878128e-12, layers=32, rad=Math.PI/180;

function viscosity({viscosity:table,celsius}){
  // Straight line through log(viscosity) against 1/temperature.
  const x=table.map(([c])=>1/(c+273.15)),y=table.map(([,v])=>Math.log(v)),n=x.length;
  const mx=x.reduce((a,b)=>a+b)/n,my=y.reduce((a,b)=>a+b)/n;
  const slope=x.reduce((s,v,i)=>s+(v-mx)*(y[i]-my),0)/x.reduce((s,v)=>s+(v-mx)**2,0);
  return Math.exp(my+slope*(1/(celsius+273.15)-mx));
}
const stiffness=c=>c.k11+(c.k33-2*c.k22)/4;
// The steady voltage a segment feels when `ways` groups share the wires and take turns.
// The usual levels: a half step for 2 groups, a third for 3.
function shared(volts,ways){
  if(ways===1)return {on:volts,off:0};
  const step=1/ways,rest=(ways-1)*step*step;
  return {on:volts*Math.sqrt((1+rest)/ways),off:volts*Math.sqrt(((1-2*step)**2+rest)/ways)};
}
const threshold=c=>Math.PI*Math.sqrt(stiffness(c)/(vacuum*(c.parallel-c.across)));

// One segment's molecules, wall to wall: how far each layer is tipped and turned.
function cell(c){
  const tilt=new Float64Array(layers+1).fill(c.pretilt*rad);
  const turn=Float64Array.from({length:layers+1},(_,i)=>c.twist*rad*i/layers);
  return {tilt,turn,volts:0,settled:true};
}
const A=new Float64Array(layers+1),B=new Float64Array(layers+1),D=new Float64Array(layers+1);
// Implicit diffusion with fixed ends: weight*dv/dt = (k v')' + push.
function diffuse(v,k,weight,push,r,dt){
  const n=layers;
  A[0]=0;D[0]=v[0];
  for(let i=1;i<n;i++){
    const w=r/weight[i],lo=w*k[i-1],hi=w*k[i],m=1+lo+hi-lo*A[i-1];
    A[i]=hi/m;
    D[i]=(v[i]+dt*push[i]/weight[i]+lo*D[i-1])/m;
  }
  for(let i=n-1;i>0;i--)v[i]=D[i]+A[i]*v[i+1];
}
const kTilt=new Float64Array(layers),kTurn=new Float64Array(layers),weight=new Float64Array(layers+1),
  heft=new Float64Array(layers+1),push=new Float64Array(layers+1),drag=new Float64Array(layers+1),
  tiltBase=new Float64Array(layers+1),none=new Float64Array(layers+1),
  grip=new Float64Array(layers+1),slip=new Float64Array(layers+1),thick=new Float64Array(layers+1),wide=new Float64Array(layers+1),
  tiltWas=new Float64Array(layers+1),turnWas=new Float64Array(layers+1),
  tipX=new Float64Array(layers+1),tipY=new Float64Array(layers+1),spinX=new Float64Array(layers+1),spinY=new Float64Array(layers+1);
// Ericksen-Leslie director equations at a fixed voltage. Turning molecules drag the
// liquid along, and the moving liquid turns them back: flow along the walls, none through
// them, no net stream, and no inertia.
function step(c,s,volts,dt){
  if(volts!==s.volts){s.volts=volts;s.settled=false}
  if(s.settled)return;
  const {tilt,turn}=s,h=c.gap/layers,g=c.gamma??=viscosity(c),extra=c.parallel-c.across;
  let inverse=0;
  for(let i=0;i<layers;i++){
    const t=(tilt[i]+tilt[i+1])/2,sn=Math.sin(t)**2,cs=1-sn;
    kTilt[i]=c.k11*cs+c.k33*sn;
    kTurn[i]=cs*(c.k22*cs+c.k33*sn);
    inverse+=h/(c.across+extra*sn);
  }
  const field=vacuum*volts/inverse; // the same through the whole cell
  const flow=c.flow&&(c.scaled??=c.flow.map(v=>v*g/(c.flow[2]-c.flow[1]))); // brought to this crystal's turning viscosity
  for(let i=0;i<=layers;i++){
    const sn=Math.sin(tilt[i]),cs=Math.cos(tilt[i]),sc=sn*cs,edge=i===0||i===layers;
    const dTilt=edge?0:(tilt[i+1]-tilt[i-1])/(2*h),dTurn=edge?0:(turn[i+1]-turn[i-1])/(2*h);
    const e=c.across+extra*sn*sn;
    tiltBase[i]=(field*field*extra*sc/(vacuum*e*e)-(c.k33-c.k11)*sc*dTilt*dTilt
      +sc*(c.k22*cs*cs+c.k33*sn*sn-cs*cs*(c.k33-c.k22))*dTurn*dTurn)/g;
    heft[i]=1;weight[i]=Math.max(cs*cs,1e-4);
    if(flow){
      const [a1,a2,a3,a4,a5,a6]=flow;
      wide[i]=(a4+(a5-a2)*sn*sn)/2;                              // thickness of the liquid across the molecules
      thick[i]=wide[i]+(a1*sn*sn+(a3+a6)/2)*cs*cs;               // and along them
      grip[i]=a2*sn*sn-a3*cs*cs;slip[i]=-a2*sc;                  // how flow tips and turns them
      heft[i]-=grip[i]**2/thick[i]/g;weight[i]-=slip[i]**2/wide[i]/g;
    }
  }
  const r=dt/(g*h*h);
  tiltWas.set(tilt);turnWas.set(turn);
  diffuse(tilt,kTilt,heft,tiltBase,r,dt);diffuse(turn,kTurn,weight,none,r,dt);
  if(flow){
    // The pull along the walls that leaves no net stream. Molecules and liquid answer to it
    // in proportion, so try it once each way and combine. Solving them apart is unstable.
    for(const [way,tip,spin] of [[0,tipX,spinX],[1,tipY,spinY]]){
      for(let i=0;i<=layers;i++){
        const x=Math.cos(turnWas[i]),y=Math.sin(turnWas[i]);
        push[i]=grip[i]*(way?y:x)/thick[i]/g;drag[i]=slip[i]*(way?x:-y)/wide[i]/g;
      }
      tip.fill(0);spin.fill(0);
      diffuse(tip,kTilt,heft,push,r,dt);diffuse(spin,kTurn,weight,drag,r,dt);
    }
    // For each try and for the plain step: how fast the liquid streams, summed across the cell.
    let xx=0,xy=0,yx=0,yy=0,bx=0,by=0;
    for(let i=0;i<=layers;i++){
      const w=i===0||i===layers?.5:1,x=Math.cos(turnWas[i]),y=Math.sin(turnWas[i]),p=w/thick[i],t=w/wide[i],P=p*grip[i]/dt,Q=t*slip[i]/dt;
      let along=p*x+P*tipX[i],over=-t*y+Q*spinX[i];xx+=along*x-over*y;yx+=along*y+over*x;
      along=p*y+P*tipY[i];over=t*x+Q*spinY[i];xy+=along*x-over*y;yy+=along*y+over*x;
      along=P*(tilt[i]-tiltWas[i]);over=Q*(turn[i]-turnWas[i]);bx+=along*x-over*y;by+=along*y+over*x;
    }
    const det=xx*yy-xy*yx,px=(xy*by-yy*bx)/det,py=(yx*bx-xx*by)/det;
    for(let i=1;i<layers;i++){tilt[i]+=px*tipX[i]+py*tipY[i];turn[i]+=px*spinX[i]+py*spinY[i]}
  }
  let most=0;
  for(let i=1;i<layers;i++)most=Math.max(most,Math.abs(tilt[i]-tiltWas[i]),Math.abs(turn[i]-turnWas[i]));
  s.settled=most/dt<5e-5;
}

// Light. Indices and polarizer axes are prepared once for each direction.
function direction(data,polar,azimuth){
  const {crystal:c,light}=data,inside=Math.asin(Math.sin(polar*rad)/1.6),a=azimuth*rad;
  // x right, y up, z into the screen. The light comes from the azimuth, clockwise from the top.
  const k=[-Math.sin(inside)*Math.sin(a),-Math.sin(inside)*Math.cos(a),Math.cos(inside)];
  const cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  const unit=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)};
  const p=unit(cross([0,1,0],k)),q=cross(k,p);
  // The cell is turned so that its middle molecules lean toward 6 o'clock.
  const front=(90-c.twist/2)*rad;
  const passes=angle=>{ // the film absorbs along one line and passes across it
    const t=unit(cross(k,[-Math.sin(angle),Math.cos(angle),0]));
    return [t[0]*p[0]+t[1]*p[1]+t[2]*p[2],t[0]*q[0]+t[1]*q[1]+t[2]*q[2]];
  };
  const n=1.5,ci=Math.cos(polar*rad),ct=Math.sqrt(1-(Math.sin(polar*rad)/n)**2);
  const loss=.5*(((ci-n*ct)/(ci+n*ct))**2+((n*ci-ct)/(n*ci+ct))**2);
  const index=(v,um)=>v[0]+v[1]/um**2+v[2]/um**4;
  return {k,p,q,front,first:passes(front),last:passes(front+c.twist*rad),
    enter:(1-loss)/(1-((n-1)/(n+1))**2),
    path:c.gap/layers/Math.cos(inside),
    waves:light.nm.map((nm,i)=>({m:nm*1e-9,ne:index(c.ne,nm/1000),no:index(c.no,nm/1000),pass:light.pass[i],block:light.block[i]}))};
}
const turnC=new Float64Array(layers),turnS=new Float64Array(layers),across=new Float64Array(layers);
// Share of the light that gets through once: film, crystal, film.
function through(s,dir,out=new Float64Array(dir.waves.length)){
  const {k,p,q,front,first,last,path,waves}=dir;
  for(let i=0;i<layers;i++){
    const t=(s.tilt[i]+s.tilt[i+1])/2,f=front+(s.turn[i]+s.turn[i+1])/2,ct=Math.cos(t);
    const nx=ct*Math.cos(f),ny=ct*Math.sin(f),nz=Math.sin(t);
    const along=nx*k[0]+ny*k[1]+nz*k[2],u=nx*p[0]+ny*p[1]+nz*p[2],v=nx*q[0]+ny*q[1]+nz*q[2],l=Math.sqrt(u*u+v*v)||1;
    turnC[i]=u/l;turnS[i]=v/l;across[i]=1-along*along;
  }
  for(let j=0;j<waves.length;j++){
    const w=waves[j],scale=Math.PI*2*path/w.m,no2=w.no*w.no,ne2=w.ne*w.ne,both=w.ne*w.no;
    // The film's passed (a, b) and blocked (c, d) shares are independent light.
    let ar=first[0],br=first[1],ai=0,bi=0,cr=-first[1],dr=first[0],ci=0,di=0;
    for(let i=0;i<layers;i++){
      const c=turnC[i],n=turnS[i],turn=scale*(both/Math.sqrt(no2*across[i]+ne2*(1-across[i]))-w.no),x=Math.cos(turn),y=Math.sin(turn);
      let er=c*ar+n*br,ei=c*ai+n*bi,or=c*br-n*ar,oi=c*bi-n*ai,fr=er*x-ei*y,fi=er*y+ei*x;
      ar=c*fr-n*or;ai=c*fi-n*oi;br=n*fr+c*or;bi=n*fi+c*oi;
      er=c*cr+n*dr;ei=c*ci+n*di;or=c*dr-n*cr;oi=c*di-n*ci;fr=er*x-ei*y;fi=er*y+ei*x;
      cr=c*fr-n*or;ci=c*fi-n*oi;dr=n*fr+c*or;di=n*fi+c*oi;
    }
    const beyond=(ar,ai,br,bi)=>{const pr=ar*last[0]+br*last[1],pi=ai*last[0]+bi*last[1],qr=br*last[0]-ar*last[1],qi=bi*last[0]-ai*last[1];
      return w.pass*(pr*pr+pi*pi)+w.block*(qr*qr+qi*qi)};
    out[j]=(w.pass*beyond(ar,ai,br,bi)+w.block*beyond(cr,ci,dr,di))/2*dir.enter;
  }
  return out;
}
return {cell,step,shared,direction,through,threshold,viscosity,layers};
})();
