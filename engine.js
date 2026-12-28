// Turn screen refreshes into console frames and pictures. Runs in a worker where possible.
// The console makes 60 pictures a second. On a faster screen its half steps fill the gaps.
function play(canvas,rom,odd,split,send){
 const box=machine(rom,odd,send),glass=tube(canvas,160,130),HALF=1000/120;
 const last=new Uint32Array(160*130),recent=[];
 let held=0,tap=0,pulse=0,prev=0,phase=0,done=0,period=HALF*2,waiting=null,timer;
 const changed=(p,q)=>{let n=0;for(let i=0;i<p.length;i++)n+=p[i]!==q[i];return n};
 const words=p=>new Uint32Array(p.buffer,p.byteOffset,last.length);
 // Advance one console frame. Returns the pictures to show, half step first.
 function frame(between){
   const bits=held|tap|(pulse&&16);
   tap=0;pulse=Math.max(0,pulse-1);
   const whole=box.run(bits);
   let half=between&&box.half(bits);
   if(half){
     // Paint sampled at the half step can differ from both sides. Drop it instead of flashing.
     const a=words(half),b=words(whole),step=1.3*changed(last,b)+200;
     if(changed(last,a)>step||changed(a,b)>step)half=null;
   }
   last.set(words(whole));
   return [half,whole];
 }
 function flush(){clearTimeout(timer);if(waiting){glass.show(waiting);waiting=null}}
 return {
   size:glass.size,
   input(bits,tapped,fire){held=bits;tap|=tapped;if(fire)pulse=5},
   clear(){held=tap=pulse=0},
   reset:box.boot,
   tick(now){
     const start=performance.now(),dt=now-prev;
     prev=now;
     if(dt>3&&dt<50){
       recent.push(dt);
       if(recent.length>15)recent.shift();
       if(recent.length>7)period=[...recent].sort((a,b)=>a-b)[recent.length>>1];
     }
     // Lock to the screen when its rate divides evenly, so that no frame is doubled or dropped.
     const even=Math.round(period/HALF*2)/2,rate=even&&Math.abs(period/HALF/even-1)<.05?even:period/HALF;
     if(rate===2){done-=done&1;phase=done}
     const from=done,step=dt>0&&dt<100?Math.max(1,Math.round(dt/period))*rate:rate;
     phase=Math.min(phase+step,from+10);
     const to=done=Math.floor(phase+1e-6);
     if(to===from)return;
     // Safari refreshes pages at 60 Hz on 120 Hz screens, but shows a worker's pictures at once.
     const extra=split&&rate===2;
     for(let i=from+1;i<=to;i++){
       if(i&1){if(i===to)flush();continue}
       clearTimeout(timer);
       const [half,whole]=frame(rate<1.9||extra);
       waiting=null;
       if(i<to&&to-i>1)continue;
       if(half&&(i===to||extra)){glass.show(half);waiting=whole}
       else glass.show(whole);
     }
     if(extra&&waiting)timer=setTimeout(flush,Math.max(0,HALF-(performance.now()-start)));
   }
 };
}
// The worker's end of the page's messages.
function serve(){
 let game;
 onmessage=({data:[name,...a]})=>{
   if(name==='start')game=play(...a,(sound,rate)=>postMessage(['sound',sound,rate],[sound.buffer]));
   else game[name](...a);
   if(name==='tick')postMessage(['ticked']);
 };
 const gl=typeof OffscreenCanvas!=='undefined'&&new OffscreenCanvas(1,1).getContext('webgl');
 postMessage([gl?'ready':'refused']);
}
