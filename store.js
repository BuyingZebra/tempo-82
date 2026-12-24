'use strict';
// Saving and loading: the only part that touches the browser's storage. Records
// are kept on the phone. Session records end when the app is closed.
const Store={
  onFail(){},         // called when something could not be saved
  locked:new Set(),   // damaged records that could not be copied yet

  // An empty record when there is none, or when it is damaged.
  read(key){
    let text=null;
    try{text=localStorage.getItem(key)}catch{}
    if(text===null)return {};
    try{
      const value=JSON.parse(text);
      if(this.isRecord(value))return value;
    }catch{}
    this.rescue(key);
    return {};
  },
  canWrite(key){return !this.locked.has(key)},
  write(key,value){
    try{
      if(!this.canWrite(key))throw new Error('Damaged original not copied yet');
      localStorage.setItem(key,JSON.stringify(value));
      return true;
    }catch{
      this.onFail();
      return false;
    }
  },
  // Damaged text is copied before anything may replace it. If there is no room
  // for the copy, the original is locked instead.
  rescue(key){
    const copy='tempo82.damaged.'+key.replace('tempo82.','');
    try{
      const text=localStorage.getItem(key);
      if(localStorage.getItem(copy)!==text)localStorage.setItem(copy,text);
      this.locked.delete(key);
    }catch{this.locked.add(key)}
  },
  removeWhere(unwanted){
    try{
      for(const key of Object.keys(localStorage))if(unwanted(key))localStorage.removeItem(key);
    }catch{}
  },
  isRecord(value){return !!value&&typeof value==='object'&&!Array.isArray(value)},

  readSession(key){
    try{return JSON.parse(sessionStorage.getItem(key))}catch{return null}
  },
  // Nothing to keep removes the record.
  writeSession(key,value){
    try{
      if(value)sessionStorage.setItem(key,JSON.stringify(value));
      else sessionStorage.removeItem(key);
    }catch{}
  }
};
