const fs=require('fs'),api=n=>require('6502.ts/lib/'+n).default;
const st=n=>api('machine/stella/'+n);
const assert=require('node:assert/strict');
const ntsc=process.argv.includes('--ntsc'),size=ntsc?262:312,height=ntsc?25:28;
const rom=fs.readFileSync(ntsc?'Afterglow-NTSC.bin':'Afterglow.bin');
const {PI,round,sin,cos,abs,floor,log2,min,max}=Math;
if(process.argv.includes('stress')){
 // Force every ray to hit on the final step. This is a harness-only map.
 const cells=Buffer.from(Array.from({length:256},(_,i)=>Math.abs((i&15)-8)+Math.abs((i>>4)-8)===7?0:255));
 for(const offset of [0x800,0x1800,0x2800,0x3800,0x5400])rom.set(cells,offset);
}
const maze=rom.subarray(0x800,0x900);
const readPixel=require('6502.ts/lib/machine/stella/tia/palette')[ntsc?'NTSC':'PAL'];
let paths=[],current=[],trace=[],log=[];
let sky=0,checked=0,agreement=0,errors=0,maxHit=0;
const view=new Uint8Array(128);
const page=(i,y)=>rom[0x6000+i*256+y];
function verifyFrame(frame,num){
 const x=view[108],y=view[109],heading=view[110],start=view[118]-height;
 assert.ok(maze[(y>>4)*16+(x>>4)],'camera inside wall');
 const surface=frame.getBuffer();
 for(let col=0;col<40;col++){
   const rad=((heading+col-20)&255)+.5;
   const angle=rad*PI/128;
   const du=cos(angle),dv=sin(angle),u=abs(du),v=abs(dv);
   const dx=du>0?1:-1,dy=dv>0?16:-16;
   const fx=(x&15)^(du>0?15:0),fy=(y&15)^(dv>0?15:0);
   // Check the hardware against the quantized integer traversal and a separate float trace.
   const p=2*round(128*u/(u+v));
   const origin=(x>>4)+16*(y>>4);
   let pos=origin,ix=0,iy=0,side=false,hit=-1,level=1,glint=0,panel=0;
   const visits=[];
   let phase=2*(round((15.5-fx)*(256-p)/32)+round((fy+.5)*p/32));
   for(let k=1;k<=7;k++){
     phase+=p;
     side=phase>=256;
     phase&=255;
     if(side){pos+=dx;ix++}else{pos+=dy;iy++}
     visits.push(pos);
     if(maze[pos])continue;
     hit=pos;
     const n=side?(ix-1)*16+fx:(iy-1)*16+fy;
     const logD=round(9*log2(2*n+1))+round(9*log2(1/(side?u:v)))+round(9*log2(cos((col-19.5)*PI/128)));
     level=min(14,max(1,round(12.2*32/2**(logD/9))));
     glint=+(phase>=round(side?p*.87:256-(256-p)*.13));
     panel=+!!(phase&16);
     maxHit=Math.max(maxHit,k);
     break;
   }
   assert.deepEqual(visits,trace[col]);
   if(hit<0){sky++;side=false;}
   const r=col%20,reg=(col>=20?3:0)+(r<4?0:r<12?1:2);
   const bit=1<<(r<4?r+4:r<12?11-r:r-12);
   const flag=addr=>+!!(view[addr+reg]&bit);
   for(let i=0;i<14;i++)assert.equal(flag(6*i),+(i===14-level),'depth '+[num,col,x,y,heading,i,level]);
   assert.equal(flag(84),+side);
   assert.equal(flag(90),glint);
   if(!ntsc)assert.equal(flag(102),panel);
   let tx=(fx+.5)/u,ty=(fy+.5)/v,precise=origin,ideal=-1;
   for(let k=0;k<7;k++){
     if(tx<ty){precise+=dx;tx+=16/u}else{precise+=dy;ty+=16/v}
     if(!maze[precise]){ideal=precise;break}
   }
   if(ideal===hit)agreement++;
   checked++;
   for(let j=0;j<height;j++){
     const z=start+j, row=z%40-4;
     const active=row>=14-level&&row<14+level;
     const back=page(9,z);
     const planes=[active?page(8,z-(j?1:0)):back,active&&side?page(5,z):0,active&&glint?page(6,z):0,
       active?page(7,z):page(view[121]-240,z),active&&panel?page(8,z):page(view[121]-240,z),
       active?page(8,z):page(9,z+1)];
     if(ntsc){
       planes.splice(4,1);
       if(active){
          if(j)planes[0]=page(7,z-1);
          planes[4]=page(7,z);
       }
     }
     for(let l=0;l<planes.length;l++){
       if(z%40>=20&&z%40<=30&&col>=7&&col<34)continue;
       const expected=readPixel[planes[l]>>1];
       const idx=((ntsc?29:26)+j*planes.length+l)*160+4*col;
       if(surface[idx]!==expected&&++errors<6)console.log("raster",num,col,j,l,expected.toString(16),surface[idx].toString(16));
     }
   }
 }
}
(async()=>{
 const cart=await new (st('cartridge/CartridgeFactory'))().createCartridge(rom);
 const board=new (st('Board'))(st('Config').create({tvMode:ntsc?0:1,frameStart:ntsc?36:43,randomSeed:2,enableAudio:true,pcmAudio:true}),cart);
 const v=board.getVideoOutput(),w=v.getWidth(),h=v.getHeight(),joy=board.getJoystick0();
 const surf=api('video/surface/ArrayBufferSurface'), AudioBuffer=api('tools/AudioOutputBuffer');
 v.setSurfaceFactory(()=>surf.createFromArrayBuffer(w,h,new ArrayBuffer(4*w*h)));
 const frames=+(process.argv[2]||1024),turn=process.argv.includes('turn');
 const controls=process.argv.includes('controls'),path=ntsc?'out/ntsc':'out/pal';
 const stress=process.argv.includes("stress");
 const stream=fs.openSync((controls||stress)?'/dev/null':path+'.rgba','w'),sound=fs.openSync((controls||stress)?'/dev/null':path+'.pcm','w');
 const audio=board.getPCMChannel();
 audio.setFrameBufferFactory(()=>new AudioBuffer(new Float32Array(audio.getFrameSize()),audio.getSampleRate()));
 audio.newFrame.addHandler(buf=>fs.writeSync(sound,Buffer.from(buf.getContent().buffer)));
 const bus=board.getBus(),write=bus.write.bind(bus),read=bus.read.bind(bus);
 const peek=a=>bus.peek(a);
 let f=0,last=0,times={},start=0,rays=0,dt=0,mark=0,budget=0,vs=0,margins=[1e6,1e6],total=0;
 const clock=()=>board._cpuCycles*3+board.getSubclock();
 bus.write=(a,b)=>{
   if(a===0x296){start=clock();budget=b;
      if(stress&&(vs===0||start-vs>2000)){write(236,136);write(237,136);}
   }
   if(a===0&&b===2)vs=clock();
   if(a===1&&b===0){
     for(let j=0;j<128;j++)view[j]=peek(j+128);
     if(f>=2&&f<frames+2)total+=rays;
     trace=paths;paths=[];
     rays=0;
   }
   write(a,b);
 };
 bus.read=a=>{
   if((a&0x1f00)===0x1800&&cart._banks.indexOf(cart._bank)<4)current.push(a&255);
   if((a&8191)===0x1f99){rays++;paths.push(current);current=[];}
   if(a===0x284&&mark!==start){
     mark=start;
     const slack=budget*64-(clock()-start)/3;
     const k=+(vs>0&&start-vs<2000);
     margins[k]=Math.min(margins[k],slack);

   }
   return read(a);
 };
 v.newFrame.addHandler(frame=>{
   const t=clock(); dt=(t-last)/228;last=t;
   if(f>=2&&f<frames+2){
     times[dt]=(times[dt]||0)+1;
     verifyFrame(frame,f);
     if(!controls&&!stress&&!ntsc)log.push([view[108],view[109],view[110],trace]);
     fs.writeSync(stream,Buffer.from(frame.getUnderlyingBuffer()));
   }

   if(stress){
     joy.getRight().toggle(true);joy.getUp().toggle(true);joy.getFire().toggle(true);
     board.getJoystick1().getDown().toggle(true);

   }
   if(controls){
     const other=board.getJoystick1();
     other.getDown().toggle(f<80||f%180<50);
     other.getUp().toggle(f>=80&&f%180>=90&&f%180<140);
     joy.getRight().toggle(f%90<48);
     joy.getLeft().toggle(f%90>=74);
     joy.getUp().toggle(f%90<70);
     joy.getDown().toggle(f%90>=70);
     joy.getFire().toggle(true);
   }
   f++;
 });
 board.boot();board.resume();if(turn)joy.getRight().toggle(true);
 for(let i=0;f<frames+2&&i<frames+50;i++)board.tick(size*228);
 fs.closeSync(stream);board.tick(228*size*2);fs.closeSync(sound);
 console.log({checked,agreement,sky,maxHit,errors});
 console.log(cart.constructor.name,times,cart._hasSC,audio.getSampleRate(),w,h,margins,total);
 assert.equal(times[size],frames);
 assert.equal(cart._hasSC,false);
 assert.equal(total,frames*40);
 if(log.length===1024)fs.writeFileSync('out/trace.json',JSON.stringify(log));
 assert.equal(errors,0);
 assert.ok(margins.every(m=>m>0));
})();
