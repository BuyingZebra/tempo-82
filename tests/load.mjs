// Loads parts of the app by themselves, with no page. The last one is returned.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
export const load=(files,name,globals={})=>vm.runInNewContext(
  [files].flat().map(file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')).join('\n')+';'+name,
  {setTimeout,clearTimeout,Date,...globals});
// A stand-in for the browser's storage. `room` false behaves like a full phone.
export function memory(records={}){
  const box=Object.create({
    getItem(k){return Object.hasOwn(this,k)?this[k]:null},
    setItem(k,v){if(!memory.room)throw new Error('full');this[k]=String(v)},
    removeItem(k){delete this[k]}
  });
  return Object.assign(box,records);
}
memory.room=true;
// Objects made in another context compare by value only as plain text.
export const plain=value=>JSON.parse(JSON.stringify(value));
