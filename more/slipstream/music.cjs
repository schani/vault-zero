// Slipstream / Redline. One row of APU events per LCD refresh, six rows per sixteenth.
const fs=require('node:fs');
const score=Buffer.alloc(7*16384);
const motor=Buffer.alloc(512);
const hz=m=>440*2**((m-69)/12);
const period=(f,wave=false)=>Math.max(0,2048-Math.round((wave?65536:131072)/f));
// Shaft speed uses half-Hz steps above 32 Hz.
const index=f=>Math.round((f-32)*2);
const gears=Buffer.alloc(256);
for(let s=0;s<256;s++){
 const rev=s<56?43+1.55*s:s<100?76+(s-56)*1.32:s<144?88+(s-100)*1.09:95+(s-144)*.68;
 gears[s]=index(Math.min(rev,155));
 motor.writeUInt16LE(period(32+s*.5,true),2*s);
}
fs.writeFileSync('build/gears.bin',gears);
const waves=[];
function cycle(sample){
 const x=Array.from({length:32},(_,i)=>sample(2*Math.PI*i/32));
 for(let i=0;i<32;i+=2){
   const nibble=v=>Math.max(0,Math.min(15,Math.round(7.5+v)));
   waves.push(16*nibble(x[i])+nibble(x[i+1]));
 }
}
// 32-sample cycles shaped from the reference rev.
// Idle, under load, throttle closed, cruising.
for(const wave of [
 'eddddca8766667788898531001257acd',
 'fffedcb86433222111123467888aceef',
 'cba986655555666666666667789abbcc',
 'dcba76543344567777666678889aabbb',
])waves.push(...Buffer.from(wave,'hex'));
// At ~84 Hz the top three partials form the 1.2–1.4 kHz skid band.
// The crank and firing frequencies remain audible underneath.
const tire=Buffer.alloc(256);
for(const strength of [.34,.68,1]){
 cycle(t=>(6-strength*2)*Math.sin(t)+1.8*Math.sin(2*t)+.7*Math.sin(4*t)+strength*(
   2.5*Math.cos(16*t)+2.8*Math.sin(15*t)+1.4*Math.cos(14*t+.3)));
}
// High load, with a sharper exhaust pulse.
waves.push(...Buffer.from('fc86553334566787654434689aabdefe','hex'));
fs.writeFileSync('build/waves.bin',Buffer.from(waves));
for(let i=0;i<128;i++){
 const scrub=1-Math.exp(-i/3);
 const wobble=2.1*Math.sin(.39*i)+1.5*Math.sin(1.53*i)+.9*Math.cos(i*2.7);
 tire[2*i]=index(69+15*scrub+wobble);
 tire[2*i+1]=period(990+340*scrub+73*Math.sin(.45*i)+42*Math.cos(i*2.31))&255;
}
fs.writeFileSync('build/tire.bin',tire);
const at=t=>t*16;
function voice(ch,t,m,len,volume,duty=1,bend=0){
 const env=Math.max(1,Math.min(7,Math.round(len*1.05/volume)));
 for(let i=0;i<len;i++){
   const p=at(t+i)+ch*4;
   const glide=i<3?bend*(1-i/3):0;
   const vibrato=i<7?0:.105*Math.sin((i-7)*.61);
   const n=period(hz(m+glide+vibrato));
   score[p]=duty*64;
   score[p+1]=i===0?16*volume+env:0;
   score[p+2]=n&255;
   score[p+3]=(i===0?128:0)|(n>>8);
 }
}
function bassNote(t,m,kick){
 const depth=kick?[185,121,86,69]:[];
 for(let i=0;i<6;i++){
   const n=period(depth[i]||hz(m)*2),p=at(t+i)+4;
   score[p]=128;
   score[p+1]=i?0:kick?0x71:0x41;
   score[p+2]=n&255;
   score[p+3]=(i?0:128)|(n>>8);
 }
}
function low(t,f,level){
 const n=period(f,true),p=at(t)+8;
 score[p]=level*32;score[p+1]=n&255;score[p+2]=n>>8;
}
function drum(t,env,noise){
 score[at(t)+11]=env;score[at(t)+12]=noise;
}
// F# minor. The second pulse plays bass until a drift takes priority.
const chords=[
 [42,54,57,61,64],[38,50,54,57,61],[45,52,57,61,64],[40,52,56,59,64],
 [35,54,59,62,66],[37,53,56,61,65],[38,54,57,61,66],[40,52,59,64,68]
];
const riffs=[
 [[0,59,2],[3,66,1],[5,61,2],[8,66,2],[10,69,1],[11,66,1],[12,69,2],[14,61,1],[15,69,1]],
 [[0,71,4],[5,69,2],[7,66,3],[11,64,1],[12,62,3]],
 [[0,61,3],[3,64,1],[6,69,3],[10,68,1],[11,69,1],[12,73,4]],
 [[0,71,4],[4,68,2],[7,64,2],[10,63,2],[12,59,2],[14,61,2]],
 [[0,66,6],[7,61,1],[8,64,3],[11,66,1],[12,69,4]],
 [[0,73,4],[4,74,2],[6,73,2],[9,69,3],[12,66,2],[14,64,2]],
 [[0,61,4],[6,64,2],[8,69,5],[14,73,2]],
 [[0,71,3],[3,69,3],[6,68,4],[10,66,2],[12,64,2],[14,68,2]],
 [[0,62,2],[3,66,3],[6,71,3],[10,69,1],[11,66,1],[12,62,4]],
 [[0,61,4],[4,65,2],[7,68,3],[10,71,2],[12,73,4]],
 [[0,69,6],[6,66,1],[7,69,1],[8,74,5],[13,73,1],[14,69,2]],
 [[0,68,5],[6,64,2],[8,59,3],[11,64,2],[13,68,3]],
 [[0,73,6],[6,71,2],[8,69,4],[12,66,3]],
 [[0,69,3],[3,66,3],[6,64,2],[8,62,6],[14,61,2]],
 [[0,64,6],[6,61,2],[8,57,4],[12,61,3]],
 [[0,59,4],[4,64,2],[7,68,3],[11,71,1],[12,73,2],[14,71,2]]
];
const parts=[
 [0,1,2,3,0,1,2,7],[4,5,6,7,0,1,8,9],
 [8,10,4,11,8,10,11,9],[12,13,14,15,4,5,6,7],
 [8,10,11,9,0,1,8,9],[4,5,6,7,12,13,14,15],
 [8,10,4,11,8,10,11,9],[0,1,2,7,12,13,14,15]
];
function bar(t,part,b,title=false){
 const id=parts[part][b],ch=chords[id>=8&&id<12?id-4:id%4],root=ch[0];
 const thin=part===4&&b<4||title;
 const build=part===0&&b<3;
 const fill=b===7||part===0&&b===3;
 const pattern=thin?[0,6,10]:build?[]:fill?[0,4,8,11,12,14]:part===2||part===6?[0,3,6,10,14]:[0,4,8,12];
 const bass=build?[47,54,47,47,54,49,49,54,42,54,42,54,49,54,49,54]:
   [root,root,root+12,root,root,root+7,root+12,root+7,root,root,root+12,root,root+7,root,root+12,root+7];
 for(let s=0;s<16;s++){
   const n=t+s*6;
   const kick=pattern.includes(s),snare=s===4||s===12;
   if(!title)bassNote(n,bass[s],kick);
   else for(let j=0;j<6;j++){
     const hit=kick&&j<5;
     low(n+j,hit?[191,108,72,55,48][j]:hz(bass[s]),hit?1:(j===5&&s%2?3:2));
   }
   if(!build){
     if(snare||fill&&s>=12){
       drum(n,0x81,0x46);drum(n+2,0x51,0x25);
     }else if(kick)drum(n,0x51,0x33);
     else if(s%4===2)drum(n,thin?0x21:0x41,0x13);
     else if(!thin&&(s%2||s===10))drum(n,s===15?0x31:0x21,0x03);
   }
   if(title){
     const notes=part%2?[1,3,2,4,3,2,4,2]:[1,2,3,4,1,3,2,4];
     const m=ch[notes[s%8]];
     voice(1,n,m+12,5,4,0);
   }
 }
 for(const [i,[start,m,d]] of riffs[id].entries()){
   if(build&&start<8&&b===0)continue;
   const time=t+6*start;
   const len=6*d-(d>1?2:1);
   const vol=thin||build?5:d>1?7:6;
   voice(0,time,m,len,vol,(part===2||part===6)?2:1,d>=3&&i%2===0?-1.6:0);
 }
}
for(let b=0;b<64;b++)bar(96*b,b>>3,b%8);
for(let b=0;b<8;b++)bar(6144+96*b,1,b,true);
for(let i=0;i<8;i++){
 const t=6144+768+12*i,m=[54,61,66,69,73,76,78,81][i];
 voice(0,t,m,i===7?42:11,7,2);
 voice(1,t,m-12,11,4,1);
 drum(t,0x51,0x23);
}
// One two-byte pointer per refresh. The high bit selects the second
// event bank. Projected opponent offsets occupy its upper end.
const music=Buffer.alloc(3*16384);
const events=new Map();
let next=16384;
for(let p=0;p<score.length;p+=16){
 const row=score.subarray(p,p+13),key=row.toString('hex');
 if(!events.has(key)){
   // The player skips muted channels by advancing only the low byte.
   if((next&255)+13>256)next=(next+255)&~255;
   if(next+13>32768+4096)throw Error('Event banks full');
   events.set(key,next);
   row.copy(music,next);next+=13;
 }
 music.writeUInt16LE(events.get(key),p/8);
}
fs.readFileSync('build/deltas.bin').copy(music,32768+4096);
fs.writeFileSync('build/music.bin',music);
fs.writeFileSync('build/motor.bin',motor);
