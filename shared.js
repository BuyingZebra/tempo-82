'use strict';
// Small helpers that every part may use.
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,'0');
// Hundredths as h:mm:ss.cc, and whole seconds as mm:ss.
function format(cs){
  return Math.floor(cs/360000)+':'+pad(Math.floor(cs/6000)%60)+':'+pad(Math.floor(cs/100)%60)+'.'+pad(cs%100);
}
const mmss=n=>pad(Math.floor(n/60))+':'+pad(n%60);
