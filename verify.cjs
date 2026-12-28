const fs=require('fs'),api=n=>require('6502.ts/lib/'+n).default;
const st=n=>api('machine/stella/'+n), assert=require('node:assert/strict');
const ntsc=process.argv.includes('--ntsc'),mode=ntsc?'NTSC':'PAL',size=ntsc?262:312;
const rom=fs.readFileSync('VaultZero-'+mode+'.bin');
const {sprites,scaleCount,grade,split,factors}=require('./art.cjs')(ntsc);
// Measure the illuminated pixels after TIA expansion, including sparse poses.
for(const id of [0,1,2,3,5,6,7,8,9,10,11,12]){
 let width=0,height=0,lastStem=0;
 const shapes=new Set();
 for(let distance=129;distance>=0;distance--){
   const size=grade(distance),[mask]=sprites[id*scaleCount+size];
   const occupied=mask.reduce((a,b)=>a|b,0).toString(2).replace(/0+$/,'');
   const w=occupied.length*factors[size],h=mask.filter(Boolean).length;
   if(width){
     assert.ok(w>=width&&w-width<=4,'width step '+[id,distance,width,w]);
     assert.ok(h>=height&&h-height<=(id>=5&&id<=7?1:2),'height step '+[id,distance,height,h]);
   }
   if(id===5&&h>4){
     const stem=mask.filter(Boolean).at(-2);
     const thickness=stem.toString(2).replaceAll('0','').length*factors[size];
     assert.ok(thickness>=lastStem,'key stem shrank at '+distance);
     lastStem=thickness;
   }
   shapes.add(mask.join());
   width=w;height=h;
 }
 assert.equal(shapes.size,10,'scale count '+id);
}
(async()=>{
 const cart=await new (st('cartridge/CartridgeFactory'))().createCartridge(rom);
 const board=new (st('Board'))(st('Config').create({tvMode:ntsc?0:1,frameStart:ntsc?36:43,randomSeed:2,enableAudio:true,pcmAudio:true}),cart);
 const v=board.getVideoOutput(),w=v.getWidth(),h=v.getHeight(),joy=board.getJoystick0();
 const surf=api('video/surface/ArrayBufferSurface'), AudioBuffer=api('tools/AudioOutputBuffer');
 v.setSurfaceFactory(()=>surf.createFromArrayBuffer(w,h,new ArrayBuffer(4*w*h)));
 const bus=board.getBus(),write=bus.write.bind(bus),read=bus.read.bind(bus),peek=a=>bus.peek(a);
 const clock=()=>board._cpuCycles*3+board.getSubclock();
 const bank=()=>cart._banks.indexOf(cart._bank);
 let f=0,last=0,mark=0,start=0,budget=0,vs=0,margins=[1e6,1e6],rays=0,times={},total=0;
 const {tracks,playlist}=require('./score.cjs');
 const song=()=>tracks[playlist[bank()===13?peek(234)+3:peek(226)]];
 let playing,position,effect=false,notes=0;
 const frames=+(process.argv[2]||120);
 const play=process.argv.includes('play'),save=process.argv.includes('save');
 const shortcut=process.argv.includes('shortcut');
 const navigate=require('./drive.cjs');
 const tape=[],views=[];
 const corner=process.argv.includes('corner'),rear=process.argv.includes('rear');
 const stress=process.argv.includes('stress'),retry=process.argv.includes('retry');
 const {decks,point,xy,paints,grids,solid}=require('./maps.cjs');
 const cells=decks.flatMap((rows,d)=>[...rows.join('')].flatMap((c,i)=>c==='#'||'0123'.includes(c)?[]:[[d,...xy(i+(d&1)*128)]]));
 let finished=0,count=0,cmd=0,lost=0,restart=0,blocked=0,damage=0,before=[];
 let twins=0,mixed=0,secondHits=0,pairedCharge=0,second,range,angle,dist,row,wallChecks=0;
 const buckets=[],materials=[];
 const hues=ntsc?[144,176,192,32,64]:[176,112,80,32,96];
 let shots=0,misses=0,rounds=0,boltLines=0,flight=0,previousArmor=6,launch=[];
 let primary,aim,panel,paintChecks=0,twoColors=0,threeColors=0;
 const top=ntsc?36:54,repeat=ntsc?2:3;
 const crop=data=>Buffer.from(data.buffer,data.byteOffset+(ntsc?23:32)*w*4,w*(ntsc?126:140)*4);
 const layers=[0,0,1,2,2,3,3,4,4,5,6,6,7,7,8,9,10,11,12];
 const depthAt=y=>layers[Math.max(0,Math.min(18,y,40-y))];
 // Independently follow each ray through the map. Check that the two
 // recessed edges use the hit's tile coordinate and corrected distance.
 const band=[],rowStart=[];
 for(let i=0;i<20;i++){
   rowStart.push(band.length);
   const d=Math.min(i,19-i);
   band.push(1+2*i);
   if(![1,2,3,4,6].includes(d))band.push(1+2*i);
   band.push(2+2*i,2+2*i,2+2*i);
 }
 rowStart.push(band.length);
 const faces=new Set(),insets=[],lips=[];
 let projected,recesses=0,pairs=0,distant=0;
 const wide=[];
 function checkRay(col,index,wall,lip,inset){
   const {abs,cos,sin,PI,round}=Math;
   const x=peek(220),y=peek(221),heading=peek(222),grid=grids[peek(226)>>1];
   const angle=(heading+col-19.5)*PI/128,dx=cos(angle),dy=sin(angle);
   const p=2*round(128*abs(dx)/(abs(dx)+abs(dy)));
   const fx=dx>0?x&15:15-(x&15),fy=dy<0?y&15:15-(y&15);
   let phase=2*(round((fx+.5)*(256-p)/32)+round((fy+.5)*p/32)),cell=(x>>4)+(y&240);
   const scale=22.4*32/2**((index+55-8)/37.796875);
   const layer=h=>layers[Math.max(0,Math.min(18,21-round(h)))];
   if(wall!==layer(Math.max(5,scale)))throw Error('height '+[count,col,index,wall]);
   const correction=round(-37.796875*Math.log2(cos((col-19.5)*PI/128)));
   for(let step=0;step<24;step++){
     phase+=p;
     const vertical=phase>=256;
     phase&=255;
     const next=cell+(vertical?Math.sign(dx):16*Math.sign(dy));
     if(!solid(grid[next])){cell=next;continue;}
     if((index-8+correction===246)!==(step>=5))throw Error('range '+[col,index,step]);
     const span=vertical?p:256-p,mid=(vertical?0:p)+span/2;
     const u=Math.abs(phase-mid-.5)-.5,width=round(span*(vertical ? .30 : .34));
     if(u>=width||u*4<width)break;
     const offset=vertical===(u*2>=width)?36:0;
     const outer=layer(Math.max(4,scale*.70)),inner=layer(scale*.51/2**(offset/37.796875));
     if(lip!==outer||inset!==inner||lip<wall||inset<lip)
       throw Error('projection '+[mode,count,col,index,wall,lip,inset,outer,inner]);
     if(wall>0&&(wall===lip||lip===inset))throw Error('lost wall detail '+[col,index,wall,lip,inset]);
     if(lip<inset){
       if(index-8+correction>=183)distant++;
       faces.add(vertical);
       recesses++;
     }
     return;
   }
   if(lip!==-1||inset!==-1)throw Error('unexpected recess '+[count,col,lip,inset]);
 }
 const painted=(depth,x)=>depth>=buckets[x]&&(depth<lips[x]||depth>=insets[x]);
 const samples=[3,14,25,35];
 const depths=new Set();
 const edgeSeed=process.argv.find(a=>a.startsWith('--edge-seed='))?.split('=')[1];
 const radius=edgeSeed?5:4;
 let lastRay=0,seed=Number(edgeSeed??200);
 function rng(n){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   return (seed>>>8)%n;
 }
 const input=cmd=>['Up','Down','Left','Right','Fire'].forEach((b,i)=>joy['get'+b]().toggle(!!(cmd&1<<i)));
 const bytes=(a,n)=>[...Array(n)].map((_,i)=>peek(a+i));
 const path='out/'+mode,recording=rear?path+'-turn':path;
 const stream=fs.openSync(!save?'/dev/null':recording+'.rgba','w'),sound=fs.openSync(!save?'/dev/null':recording+'.pcm','w');
 const audio=board.getPCMChannel();
 audio.setFrameBufferFactory(()=>new AudioBuffer(new Float32Array(audio.getFrameSize()),audio.getSampleRate()));
 audio.newFrame.addHandler(buf=>fs.writeSync(sound,Buffer.from(buf.getContent().buffer)));
 let pixels=0,reverse=0,picture=false;
 const colors=require('6502.ts/lib/machine/stella/tia/palette')[mode];
 const red=colors[ntsc?37:53],gold=colors[22];
 let snapshot,still;
 const shades=new Set();
 const pistolRise=ntsc?[11,11,10,10,10,11,11,11,12,12,12]:[11,11,10,10,10,11,11,12,12,12];
 const rapidRise=ntsc?[11,11,10,10,11,11,12]:[11,11,10,10,11,12];
 function checkPicture(frame){
   const [ink,walk,shake,buckets,lips,insets]=snapshot;
   const data=frame.getBuffer(),pic=crop(data);
   const flash=shake?(ntsc?64:96)+[0,2,4,6,10][Math.floor((shake-1)/3)]:0;
   const sky=colors[flash>>1],floor=colors[(flash|2)>>1];
   // Check the muzzle and two rows of steel on the actual cartridge output.
   const view=views.at(-1),dual=view[10]===2,rapid=!(view[5]&64);
   const age=(rapid?(ntsc?8:7):(ntsc?15:13))-view[11];
   const rise=rapid?rapidRise:pistolRise;
   const tip=dual?(age<(rapid?4:5)?16:17):2+(rise[age]??(12+((walk>>3)&1)));
   const metal=dual?(tip===17?[14,4,14]:[14,14,4]):[rapid?hues[2]+10:14,8,4];
   if(play&&views.length===1){
     // Both pairs of boots must touch the floor below the rear wall.
     for(const [x,foot] of [[54,13],[59,13],[94,14],[102,14]]){
       const y=top+rowStart[foot+1]-(x<80?1:2);
       assert.equal(data[(y-1)*160+x],colors[7],'missing boot at '+x);
       assert.equal(data[y*160+x],floor,'floating boot at '+x);
     }
   }
   for(let i=0;i<3;i++){
     const x=dual&&tip===17&&i===2?70:80;
     const pixel=data[(top+rowStart[tip+i]-1)*160+x];
     assert.equal(pixel,colors[metal[i]>>1],'barrel '+[mode,count,dual,rapid,age,tip,i]);
   }
   // Check every exposed playfield pixel, including the four in-line color writes.
   // Sprites can cover the wall starting one or two lines into a row.
   for(let y=0;y<band.length;y++){
     const base=(top+y)*160,depth=depthAt(band[y]);
     const bg=y<rowStart[9]+1?sky:floor;
     for(let x=0;x<160;x++){
       const k=x>>2,wall=depth>=buckets[k]&&(depth<lips[k]||depth>=insets[k]);
       const paint=ink[x<34?0:x<88?1:x<124?2:3];
       const expected=wall?colors[paint>>1]:bg;
       if(data[base+x]!==expected){
         if(view[10]||view[17]||peek(248)===2||x>=60&&x<104&&y>=rowStart[8]-1)continue;
         throw Error('raster '+[mode,count,x,y,depth,buckets[x>>2],paint,2*colors.indexOf(data[base+x]),2*colors.indexOf(expected)]);
       }
       pixels++;
       if(wall){shades.add(paint);paintChecks++;}
     }
   }
   if(corner){
     // A fixed camera must produce the same pixels on consecutive frames.
     if(!still)still=Buffer.from(pic);
     else assert.ok(still.equals(pic),'flickering corner '+[mode,count]);
     for(let y=38;y<60;y++)assert.notEqual(data[(top+y)*160+52],colors[0],'ceiling in corner');
     assert.notEqual(data[(top+48)*160+24],data[(top+48)*160+52],'faces indistinguishable');
     if(f===4)fs.writeFileSync(path+'-corner.rgba',pic);
   }
   if(rear&&f===4)fs.writeFileSync(path+'-rear.rgba',pic);
   const hud=top+band.length+1,end=hud+3+repeat*5;
   for(const y of [top-1,hud,hud+2,end,end+1]){
     for(let x=0;x<160;x++){
       if(data[y*160+x]!==((y===top-1)?sky:colors[0]))throw Error('border '+[mode,count,x,y,data[y*160+x].toString(16)]);
     }
   }
   for(let y=hud+3;y<end;y++){
     for(let x=0;x<160;x++){
       const c=data[y*160+x];
       if(c!==colors[0]&&c!==(x<52?red:x<80?colors[0]:gold))throw Error('HUD '+[mode,count,x,y,c.toString(16)]);
     }
   }
 }
 bus.write=(a,b)=>{
   if(a>=0x15&&a<=0x1a&&(bank()===11||bank()===13)){
     const i=1-(a&1),kind=a-0x15>>1;
     // Combat sounds take over the second voice.
     if(a===0x15)effect=bank()===11&&!!(peek(248+1)||peek(210)>=56);
     if(!i||!effect){
       const s=song().voices[i],note=s.Notes[peek(246)],at=(note>>5)*8+peek(251);
       const expected=kind===0?s.Ctl[at]:kind===1?(s.Fixed[at]||note)&31:s.Vol[at];
       assert.equal(kind===1?b&31:b,expected,'music '+[mode,count,a,peek(246),peek(251)]);
       notes++;
     }
   }
   // The last write of each ray is the silhouette. A recess adds two
   // earlier toggles on the same ray, even when the edges coincide.
   if(((a>=128&&a<176)||(a>=56&&a<62)||(a>=182&&a<206))&&bank()===8){
     const depth=a>=182?8+Math.floor((a-182)/6):a<128?12:Math.floor((a-128)/6);
     const toggle=a>=194?b^peek(a):0;
     if(toggle&(toggle-1)){
       // Long rays write a pair of silhouette bits before the optional recess.
       if(depth===10){
         wide.push(buckets.length);
         for(let n=0;n<2;n++){
           buckets.push(depth);lips.push(-1);insets.push(-1);
           materials.push(hues[paints[panel]]);
         }
         panel=undefined;lastRay=rays;
       }else{
         assert.equal(depth,11);
         for(let k=buckets.length-2;k<buckets.length;k++){lips[k]=11;insets[k]=12;}
       }
     }else if(lastRay!==rays){
       buckets.push(depth);
       insets.push(-1);lips.push(-1);
       materials.push(hues[paints[panel]]);
       panel=undefined;lastRay=rays;
     }else{
       const k=buckets.length-1;
       insets[k]=lips[k];lips[k]=buckets[k];buckets[k]=depth;
     }
     if(projected!=null){
       const k=buckets.length-1;
       checkRay(k,projected,depth,lips[k],insets[k]);
       projected=undefined;
     }
   }
   if((a===5||a===4)&&bank()===12&&peek(243)>=(a===5?1:2)){
     const index=a===5?grade(range):Math.max(split,grade(dist));
     assert.equal(({0:1,5:2,7:4})[b&7],factors[index],'sprite width '+[count,a,index]);
   }
   if(a===0x1c&&(bank()===14||bank()===15)&&peek(243)&&primary>=4){
     const id=primary===7&&!(peek(228)&16)?9:primary+1;
     const y=bank()===14?0:row;
     assert.equal(b,sprites[id*scaleCount+grade(range)][0][y],'object row '+[count,id,range,y]);
   }
   if(a===0x1d&&bank()===14&&(b&2)){
     assert.ok(peek(176)>0&&row>=9&&row<=12,'unexpected missile');
     boltLines++;
   }
   if(a===0x1b&&row===8&&bank()===15&&peek(243)!==2&&!peek(237))assert.equal(b,0,'center sprite');
   if(a===0x1b&&bank()===15){
     if(peek(243)===2&&second<4&&row<=15){
       const size=Math.max(split,grade(dist)),foot=size===split?14:13;
       if(row===foot)assert.ok((b&0xc0)&&(b&0x1f),'missing second guard boots');
       if(row>foot)assert.equal(b,0,'second guard below floor');
     }
     row++;
   }
   if(a===0x296){
     start=clock();budget=b;
     if(bank()===9){
       if(rear&&count<30){
         write(220,198);write(221,104);write(222,126);
         write(226,0);write(227,0);write(228,224);write(233,6);write(234,0);
       }else if(rear){
         cmd=count<95?8:count<114?0:1;
       }else if(corner){
         // Face the northwest corner of the starting room.
         write(220,42);write(221,32);write(222,158);
         write(226,0);write(227,0);write(228,255);write(233,6);write(234,0);
       }else if(stress){
         // Substitute only input state and a legal camera pose in the stress test.
         const [d,x,y]=cells[count%cells.length];
         write(220,x+rng(2*radius+1)-radius);write(221,y+rng(2*radius+1)-radius);write(222,rng(128)*2);
         write(226,d);write(227,d&2?4:0);write(228,255);write(233,6);write(234,0);
         for(let n=229;n<=232;n++)write(n,3);
         write(176,count%3?0:2+count%(ntsc?22:18));
         write(179,(peek(222)+count%39-19)&255);write(236,count&128);
         write(237,0);cmd=count%100<5?18:rng(2)?21:25;
         if(count<4){
           const [ex,ey]=point(count,'E');
           write(220,ex);write(221,ey);write(226,count);write(227,count&2?4:0);
           write(228,240);write(176,0);cmd=0;
         }
         if(count%1000===7){
           // Aim at the farther guard with both guards in the viewport.
           write(220,40);write(221,40);write(222,246);write(223,0);
           write(226,0);write(227,0);cmd=16;
         }
       }else cmd=play||shortcut?navigate(count,a=>a===240?primary:a===241?aim:peek(a),ntsc):count===10||lost===30?16:0;
       if(retry&&count>600)board.getControlPanel().getResetButton().toggle(count<620);
       wide.length=materials.length=buckets.length=insets.length=lips.length=lastRay=0;
       // Separate direction reversals from additional button changes. Stella
       // spreads simultaneous input transitions over the next video frame.
       const old=tape.at(-1)||0;
       if(((cmd^old).toString(2).match(/1/g)||[]).length>2)cmd&=old;
       input(cmd);tape.push(cmd);count++;
     }else if(bank()===11){
       // Save targeting data before the raster reuses the same RAM.
       primary=peek(240);aim=peek(241);
       before=bytes(229,4);range=peek(242);[second,angle,dist]=bytes(215,3);
     }
   }
   if(a===0&&b===2)vs=clock();
   if(a===0&&b===0&&vs&&(bank()===11||bank()===13))assert.equal(clock()-vs,3*228,'vertical sync');
   if(a===1&&b===0){
     if(bank()===15){
       const [x,y,a]=bytes(220,3),d=peek(226);
       for(const col of wide){
         assert.equal(col%2,0);
         const corr=Math.round(-37.796875*Math.log2(Math.cos((col-19.5)*Math.PI/128)));
         checkRay(col,254-corr,10,lips[col],insets[col]);
       }
       pairs+=wide.length;
       assert.ok([40,41,42].includes(rays+wide.length),'ray count '+rays);
       total+=rays;row=1;
       // Each accumulated bucket must agree with the original ray hit.
       for(let y=1;y<=40;y++)for(let x=0;x<40;x++){
         const k=x%20,j=(x<20?0:3)+(k<4?0:k<12?1:2);
         const mask=1<<(k<4?k+4:k<12?11-k:k-12);
         const depth=depthAt(y);
         const covered=depth===12||!!(peek(128+6*depth+(depth>=8?6:0)+j)&mask);
         if(covered!==painted(depth,x))throw Error('coverage '+[count,y,x,buckets[x],depth]);
         wallChecks++;
       }
       assert.equal(buckets.length,40);
       for(const h of buckets)depths.add(h);
       const ink=[234,235,252,244].map(peek);
       ink.forEach((c,i)=>assert.ok([6,10].includes(c-materials[samples[i]]),'face color '+[count,i,c,materials[samples[i]]]));
       const visible=new Set(ink.map(c=>c&240)).size;
       if(visible===2)twoColors++;
       if(visible===3)threeColors++;
       const seen=peek(243);
       if(seen===2){
         assert.ok(second<8&&primary!==second&&range<=dist);
         if(primary<4&&second<4){
           twins++;
           if(peek(229+primary)>=8&&peek(229+second)>=8)pairedCharge++;
         }else if(primary<4||second<4)mixed++;
       }
       for(let i=0;i<4;i++){
         if((peek(229+i)&7)<(before[i]&7)){
           assert.ok((seen&&primary===i)||(seen===2&&second===i),'invisible guard hit');
           if(second===i)secondHits++;
         }
       }
       if(stress&&count<=4){
         assert.equal(d,count-1,'locked lift');
         assert.equal(peek(228)&16,16);
       }
       if(stress&&count%1000===8){
         assert.equal(seen,2);
         assert.equal(peek(229)&7,3);
         assert.equal(peek(230)&7,2);
       }
       const tile=decks[d][(y>>4)&7][x>>4];
       assert.notEqual(tile,'#','solid '+[count,d,x,y,a,cmd]);
       if(lost)restart++;
       if(rays+wide.length>40&&!peek(243)){
         blocked++;
         if(cmd&16)assert.deepEqual(bytes(229,4).map(h=>h&7),before.map(h=>h&7),'hit through wall');
       }
       const timer=peek(176);
       if(!stress){
         if(timer&&timer<(ntsc?24:20)){
           const turn=Math.abs(((peek(179)-a+128)&255)-128);
           if(turn<20)assert.ok((peek(180)&31)>0,'missing round');
         }
         if(flight===1&&d===launch[2]){
           const hit=Math.max(Math.abs(launch[0]-x),Math.abs(launch[1]-y))<8;
           assert.equal(peek(239)===15,hit,'shot landing '+[count,x,y,...launch]);
           if(tile!=='M')assert.equal(peek(233),previousArmor-Number(hit),'armor on impact');
           if(!hit)misses++;
         }
         if(timer===(ntsc?24:20)){
           shots++;
           const shooter=peek(236)&3;
           assert.ok((seen&&shooter===primary)||(seen===2&&shooter===second),'unseen shooter');
           assert.deepEqual(bytes(177,2),[x,y]);
           launch=[x,y,d];
         }
         previousArmor=peek(233);flight=timer;
       }
       if(peek(239)===15)damage++;
       views.push([count,d,x,y,a,peek(228),peek(233),primary,aim,range,seen,peek(237),second,angle,dist,timer,peek(239),peek(180)&31]);
       snapshot=[ink,peek(238),peek(239),buckets.slice(),lips.slice(),insets.slice()];
       picture=true;boltLines=0;
       if((cmd&18)===18){reverse++;assert.ok(peek(237)>0);}
     }else if(peek(234)===3)finished++;
     else if(peek(234)===2)lost++;
     rays=0;
   }
   write(a,b);
 };
 bus.read=a=>{
   if((a&8191)>=0x1e00&&(a&8191)<0x1f08&&bank()===8)projected=(a&8191)-0x1e00;
   if((a&0x1f00)===0x1e00&&bank()<8){panel=(a&255)+(bank()&4)*64;}
   if((a&8191)===0x1fe8&&bank()<8)rays++;
   if(a===0x284&&mark!==start){
     mark=start;
     const slack=budget*64-64-(clock()-start)/3;
     const k=+(vs>0&&start-vs<2000);
     if(slack<0&&margins[k]>slack)console.log('overrun',f,slack,k,bytes(220,12));
     margins[k]=Math.min(margins[k],slack);
   }
   return read(a);
 };
 v.newFrame.addHandler(frame=>{
   if(picture){
     assert.equal(row,21);
     assert.equal(!!boltLines,!!views.at(-1)[17],'missile scanlines');
     if(boltLines)rounds++;
     checkPicture(frame);picture=false;
   }
   if(play||shortcut||retry){
     // Steps must advance at the track's tempo. A new track starts at the top.
     const now=song(),at=[peek(246),peek(251)];
     if(f>2&&at.join()!=='0,0'){
       const lengths=ntsc?now.frames:now.pal,next=[...position];
       // The last frame of a lost floor has already restarted the counter.
       assert.ok(now===playing||position.join()==='0,0','track changed without a restart');
       if(++next[1]===lengths[next[0]%lengths.length]){next[0]=next[0]+1&255;next[1]=0;}
       assert.deepEqual(at,next,'tempo');
     }
     playing=now;position=at;
   }
   const t=clock(),dt=(t-last)/228;last=t;
   if(f>=2){times[dt]=(times[dt]||0)+1;}
   if(save)fs.writeSync(stream,crop(frame.getBuffer()));
   f++;
 });
 board.boot();board.resume();
 for(let i=0;f<frames&&i<frames+50&&finished<90;i++)board.tick(size*228);
 fs.closeSync(stream);fs.closeSync(sound);
 if(rear&&frames>=162){assert.equal(peek(226),1);assert.ok(depths.size>=5);}
 if(shortcut){
   assert.ok(finished,'did not reach lift');
   for(let d=0;d<4;d++){
     const last=views.findLast(v=>v[1]===d);
     assert.equal(last[5]&20,4,'exit with key and optional sentry alive');
   }
 }
 if(play){
  fs.writeFileSync(path+'.joy',Buffer.from(tape));
  fs.writeFileSync(path+'.json',JSON.stringify(views));
 }
 console.log(cart.constructor.name,times,cart._hasSC,audio.getSampleRate(),w,h,margins,total,finished);
 console.log({pairs,distant,recesses,shots,rounds,damage,misses,depths:[...depths].sort((a,b)=>a-b).join(','),blocked,lost,restart,reverse,pixels,wallChecks,paintChecks,twoColors,threeColors,shades:shades.size,twins,mixed,pairedCharge,secondHits});
 if(play){
   assert.equal(shades.size,10);
   assert.equal(faces.size,2);
   assert.ok(pairs>0&&distant>0&&depths.size===11&&shots>0&&misses>0&&rounds>0);
   assert.ok(twoColors>0&&threeColors>0&&finished>0&&damage&&twins&&mixed&&pairedCharge);
   for(let d=0;d<4;d++)assert.ok(views.some(v=>v[1]===d&&!(v[5]&31)));
   assert.ok(views.some(v=>v[1]===0&&!(v[5]&64)));
 }
 assert.ok(notes>0);
 if(stress)assert.ok(blocked>0&&reverse>0&&secondHits>0);
 if(retry){assert.ok(lost&&restart);assert.equal(peek(234),1);}
 assert.equal(cart._hasSC,false);
 assert.ok(margins.every(m=>m>0));
 assert.equal(times[size],f-2);
})();
