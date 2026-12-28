// Drive engine.js with simulated screens and check which pictures appear when.
const fs=require('fs'),assert=require('node:assert/strict');
const source=fs.readFileSync('engine.js','utf8');
function screen(hz,split,{round=false,stall=0}={}){
 let now=0,n=0,timers=[],id=0;
 const shown=[],picture=v=>new Uint8Array(new Uint32Array(160*130).fill(v).buffer);
 // Every console frame moves, so every frame has a half step.
 const machine=()=>({run:()=>picture(++n*2),half:()=>picture(n*2-1),boot(){}});
 const tube=()=>({show:p=>shown.push([now,new Uint32Array(p.buffer)[0]/2]),size(){}});
 const later=(f,ms)=>{timers.push([now+ms,f,++id]);return id},cancel=i=>timers=timers.filter(t=>t[2]!==i);
 const play=Function('machine','tube','performance','setTimeout','clearTimeout',source+';return play')(machine,tube,{now:()=>now},later,cancel);
 const game=play(null,null,null,split);
 for(let i=1,t=0;t<4000;i++){
   t=1000*i/hz+(stall&&i>hz*2?stall:0);
   for(const due of timers.filter(x=>x[0]<t).sort((a,b)=>a[0]-b[0])){now=due[0];cancel(due[2]);due[1]()}
   now=t;game.tick(round?Math.round(t):t);
 }
 const late=shown.filter(s=>s[0]>1000);
 return {frames:n,rate:late.length/3,late};
}
for(const [hz,split,want,o] of [[60,false,60],[60,true,120],[60,true,120,{round:true}],[59.94,true,120],[120,false,120],[120,true,120,{round:true}],[90,false,90],[144,false,120],[240,false,120],[30,false,30],[75,false,75]]){
 const {frames,rate,late}=screen(hz,split,o),label=hz+(split?' split':'');
 // The first ticks assume 60 Hz until the rate is known.
 assert.ok(Math.abs(frames-240)<8,label+' console frames '+frames);
 assert.ok(Math.abs(rate-want)<=want*.02+1,label+' pictures '+rate);
 for(let i=1;i<late.length;i++)assert.ok(late[i][1]>late[i-1][1],label+' order');
 if([60,120,240].includes(hz)){
   const steps=new Set(late.slice(1).map((s,i)=>s[1]-late[i][1]));
   assert.deepEqual([...steps],[want===60?1:.5],label+' uneven steps '+[...steps]);
 }
 console.log(label.padEnd(10),frames,'console frames,',rate.toFixed(1),'pictures/s');
}
assert.ok(Math.abs(screen(60,true,{stall:70}).frames-240)<6);
assert.ok(screen(60,true,{stall:1500}).frames<160,'caught up after a long stall');
