'use strict';
// A single, unscaled paper layer lives outside the swipe deck.
const slip=(()=>{
  const dialog=$('receipt'), paper=$('paper');
  function el(tag,cls='',text=''){
    const node=document.createElement(tag);
    node.className=cls;
    node.textContent=text;
    return node;
  }
  function group(cls,...children){
    const node=el('div',cls);
    node.append(...children);
    return node;
  }
  const txt=value=>el('span','',value);
  const pair=(a,b)=>group('row',txt(a),txt(b));
  const rule=(double=false)=>el('div',double?'rule double':'rule');
  function button(label,action,cls=''){
    const btn=el('button',cls,label);
    btn.type='button';
    btn.onclick=action;
    return btn;
  }
  const cmd=(label,action)=>button('[ '+label+' ]',action);
  const close=()=>dialog.close();
  let beforeClose=()=>true;
  function requestClose(){
    if(beforeClose())close();
  }
  dialog.oncancel=e=>{e.preventDefault();requestClose()};
  dialog.onclick=e=>{
    if(e.target!==dialog)return;
    const box=dialog.getBoundingClientRect();
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)requestClose();
  };
  // Elapsed time keeps advancing without repainting the blurred LCD at 60 Hz.
  dialog.addEventListener("close",()=>{if(page===0)refresh()});
  dialog.onclose=()=>{beforeClose=()=>true;if(!dialog.open)paper.replaceChildren()};
  function dateLabel(d){
    return pad(d.getDate())+' '+('JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')[d.getMonth()])+' '+String(d.getFullYear()).slice(-2);
  }
  function begin(title,left,right,guard=()=>true){
    beforeClose=guard;
    const heading=el('h2','',title);
    heading.id='slipTitle';
    paper.replaceChildren(el('div','imprint','TEMPO-82'),heading,pair(left,right),rule());
    if(!dialog.open)dialog.showModal();
    paper.scrollTop=0;
  }
  function message(text){
    let node=paper.querySelector('.message');
    if(!node){
      node=el('div','message');
      node.setAttribute('role','alert');
      paper.append(node);
    }
    node.textContent=text;
    node.scrollIntoView({block:'nearest'});
  }
  function record(){
    const now=new Date(),total=hundredths(performance.now());
    const stamp=pad(now.getHours())+':'+pad(now.getMinutes());
    const time=cs=>format(cs).replace(/^0:/,'');
    const rows=splits.map((cs,i)=>[pad(i+1),time(durationAt(i)),time(cs)]);
    const best=splits.reduce((low,_,i)=>Math.min(low,durationAt(i)),Infinity);
    const lines=['TEMPO-82   SPLIT RECORD',dateLabel(now)+'  '+stamp,'','NO.          SPLIT           TOTAL'];
    begin('Split record',dateLabel(now),stamp);
    const table=el('table','times'+(total>=360000?' long':''));
    const header=table.createTHead().insertRow();
    for(const label of ['NO.','SPLIT','TOTAL'])header.append(el('th','',label));
    const body=table.createTBody();
    rows.forEach(([n,interval,cumulative],i)=>{
      const tr=body.insertRow();
      const label=n+(durationAt(i)===best?' *':'');
      for(const val of [label,interval,cumulative])tr.insertCell().textContent=val;
      lines.push(label.padEnd(4)+interval.padStart(14)+cumulative.padStart(16));
    });
    if(rows.length){
      paper.append(table,rule());
      for(const [label,value] of [['* BEST SPLIT',time(best)],['AVERAGE',time(Math.round(splits.at(-1)/rows.length))]]){
        paper.append(pair(label,value));
        lines.push(label.padEnd(18)+value.padStart(16));
      }
    }else{
      paper.append(el('p','note','No saved splits'));
      lines.push('NO SAVED SPLITS');
    }
    const totalLabel=running?'TIME AT OPEN':'TOTAL TIME';
    const sum=pair(totalLabel,time(total));
    sum.classList.add('sum');
    lines.push(totalLabel.padEnd(18)+time(total).padStart(16));
    const download=cmd('Save record',()=>{
      const url=URL.createObjectURL(new Blob([lines.join('\n')+'\n'],{type:'text/plain'}));
      const a=el('a');
      a.href=url;a.download='TEMPO-82-'+now.toISOString().replace(/[:.]/g,'-')+'.txt';
      document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
    });
    download.disabled=!rows.length&&!total;
    paper.append(rule(true),sum,group('commands',download,cmd('Close',close)));
  }
  $('record').onclick=record;
  return {dialog,paper,el,group,txt,pair,rule,button,cmd,close,begin,message,dateLabel};
})();
