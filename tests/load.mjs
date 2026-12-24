// Loads one part of the app by itself, with no page.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
export const load=(file,name,globals={})=>vm.runInNewContext(
  readFileSync(new URL('../'+file,import.meta.url),'utf8')+';'+name,{setTimeout,clearTimeout,Date,...globals});
