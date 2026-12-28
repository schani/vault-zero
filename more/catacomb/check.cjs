const fs=require('fs'),mod=n=>require('6502.ts/lib/'+n).default;
const st=n=>mod('machine/stella/'+n);
const assert=require('node:assert/strict');
// 6502.ts only bundles the 8 KiB variant of 3F.
class Large3F extends st('cartridge/AbstractCartridge'){
 constructor(bytes){super();this.bytes=bytes;this.bank=0;}
 setBus(bus){
   bus.event.write.addHandler(()=>{
     if(bus.getLastAddresBusValue()<=63)this.bank=bus.getLastDataBusValue();
   });
   return this;
 }
 read(address){return this.bytes[2048*((address&2048)?255:this.bank)+(address&2047)];}
}
(async()=>{
 const wide=process.argv.includes('--3f'),nx=wide?21:7,ny=wide?11:3;
 const maxX=nx-1,maxY=ny-1;
 const palette=require('6502.ts/lib/machine/stella/tia/palette').NTSC;
 const poses=fs.readFileSync(wide?'build/poses-3f':'build/poses');
 const image=fs.readFileSync(wide?'Catacomb.3F':'Catacomb.bin');
 let previous, maxVisible=0, maxBanks=0,bad=0, seen=new Set();
 const cart=wide?new Large3F(image):await new (st('cartridge/CartridgeFactory'))().createCartridge(image);
 const board=new (st('Board'))(st('Config').create({frameStart:36,randomSeed:2,enableAudio:true,pcmAudio:true}),cart);
 const v=board.getVideoOutput(),w=v.getWidth(),h=v.getHeight(),joy=board.getJoystick0();
 const surf=mod('video/surface/ArrayBufferSurface'), AudioBuffer=mod('tools/AudioOutputBuffer');
 v.setSurfaceFactory(()=>surf.createFromArrayBuffer(w,h,new ArrayBuffer(4*w*h)));
 const compare=process.argv.includes('compare'), trail=process.argv.includes('trail');
 const sweep=process.argv.includes("sweep");
 const frames=+(process.argv[2]||1024), input=process.argv.includes('controls'), stream=fs.openSync(sweep?'/dev/null':'build/v.rgba','w'),sound=fs.openSync(sweep?'/dev/null':'build/a.pcm','w');
 const audio=board.getPCMChannel();
 audio.setFrameBufferFactory(()=>new AudioBuffer(new Float32Array(audio.getFrameSize()),audio.getSampleRate()));
 audio.newFrame.addHandler(buf=>fs.writeSync(sound,Buffer.from(buf.getContent().buffer)));
 const peek=a=>board.getBus().peek(a);
 const bus=board.getBus(),write=bus.write.bind(bus),ram=new Uint8Array(256);
 bus.write=(address,value)=>{
    if(address===0x41&&value===0)for(let i=128;i<256;i++)ram[i]=peek(i);
    write(address,value);
 };
 let f=0,last=0,times={},n=0;
 v.newFrame.addHandler(frame=>{
    const t=board._cpuCycles*3+board.getSubclock(),dt=(t-last)/228;
    if(f>=2&&f<frames+2) times[dt]=(times[dt]||0)+1;
    last=t;
    if(f<4) console.log('Frame',f,dt,peek(235),peek(242));
    if(f>=2&&f<frames+2)fs.writeSync(stream,Buffer.from(frame.getUnderlyingBuffer()));
    if(f>=2&&f<frames+2){
      const pixels=frame.getBuffer(),bank=ram[0xf2],offset=wide?2048*bank:4096*bank;
      const pose=wide?bank:(bank-1)*3+((ram[0xc1]-240)*256+ram[0xc0])/1152;
      seen.add(pose);
      const visible=new Set();
      if(wide){
        const rows=ram.slice(128,192);
        assert.equal(rows[0],pose);
        assert.ok(!rows.includes(255));
        if(compare&&f>6){
          if(trail)assert.deepEqual(rows.slice(1),previous.slice(0,63));
          else assert.ok(rows.every(id=>id===pose));
        }
        previous=rows;
        maxBanks=Math.max(maxBanks,new Set(rows).size);
      }
      for(let row=0;row<64;row++){
        const active=wide?ram[128+row]:pose;
        const y=wide?row:ram[0xbf-row];
        for(let plane=0;plane<3;plane++){
          const color=plane?image[(wide?active*2048:offset)+(ram[0xe5+plane*2]-240)*256+ram[0xe4+plane*2]+y]:ram[0xea];
          const rgb=palette[color>>1];
          for(let x=plane?0:2;x<40;x++){
            const k=x%20,reg=(x<20?0:3)+(k<4?0:k<12?1:2);
            const bits=poses[active*1152+(plane*6+reg)*64+y];
            const bit=k<4?k+4:k<12?11-k:k-12;
            if(!(bits&(1<<bit)))continue;
            visible.add(active);
            const start=(3*row+plane)*160+4*x;
            for(let p=start;p<start+4;p++)
              if(pixels[p]!==rgb&&++bad<4)console.log('Mismatch',f,pose,row,plane,x,rgb.toString(16),pixels[p].toString(16));
          }
        }
      }
      maxVisible=Math.max(maxVisible,visible.size);
    }
    if(compare){
      const t=(f-4+128)%128;
      joy.getLeft().toggle(f>=4&&(t<16||t>=80&&t<96));
      joy.getRight().toggle(f>=4&&t>=32&&t<64);
      joy.getUp().toggle(f>=4&&(t>=18&&t<24||t>=82&&t<88));
      joy.getDown().toggle(f>=4&&t>=49&&t<61);
      board.getJoystick1().getFire().toggle(trail&&f>=4);
    }
    if(sweep){
      // Start at the upper left, then traverse each row in alternating directions.
      const t=f-30, step=(wide?2:6)*maxX+3;
      const row=Math.floor(t/step), down=t%step===step-1;
      joy.getUp().toggle(t<0);
      joy.getDown().toggle(down&&row<maxY);
      joy.getRight().toggle(t>=0&&row<ny&&!down&&row%2===0);
      joy.getLeft().toggle(t<0||row<ny&&!down&&row%2===1);
    }
    if(input&&f<frames+2){
      const second=board.getJoystick1();
      if(f===4){joy.getUp().toggle(true);second.getLeft().toggle(true)}
      if(f===18){
        assert.equal(peek(0xf6),0);
        assert.equal(peek(0xee),maxX/2);
        assert.ok(peek(0xf3));
        joy.getUp().toggle(false);second.getLeft().toggle(false);
        joy.getDown().toggle(true);
      }
      if(f===42){
        assert.equal(peek(0xf6),maxY);
        assert.equal(peek(0xee),maxX/2);
        joy.getDown().toggle(false);
        joy.getUp().toggle(true);joy.getRight().toggle(true);
      }
      if(f===68){
        assert.equal(peek(0xee),maxX);
        assert.equal(peek(0xf6),0);
        assert.equal(peek(0xf2),wide?maxX:3);
        joy.getUp().toggle(false);joy.getRight().toggle(false);
        joy.getDown().toggle(true);joy.getLeft().toggle(true);
      }
      if(f===112){
        assert.equal(peek(0xee),0);
        assert.equal(peek(0xf6),maxY);
        assert.equal(peek(0xf2),wide?maxY*nx:5);
        joy.getLeft().toggle(false);joy.getDown().toggle(false);joy.getFire().toggle(true);
      }
      if(f===116)joy.getFire().toggle(false);
      if(f===204){
        assert.ok(wide?peek(0xf2)>=240&&peek(0xf2)<249:peek(0xf2)>=11&&peek(0xf2)<=13);
        board.getControlPanel().getResetButton().toggle(true);
      }
      if(f===208){
        assert.equal(peek(0xf3)|peek(0xeb)|peek(0xec)|peek(0xed),0);
        board.getControlPanel().getResetButton().toggle(false);
      }
    }
    f++;
 });
 board.boot(); board.resume();
 while(f<frames+2&&n++<frames+50)board.tick(262*228);
 fs.closeSync(stream);
 board.tick(228*262*2);
 fs.closeSync(sound);
 console.log('Max visible',maxVisible,'Max simultaneous poses',maxBanks,'Poses',seen.size,'pixel errors',bad);
 console.log(cart.constructor.name,f,times,cart._hasSC,audio.getSampleRate());
 assert.equal(times[262],frames);
 if(!wide)assert.equal(cart._hasSC,false);
 assert.equal(bad,0);
 if(sweep){
    for(let i=0;i<nx*ny;i++)assert.ok(seen.has(i),'Missing orientation '+i);
 }else if(!input&&frames>=1024){
    for(let i=0;i<nx;i++)assert.ok(seen.has(nx*(maxY/2)+i));
    if(wide)assert.ok(maxVisible>=19);
    for(let i=0;i<ny;i++)assert.ok(seen.has(nx*i+maxX/2));
    for(let i=0;i<24;i++)assert.ok(seen.has(nx*ny+i));
 }
})()


