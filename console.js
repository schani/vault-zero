// Run the cartridge one TV frame at a time.
// A second console draws the view from halfway along each camera move, for 120 Hz screens.
function machine(rom,odd,onAudio){
 const lines=262,at={PX:0x5c,PY:0x5d,Theta:0x5e,SubX:0x60,SubY:0x61,Level:0x62,Mode:0x6a};
 function power(sound){
   const cartridge=new Cartridge(rom);
   const board=new Board(Config.create({tvMode:0,frameStart:36,randomSeed:2,enableAudio:true,pcmAudio:sound}),cartridge);
   const video=board.getVideoOutput(),stick=board.getJoystick0(),w=video.getWidth(),h=video.getHeight();
   const buttons=['Up','Down','Left','Right','Fire'].map(b=>stick['get'+b]());
   // Reuse one picture so that playing allocates nothing.
   const picture=Surface.createFromArrayBuffer(w,h,new ArrayBuffer(4*w*h)).fill(0xff000000);
   const view=new Uint8Array(picture.getUnderlyingBuffer(),17*w*4,130*w*4);
   video.setSurfaceFactory(()=>picture);
   if(sound){
     const pcm=board.getPCMChannel();
     pcm.setFrameBufferFactory(()=>new AudioOutput(new Float32Array(pcm.getFrameSize()),pcm.getSampleRate()));
     pcm.newFrame.addHandler(b=>onAudio(b.getContent(),b.getSampleRate()));
   }
   const tick=hurry(board);
   const objects=['_missile0','_missile1','_player0','_player1','_ball','_playfield'].map(n=>video[n]);
   const ram=board._pia.ram;
   return {
     ram,objects,cartridge,
     // Between frames the cartridge keeps everything in RAM, except what the TIA still holds.
     copy(from){
       ram.set(from.ram);
       objects.forEach((o,i)=>{for(const k in o)if(typeof o[k]!=='function')o[k]=from.objects[i][k]});
     },
     // Stop below the picture, where Frame waits for the beam before it reads the joystick.
     boot(){
       board.boot();board.resume();
       const cpu=board.getCpu();
       while(cpu.state.p!==0xf012||!cpu.isHalt()||video._hctr<216||board.getSubclock())board.tick(1);
     },
     run(bits){
       buttons.forEach((b,i)=>b.toggle(!!(bits&1<<i)));
       tick(lines*228);
       return view;
     }
   };
 }
 const main=power(true),between=power(false);
 // The ray tables only cover even headings. Banks 0 to 8 come in a second version for the odd ones.
 const banks=[between.cartridge._banks,between.cartridge._banks.slice()];
 for(let i=0;i<9;i++)banks[1][i]=odd.subarray(i<<12,i+1<<12);
 function boot(){main.boot();between.boot()}
 boot();
 return {
   boot,main,between,
   run(bits){between.copy(main);return main.run(bits)},
   // Repeat the last frame from half a step back. Null if the camera did not move.
   half(bits){
     const a=between.ram,b=main.ram;
     if(a[at.Level]!==b[at.Level]||a[at.Mode]||b[at.Mode])return null;
     const turn=(b[at.Theta]-a[at.Theta])<<24>>25;
     let moved=turn!==0;
     a[at.Theta]-=turn;
     for(const [whole,part] of [[at.PX,at.SubX],[at.PY,at.SubY]]){
       if(a[whole]===b[whole])continue;
       const from=a[whole]<<8|a[part],to=b[whole]<<8|b[part],back=from-((to-from)<<16>>17);
       a[whole]=back>>8;a[part]=back;
       moved=true;
     }
     if(!moved)return null;
     between.cartridge._banks=banks[b[at.Theta]-turn&1];
     return between.run(bits);
   }
 };
}
