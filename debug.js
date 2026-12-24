'use strict';
// Developer panel. Loaded on request only, so normal use never pays for it.
// Produces a plain text report to copy. Anything the browser cannot measure
// is named as such. It shares nothing with the paper receipts.
const debug=(()=>{
  const trigger=$('debugButton'), restToggle=$('restToggle');
  const sheet=document.createElement('style');
  sheet.textContent=`
#debugPanel{width:min(94vw,560px);max-width:none;max-height:88dvh;margin:auto;padding:16px;box-sizing:border-box;overflow:auto;
 border:1px solid #444;border-radius:10px;background:#16181a;color:#e8eaec;font:400 15px/1.45 system-ui,sans-serif;letter-spacing:0}
#debugPanel::backdrop{background:#000a}
#debugPanel h2{font:600 18px/1.3 system-ui,sans-serif;margin:0 0 10px}
#debugPanel p{margin:10px 0}
#debugPanel pre{margin:12px 0;font:400 12px/1.5 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}
#debugPanel button{display:block;width:100%;min-height:48px;margin:8px 0;padding:8px 12px;border-radius:8px;background:#34383c;color:#fff;font:600 16px/1.3 system-ui,sans-serif;letter-spacing:0;text-indent:0}
#debugPanel button.main{background:#2b6cd4}
#debugPanel label{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:10px 0}
#debugPanel :is(input,select){font:400 16px system-ui,sans-serif;min-height:44px;padding:4px 8px;border:1px solid #666;border-radius:6px;background:#0c0d0e;color:#fff;user-select:text;-webkit-user-select:text}
#debugPanel input{width:5em}`;
  document.head.append(sheet);
  const dialog=document.createElement('dialog');
  dialog.id='debugPanel';
  document.body.append(dialog);
  // Typing here must not reach the stopwatch shortcuts.
  dialog.addEventListener('keydown',event=>event.stopPropagation());
  const el=(tag,cls='',text='')=>{const node=document.createElement(tag);node.className=cls;node.textContent=text;return node};
  const close=()=>dialog.close();
  function begin(title,...children){
    dialog.replaceChildren(el('h2','',title),...children);
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  function cmd(text,action,cls=''){
    const node=el('button',cls,text);
    node.type='button';node.onclick=action;
    return node;
  }
  function field(text,control){const node=el('label','',text);node.append(control);return node}
  function message(text){
    let node=dialog.querySelector('[role=alert]');
    if(!node){node=el('p');node.setAttribute('role','alert');dialog.append(node)}
    node.textContent=text;
    node.scrollIntoView({block:'nearest'});
  }
  const store='tempo82.debug.v1';
  const clock=()=>performance.now();
  const native={raf:window.requestAnimationFrame.bind(window),later:window.setTimeout.bind(window)};
  const supports=type=>!!window.PerformanceObserver?.supportedEntryTypes?.includes(type);
  const plural=(n,word)=>n+' '+word+(n===1?'':'S');
  const ms=n=>n==null?'-':n.toFixed(2)+' MS';
  const pct=n=>n.toFixed(1)+' PCT';
  const span=n=>{const s=Math.round(n/1000);return Math.floor(s/3600)+':'+pad(Math.floor(s/60)%60)+':'+pad(s%60)};
  function load(){try{return JSON.parse(localStorage.getItem(store))||{}}catch{return {}}}
  function keep(report){
    try{localStorage.setItem(store,JSON.stringify({...load(),[report.kind]:report}));return true}catch{return false}
  }

  // ---- Meter -------------------------------------------------------------
  // The app's own frames and timers are timed where they are requested. The
  // meter runs no loop of its own, which would keep an idle screen awake.
  let meter=null, inFrame=false, lastStamp=-1, lastChained=false, saved=null;
  const channel=new MessageChannel();
  const waiting=[];
  channel.port1.onmessage=()=>waiting.shift()?.();
  // Runs after the style, layout and paint work of the frame in progress.
  const afterPaint=fn=>{waiting.push(fn);channel.port2.postMessage(0)};
  function blankMeter(refresh){
    return {t0:clock(),refresh,frames:0,js:0,cost:0,costs:0,worst:0,gaps:0,gap:0,slow:0,longest:0,timers:0,long:0,longMs:0};
  }
  function frameBegan(stamp,chained){
    const m=meter;
    if(!m||stamp===lastStamp)return;
    const gap=stamp-lastStamp;
    // Only frames that follow on from each other can be late.
    if(chained&&lastChained&&lastStamp>=m.t0){
      m.gaps++;m.gap+=gap;m.longest=Math.max(m.longest,gap);
      if(gap>m.refresh*1.5)m.slow++;
    }
    lastStamp=stamp;lastChained=chained;
    m.frames++;
    const from=clock();
    afterPaint(()=>{
      const cost=clock()-from;
      m.cost+=cost;m.costs++;m.worst=Math.max(m.worst,cost);
    });
  }
  let observer=null;
  function install(){
    if(saved)return;
    saved={raf:window.requestAnimationFrame,later:window.setTimeout};
    window.requestAnimationFrame=callback=>{
      const chained=inFrame;
      return native.raf(stamp=>{
        frameBegan(stamp,chained||lastChained&&stamp-lastStamp<60);
        const from=clock();
        inFrame=true;
        try{callback(stamp)}finally{inFrame=false;if(meter)meter.js+=clock()-from}
      });
    };
    window.setTimeout=(callback,delay,...args)=>native.later(()=>{
      const from=clock();
      try{typeof callback==='function'?callback(...args):0}
      finally{if(meter){meter.timers++;meter.js+=clock()-from}}
    },delay);
    if(supports('longtask')){
      observer=new PerformanceObserver(list=>{
        for(const entry of list.getEntries())if(meter&&entry.startTime>=meter.t0){meter.long++;meter.longMs+=entry.duration}
      });
      observer.observe({type:'longtask'});
    }
  }
  function uninstall(){
    if(!saved)return;
    window.requestAnimationFrame=saved.raf;
    window.setTimeout=saved.later;
    observer?.disconnect();
    saved=observer=meter=null;
    lastStamp=-1;lastChained=false;
  }
  const read=m=>{
    const wall=clock()-m.t0;
    return {wall,frames:m.frames,rate:m.gap?1000*m.gaps/m.gap:0,js:m.frames?m.js/m.frames:0,busy:100*m.js/wall,
      cost:m.costs?m.cost/m.costs:0,load:100*m.cost/wall,worst:m.worst,slow:m.slow,longest:m.longest,timers:m.timers,long:m.long,longMs:m.longMs};
  };
  // Median of the display's own frame spacing, taken once before measuring.
  function refreshGap(count=45){
    return new Promise(done=>{
      const gaps=[];let last;
      native.raf(function step(t){
        if(last!==undefined)gaps.push(t-last);
        last=t;
        if(gaps.length<count&&!document.hidden)native.raf(step);
        else done(gaps.sort((a,b)=>a-b)[gaps.length>>1]||1000/60);
      });
    });
  }

  // ---- Page changes ------------------------------------------------------
  // Counted in a separate pass, since observing changes costs time itself.
  const label=node=>node.id?'#'+node.id:node.classList?.[0]?'.'+node.classList[0]:node.localName;
  async function watchWrites(wait){
    let writes=0,repeats=0;
    const repeated=new Map(),areas=new Set(),before=meter.frames;
    const watch=new MutationObserver(list=>{
      for(const change of list){
        writes++;
        const node=change.target;
        if(change.type==='attributes'&&node.getAttribute(change.attributeName)===change.oldValue){
          repeats++;
          const name=label(node)+' '+change.attributeName;
          repeated.set(name,(repeated.get(name)||0)+1);
        }
        // An svg is redrawn as one picture. Spoken labels are not drawn at all.
        if(change.type==='attributes'&&change.attributeName.startsWith('aria-'))continue;
        const box=node.closest?.('svg')||(node.nodeType===1?node:node.parentElement);
        if(box&&!box.classList.contains('sr'))areas.add(box);
      }
    });
    watch.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeOldValue:true});
    await wait(1500);
    watch.disconnect();
    const frames=meter.frames-before;
    let area=0;
    for(const node of areas){const r=node.getBoundingClientRect();area+=r.width*r.height*devicePixelRatio**2}
    return {writes:frames?writes/frames:writes,total:writes,repeats:frames?repeats/frames:repeats,area,
      names:[...repeated].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([name])=>name),sources:[...areas].map(label)};
  }

  // ---- Fixed inspection --------------------------------------------------
  const blurred=value=>value&&value!=='none'&&value.split(/,(?![^(]*\))/).some(part=>{
    const sizes=part.match(/-?[\d.]+px/g)||[];
    return parseFloat(sizes[2])>0;
  });
  function effects(root){
    const count={shadow:0,filter:0,blend:0,layer:0};
    for(const node of [root,...root.querySelectorAll('*')])for(const part of [null,'::before','::after']){
      const css=getComputedStyle(node,part);
      if(part&&(css.content==='none'||css.content==='normal')||css.display==='none')continue;
      if(blurred(css.boxShadow))count.shadow++;
      if(css.filter!=='none')count.filter++;
      if(css.mixBlendMode!=='normal')count.blend++;
      if(/transform|opacity/.test(css.willChange))count.layer++;
    }
    return count;
  }
  // An outer blurred shadow on the glass is blurred again with every digit
  // change. It belongs on the still rim element beneath the glass.
  function costlyGlass(){
    return [...document.querySelectorAll('.glass')].some(node=>
      getComputedStyle(node).boxShadow.split(/,(?![^(]*\))/).some(part=>!part.includes('inset')&&blurred(part)));
  }
  async function inspect(){
    const issues=[],facts={};
    const errors=window.tempoErrors||[];
    if(errors.length)issues.push(plural(errors.length,'ERROR')+' THIS SESSION',...errors.slice(-3));
    let bytes=0;
    for(let i=0;i<localStorage.length;i++){
      const name=localStorage.key(i),value=localStorage.getItem(name);
      if(!name.startsWith('tempo82.'))continue;
      bytes+=2*(name.length+value.length);
      if(name.startsWith('tempo82.damaged.')){issues.push('DAMAGED COPY KEPT '+name);continue}
      let data;
      try{data=JSON.parse(value)}catch{issues.push('UNREADABLE '+name);continue}
      const rows=name==='tempo82.plans.v1'?Object.values(data||{}).flat():[data?.exercises||[]].flat();
      const lost=new Set(rows.flatMap(t=>[...String(t?.title||'').toUpperCase()].filter(c=>c!==' '&&!glyphs[c])));
      if(lost.size)issues.push('LCD CANNOT DRAW '+[...lost].join(' '));
    }
    facts.storage=(bytes/1024).toFixed(1)+' KB';
    const ids=[...document.querySelectorAll('[id]')].map(n=>n.id);
    const twice=ids.filter((id,i)=>ids.indexOf(id)!==i);
    if(twice.length)issues.push('REPEATED ID '+twice.join(' '));
    const stuck=document.querySelectorAll('.keycap.held,.keycap.down').length;
    if(stuck)issues.push(plural(stuck,'KEY')+' STUCK DOWN');
    for(const font of document.fonts)if(font.status==='error')issues.push('FONT FAILED '+font.family);
    if(costlyGlass())issues.push('GLASS SHADOW IS REDRAWN WITH THE DIGITS');
    facts.version='NOT CACHED';
    facts.offline='NO';
    try{
      const names=(await caches.keys()).filter(name=>name.startsWith('tempo82:'));
      if(names.length){
        facts.version=names.map(name=>name.split(':').pop()).join(' + ');
        facts.offline=navigator.serviceWorker?.controller?'YES':'AFTER NEXT OPEN';
      }
    }catch{}
    facts.nodes=document.querySelectorAll('*').length;
    facts.heap=performance.memory?(performance.memory.usedJSHeapSize/1048576).toFixed(1)+' MB':null;
    facts.effects=effects(document.querySelector('main'));
    return {issues,facts};
  }

  // ---- Bench test --------------------------------------------------------
  // Runs the real controls through fixed scenes, then puts everything back.
  class Stopped extends Error{}
  const deck=$('deck');
  const show=async(next,wait)=>{
    deck.scrollTo({left:next*(deck.scrollWidth-deck.clientWidth),behavior:'instant'});
    await wait(450);
  };
  async function bench(){
    if(running||$('restToggle').getAttribute('aria-label')==='Stop rest')return message('Stop both timers first');
    close();
    const report={kind:'test',at:Date.now(),scenes:[]};
    const before={page,base,splits,held,reviewIndex};
    let stopped='',stop=()=>{};
    const wait=time=>new Promise((done,fail)=>{
      if(stopped)return fail(new Stopped(stopped));
      const timer=native.later(()=>{stop=()=>{};done()},time);
      stop=why=>{clearTimeout(timer);stopped=why;fail(new Stopped(why))};
    });
    const cancel=why=>{stopped=why;stop(why)};
    function putBack(){
      endReview();
      running=false;base=before.base;splits=before.splits;held=before.held;
      if(before.reviewIndex>=0)reviewIndex=before.reviewIndex;
    }
    // A touch ends the test. It must not also press the key beneath it.
    const guard=event=>{
      if(!event.isTrusted)return;
      event.stopImmediatePropagation();
      if(event.cancelable&&event.type!=='pointerdown')event.preventDefault();
      if(event.type==='pointerdown'||event.type==='keydown')cancel('STOPPED BY TOUCH');
    };
    const guarded=['pointerdown','pointerup','click','keydown'];
    // Restore first, so leaving the app can never save the test's own time.
    const leave=()=>{if(document.hidden){putBack();cancel('APP WAS HIDDEN')}};
    guarded.forEach(type=>window.addEventListener(type,guard,true));
    document.addEventListener('visibilitychange',leave,true);
    window.addEventListener('pagehide',putBack,true);
    let restUsed=false;
    async function scene(name,time,{writes=false,drive}={}){
      meter=blankMeter(report.refresh);
      lastStamp=-1;lastChained=false;
      let looping=!!drive;
      // Keys and swipes are drawn by the browser, so their frames need a counter.
      if(drive)window.requestAnimationFrame(function step(){if(looping)window.requestAnimationFrame(step)});
      try{await (drive?drive():wait(time))}finally{looping=false}
      const result={name,driven:!!drive,...read(meter)};
      result.animations=document.getAnimations?.().filter(a=>a.playState==='running').length??null;
      if(writes)result.changes=await watchWrites(wait);
      report.scenes.push(result);
    }
    try{
      await wait(500);
      report.refresh=await refreshGap();
      install();
      await show(0,wait);
      await scene('STOPWATCH IDLE',3000,{writes:true});
      base=0;splits=[];held=false;endReview();
      started=clock();running=true;refresh();
      await wait(1700);
      await scene('STOPWATCH RUNNING',5000,{writes:true});
      putBack();refresh();
      await scene('KEY PRESSES',0,{drive:async()=>{
        for(let i=0;i<12;i++){
          const key=buttons[i%4];
          key.classList.add('held');
          try{await wait(90)}finally{key.classList.remove('held')}
          await wait(130);
        }
      }});
      await scene('SWIPES',0,{drive:async()=>{
        for(let i=0;i<4;i++){dots()[(i+1)%2].click();await wait(700)}
      }});
      await show(1,wait);
      await scene('TRAINING IDLE',3000,{writes:true});
      restUsed=true;
      $('restReset').click();$('restToggle').click();
      await wait(300);
      await scene('REST RUNNING',5000,{writes:true});
      if($('alarmToggle').getAttribute('aria-pressed')==='true'){
        // Step the clock past the deadline to reach the bell by its usual path.
        const real=Date.now;
        Date.now=()=>real()+6e6;
        try{await wait(120)}finally{Date.now=real}
        await scene('BELL FLASHING',3000);
      }
    }catch(error){
      if(!(error instanceof Stopped))throw error;
      report.stopped=error.message;
    }finally{
      uninstall();
      document.removeEventListener('visibilitychange',leave,true);
      window.removeEventListener('pagehide',putBack,true);
      native.later(()=>guarded.forEach(type=>window.removeEventListener(type,guard,true)),450);
      putBack();
      if(restUsed){
        if($('restToggle').getAttribute('aria-label')==='Stop rest')$('restToggle').click();
        $('restReset').click();
      }
      deck.scrollTo({left:before.page*(deck.scrollWidth-deck.clientWidth),behavior:'instant'});
      refresh();
    }
    if(document.hidden)return;
    native.later(async()=>{
      Object.assign(report,await inspect());
      const last=load().test;
      report.was=last&&!last.stopped?summary(last):null;
      if(!report.stopped)keep(report);
      print(report);
    },500);
  }
  const dots=()=>[$('goChrono'),$('goTraining')];
  const summary=report=>Object.fromEntries(report.scenes.filter(s=>/RUNNING/.test(s.name))
    .flatMap(s=>[[s.name+' SCRIPT',s.js],[s.name+' TOTAL',s.cost]]));

  // ---- Use recording -----------------------------------------------------
  // For heat and battery. Runs for as long as the owner chooses to use the app.
  const trials={NONE:'',
    'LCD SHADOWS':':root{--projection:none!important}.badge,.time,.matrix,#scale,.targets svg,.labels,#splitNumber,#tag,#weekday,#restCaption,#alarmIcon{filter:none!important}',
    'GLASS SHADOW':'.glass,.rim{box-shadow:none!important}',
    'SURFACE GRAIN':'.cap:before,.cap:after,.housing:after{display:none!important}'};
  let session=null;
  const battery=async()=>{
    try{const b=await navigator.getBattery();return {level:Math.round(b.level*100),charging:b.charging}}catch{return null}
  };
  const lost=()=>session.gone+(session.hidden?Date.now()-session.hidden:0);
  async function record(off,typed){
    const start=await battery();
    if(start?.charging&&!confirm('The phone is charging, so battery use cannot be measured. Record anyway?'))return;
    close();
    session={at:Date.now(),off,start:start?.level??typed,auto:!!start,charging:!!start?.charging,gone:0,hidden:0,blocks:[],taps:[],awake:'NO'};
    session.style=el('style','',trials[off]);
    document.head.append(session.style);
    redraw();
    const refreshTime=await refreshGap();
    if(!session)return;
    session.refresh=refreshTime;
    install();
    meter=blankMeter(refreshTime);
    trigger.textContent='STOP';
    trigger.setAttribute('aria-label','Stop recording');
    document.addEventListener('visibilitychange',visibility,true);
    window.addEventListener('pointerdown',tap,{capture:true,passive:true});
    session.timer=setInterval(block,300000);
    stayAwake();
  }
  async function stayAwake(){
    try{
      const lock=await navigator.wakeLock.request('screen');
      if(session){session.lock=lock;session.awake='YES'}else lock.release();
    }catch{}
  }
  // Five-minute blocks show whether the phone slows as it warms.
  function block(){
    if(!session||!meter)return;
    const m=meter,result=read(m);
    session.blocks.push(result);
    meter=blankMeter(m.refresh);
    lastStamp=-1;lastChained=false;
  }
  function tap(event){
    if(!session||!event.target.closest?.('.keycap:enabled'))return;
    const from=event.timeStamp;
    native.raf(()=>afterPaint(()=>{if(session&&session.taps.length<2000)session.taps.push(clock()-from)}));
  }
  function visibility(){
    if(document.hidden){
      session.hidden=Date.now();
      keep(draft(true));
    }else{
      if(session.hidden)session.gone+=Date.now()-session.hidden;
      session.hidden=0;
      lastStamp=-1;lastChained=false;
      stayAwake();
    }
  }
  function draft(unfinished=false,end=null){
    const s=session,now=Date.now();
    const blocks=[...s.blocks];
    if(meter)blocks.push(read(meter));
    return {kind:'use',at:s.at,wall:now-s.at,gone:lost(),off:s.off,start:s.start,end,charging:s.charging,awake:s.awake,
      refresh:s.refresh,blocks,taps:[...s.taps].sort((a,b)=>a-b),unfinished};
  }
  async function finish(){
    if(!session||!meter)return;
    const end=await battery();
    const report=draft(false,end?.level??null);
    if(end?.charging)report.charging=true;
    clearInterval(session.timer);
    document.removeEventListener('visibilitychange',visibility,true);
    window.removeEventListener('pointerdown',tap,{capture:true});
    session.lock?.release().catch(()=>{});
    trigger.textContent='DEBUG';trigger.removeAttribute('aria-label');session.style.remove();redraw();
    const typed=session.start!=null&&!session.auto;
    session=null;
    uninstall();
    Object.assign(report,await inspect());
    if(!typed){keep(report);return print(report)}
    const input=level();
    begin('Recording stopped',field('Battery % now',input),
      cmd('Show report',()=>{
        const value=percent(input);
        if(value===null)return message('Enter a battery level from 1 to 100');
        report.end=value;keep(report);print(report);
      },'main'),cmd('Skip battery',()=>{keep(report);print(report)}));
  }
  function level(){
    const input=el('input');
    input.type='text';input.inputMode='numeric';
    return input;
  }
  const percent=input=>{const n=Number(input.value);return /^\d+$/.test(input.value.trim())&&n>=1&&n<=100?n:null};

  // Two whole-percent readings can hide almost one percent either way.
  const hourly=(used,wall)=>'BETWEEN '+Math.max(0,(used-1)*3600000/wall).toFixed(0)+' AND '+((used+1)*3600000/wall).toFixed(0)+' PCT';

  // ---- Hands-free battery test --------------------------------------------
  // Each part runs untouched for ten minutes. The screen is then allowed to
  // sleep, so the level holds until it is read. Finished parts are kept.
  const partTime=600000, progressKey='tempo82.debug.battery2';
  const parts=[
    {name:'STOPWATCH RUNNING',off:'NONE'},
    {name:'RUNNING AT HALF RATE',off:'NONE',half:true}
  ];
  const progress=()=>{try{return JSON.parse(localStorage.getItem(progressKey))}catch{return null}};
  const saveProgress=value=>{
    try{value?localStorage.setItem(progressKey,JSON.stringify(value)):localStorage.removeItem(progressKey)}catch{}
  };
  let stopPart=null;
  // Clock pictures hold their own shadow, so a trial has to redraw them.
  const redraw=()=>clocks.forEach(clock=>clock.layout());
  function batteryTest(note=''){
    let state=progress();
    if(!state||Date.now()-state.at>86400000)state={kind:'battery',at:Date.now(),done:[],pending:null};
    if(state.pending)return askLevel(state);
    const index=state.done.length,part=parts[index],input=level();
    const start=()=>{
      const value=percent(input);
      if(value===null)return message('Enter a battery level from 1 to 100');
      if(running||restToggle.getAttribute('aria-label')==='Stop rest')return message('Stop both timers first');
      runPart(state,part,value);
    };
    begin('Battery test, part '+(index+1)+' of '+parts.length,
      ...(note?[el('p','',note)]:[]),
      el('p','',tidy(part.name)+'. Runs by itself for 10 minutes. Unplug the phone, keep the brightness the same, press Start and set it down. The screen turns off when it is finished.'),
      field('Battery % now',input),cmd('Start part '+(index+1),start,'main'),
      ...(index?[cmd('Start over',()=>{saveProgress(null);batteryTest()})]:[]),cmd('Close',close));
  }
  async function runPart(state,part,from){
    close();
    const before={page,base,splits,held,reviewIndex};
    const style=el('style','',trials[part.off]);
    document.head.append(style);
    redraw();
    // The half-rate part skips every second repaint. Timing is not affected.
    const fullPaint=paint;
    let odd=false;
    if(part.half)paint=now=>{if(odd=!odd)fullPaint(now)};
    trigger.textContent='STOP';
    // Accidental touches are ignored. Only STOP ends the part early.
    const guard=event=>{
      if(!event.isTrusted||event.target===trigger)return;
      event.stopImmediatePropagation();
      if(event.cancelable&&event.type!=='pointerdown')event.preventDefault();
    };
    const guarded=['pointerdown','pointerup','click','keydown','touchmove'];
    guarded.forEach(type=>window.addEventListener(type,guard,{capture:true,passive:false}));
    let finishPart;
    const ended=new Promise(done=>finishPart=done);
    function putBack(){
      endReview();
      running=false;base=before.base;splits=before.splits;held=before.held;
      if(before.reviewIndex>=0)reviewIndex=before.reviewIndex;
    }
    // Put the owner's time back before the app can save the test's own time.
    const leave=()=>{if(document.hidden){putBack();finishPart('hidden')}};
    document.addEventListener('visibilitychange',leave,true);
    window.addEventListener('pagehide',putBack,true);
    stopPart=()=>finishPart('stopped');
    let lock=null,why='stopped',result,at;
    try{
      deck.scrollTo({left:0,behavior:'instant'});
      try{lock=await navigator.wakeLock.request('screen')}catch{}
      const refreshTime=await refreshGap();
      install();
      base=0;splits=[];held=false;endReview();
      if(!document.hidden){started=clock();running=true}
      refresh();
      at=Date.now();
      meter=blankMeter(refreshTime);
      const timer=native.later(()=>finishPart('finished'),partTime);
      why=await ended;
      clearTimeout(timer);
      result=read(meter);
    }finally{
      uninstall();
      stopPart=null;
      document.removeEventListener('visibilitychange',leave,true);
      window.removeEventListener('pagehide',putBack,true);
      guarded.forEach(type=>window.removeEventListener(type,guard,{capture:true}));
      style.remove();
      paint=fullPaint;
      redraw();
      trigger.textContent='DEBUG';
      putBack();
      deck.scrollTo({left:before.page*(deck.scrollWidth-deck.clientWidth),behavior:'instant'});
      refresh();
      lock?.release().catch(()=>{});
    }
    if(why!=='finished'){
      return batteryTest((why==='hidden'?'The app was closed or the screen turned off':'Stopped early')+'. This part needs to run again.');
    }
    state.pending={name:part.name,from,wall:Date.now()-at,awake:!!lock,frames:result.frames,rate:result.rate,cost:result.cost,slow:result.slow};
    saveProgress(state);
    askLevel(state);
  }
  function askLevel(state){
    const input=level(),last=state.done.length===parts.length-1;
    begin('Part '+(state.done.length+1)+' finished',
      el('p','','Enter the battery level now. '+(last?'This is the last one.':'The next part starts when you press the button.')),
      field('Battery % now',input),
      cmd(last?'Make report':'Save and start part '+(state.done.length+2),()=>{
        const value=percent(input);
        if(value===null)return message('Enter a battery level from 1 to 100');
        const {pending}=state;
        if(value>pending.from)return message('That is higher than the start, '+pending.from+'%. Check it, or start over if the phone was charged.');
        state.done.push({...pending,to:value});
        state.pending=null;
        if(last)return finishBattery(state);
        saveProgress(state);
        if(running||restToggle.getAttribute('aria-label')==='Stop rest')return batteryTest('Stop both timers before the next part.');
        runPart(state,parts[state.done.length],value);
      },'main'),cmd('Start over',()=>{saveProgress(null);batteryTest()}),cmd('Close',close));
  }
  async function finishBattery(state){
    const report={kind:'battery',at:state.at,done:state.done,...await inspect()};
    keep(report);
    saveProgress(null);
    print(report);
  }

  // ---- Report ----------------------------------------------------------
  function rowsFor(r){
    const out=[],head=text=>out.push(['h',text]),row=(a,b)=>out.push(['r',a,b]),note=text=>out.push(['n',text]);
    const screen=1000/(r.refresh||1);
    if(r.kind==='test'){
      if(r.stopped)note(r.stopped+'. NOT SAVED.');
      if(r.refresh)row('SCREEN',screen.toFixed(0)+' HZ');
      for(const s of r.scenes){
        head(s.name);
        if(s.driven){
          row('FRAMES A SECOND',s.rate.toFixed(1));
          row('LATE FRAMES',s.slow+' OF '+s.frames);
          row('LONGEST GAP',s.longest.toFixed(1)+' MS');
        }else if(/RUNNING/.test(s.name)){
          row('FRAMES A SECOND',s.rate.toFixed(1));
          row('SCRIPT A FRAME',ms(s.js));
          row('SCRIPT + PAGE WORK',ms(s.cost));
          row('WORST FRAME',ms(s.worst));
          row('MAIN CPU THREAD',pct(s.load));
          row('LATE FRAMES',s.slow+' OF '+s.frames);
        }else{
          row('FRAMES ASKED FOR',s.frames+(s.frames?'':' GOOD'));
          row('TIMERS FIRED',String(s.timers));
          if(s.animations!=null)row('ANIMATIONS',String(s.animations));
        }
        if(supports('longtask')&&s.long)row('OVER 50 MS',s.long+' / '+s.longMs.toFixed(0)+' MS');
        const c=s.changes;
        if(c&&s.frames){
          row('CHANGES A FRAME',c.writes.toFixed(1));
          row('NEEDLESS A FRAME',c.repeats.toFixed(1));
          c.names.forEach(name=>note(name));
          row('DIGIT AREA',(c.area/1e6).toFixed(2)+' MPX');
        }else if(c)row('PAGE CHANGES',c.total+(c.total?'':' GOOD'));
      }
    }else if(r.kind==='battery'){
      for(const part of r.done){
        const used=part.from-part.to;
        head(part.name);
        row('RAN FOR',span(part.wall));
        row('START / END',part.from+' / '+part.to+' PCT');
        row('USED',used+' PCT');
        row('AN HOUR',hourly(used,part.wall));
        row('SCREEN KEPT ON',part.awake?'YES':'NO');
        row('FRAMES A SECOND',(part.frames*1000/part.wall).toFixed(1));
        if(part.frames)row('SCRIPT + PAGE WORK',ms(part.cost));
        if(part.frames)row('LATE FRAMES',part.slow+' OF '+part.frames);
      }
    }else{
      const total=r.blocks.reduce((t,b)=>({frames:t.frames+b.frames,slow:t.slow+b.slow}),{frames:0,slow:0});
      if(r.unfinished)note('APP CLOSED DURING RECORDING');
      row('RECORDED',span(r.wall));
      if(r.gone>1000)row('APP HIDDEN',span(r.gone));
      row('SWITCHED OFF',r.off);
      row('SCREEN KEPT ON',r.awake);
      head('BATTERY');
      if(r.start!=null&&r.end!=null){
        const used=r.start-r.end;
        row('START / END',r.start+' / '+r.end+' PCT');
        row('USED',used+' PCT');
        if(r.charging)note('CHARGED DURING TEST. NOT VALID.');
        else row('AN HOUR',hourly(used,r.wall));
        if(!r.charging&&used<5)note('READS IN WHOLE PERCENT. RUN UNTIL AT LEAST 5 IS USED.');
      }else row('LEVEL','NOT RECORDED');
      head('DRAWING');
      row('SCREEN',screen.toFixed(0)+' HZ');
      row('FRAMES DRAWN',String(total.frames));
      row('LATE FRAMES',String(total.slow));
      if(r.taps.length){
        head('KEY RESPONSE');
        row('PRESSES',String(r.taps.length));
        row('TYPICAL',r.taps[r.taps.length>>1].toFixed(0)+' MS');
        row('SLOWEST',r.taps.at(-1).toFixed(0)+' MS');
      }
      const busy=r.blocks.filter(b=>b.frames);
      if(busy.length){
        head('EVERY 5 MIN: WORK, LATE');
        busy.forEach((b,i)=>row('BLOCK '+pad(i+1),b.cost.toFixed(2)+' MS, '+b.slow));
      }
    }
    if(r.facts){
      const {facts,issues}=r,e=facts.effects;
      head('CODE CHECK');
      if(!issues.length)row('PROBLEMS','NONE FOUND');
      issues.forEach(text=>note('* '+text));
      row('VERSION',facts.version);
      row('WORKS OFFLINE',facts.offline);
      row('PAGE ELEMENTS',String(facts.nodes));
      if(facts.heap)row('SCRIPT MEMORY',facts.heap);
      row('SAVED DATA',facts.storage);
      head('GRAPHICS LOAD');
      row('BLURRED SHADOWS',String(e.shadow));
      row('FILTERS',String(e.filter));
      row('BLENDED SURFACES',String(e.blend));
      row('RESERVED LAYERS',String(e.layer));
      row('GPU USE','NOT OFFERED');
      row('TEMPERATURE','NOT OFFERED');
    }
    if(r.was){
      const now=summary(r);
      head('LAST TEST > THIS TEST');
      for(const [name,value] of Object.entries(now))if(r.was[name]!=null)
        row(name.replace('STOPWATCH RUNNING','STOPWATCH').replace('REST RUNNING','REST'),r.was[name].toFixed(2)+' > '+value.toFixed(2));
    }
    return out;
  }
  const tidy=text=>(text[0]+text.slice(1).toLowerCase()).replace(/\b(cpu|gpu|lcd)\b/gi,word=>word.toUpperCase());
  const units=text=>text.replace(/ PCT/g,'%').replace(/ (MS|HZ|MPX)\b/g,(all,u)=>' '+{MS:'ms',HZ:'Hz',MPX:'megapixels'}[u]);
  function plain(r){
    const at=new Date(r.at),flag=query=>matchMedia(query).matches?'yes':'no';
    const out=['TEMPO-82 DEBUG REPORT: '+({test:'automatic test',use:'recorded use',battery:'hands-free battery test'})[r.kind],
      'Taken: '+dateKey(at)+' '+pad(at.getHours())+':'+pad(at.getMinutes()),
      'Browser: '+navigator.userAgent,
      'View: '+innerWidth+' x '+innerHeight+' at '+devicePixelRatio+'x, scale '+stage.style.getPropertyValue('--s'),
      'CPU cores: '+(navigator.hardwareConcurrency||'not offered')+', installed: '+flag('(display-mode: standalone)')+', reduced motion: '+flag('(prefers-reduced-motion: reduce)')];
    for(const [type,a,b] of rowsFor(r))out.push(type==='h'?'\n['+tidy(a)+']':type==='r'?tidy(a)+': '+units(b):'  '+units(a));
    return out.join('\n')+'\n';
  }
  const dateKey=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
  function print(r){
    const text=plain(r),view=el('pre','',text);
    const copy=cmd('Copy report',async()=>{
      let copied=true;
      try{await navigator.clipboard.writeText(text)}
      catch{
        const range=document.createRange();
        range.selectNodeContents(view);
        const picked=getSelection();
        picked.removeAllRanges();picked.addRange(range);
        copied=document.execCommand('copy');
      }
      copy.textContent=copied?'Copied. Paste it to Claude.':'Copy blocked. Hold the text to copy it.';
    },'main');
    begin('Debug report',copy,view,cmd('Close',close));
  }
  function open(){
    if(session)return finish();
    if(stopPart)return stopPart();
    if(dialog.open)return;
    const last=load(),choice=el('select');
    for(const name of Object.keys(trials))choice.append(new Option(name==='NONE'?'Nothing':name==='LCD SHADOWS'?'LCD shadows':tidy(name),name));
    const input=navigator.getBattery?null:level();
    begin('Debug',cmd('Run test and make report',bench,'main'),
      el('p','','Takes under a minute and runs by itself. Laps are kept. The rest timer resets. Touch the screen to stop it.'),
      ...(last.test?[cmd('Show last test',()=>print(last.test))]:[]),
      el('h2','','Hands-free battery test'),
      el('p','','Two parts of 10 minutes. Start one, set the phone down, and enter the battery level when you come back.'),
      cmd(progress()?'Continue battery test':'Start battery test',()=>batteryTest(),'main'),
      ...(last.battery?[cmd('Show last battery test',()=>print(last.battery))]:[]),
      el('h2','','Record normal use'),
      el('p','','Press Start, use the app as normal, then tap STOP at the bottom of the screen.'),
      field('Turn off to compare',choice),...(input?[field('Battery % now',input)]:[]),
      cmd('Start recording',()=>record(choice.value,input?percent(input):null)),
      ...(last.use?[cmd('Show last recording',()=>print(last.use))]:[]),cmd('Close',close));
  }
  return {open};
})();
