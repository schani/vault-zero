// Run a 6502.ts board several times faster with identical pictures and sound.
// The TIA catches up in long steps, and only when the CPU touches it.
// Skips the collision latches and RSYNC, which the cartridge never uses.
function hurry(board){
 const tia=board._tia,cpu=board._cpu,pia=board._pia,bus=board._bus,cartridge=board._cartridge;
 const queue=tia._delayQueue,frames=tia._frameManager,field=tia._playfield,pcm=tia._pcmAudio,sound=tia._config.pcmAudio;
 const sprites=[tia._missile0,tia._missile1,tia._player0,tia._player1,tia._ball],busy=[];
 // Clocks until each decode table next starts a copy of the sprite.
 const waits=new Map(),ballWait=Uint8Array.from({length:160},(_,i)=>(156-i+160)%160);
 function wait(s){
   if(!s._decodes)return ballWait[s._counter];
   let w=waits.get(s._decodes);
   if(!w){
     w=Uint8Array.from({length:160},(_,i)=>{let n=0;while(!s._decodes[(i+n)%160])n++;return n});
     waits.set(s._decodes,w);
   }
   return w[s._counter];
 }
 function pixels(n){
   busy.length=0;
   for(const s of sprites){
     const w=s._rendering?0:wait(s);
     if(w)n=Math.min(n,w);else busy.push(s);
   }
   for(const s of sprites)if(!busy.includes(s)){
     s.collision=s._collisionMask;
     s._counter=(s._counter+n)%160;
   }
   const drawing=frames.isRendering(),y=frames.getCurrentLine(),out=frames.surfaceBuffer;
   let x=tia._hctr-68;
   const end=x+n;
   if(busy.length){
     for(;x<end;x++){
       field.tick(x);
       for(const s of busy)s.tick(true);
       if(drawing)tia._renderPixel(x,y);
     }
   }else while(x<end){
     field.tick(x);
     const stop=Math.min(end,(x|3)+1);
     field._x=stop-1;
     if(drawing)out.fill(frames.vblank?0xff000000:field.getPixel(tia._colorBk),y*160+x,y*160+stop);
     x=stop;
   }
   tia._hctr+=n;
   return n;
 }
 // Draw up to n clocks of one line.
 function draw(n){
   while(n>0){
     const h=tia._hctr;
     if(tia._hstate)n-=pixels(n);
     else if(h===0||h>=67){tia._tickHblank();tia._hctr++;n--}
     else{const k=Math.min(n,67-h);tia._hctr+=k;n-=k}
   }
 }
 tia._flushLineCache=()=>{
   const cached=tia._linesSinceChange>=2,h=tia._hctr;
   tia._linesSinceChange=0;
   if(cached){tia._hctr=0;draw(h)}
 };
 for(const o of [...sprites,field])o._flushLineCache=tia._flushLineCache;
 function listen(n){
   while(n>0){
     const c=pcm._counter,next=c<=9?9:c<=37?37:c<=81?81:c<=149?149:228;
     if(next-c>=n){pcm._counter=c+n;return}
     n-=next-c;
     if(next===228)pcm._counter=0;
     else{pcm._counter=next;pcm.tick();n--}
   }
 }
 // Clocks until the next delayed register write, at most n.
 function quiet(n){
   for(let i=1;i<n&&i<queue._length;i++)if(queue._queue[(queue._nextIndex+i)%queue._length].nextIndex)return i;
   return n;
 }
 const settled=()=>queue._queue.every(e=>!e.nextIndex);
 let owed=0;
 function catchUp(){
   let n=owed;
   owed=0;
   if(sound)listen(n);
   while(n>0){
     const entry=queue._queue[queue._nextIndex];
     let k=quiet(Math.min(n,228-tia._hctr));
     if(entry.nextIndex){
       queue.execute(tia.constructor._delayedWrite,tia);
       queue._nextIndex=(queue._nextIndex+queue._length-1)%queue._length;
     }
     if(tia._linesSinceChange<2){
       if(tia._movementInProgress){
         k=Math.min(k,4-(tia._hctr&3));
         tia._tickMovement();
       }
       draw(k);
     }else{
       if(tia._hctr===0)cpu.resume();
       tia._hctr+=k;
     }
     queue._nextIndex=(queue._nextIndex+k)%queue._length;
     if(tia._hctr>=228)tia._nextLine();
     n-=k;
   }
 }
 const write=tia.write.bind(tia);
 tia.write=(a,v)=>{catchUp();write(a,v)};
 bus.read=a=>{
   a&=0x1fff;
   return bus._lastDataBusValue=a&0x1000?cartridge.read(a):a&0x80?pia.read(a):tia.read(a);
 };
 bus.write=(a,v)=>{
   bus._lastDataBusValue=v;
   a&=0x1fff;
   if(a&0x1000)cartridge.write(a,v);
   else if(a&0x80)pia.write(a,v);
   else tia.write(a,v);
 };
 // Start and stop between CPU cycles.
 return clocks=>{
   for(let n=clocks/3;n>0;n--){
     if(cpu._halt){
       catchUp();
       // Skip to the end of the line while the CPU waits for the beam.
       if(cpu._halt&&(!cpu._lastResult||cpu._lastResult.cycleType===0)&&settled()){
         const k=Math.min(n-1,((228-tia._hctr)%228/3|0)-1);
         if(k>0){
           owed=3*k;n-=k;
           for(let i=0;i<k;i++)pia._cycleTimer();
         }
       }
     }
     owed+=3;
     if(cpu._halt)catchUp();
     pia._cycleTimer();
     cpu.cycle();
   }
   catchUp();
 };
}
