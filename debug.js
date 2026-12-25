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
      const lost=new Set(rows.flatMap(t=>[...String(t?.title||'').toUpperCase()].filter(c=>c!==' '&&!LCD.canDraw(c))));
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

  class Stopped extends Error{}
  const deck=$('deck');
  function level(){const input=el('input');input.type='text';input.inputMode='numeric';return input}
  const percent=input=>{const n=Number(input.value);return /^\d+$/.test(input.value.trim())&&n>=0&&n<=100?n:null};
  // Comprehensive unattended workload. All workout/session writes are isolated
  // in memory; the user's original state is restored even on interruption.
  let advancedStop=null;
  // Temporary visual isolation, never persisted. Only one variable changes per mode.
  const visualModes=[
    ['baseline','Baseline (normal appearance)'],
    ['filters','Disable live LCD CSS filters'],
    ['layers','Remove forced LCD canvas layer hint'],
    ['relayout','Skip post-swipe LCD relayout'],
    ['blend','Disable material blend modes'],
    ['wake','Keep both timer renderers eligible during navigation'],
    ['zoom','Layout zoom instead of instrument transform'],
    ['glass','Isolate the complete LCD surface'],
    ['inert','Defer inert changes until swipe settles'],
    ['combined','Combine zoom, LCD isolation and deferred inert']
  ];
  const visualStyle=document.createElement('style');
  visualStyle.textContent=`
html[data-visual-test="filters"] .glass *{filter:none!important}
html:is([data-visual-test="zoom"],[data-visual-test="combined"]) .tray{display:grid;place-items:center}
html:is([data-visual-test="zoom"],[data-visual-test="combined"]) .instrument{position:relative;left:auto;top:auto;transform:none;zoom:var(--s,.36)}
html:is([data-visual-test="glass"],[data-visual-test="combined"]) .glass{isolation:isolate;contain:paint;transform:translateZ(0)}

html[data-visual-test="layers"] .digits{will-change:auto!important}
html[data-visual-test="blend"] .instrument:after,
html[data-visual-test="blend"] .cap:before,
html[data-visual-test="blend"] .cap:after{mix-blend-mode:normal!important}
`;
  document.head.append(visualStyle);
  function visualSetup(){
    const active=document.documentElement.dataset.visualTest||'baseline';
    begin('Visual isolation test',el('p','','Current: '+visualModes.find(m=>m[0]===active)?.[1]),
      el('p','','Select one mode, swipe repeatedly in both directions, then repeat with the stopwatch running. Note which components disappear. Reload restores baseline.'),
      ...visualModes.map(([id,label])=>cmd(label,()=>{
        if(id==='baseline')delete document.documentElement.dataset.visualTest;
        else document.documentElement.dataset.visualTest=id;
        if(id==='wake'){Stopwatch.refresh();Swipe.prepareBoth();}
        Swipe.syncInert();
        LCD.relayout();
        close();
      },id===active?'main':'')),cmd('Back',advancedSetup));
  }
  function advancedSetup(){
    const input=level();
    begin('Advanced automated test',
      el('p','','Unplug the phone, keep brightness fixed, disable auto-lock if needed, and leave the app visible. Test data stays in memory. Tap DEBUG / STOP to abort.'),
      field('Battery % now',input),el('p','','One comprehensive eight-minute test.'),
      cmd('Start automated test',()=>{
        const start=percent(input);
        if(start===null)return message('Enter battery percentage from 1 to 100');
        if(Timer.running||Rest.running())return message('Stop both timers first');
        advancedRun(start,8);
      },'main'),cmd('Visual isolation test',visualSetup),cmd('Close',close));
  }
  async function advancedRun(start,minutes){
    close();
    const report={kind:'advanced',at:Date.now(),start,minutes,scenes:[],checks:[],issues:[]};
    const snapshot={page:Swipe.page(),timer:{...Timer},laps:JSON.parse(JSON.stringify(Laps.save())),
      week:Days.week,day:Days.day,rest:{...Rest},alarm:$('alarmToggle').getAttribute('aria-pressed')};
    const originals={read:Store.read,write:Store.write,readSession:Store.readSession,writeSession:Store.writeSession,rescue:Store.rescue,removeWhere:Store.removeWhere};
    const local=new Map(),sessions=new Map();
    let lock,reason='',pending=null,restored=false;
    const check=(name,ok)=>report.checks.push({name,ok:!!ok});
    const cancel=why=>{reason=reason||why;pending?.()};
    const wait=ms=>new Promise((resolve,reject)=>{
      if(reason)return reject(new Stopped(reason));
      const timer=native.later(()=>{pending=null;resolve()},ms);
      pending=()=>{clearTimeout(timer);pending=null;reject(new Stopped(reason))};
    });
    const guard=e=>{if(!e.isTrusted||e.target===trigger)return;e.stopImmediatePropagation();if(e.cancelable)e.preventDefault()};
    const events=['pointerdown','pointerup','click','keydown','touchmove'];
    const hide=()=>{if(document.hidden)cancel('App hidden')};
    const pagehide=()=>{cancel('Page closed');restore()};
    function restore(){
      if(restored)return;restored=true;
      if($('receipt').open)$('receipt').close();
      Object.assign(Timer,snapshot.timer);
      Laps.load(snapshot.laps,Date.now());
      Days.week=snapshot.week;Days.day=snapshot.day;
      Days.onChange(true);Object.assign(Rest,snapshot.rest);
      if($('alarmToggle').getAttribute('aria-pressed')!==snapshot.alarm)$('alarmToggle').click();
      Object.assign(Store,originals);
      deck.scrollTo({left:snapshot.page*(deck.scrollWidth-deck.clientWidth),behavior:'instant'});
      Stopwatch.refresh();window.dispatchEvent(new Event('pageshow'));
      Controls.releaseAll();
    }
    const click=id=>$(id).click();
    const go=async page=>{click(page?'goTraining':'goChrono');await wait(900);check('Navigation '+page,Swipe.page()===page)};
    const stats=()=>[...document.querySelectorAll('canvas')].map(c=>({width:c.width,height:c.height,rgbaBytes:c.width*c.height*4}));
    async function scene(name,fn){
      meter=blankMeter(report.refresh);lastStamp=-1;lastChained=false;
      const gaps=[];let previous,active=true;
      // Independent heartbeat samples browser callback cadence, not GPU presentation.
      native.raf(function beat(t){if(!active)return;if(previous!==undefined)gaps.push(t-previous);previous=t;native.raf(beat)});
      try{await fn()}finally{
        active=false;const sorted=gaps.sort((a,b)=>a-b),q=p=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))]??null;
        report.scenes.push({name,...read(meter),p50:q(.5),p95:q(.95),p99:q(.99),heartbeatFPS:gaps.length?1000*gaps.length/gaps.reduce((a,b)=>a+b,0):null,
          missed60:gaps.filter(g=>g>25).length,canvas:stats()});
      }
    }
    trigger.textContent='STOP';advancedStop=()=>cancel('Stopped by user');
    events.forEach(t=>window.addEventListener(t,guard,{capture:true,passive:false}));
    document.addEventListener('visibilitychange',hide,true);window.addEventListener('pagehide',pagehide,true);
    try{
      Days.week=structuredClone(snapshot.week);
      Store.read=key=>local.has(key)?JSON.parse(local.get(key)):originals.read.call(Store,key);
      Store.write=(key,value)=>{local.set(key,JSON.stringify(value));return true};
      Store.readSession=key=>sessions.has(key)?JSON.parse(sessions.get(key)):originals.readSession.call(Store,key);
      Store.writeSession=(key,value)=>sessions.set(key,JSON.stringify(value));
      Store.rescue=()=>{};Store.removeWhere=()=>{};
      try{lock=await navigator.wakeLock.request('screen')}catch{}
      report.wakeLock=!!lock;report.refresh=await refreshGap();install();
      const end=clock()+minutes*60000;
      const deadline=native.later(()=>cancel('Scheduled duration complete'),minutes*60000);
      report.deadline=deadline;
      let cycle=0;
      while(clock()<end){
        cycle++;
        await go(0);Stopwatch.clear(clock());Stopwatch.refresh();
        await scene('Cycle '+cycle+' / idle',()=>wait(3000));
        await scene('Cycle '+cycle+' / stopwatch running',async()=>{
          click('start');const t=clock(),base=Timer.elapsed(t);
          await wait(Math.min(60000,Math.max(5000,(end-clock())/3)));
          check('Stopwatch running',Timer.running);
          check('Elapsed clock consistency',Math.abs(Timer.elapsed(clock())-base-(clock()-t))<10);
          click('split');check('Lap held',Laps.held&&Laps.count()===1);
          await wait(700);click('split');check('Lap released',!Laps.held);
          await wait(700);click('split');check('Second lap',Laps.count()===2);
          click('recall');check('Recall',Laps.reviewing>=0);
          click('start');check('Stopwatch stopped',!Timer.running);
          const stopped=Timer.base;await wait(500);check('Stopped time stable',Timer.elapsed(clock())===stopped);
          click('record');await wait(700);check('Lap receipt opens',$('receipt').open);if($('receipt').open)$('receipt').close();
          click('reset');check('Reset',Timer.base===0&&Laps.count()===0);
        });
        await scene('Cycle '+cycle+' / navigation and training',async()=>{
          await go(1);
          for(let i=0;i<7;i++){const day=Days.day;click('dayPlus');check('Day advances',Days.day===(day+1)%7);await wait(180)}
          for(let i=0;i<4;i++){const w=Days.current(),expected=(w.selected+1)%w.exercises.length;click('nextExercise');check('Exercise advances',Days.current().selected===expected);await wait(250)}
          click('restPlus');click('restMinus');click('alarmToggle');click('alarmToggle');
          click('openLog');await wait(700);check('Training receipt opens',$('receipt').open);if($('receipt').open)$('receipt').close();
        });
        await scene('Cycle '+cycle+' / rest countdown',async()=>{
          Rest.prepare(15000);click('restToggle');check('Rest starts',Rest.running());
          await wait(16000);check('Rest reaches zero',!Rest.running()&&Rest.left(Date.now())===0);
          await wait(2000);click('restReset');check('Rest reset',Rest.left(Date.now())===Rest.preset);
        });
        await scene('Cycle '+cycle+' / repeated swipes',async()=>{for(let i=0;i<4;i++)await go(i%2)});
      }
    }catch(e){if(e.message!=='Scheduled duration complete'){report.stopped=e.message;report.issues.push(e.message)}}
    finally{
      clearTimeout(report.deadline);delete report.deadline;
      uninstall();restore();advancedStop=null;trigger.textContent='DEBUG';
      events.forEach(t=>window.removeEventListener(t,guard,true));
      document.removeEventListener('visibilitychange',hide,true);window.removeEventListener('pagehide',pagehide,true);
      lock?.release().catch(()=>{});
    }
    report.wall=Date.now()-report.at;
    try{const inspection=await inspect();report.facts=inspection.facts;report.issues.push(...inspection.issues)}catch(e){report.issues.push('Inspection: '+e.message)}
    keep(report);
    const input=level();
    begin('Automated test finished',el('p','',report.stopped||'All scheduled cycles finished.'),field('Battery % now',input),
      cmd('Make report',()=>{const end=percent(input);if(end===null)return message('Enter battery percentage');report.end=end;keep(report);advancedPrint(report)},'main'),
      cmd('Skip battery',()=>advancedPrint(report)));
  }
  function advancedPrint(r){
    const lines=['TEMPO-82 ADVANCED TEST / main','Browser: '+navigator.userAgent,
      'Viewport: '+innerWidth+' x '+innerHeight+' DPR '+devicePixelRatio,'Duration: '+span(r.wall),
      'Battery: '+r.start+'% -> '+(r.end??'not entered')+'%', 'Wake lock acquired: '+r.wakeLock,
      'Checks: '+r.checks.filter(c=>c.ok).length+'/'+r.checks.length,
      'Interrupted: '+(r.stopped||'no'),'GPU utilization and temperature: unavailable to browser',
      'Heartbeat measures callback cadence, not presented GPU frames; idle heartbeat adds overhead.',
      ...r.checks.filter(c=>!c.ok).map(c=>'FAIL: '+c.name),
      ...r.scenes.map(s=>JSON.stringify(s)), 'Inspection: '+JSON.stringify(r.facts),'Issues: '+JSON.stringify(r.issues)];
    const text=lines.join('\n'),view=el('pre','',text);
    begin('Advanced debug report',cmd('Copy report',async()=>{try{await navigator.clipboard.writeText(text);message('Copied')}catch{const range=document.createRange();range.selectNodeContents(view);getSelection().removeAllRanges();getSelection().addRange(range);message('Select and copy report manually')}},'main'),view,cmd('Close',close));
  }

  function open(){
    if(advancedStop)return advancedStop();
    if(dialog.open)return;
    advancedSetup();
    const last=load().advanced;
    if(last)dialog.append(cmd('Show previous report',()=>advancedPrint(last)));
  }
  return {open};
})();
