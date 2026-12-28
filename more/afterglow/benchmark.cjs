const fs=require('fs');
const api=n=>require('6502.ts/lib/'+n).default;
const s=n=>api('machine/stella/'+n);
(async()=>{
 const image=fs.readFileSync(process.argv[2]),ref=process.argv.includes('--reference');
 const ntsc=process.argv.includes('--ntsc');
 const rate=ntsc?60:50, size=ntsc?262:312;
 const cart=await new (s('cartridge/CartridgeFactory'))().createCartridge(image);
 const board=new (s('Board'))(s('Config').create({tvMode:ntsc?0:1,randomSeed:2,enableAudio:false}),cart);
 const v=board.getVideoOutput(),w=v.getWidth(),h=v.getHeight(),joy=board.getJoystick0();
 const surf=api('video/surface/ArrayBufferSurface');
 v.setSurfaceFactory(()=>surf.createFromArrayBuffer(w,h,new ArrayBuffer(4*w*h)));
 const bus=board.getBus(),write=bus.write.bind(bus);
 let hitCount=0,reads=0,col=0,active=false,next=0,count=0,rays=0,vsyncs=0,vsync=false;
 const angle=ref?0xa7:0xee;
 const read=bus.read.bind(bus);
 bus.read=a=>{
    if(active&&!ref&&(a&8191)===0x1f99)rays++;
    const isMap=active&&!ref&&(a&0x1f00)===0x1800&&cart._banks.indexOf(cart._bank)<4;
    const value=read(a);
    if(isMap){reads++;if(value===0)hitCount++}
    return value;
 };
 bus.write=(a,b)=>{
   write(a,b);
   if(a===0){if(!vsync&&(b&2)&&active)vsyncs++;vsync=(b&2)!==0}
   if(active&&a===angle&&b===next){count++;next=(next+(ref?-2:2))&255}
   if(ref&&a===0xa8){
      if(active&&b===((col+1)&255))rays++;
      col=b;
   }
 };
 board.boot();board.resume();joy.getRight().toggle(true);
 board.tick(2*rate*size*228);
 console.log("start", ref?[bus.peek(163)+256*bus.peek(164),bus.peek(165)+256*bus.peek(166)]:[bus.peek(236),bus.peek(237)]);
 next=(bus.peek(angle)+(ref?-2:2))&255;
 active=true;
 board.tick(20*rate*size*228);
 if(!ref)console.log({reads,hitCount});
 console.log({count,vsyncs,turnsPerSecond:count/20,rays,columnsPerSecond:rays/20});
})();
