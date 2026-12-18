const display=require('./display.cjs');
const fs=require('fs'),api=n=>require('6502.ts/lib/'+n).default;
const st=n=>api('machine/stella/'+n), assert=require('node:assert/strict');
const ntsc=process.argv.includes('--ntsc'),mode=ntsc?'NTSC':'PAL',size=ntsc?262:312;
const rom=fs.readFileSync('VaultZero-'+mode+'.bin');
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
 const [step,age,leadPitch,lead,volume]=require('./score.cjs')(ntsc);
 const music=process.argv.includes('music');
 const frames=+(process.argv[2]||120);
 const play=process.argv.includes('play'),save=process.argv.includes('save');
 const shortcut=process.argv.includes('shortcut');
 const navigate=require('./drive.cjs');
 const tape=[],views=[];
 const corner=process.argv.includes('corner'),rear=process.argv.includes('rear');
 const stress=process.argv.includes('stress'),retry=process.argv.includes('retry');
 const {decks,point,xy,paints}=require('./maps.cjs');
 const cells=decks.flatMap((rows,d)=>[...rows.join('')].flatMap((c,i)=>c==='#'||'0123'.includes(c)?[]:[[d,...xy(i+(d&1)*128)]]));
 let finished=0,count=0,cmd=0,lost=0,restart=0,blocked=0,damage=0,before=[];
 let twins=0,mixed=0,secondHits=0,pairedCharge=0,second,range,angle,dist,row,wallChecks=0;
 const buckets=[],materials=[];
 const hues=ntsc?[144,176,192,32,64]:[176,112,80,32,96];
 let shots=0,misses=0,rounds=0,boltLines=0,flight=0,previousArmor=6,launch=[];
 let panel,paintChecks=0,twoColors=0,threeColors=0,normal=0;
 const normals=[],bands=[],top=ntsc?28:50,repeat=ntsc?2:3;
 const depths=new Set();
 let projected,lastRay=0,seed=200;
 function rng(n){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   return (seed>>>8)%n;
 }
 const input=cmd=>['Up','Down','Left','Right','Fire'].forEach((b,i)=>joy['get'+b]().toggle(!!(cmd&1<<i)));
 const bytes=(a,n)=>[...Array(n)].map((_,i)=>peek(a+i));
 const path='out/'+mode,recording=rear?path+'-turn':path;
 const stream=fs.openSync(!save?'/dev/null':recording+'.rgba','w'),sound=fs.openSync(music?'out/score.pcm':!save?'/dev/null':recording+'.pcm','w');
 const audio=board.getPCMChannel();
 audio.setFrameBufferFactory(()=>new AudioBuffer(new Float32Array(audio.getFrameSize()),audio.getSampleRate()));
 audio.newFrame.addHandler(buf=>fs.writeSync(sound,Buffer.from(buf.getContent().buffer)));
 let pixels=0,reverse=0,picture=false;
 const colors=require('6502.ts/lib/machine/stella/tia/palette')[mode];
 const red=colors[ntsc?37:53],gold=colors[22];
 let snapshot;
 const shades=new Map();
 const pistolRise=ntsc?[11,11,10,10,10,11,11,11,12,12,12]:[11,11,10,10,10,11,11,12,12,12];
 const rapidRise=ntsc?[11,11,10,10,11,11,12]:[11,11,10,10,11,12];
 function checkPicture(frame){
   const [buckets,normals,bands,materials,walk,shake]=snapshot;
   const data=frame.getBuffer(),lines=5,pic=display(data,top,repeat);
   const wash=shake?colors[(ntsc?32:48)+[0,1,2,3,5][Math.floor((shake-1)/3)]]:colors[0];
   // Check the muzzle and two rows of steel on the actual cartridge output.
   const view=views.at(-1),dual=view[10]===2,rapid=!(view[5]&64);
   const age=(rapid?(ntsc?8:7):(ntsc?15:13))-view[11];
   const rise=rapid?rapidRise:pistolRise;
   const tip=dual?(age<(rapid?4:5)?16:17):2+(rise[age]??(12+((walk>>3)&1)));
   const metal=dual&&tip===17?[14,4,14]:[rapid&&!dual?hues[2]+10:14,8,2];
   if(play&&views.length===1){
     // Both pairs of boots must touch the floor below the rear wall.
     for(const [x,foot] of [[54,13],[59,13],[92,14],[102,14]]){
       const y=Math.round((foot+1)*100/21);
       assert.equal(pic[(y-1)*160+x],colors[7],'missing boot at '+x);
       assert.equal(pic[y*160+x],ntsc?0xff2b2b2b:0xff141414,'floating boot at '+x);
     }
   }
   for(let i=0;i<3;i++){
     const x=dual&&tip===17&&i===2?70:80;
     const pixel=data[(top+5*(tip+i))*160+x];
     assert.equal(pixel,colors[metal[i]>>1],'barrel '+[mode,count,dual,rapid,age,tip,i]);
   }
   // Verify the two native silhouettes against all 40 projected rays.
   for(let y=0;y<21;y++){
     const base=(top+5*y)*160,depth=Math.min(y,20-y)*2;
     for(let x=0;x<160;x++){
       const ray=x>>2,i=base+x,wall=depth+1>=buckets[ray],full=depth>=buckets[ray];
       const g=data[i],a=data[i+160],edge=data[i+320],b=data[i+480],lit=data[i+640];
       if(g===a&&a===b&&b===lit&&edge===g&&g!==colors[0])continue;
       const ink=wall?materials[ray]+8:0;
       if(edge!==(full?colors[4]:y>=11?colors[1]:colors[0])||lit!==(wall&&normals[ray]?colors[7]:wash)||
           g!==(wall&&bands[ray]===2?colors[ink>>1]:wash)||
           a!==(wall&&bands[ray]%3===0?colors[ink>>1]:wash)||
           b!==(wall&&bands[ray]%3===1?colors[ink>>1]:wash))
          throw Error('paint '+[mode,count,y,x,wall,full,ink,normals[ray],bands[ray],...[g,a,edge,b,lit].map(v=>2*colors.indexOf(v))]);
       pixels+=5;
       if(shake)continue;
       const key=ink|normals[ray];
       for(let k=0;k<2;k++){
         const rgb=pic[Math.round((2*y+k)*100/42)*160+x];
         const inner=y<10?k===1:k===0;
         if(inner?wall:full){
           if(!shades.has(key))shades.set(key,rgb);
           if(shades.get(key)!==rgb)throw Error('changed shade '+[count,key,x,y]);
           paintChecks++;
         }else if(rgb!==(y<10?colors[0]:ntsc?0xff2b2b2b:0xff141414))throw Error('wall spill '+[count,y,k,x]);
       }
     }
   }
   if(corner){
     for(let y=23;y<77;y++)assert.notEqual(pic[y*160+52],colors[0],'ceiling in corner');
     assert.notEqual(pic[48*160+51],pic[48*160+52],'faces indistinguishable');
     if(f===4)fs.writeFileSync(path+'-corner.rgba',Buffer.from(pic.buffer));
   }
   if(rear&&f===4)fs.writeFileSync(path+'-rear.rgba',Buffer.from(pic.buffer));
   const hud=top+21*lines,end=hud+3+repeat*5;
   for(const y of [top-1,hud,hud+2,end,end+1]){
     for(let x=0;x<160;x++){
       if(data[y*160+x]!==((y===top-1)?wash:colors[0]))throw Error('border '+[mode,count,x,y,data[y*160+x].toString(16)]);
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
   if((a===0x15||a===0x17||a===0x19)&&(bank()===11||bank()===13)){
     const beat=peek(251),index=peek(246)|step[beat];
     const expected=a===0x15?12:a===0x17?leadPitch[index]:volume[lead[index]|age[beat]];
     assert.equal(b,expected,'lead channel interrupted');
   }
   // Record each projected height before panel composition reuses the buckets.
   if(((a>=128&&a<176)||(a>=48&&a<54))&&rays!==lastRay&&bank()===8){
     const coarse=a<128?8:Math.floor((a-128)/6);
     buckets.push(2*coarse+1-(projected&1));lastRay=rays;
     materials.push(hues[paints[panel]]);
     normals.push(normal);bands.push(paints[panel]);
     panel=undefined;
   }
   if(a===0x1d&&bank()===15&&(b&2)){
     assert.ok(peek(176)>0&&row>=9&&row<=12,'unexpected missile');
     boltLines++;
   }
   if(a===0x1b&&row===8&&bank()===15&&peek(243)!==2&&!peek(237))assert.equal(b,0,'center sprite');
   if(a===0x1b&&bank()===15){
     if(peek(243)===2&&second<4&&row<=15){
       const foot=dist<124?14:13;
       if(row===foot)assert.ok((b&0xf0)&&(b&15),'missing second guard boots');
       if(row>foot)assert.equal(b,0,'second guard below floor');
     }
     // Each accumulated bucket must agree with the original ray hit.
     for(let x=0;x<40;x++){
       const k=x%20,j=(x<20?0:3)+(k<4?0:k<12?1:2);
       const mask=1<<(k<4?k+4:k<12?11-k:k-12),depth=Math.min(row,20-row);
       const inner=depth>=8||!!(peek(128+6*depth+j)&mask);
       const outer=depth>8||!!(depth&&(peek(122+6*depth+j)&mask))||inner&&!!(peek(200+j)&mask);
       if(inner!==(2*depth+1>=buckets[x])||outer!==(2*depth>=buckets[x]))throw Error('coverage '+[count,row,x,buckets[x]]);
       wallChecks+=2;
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
         write(220,x+rng(9)-4);write(221,y+rng(9)-4);write(222,rng(128)*2);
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
       }else cmd=music?0:play||shortcut?navigate(count,peek,ntsc):count===10||lost===30?16:0;
       if(retry&&count>600)board.getControlPanel().getResetButton().toggle(count<620);
       normals.length=bands.length=materials.length=buckets.length=lastRay=0;
       // Separate direction reversals from additional button changes. Stella
       // spreads simultaneous input transitions over the next video frame.
       const old=tape.at(-1)||0;
       if(((cmd^old).toString(2).match(/1/g)||[]).length>2)cmd&=old;
       input(cmd);tape.push(cmd);count++;
     }else if(bank()===11){
       before=bytes(229,4);range=peek(242);[second,angle,dist]=bytes(215,3);
     }
   }
   if(a===0&&b===2)vs=clock();
   if(a===0&&b===0&&vs&&(bank()===11||bank()===13))assert.equal(clock()-vs,3*228,'vertical sync');
   if(a===1&&b===0){
     if(bank()===15){
       const [x,y,a]=bytes(220,3),d=peek(226);
       assert.ok([40,41,42].includes(rays),'ray count '+rays);
       total+=rays;row=0;
       assert.equal(buckets.length,40);
       for(const h of buckets)depths.add(h);
       const visible=new Set(materials).size;
       if(visible===2)twoColors++;
       if(visible===3)threeColors++;
       if(corner)assert.equal(buckets.join(''),'6677778888999998887766555543332211000000');
       const seen=peek(243),primary=peek(240);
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
       if(rays>40&&!peek(243)){
         blocked++;
         if(cmd&16)assert.deepEqual(bytes(229,4).map(h=>h&7),before.map(h=>h&7),'hit through wall');
       }
       const timer=peek(176);
       if(!stress){
         if(timer&&timer<(ntsc?24:20)){
           const turn=Math.abs(((peek(179)-a+128)&255)-128);
           if(turn<20)assert.ok(peek(180)>0,'missing round');
         }
         if(flight===1&&d===launch[2]){
           const hit=Math.max(Math.abs(launch[0]-x),Math.abs(launch[1]-y))<8;
           assert.equal(peek(239)===15,hit,'shot landing '+[count,x,y,...launch]);
           if(tile!=='M')assert.equal(peek(233),previousArmor-Number(hit),'armor on impact');
           if(!hit)misses++;
         }
         if(timer===(ntsc?24:20)){
           shots++;
           assert.ok((seen&&peek(250)===primary)||(seen===2&&peek(250)===second),'unseen shooter');
           assert.deepEqual(bytes(177,2),[x,y]);
           launch=[x,y,d];
         }
         previousArmor=peek(233);flight=timer;
       }
       if(peek(239)===15)damage++;
       views.push([count,d,x,y,a,peek(228),peek(233),peek(240),peek(241),range,seen,peek(237),second,angle,dist,timer,peek(239),peek(180)]);
       snapshot=[buckets.slice(),normals.slice(),bands.slice(),materials.slice(),peek(238),peek(239)];
       picture=true;boltLines=0;
       if((cmd&18)===18){reverse++;assert.ok(peek(237)>0);}
     }else if(peek(234)===3)finished++;
     else if(peek(234)===2)lost++;
     rays=0;
   }
   write(a,b);
 };
 bus.read=a=>{
   if((a&8191)>=0x1e00&&(a&8191)<0x1f08&&bank()===8)projected=peek(a);
   if((a&0x1f00)===0x1e00&&bank()<8){panel=(a&255)+(bank()&4)*64;normal=0;}
   if((a&0x1fc0)===0x1980&&bank()<8)normal=1;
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
   const t=clock(),dt=(t-last)/228;last=t;
   if(f>=2){times[dt]=(times[dt]||0)+1;}
   if(save)fs.writeSync(stream,Buffer.from(display(frame.getBuffer(),top,repeat).buffer));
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
 console.log({shots,rounds,damage,misses,depths:[...depths].sort((a,b)=>a-b).join(','),blocked,lost,restart,reverse,pixels,wallChecks,paintChecks,twoColors,threeColors,shades:shades.size,twins,mixed,pairedCharge,secondHits});
 if(play){
   assert.equal(shades.size,10);
   assert.ok(depths.size===18&&shots>0&&misses>0&&rounds>0);
   assert.ok(twoColors>0&&threeColors>0&&finished>0&&damage&&twins&&mixed&&pairedCharge);
   for(let d=0;d<4;d++)assert.ok(views.some(v=>v[1]===d&&!(v[5]&31)));
   assert.ok(views.some(v=>v[1]===0&&!(v[5]&64)));
 }
 if(stress)assert.ok(blocked>0&&reverse>0&&secondHits>0);
 if(retry){assert.ok(lost&&restart);assert.equal(peek(234),1);}
 assert.equal(cart._hasSC,false);
 assert.ok(margins.every(m=>m>0));
 assert.equal(times[size],f-2);
})();
