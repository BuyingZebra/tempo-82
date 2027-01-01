// The plan and the seven days, with a pretend phone storage and date.
import test from 'node:test';
import assert from 'node:assert/strict';
import {load,memory,plain} from './load.mjs';
let today;
class Day extends Date{constructor(...a){a.length?super(...a):super(today)}static now(){return +new Date(today)}}
const parts=['store.js','plan.js','days.js'];
const open=(when,box=memory())=>{
  memory.room=true;today=when;
  const all=load(parts,'({Days,Plan,Store})',{localStorage:box,sessionStorage:memory(),Date:Day,pad:n=>String(n).padStart(2,'0')});
  all.Days.open();return {...all,box};
};
const receipts=box=>Object.keys(box).filter(k=>k.startsWith('tempo82.log.')).sort();
const WED='2026-12-23T18:00:00',set={amount:5,load:100};

test('opens on today, each day filed under its latest date',()=>{
  const {Days}=open(WED);
  assert.equal(Days.current().day,'WEDNESDAY');
  assert.deepEqual(plain(Days.week.map(d=>d.storage.slice(-5))),['12-20','12-21','12-22','12-23','12-17','12-18','12-19']);
});
test('a receipt stays for a week, then starts blank and the old one is dropped',()=>{
  const {Days,box}=open(WED);Days.selectBeside(2);
  let next=open('2026-12-29T09:00:00',box);next.Days.step(1);
  assert.equal(next.Days.current().selected,2);
  next=open('2026-12-30T09:00:00',box);
  assert.equal(next.Days.current().selected,0);assert.deepEqual(receipts(box),[]);
});
test('stepping onto today after midnight gives a fresh receipt',()=>{
  const {Days,box}=open('2026-12-17T10:00:00');Days.selectBeside(2);
  const w=open(WED,box).Days;today='2026-12-24T00:10:00';
  assert.equal(w.current().day,'WEDNESDAY');w.step(1);
  assert.equal(w.current().storage,'tempo82.log.2026-12-24');assert.equal(w.current().selected,0);
});
test('previous and next go around the list, one day at a time, and are remembered',()=>{
  const {Days,box}=open(WED),count=Days.current().exercises.length;
  Days.selectBeside(-1);assert.equal(Days.current().selected,count-1);
  Days.selectBeside(1);assert.equal(Days.current().selected,0);
  Days.selectBeside(1);Days.selectBeside(1);Days.selectBeside(-1);
  assert.equal(open(WED,box).Days.current().selected,1);
  Days.show(0);Days.selectBeside(-1);assert.equal(Days.current().selected,0);   // Sunday has one
});
test('new numbers are for today: kept when reopened, and next week the plan is back',()=>{
  const {Days,box}=open(WED);Days.selectBeside(-1);Days.selectBeside(-1);
  const was=plain(Days.exercise()),now={sets:was.sets-1,amount:was.amount-2,load:25,rest:75};
  for(const [field,value] of Object.entries(now))Days.change(field,value);
  const again=open(WED,box).Days;assert.deepEqual(plain(again.exercise()),{...was,...now});
  const next=open('2026-12-30T09:00:00',box).Days;next.selectBeside(-1);next.selectBeside(-1);
  assert.deepEqual(plain(next.exercise()),was);
});
test('a changed amount replaces a range or MAX',()=>{
  const {Days,Plan}=open(WED);Days.exercise().display='8-12';assert.equal(Plan.amountDigits(Days.exercise()),'10');
  Days.change('amount',9);assert.equal(Plan.amountDigits(Days.exercise()),'09');
});
test('editing the routine leaves the receipt in use alone',()=>{
  const {Days,box}=open(WED),was=Days.exercise().sets;
  Days.save();assert.equal(Days.changePlan(()=>0,t=>({...t,sets:9})),true);
  assert.equal(Days.exercise().sets,was);
  assert.equal(open('2026-12-30T09:00:00',box).Days.exercise().sets,9);
});
test('what a second copy or an earlier version stored is not overwritten',()=>{
  const a=open(WED),b=open(WED,a.box),key=a.Days.current().storage;
  a.Days.save();
  const old=JSON.parse(a.box[key]);old.exercises[0].done=true;old.exercises[0].actual=[set,null];old.exercises[2].rest=33;
  a.box[key]=JSON.stringify(old);
  b.Days.change('rest',75);b.Days.selectBeside(1);
  const now=JSON.parse(a.box[key]);
  assert.deepEqual([now.exercises[0].done,now.exercises[0].actual,now.exercises[0].rest,now.exercises[2].rest,now.selected],[true,[set,null],75,33,1]);
});
test('a failed save keeps the choices made',()=>{
  const {Days,box}=open(WED);Days.save();memory.room=false;
  Days.change('rest',75);Days.selectBeside(1);Days.change('rest',45);Days.refresh();
  assert.deepEqual(plain(Days.current().exercises.slice(0,2).map(e=>e.rest)),[75,45]);assert.equal(Days.current().unsaved,true);
  memory.room=true;assert.equal(Days.save(),true);
  assert.deepEqual(JSON.parse(box[Days.current().storage]).exercises.slice(0,2).map(e=>e.rest),[75,45]);
});
test('the plan reads as words and digits',()=>{
  const {Plan}=open(WED),t=Plan.builtIn('MONDAY').find(t=>t.title==='Back Squat');
  assert.deepEqual([t.sets,t.amount,t.load,t.rest],[4,5,140,150]);
  assert.equal(Plan.loadText(t),'140 LB');assert.equal(Plan.amountDigits(t),'05');
  assert.equal(Plan.amountDigits({display:'8-12'}),'10');
  for(const day of Plan.days)assert.equal(plain(Plan.usable(Plan.builtIn(day),'x')).length,Plan.builtIn(day).length);
});
