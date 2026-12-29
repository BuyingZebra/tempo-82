'use strict';
// The footer: the version, which kit/stamp.py writes in the page, and the debug button beside it.
(()=>{
const button=document.createElement('button');
button.type='button';button.id='debug';
button.title='Toggle layout debug outlines';
button.setAttribute('aria-label',button.title);
button.setAttribute('aria-pressed','false');
button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 8h-2.81a6.04 6.04 0 0 0-1.82-1.96L17 4.41 15.59 3l-2.17 2.17A6.2 6.2 0 0 0 12 5c-.49 0-.96.06-1.41.17L8.41 3 7 4.41l1.62 1.63A6.04 6.04 0 0 0 6.81 8H4v2h2.09c-.05.33-.09.66-.09 1v1H4v2h2v1c0 .34.04.67.09 1H4v2h2.81A6 6 0 0 0 12 21a6 6 0 0 0 5.19-3H20v-2h-2.09c.05-.33.09-.66.09-1v-1h2v-2h-2v-1c0-.34-.04-.67-.09-1H20V8Zm-6 8h-4v-2h4v2Zm0-4h-4v-2h4v2Z"/></svg>';
button.addEventListener('mousedown',e=>e.preventDefault());   // whoever is typing can go on
button.addEventListener('click',()=>{Debug.show(!Debug.isOn());button.setAttribute('aria-pressed',Debug.isOn())});
document.getElementById('footer').append(button);
})();
