const ntsc=process.argv.includes('--ntsc');
// Turn the ray tables by one heading. The cartridge itself only looks along even headings.
const half=Number(process.argv.includes('--half'));
const fs=require('fs'),dasm=require('dasm').default;
const {sin,cos,atan2,hypot,floor,round,abs,PI,min,max,log2}=Math;
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const hex=n=>'$'+(n&65535).toString(16);
const lines=(n,fn)=>seq(n,fn).join('\n');
const dat=a=>a.map((v,i)=>(i%16?',':'\n    .byte ')+(v&255)).join('')+'\n';
const tab=(n,fn)=>dat(seq(n,fn));
const org=n=>'\n    org '+hex(n)+'\n';
const {decks,starts,grids,items,axes,point,solid,paints}=require('./maps.cjs');
fs.mkdirSync('out',{recursive:true});
const limit=5;
const names=`
    processor 6502
Deltas = $80
Flight = $b0
AimX = $b1
AimY = $b2
Launch = $b3
Bolt = $b4
BoltWidth = $d6
Glow = $d6
Full = $d7
Ground = $d8
NextRow = $fd
NextEven = $da
Scratch = $d9
Paint = $d6
Fraction = $b5
HitDepth = $b5
Shooter = $fa
Other = $d7
Bearing = $d8
Distance = $d9
Wound = $f7
FX = $ce
FY = $d0
Cell = $da
Quadrant = $d3
DX = $d4
DY = $d5
Cursor = $db
Tmp = $d0
Foe = $ce
Tint = $d0
Gun = $d2
Steel = $d4
PX = $dc
PY = $dd
Theta = $de
Time = $df
SubX = $e0
SubY = $e1
Level = $e2
SectorBase = $e3
Alive = $e4
HP = $e5
Armor = $e9
Mode = $ea
Release = $eb
ArcSide = $ec
Danger = $d2
Heat = $ed
Walk = $ee
Shake = $ef
Target = $f0
Angle = $f1
Range = $f2
Onscreen = $f3
Stick = $f4
Hurt = $f5
Step = $f6
Age = $fb
Sound = $f8
Tick = $f9
`;
const gates=()=>org(0xffa1)+`
Entry
    bit $ffe9
    jmp $f000
ToControl
    bit $ffe9
    jmp $f010
ToFind
    bit $ffea
    jmp $f000
ToCast
    bit $ffe8
    jmp $f000
ToSync
    bit $ffeb
    jmp $f000
ToRight
    bit $ffe8
    jmp $f700
ToDraw
    bit $ffec
    jmp $f000
ToCard
    bit $ffed
    jmp $f000
ToHUD
    bit $ffec
    jmp $fa90
ToRaster
    bit $ffee
    jmp $f000
    org $fff5
    .byte $ad,$e0,$ff
    .byte $45,$46,$45,$46
    .word Entry,Entry
`;
const banks=[];
const farDepth=246;
const returnPC={X:0xfdf3,Y:0xfd7c};
function build(bank,body){
 const src=names+body+gates();
 fs.writeFileSync('out/'+bank+'.asm',src);
 const a=dasm(src,{format:3,quick:true});
 if(a.data.length!==4096||a.exitStatus!==0||!a.success)throw Error([bank,a.data.length,...a.output.slice(-18)].join(' '));
 banks[bank]=Buffer.from(a.data);
}

const slope=(q,y)=>{
 const a=(64*q+y+half+.5)*PI/128;
 const u=abs(cos(a)),v=abs(sin(a));
 return 2*round(128*u/(u+v));
};
const {sprites,guns,walls,extras,scaleCount,split,widths,factors,grade}=require('./art.cjs')(ntsc);
// Choose the closest logarithmic depth that keeps a receding face monotone.
const precision=37.796875,bias=55;
const attenuation=x=>round(precision*log2(x));
const angular=t=>attenuation(1/abs(cos(t*PI/128)));
const scale=d=>22.4*32/2**(d/precision);
const height=d=>min(21,max(4,round(scale(d))));
function straight(distance){
 const d=precision*log2(distance);
 const mid=round(d),step=d>mid?1:-1;
 for(const candidate of [mid,mid+step,mid-step]){
   let good=true;
   for(let a=0;a<64&&good;a+=2){
     let prev=24;
     for(let col=0;col<40;col++){
       const t=col-19.5;
       if(a+t>=64)break;
       const depth=candidate+angular(a+t)-angular(t);
       const h=scale(depth)>=24?24:height(depth);
       if(h>prev){good=false;break;}
       prev=h;
     }
   }
   if(good)return candidate;
 }
 throw Error('wall projection reversal at '+distance);
}
// The bank switch lands directly on Begin in each quadrant.
const entry=0xfaf0;
const depths=seq(16*limit,i=>straight(2*i+1));

for(let bank=0;bank<8;bank++){
 const q=bank&3, grid=Array.from(grids[bank>>2],c=>solid(c)?0:255);
 const sx=q===1||q===2?-1:1,sy=q>=2?-1:1;
 let body=org(0xf000);
 // P is the chance of crossing a vertical grid line on a DDA step.
 // Even phase and step guarantee that the accumulator never holds $ff.
 for(const isY of [false,true]){
   body+=tab(1024,i=>{
     const f=(i>>6)^((isY?sy>0:sx<0)?15:0);
     const p=slope(q,i%64);
     // Include the first step and keep both addends in byte range.
     return 2*round((f+.5)*(isY?p:256-p)/32)+(isY?2:p-2);
   });
 }
 body+='Grid'+dat(grid)+'Slope'+tab(64,y=>slope(q,y));
 for(const [name,f] of [['LogCos',cos],['LogSin',sin]])
   body+=name+tab(64,y=>attenuation(1/abs(f((q*64+y+half+.5)*PI/128))));
 for(const axis of ['X','Y'])body+='Depth'+axis+tab(16*limit,i=>depths[i^((axis==='X'?sx:sy)>0?15:0)]-bias-Number(i>=16));
 // DDA remainders span [0,p) for X and [p,256) for Y. Scale both
 // the midpoint and the width by that span to anchor the recess to the face.
 const profile=axis=>{
   const mid=[],width=[];
   for(let i=0;i<64;i++){
     const p=slope(q,i);
     const span=axis==='X'?p:256-p;
     // SBC with clear carry centers the two halves on adjacent samples.
     mid.push((axis==='X'?0:p)+span/2);
     width.push(round(span*(axis==='X' ? .30 : .34)));
   }
   return 'Mid'+axis+dat(mid)+'Span'+axis+dat(width);
 };
 body+=org(0xfa70)+profile('X')+org(entry)+`
Begin
    ldx Cell
    lda (FX),y
    clc
    adc (FY),y
`;
 // Each node has a fixed offset from the camera cell. CMP sets carry
 // on a wall and clears it for the next ADC when the cell is empty.
 // After five empty cells, keep the DDA remainder and continue
 // from the last crossed cell until we hit the actual wall.
 const beyond=i=>'Beyond'+i+'\n    txa\n    adc #'+((sx*i+16*sy*(limit-i))&255)+'\n    tax\n    jmp Trace\n';
 for(let d=0;d<limit;d++){
   if(d===limit-1)body+='LastX\n    jmp N4_0\n'+beyond(0);
   for(let x=0;x<=d;x++){
     if(d===limit-1&&x===4)body+=beyond(1)+beyond(2);
     const y=d-x;
     body+='N'+x+'_'+y+(d?'\n    adc Slope,y':'')+'\n    bcs Cross'+x+'_'+y+'\n';
     for(const vertical of [0,1]){
       const i=x+vertical,j=y+1-vertical;
       if(vertical)body+='Cross'+x+'_'+y+'\n';
       body+='    cmp Grid+'+(256+sx*i+16*sy*j)+'-256,x\n';
       const empty=d===limit-1?'Beyond'+i:i===4?'LastX':'N'+i+'_'+j;
       const hit=vertical?'HitX'+i:'HitY'+j;
       const paint='    sta Fraction\n    lda Panels+'+(256+sx*x+16*sy*y)+'-256,x\n';
       if(d===limit-1)body+=paint;
       if(d===3&&!vertical&&x>0)body+='Forward'+x+'\n';
       body+='    bcc '+(d===3&&vertical&&x<3?'Forward'+(x+1):empty)+'\n';
       if(d<limit-1)body+=paint;
       body+='    jmp '+hit+'\n';
     }
   }
 }
 body+=beyond(3)+beyond(4)+beyond(5);
 for(const a of ['X','Y'])body+=`End${a}
    sta Fraction
    lda Panels,x
${a==='X'?'    eor #12\n':''}    sta Paint
    lda #${farDepth}
    jmp Shade${a}
`;
 body+=org(0xfd10);
 // Bank 8 returns the distance in X and the long-ray flag in Z.
 // The first subcell needs a clamp. Later hits include carry from Grid.
 for(const vertical of [0,1]){
   const a=vertical?'X':'Y';
   body+=`Near${a}
    lda ${vertical?'LogCos':'LogSin'},y
    sec
    sbc #${bias}
    bcs Positive${a}
    lda #0
Positive${a}
    jmp Shade${a}
`;
   // Fall through on the most frequent hit.
   for(let i=limit;i>=1;i--)body+=`Hit${a}${i}
${vertical?'    eor #12\n':''}    sta Paint
    ldx D${a}
    lda Depth${a}+${16*(i-1)},x
${i===1?`    cmp #${256-bias}
    beq Near${a}
`:''}${i===1?'Add'+a+'\n    adc '+(vertical?'LogCos':'LogSin')+',y\n':'    bne Add'+a+'\n'}`;
   // Carry clear requests two extra projected edges. Moving one edge
   // 36 log units deeper halves its height. The middle quarter stays solid.
   body+=`Shade${a}
    tax
    clc
    lda Fraction
    sbc Mid${a},y
    bcs Outer${a}
    eor #255
Outer${a}
    cmp Span${a},y
    bcs Return${a}
    stx HitDepth
    asl
    cmp Span${a},y
    bcs ${vertical?'DeepX':'SlotY'}
    asl
    cmp Span${a},y
    bcs ${vertical?'SlotX':'DeepY'}
    sec
    bcs Return${a}
Deep${a}
    cpx #${farDepth-36}
    bcs Slot${a}
    txa
    adc #36
    tax
Slot${a}
    clc
Return${a}
    bit $ffe8
    nop
`;
 }
 body+=org(0xfe00)+'Panels'+tab(256,i=>walls[paints[(bank>>2)*256+i]]+10);
 body+=org(0xff00)+profile('Y')+`NextY
    sta Fraction
    txa
    adc #${(sy*16)&255}
    tax
Trace
    clc
    lda Fraction
Advance
    adc Slope,y
    bcs StepX
    cmp Grid+${16*sy},x
    bcc NextY
    jmp EndY
StepX
    cmp Grid+${sx},x
    bcc NextX
    jmp EndX
NextX
    ${sx>0?'inx':'dex'}
    bcc Advance
`;
 build(bank,body);
 for(const pc of Object.values(returnPC)){
   const at=(pc&4095)-3;
   if(banks[bank].readUIntLE(at,3)!==0xffe82c)throw Error('misaligned ray return '+bank);
 }
}

// Paint comes from one ray in each interval between COLUPF writes.
const coats=['Mode','Release','$fc','Stick'];
const samples=[3,14,25,35];
// Reserve layers 10 and 11 for the smallest wall and its recess.
const startsAt=[0,2,3,5,7,9,10,12,14,15,16,17,18];
// Skip six bytes of live projectile state.
const maskOffset=d=>d*6+(d>=8?6:0);
const layerAt=s=>startsAt.findLastIndex(t=>t<=s);
function slot(h){
 const d=layerAt(max(0,21-h));
 return d<12?72+maskOffset(d):0;
}
function rays(first,end){
 let code='';
 for(let col=first;col<end;col++){
   const k=col%20,r=(col<20?0:3)+(k<4?0:k<12?1:2);
   const bit=k<4?k+4:k<12?11-k:k-12;
   const correction=angular(col-19.5),pick=samples.indexOf(col);
   // Toggle both edges. Coincident edges cancel, even at the viewport boundary.
   const plot=`    tax
    lda $38+${r},x
    eor #${1<<bit}
    sta $38+${r},x
`;
   // Only an even column can start a distant pair. Both bits
   // always belong to the same playfield byte.
   const pair=samples.findIndex(i=>(i&~1)===col);
   const double=3<<(k<4||k>=12?bit:bit-1);
   const wide=d=>'    lda Deltas+'+(maskOffset(d)+r)+'\n    eor #'+double+'\n    sta Deltas+'+(maskOffset(d)+r)+'\n';
   code+='    jsr Cast\n';
   if(!(col&1))code+=`    bne Fine${col}
${pair<0?'':'    lda Paint\n    sta '+coats[pair]+'\n'}${wide(10)}    bcs Plain${col}
${wide(11)}Plain${col}
    iny
    bne Done${col+1}
Fine${col}
`;
   code+=`${pick<0?'':'    lda Paint\n    sta '+coats[pick]+'\n'}    bcs Wall${col}
    lda Inset+${8-correction},x
${plot}    ldx HitDepth
    lda Lip+${8-correction},x
${plot}    ldx HitDepth
Wall${col}
    lda Projection+${8-correction},x
${plot}${col&1?'Done'+col+'\n':''}    iny
${col&1?`    cpy #64
    bne Next${col}
    ldy #0
    lda Quadrant
    adc #0
    and #3
    ora SectorBase
    sta Quadrant
Next${col}
`:''}`;
 }
 return code;
}
// Integrate wall and recess edges from the outside in. The left bytes
// start accumulating during VSYNC while the right rays are pending.
const accumulate=(i,end=12)=>'    lda Deltas+'+i+'\n'+lines(end-1,j=>{
 const p=maskOffset(j+1)+i;
 return '    eor Deltas+'+p+'\n    sta Deltas+'+p;
});

// An empty rectangle between two cells proves visibility for every
// subcell position, including the sentry's entire patrol.
const clearSight=decks.flatMap(rows=>{
 const map=rows.join('');
 return seq(128,i=>items.split('').reduce((mask,c,k)=>{
   const j=map.indexOf(c);
   for(let y=min(i>>4,j>>4);y<=max(i>>4,j>>4);y++)
     for(let x=min(i&15,j&15);x<=max(i&15,j&15);x++)
       if(solid(map[x+16*y]))return mask;
   return mask|1<<k;
 },0));
});
const finishRay='    txa\n    eor #'+farDepth+'\n    rts\n';
build(8,org(0xf000)+`
`+['X','Y'].map((axis,k)=>`    lda P${axis}
    and #15
    sta D${axis}
    tax
    lda AddrLow,x
    sta F${axis}
    lda AddrHigh+${k*16},x
    sta F${axis}+1
`).join('')+`
    lda #0
    sta Onscreen
    lda Target
    bmi NoSight
    lda Cursor
    ldx Target
    and ObjectBit,x
    bne ClearFirst
    ldx Angle
    jsr Inspect
    cmp Range
    bcc NextSight
ClearFirst
    inc Onscreen
NextSight
    lda Other
    bmi NoSight
    tax
    lda Cursor
    and ObjectBit,x
    bne ClearSecond
    ldx Bearing
    jsr Inspect
    cmp Distance
    bcc Hide
ClearSecond
    lda Onscreen
    bne Both
    lda Other
    sta Target
    lda Bearing
    sta Angle
    lda Distance
    sta Range
    inc Onscreen
Hide
    lda #255
    sta Other
    bne NoSight
Both
    inc Onscreen
    lda Distance
    cmp Range
    bcs NoSight
    ldx Other
    ldy Target
    stx Target
    sty Other
    ldx Bearing
    ldy Angle
    stx Angle
    sty Bearing
    ldx Distance
    ldy Range
    stx Range
    sty Distance
NoSight
    lda Theta
    sec
    sbc #${20+half}
    tax
    and #63
    tay
    txa
    asl
    rol
    rol
    and #3
    ora SectorBase
    sta Quadrant
`+rays(0,18)+'    jmp LastLeft\n'+
org(0xf500)+'Inset'+tab(256,i=>{
 const h=round(scale(i+bias-8)*.51);
 return slot(h);
})+
org(0xf600)+'Lip'+tab(256,i=>{
 const h=round(scale(i+bias-8)*.70);
 return slot(max(4,h));
})+
org(0xf700)+`
    ldy Cursor
`+rays(22,38)+'    jmp LastRight\n'+
org(entry-5)+'Cast\n    ldx Quadrant\n    lda $ffe0,x\n'+
org(0xfb00)+'LastLeft\n'+rays(18,22)+`
    sty Cursor
    jmp ToSync
`+
org(0xfc00)+'SightRange'+tab(256,i=>round((i+bias)*18/precision))+
org(0xfd00)+`Inspect
${half?'    dex\n':''}    txa
    asl
    rol
    rol
    and #3
    ora SectorBase
    sta Quadrant
    txa
    and #63
    tay
    jsr Cast
    bcs Straight
    ldx HitDepth
Straight
    lda SightRange,x
    rts
`+
org(0xfd20)+'ObjectBit'+tab(8,i=>1<<i)+`AddrLow`+tab(16,x=>x*64)+'AddrHigh'+tab(32,x=>240+(x>>2))+
org(returnPC.Y)+finishRay+org(returnPC.X)+finishRay+
org(0xfe00)+'Projection'+tab(264,i=>{
 return slot(max(5,height(i+bias-8)));
})+
org(0xff08)+'LastRight\n'+rays(38,40)+`
    jmp ToDraw
`);


const poscode=`
Pos
    sta $02
    sec
Div
    sbc #15
    bcs Div
    eor #7
    asl
    asl
    asl
    asl
    sta $20,x
    sta $10,x
    rts
`;
const flight=ntsc?24:20;
const phase=t=>t&&Math.ceil(5*t/flight);
// Keep PAL joystick sampling at the same point in overscan.
const over=ntsc?96:120,blank=ntsc?86:115;
const coords=(c,axis)=>tab(4,i=>point(i,c)[axis]);
const maze=c=>c==='#'?0:items.includes(c)?1<<items.indexOf(c):255;
// Each track has its own copy of the playback code and tables.
const {tracks,playlist}=require('./score.cjs');
const tempo=playlist.map(k=>ntsc?tracks[k].frames:tracks[k].pal);
const voiceId=new Map();
function playVoice(track,i){
 const id=voiceId.get(tracks[track].voices[i]);
 // The swung track holds its registers on the ninth frame of a step.
 return (max(...tempo[playlist.indexOf(track)])>8?`    lda Age
    cmp #8
    bcs Swung${i}
`:'')+`    lda Notes${id},x
    lsr
    lsr
    and #$38
    ora Age
    tay
    lda Ctl${id},y
    sta $${15+i}
    lda Fixed${id},y
    bne *+5
    lda Notes${id},x
    sta $${17+i}
    lda Vol${id},y
    sta $${i?'1a':'19'}
`;
}
// Keep the note tables on page boundaries and the instruments within a page.
function trackData(keys,at){
 const voices=keys.flatMap(k=>tracks[k].voices),known=new Map(),small=[];
 let text='';
 voices.forEach((v,n)=>{
   voiceId.set(v,n);
   text+=org(at)+'Notes'+n+dat(v.Notes);at+=256;
   for(const kind of ['Ctl','Vol','Fixed']){
     const same=known.get(v[kind].join());
     if(same)small.find(s=>s.names[0]===same).names.push(kind+n);
     else{known.set(v[kind].join(),kind+n);small.push({names:[kind+n],data:v[kind]});}
   }
 });
 small.sort((a,b)=>b.data.length-a.data.length);
 while(small.length){
   const room=256-(at&255),k=small.findIndex(s=>s.data.length<=room);
   if(k<0){at+=room;continue;}
   const [s]=small.splice(k,1);
   text+=org(at)+s.names.join('\n')+dat(s.data);at+=s.data.length;
 }
 return text;
}
const floorData=trackData(['reckoning','pocket','chain'],0xf500);
const onFloor=i=>`Voice${i}
    ldx Step
    ldy Level
    cpy #2
    bcc Early${i}
    beq Third${i}
${playVoice('chain',i)}    jmp Voice${i}Done
Early${i}
${playVoice('reckoning',i)}    jmp Voice${i}Done
Third${i}
${playVoice('pocket',i)}Swung${i}
`;
const floorVoices=[onFloor(0),onFloor(1)];
const sceneData=trackData(['standby','floor'],0xf600);
const sceneVoices=seq(2,i=>`    ldx Step
    lda Mode
    cmp #3
    beq Clear${i}
${playVoice('standby',i)}    jmp Voice${i}Done
Clear${i}
${playVoice('floor',i)}Voice${i}Done
`).join('');
build(9,org(0xf000)+`
Reset
    sei
    cld
    ldx #0
    txa
Zero
    dex
    txs
    pha
    bne Zero
    jmp Setup
    org $f010
Frame
    sta $02
    lda #2
    sta $01
    lda #${over}
    sta $296
    lda #0
    sta $0d
    sta $0e
    sta $0f
    sta $08
    sta $09
    sta $26
    sta $1c
    sta $1b
    sta $1f
    sta $1e
    sta $1d
    sta $0a
    sta $0b
    sta $0c
    ldx Level
    lda Mode
    beq OnFloor
    clc
    adc #3
    tax
OnFloor
    inc Age
    lda Step
    lsr
    lda Age
    bcs Offbeat
    cmp EvenStep,x
    bcc PlayOn
    bcs NextStep
Offbeat
    cmp OddStep,x
    bcc PlayOn
NextStep
    lda #0
    sta Age
    inc Step
PlayOn
    lda $282
    and #1
    bne Input
    sta Age
    sta Step
    lda #1
    sta Mode
    sta Release
    jmp ToCard
Input
    lda $280
    eor #$ff
    lsr
    lsr
    lsr
    lsr
    bit $0c
    bmi Unpressed
    ora #16
    bne Held
Unpressed
    ldx #0
    stx Release
Held
    sta Stick
    lda Mode
    beq Play
    inc Time
    lda Stick
    and #16
    beq ShowCard
    lda Release
    bne ShowCard
    lda Mode
    cmp #2
    beq Retry
    lda #0
    sta Level
Retry
    lda #0
    sta Age
    sta Step
    jsr Home
    lda #0
    sta Stick
    beq Play
ShowCard
    jmp ToCard
Play
    inc Time
`+['Heat','Hurt','Shake'].map(v=>`    lda ${v}
    beq No${v}
    dec ${v}
No${v}
`).join('')+`
    lda Stick
    and #8
    beq Left
    inc Theta
    inc Theta
Left
    lda Stick
    and #4
    beq WalkTest
    dec Theta
    dec Theta
WalkTest
    lda Stick
    and #3
    bne Move
    jmp Pick
Move
    inc Walk
    ldx Theta
    and #2
    beq Forward
    txa
    eor #128
    tax
Forward
    lda SubX
    clc
    adc VX,x
    sta SubX
    lda PX
    adc SX,x
    sta Tmp+1
    clc
    adc PadX,x
    lsr
    lsr
    lsr
    lsr
    sta Tmp
    lda PY
    and #$f0
    ora Tmp
    tay
    jsr ClearPath
    bcs TryY
    lda Tmp+1
    sta PX
TryY
    lda SubY
    clc
    adc VY,x
    sta SubY
    lda PY
    adc SY,x
    sta Tmp+1
    clc
    adc PadY,x
    and #$f0
    sta Tmp
    lda PX
    lsr
    lsr
    lsr
    lsr
    ora Tmp
    tay
    jsr ClearPath
    bcs Pick
    lda Tmp+1
    sta PY
Pick
    jsr GetCell
    jsr Tile
    cmp #$ff
    beq Finish
    and Alive
    cmp #$10
    beq GotIt
    cmp #$20
    bne Rare
    ldx Armor
    cpx #6
    beq Finish
    ldx #6
    stx Armor
    bne GotIt
Rare
    cmp #$40
    beq GotIt
    cmp #$80
    bne Finish
    lda Alive
    and #16
    bne Finish
    inc Level
    lda Level
    cmp #4
    bne NewLevel
    lda #3
    sta Mode
    sta Release
    lda #0
    sta Age
    sta Step
    jmp ToCard
NewLevel
; The first two floors share a track.
    cmp #1
    beq SameTrack
    lda #0
    sta Age
    sta Step
SameTrack
    jsr Home
    jsr GetCell
    lda #0
    sta Stick
    beq Chime
GotIt
    eor Alive
    sta Alive
Chime
    lda #24
    sta Tick
    lda #1
    sta Sound
Finish
    lda #0
    sta Bolt
    ldx Flight
    beq Travelled
    dec Flight
    beq Impact
    dex
    lda Launch
    sec
    sbc Theta
    clc
    adc #20
    cmp #40
    bcs Travelled
    adc Arc,x
    tay
    lda Profile,x
    sta Bolt
    lda ArcSide
    bmi FromLeft
    lda BendLeft,y
    bne PositionShot
FromLeft
    lda BendRight,y
PositionShot
    ldx #2
    jsr Pos
    jmp ToFind
Impact
; The round strikes the floor position acquired at launch.
    lda PX
    sec
    sbc AimX
    clc
    adc #7
    cmp #15
    bcs Travelled
    lda PY
    sec
    sbc AimY
    clc
    adc #7
    cmp #15
    bcs Travelled
    lda #15
    sta Shake
    lda #3
    sta Sound
    lda #16
    sta Tick
    dec Armor
    bne Travelled
    lda #0
    sta Age
    sta Step
Travelled
    jmp ToFind
GetCell
    lda PX
    lsr
    lsr
    lsr
    lsr
    sta Cell
    lda PY
    and #$f0
    ora Cell
    sta Cell
    tay
    rts
Tile
    lda SectorBase
    bne MapB
    lda Maze,y
    rts
MapB
    lda Maze+256,y
    rts
ClearPath
    jsr Tile
    beq Block
    cmp #$ff
    beq Free
    and Alive
    and #15
    bne Block
Free
    clc
    rts
Block
    sec
    rts
Setup
    ldx #$ff
    txs
    lda #0
    sta $281
    sta $283
    sta Level
    sta Time
    lda #1
    sta Mode
    sta Release
    jmp Frame
Home
    ldx Level
    lda Banks,x
    sta SectorBase
    lda StartX,x
    sta PX
    lda StartY,x
    sta PY
    lda Heading,x
    sta Theta
    lda #0
    sta SubX
    sta SubY
    sta Mode
    sta Danger
    sta Heat
    sta Walk
    sta Shake
    sta Flight
    sta Time
    sta Hurt
    sta Sound
    sta Tick
    lda #$ff
    sta Wound
    sta Target
    sta Alive
    sta Release
    lda #6
    sta Armor
    lda Health,x
    sta HP
    sta HP+1
    sta HP+2
    sta HP+3
    rts
`+poscode+`
Banks
    .byte 0,0,4,4
Health
    .byte 2,3,3,4
StartX`+coords('S',0)+'StartY'+coords('S',1)+'Heading'+dat(starts)+
'Arc'+tab(flight,t=>40*(phase(t)-1))+'Profile'+tab(flight,t=>5*phase(t))+
[-1,1].map((side,j)=>org(0xf300+256*j)+(j?'BendRight':'BendLeft')+tab(200,i=>{
 const k=floor(i/40),delta=(i%40)-20;
 return max(24,min(145,round(76+delta*(k+1)*.8+[4,18,24,18,9][k]*side)));
})).join('')+'EvenStep'+dat(tempo.map(f=>f[0]))+'OddStep'+dat(tempo.map(f=>f.at(-1)))+org(0xf500)+'Maze'+dat(Array.from(grids.join(''),maze))+[cos,sin].map((f,k)=>{
 const axis=k?'Y':'X',speed=a=>round((ntsc?156:188)*f(a*PI/128));
 return 'V'+axis+tab(256,speed)+'S'+axis+tab(256,i=>speed(i)>>8)+'Pad'+axis+tab(256,i=>Math.sign(speed(i))*3);
}).join(''));
// Cull candidates offline.
const candidates=(d,i)=>{
 const a=decks[d].join(''),x=i&15,y=i>>4;
 if(a[i]==='#')return [];
 const result=[];
 for(let k=0;k<8;k++){
   const j=a.indexOf(items[k]),u=j&15,v=j>>4;
   const dist=hypot(x-u,y-v);
   if(dist>4.6||abs(x-u)+abs(y-v)>limit||!dist)continue;
   let can=false;
   for(const dx of [-.35,0,.35])for(const dy of [-.35,0,.35]){
     if(can)continue;
     can=true;
     for(let m=1;m<48;m++){
       const tx=floor(.5+u+(x+dx-u)*m/48),ty=floor(.5+v+(y+dy-v)*m/48);
       if(solid(a[tx+ty*16])){can=false;break;}
     }
   }
   if(can)result.push([k+8*d,dist]);
 }
 return result.sort((a,b)=>a[1]-b[1]).map(t=>t[0]);
};
const lists=[],pool=[];
for(let d=0;d<4;d++)for(let i=0;i<128;i++){
 const list=candidates(d,i);
 const key=[...list,255];
 let loc=pool.findIndex((_,t)=>key.every((v,k)=>pool[t+k]===v));
 if(loc<0){loc=pool.length;pool.push(...key);}
 lists.push(0xfb00+loc);
}
const actor=(k,fn)=>fn(point(k>>3,items[k%8]),axes[k>>3][k%8],k);
const signed=x=>x<128?x:x-256;
build(10,org(0xf000)+`
    ldx Cell
    lda SectorBase
    bne SecondGrid
    lda VisibleMask,x
    jmp SeenMask
SecondGrid
    lda VisibleMask+256,x
SeenMask
    sta Cursor
    lda SectorBase
    bne Second
    lda ListL,x
    sta Tmp
    lda ListH,x
    jmp Start
Second
    lda ListL+256,x
    sta Tmp
    lda ListH+256,x
Start
    sta Tmp+1
    lda Time
    lsr
    and #31
    tax
    lda Sway,x
    sta Tmp+2
    lda #255
    sta Target
    sta Other
    ldy #0
Next
    lda (Tmp),y
    bpl Candidate
    jmp ToCast
Candidate
    tax
    lda Flags,x
    and Alive
    beq Skip
    sty Tmp+3
    stx Tmp+4
    lda TrackX,x
    and Tmp+2
    clc
    adc ObjX,x
    sec
    sbc PX
    tay
    lda Logs,y
    sta Tmp+5
    lda SignsX,y
    sta Tmp+6
    lda TrackY,x
    and Tmp+2
    clc
    adc ObjY,x
    sec
    sbc PY
    tay
    lda Logs,y
    sec
    sbc Tmp+5
    tax
    lda SignsY,y
    eor Tmp+6
    eor Atan,x
    sta Bearing
    sec
    sbc Theta
    clc
    adc #19
    cmp #38
    bcs Undo
    lda Tmp+5
    clc
    adc Adjust,x
    cmp #130
    bcs Undo
    sta Distance
    lda Tmp+4
    and #7
    ldx Target
    bpl Extra
    sta Target
    lda Bearing
    sta Angle
    lda Distance
    sta Range
Undo
    ldy Tmp+3
Skip
    iny
    jmp Next
Extra
    sta Other
    jmp ToCast
Flags`+tab(32,i=>1<<(i&7))+
'ObjX'+tab(32,i=>actor(i,([x])=>x))+
'ObjY'+tab(32,i=>actor(i,([,y])=>y))+
'TrackX'+tab(32,i=>actor(i,(_,a)=>a==='x'?255:0))+
'TrackY'+tab(32,i=>actor(i,(_,a)=>a==='y'?255:0))+
'Sway'+tab(32,i=>round(4*sin(i*PI/16)))+
org(0xf200)+'Logs'+tab(256,i=>round(18*log2(max(1,abs(2*signed(i))))))+
'SignsX'+tab(256,i=>i>=128?127:0)+
'SignsY'+tab(256,i=>i>=128?255:0)+
'Atan'+tab(256,i=>floor(atan2(2**(signed(i)/18),1)*128/PI))+
'Adjust'+tab(256,i=>round(9*log2(1+2**(signed(i)/9))))+
'ListL'+dat(lists)+'ListH'+dat(lists.map(v=>v>>8))+org(0xfb00)+'Pool'+dat(pool)+org(0xfc00)+'VisibleMask'+dat(clearSight));

// Bank 11 owns vertical sync, hitscan combat and the two voices.
const red=ntsc?0x40:0x60,gold=ntsc?0x20:0x20,ice=ntsc?0xa0:0x90,green=ntsc?0xc0:0x50;
const threshold=[68,58,50,43].map(n=>round(n*(ntsc?1.2:1)));
build(11,org(0xf000)+`
Wait
    lda $284
    bne Wait
    sta $02
    lda #2
    sta $00
; All 20 left columns are ready. Fold one byte of the playfield
; during each of the three vertical sync lines.
`+lines(3,i=>accumulate(i,i?12:11)+'\n    sta $02')+`
    lda #0
    sta $00
    lda #${blank}
    sta $296
    lda #0
    sta Danger
    ldx #3
ClearCharge
    cpx Other
    beq Keep
    cpx Target
    bne Cancel
    lda Onscreen
    bne Keep
Cancel
    lda HP,x
    and #7
    sta HP,x
Keep
    dex
    bpl ClearCharge
    lda Onscreen
    beq Weapon
    ldx Target
    jsr Threat
    ldx Other
    jsr Threat
Weapon
    lda Heat
    bne Audio
    lda Stick
    and #16
    beq Audio
    lda #${ntsc?15:13}
    sta Heat
    lda Alive
    and #64
    bne Single
    lda #${ntsc?8:7}
    sta Heat
Single
    lda #0
    sta Sound
    lda #8
    sta Tick
    lda Onscreen
    beq Audio
    ldx Target
    cpx #4
    bcs SecondShot
    ldy Range
    lda Angle
    jsr Aim
    bcc Hit
SecondShot
    ldx Other
    cpx #4
    bcs Audio
    ldy Distance
    lda Bearing
    jsr Aim
    bcs Audio
Hit
    stx Wound
    lda #5
    sta Hurt
    dec HP,x
    lda HP,x
    and #7
    bne Audio
    lda Alive
    eor Flags,x
    sta Alive
    lda #2
    sta Sound
    lda #17
    sta Tick
Audio
    jmp Voice0
Voice0Done
    lda Tick
    beq Listen
    dec Tick
    ldx Sound
    lda Waves,x
    sta $16
    lda Steps,x
    clc
    adc Tick
    tax
    lda Pitch,x
    sta $18
    lda Volume,x
    sta $1a
    jmp ToRight
Listen
    lda Danger
    cmp #56
    bcc Music
    lda Time
    and #4
    beq Music
    lda Danger
    cmp #96
    lda #15
    bcc Warning
    lda #11
Warning
    sta $18
    lda #12
    sta $16
    lda #4
    sta $1a
    jmp ToRight
Music
    jmp Voice1
Aim
    sec
    sbc Theta
    clc
    adc Width,y
    cmp Span,y
    rts
; Low three bits hold health. Each visible guard charges independently.
Threat
    cpx #4
    bcs Done
    lda Time
    and #3
    bne ListenFor
    lda HP,x
    clc
    adc #8
    sta HP,x
    ldy Level
    cmp Alarm,y
    bcc ListenFor
    ldy Flight
    bne Hold
    and #7
    sta HP,x
    stx Shooter
    lda PX
    sta AimX
    lda PY
    sta AimY
    lda Angle
    cpx Target
    beq LaunchRound
    lda Bearing
LaunchRound
    sta Launch
    sec
    sbc Theta
; Preserve the shooter index when the raster reuses Shooter.
    and #128
    ora Shooter
    sta ArcSide
    lda #${flight}
    sta Flight
    lda #4
    sta Sound
    lda #10
    sta Tick
    rts
Hold
    sec
    sbc #8
    sta HP,x
ListenFor
    lda HP,x
    cmp Danger
    bcc Done
    sta Danger
Done
    rts
Alarm`+dat(threshold.map(t=>round(t/4)*8))+`
Flags
    .byte 1,2,4,8
Waves
    .byte 8,12,8,6,4
Steps
    .byte 0,8,32,49,65
Pitch
    .byte 18,14,12,10,8,4,2,0
    .byte 11,11,11,11,11,11,15,15,15,15,15,15,19,19,19,19,19,19,23,23,23,23,23,23
    .byte 30,28,27,24,21,18,15,14,11,10,9,7,5,3,2,0,4
    .byte 15,15,15,14,12,10,8,8,8,6,5,4,3,2,1,0
    .byte 28,26,24,22,20,17,14,11,9,7
Volume`+dat([0,1,2,3,4,6,8,10])+tab(24,i=>1+floor(i%6*.8))+tab(17,i=>min(1+floor(i/2),9))+tab(16,i=>min(1+floor(i/2),8))+dat([1,1,2,2,3,3,4,5,6,6])+
org(0xf300)+'Width'+tab(130,i=>i<100?6:i<112?5:i<124?3:2)+'Span'+tab(130,i=>i<100?12:i<112?10:i<124?6:4)+floorVoices[0]+'    jmp Voice0Done\n'+floorData+floorVoices[1]+'Voice1Done\n    jmp ToRight\n');

// Indexed by remaining cooldown. 1 follows the walk cycle, 0 holds steady.
const recoil=ntsc?[1,1,1,1,1,0,0,0,4,4,4,3,3,3,2,2]:[1,1,1,1,0,0,0,4,4,3,3,3,2,2];
const rapid=ntsc?[1,1,0,4,4,3,3,2,2]:[1,1,0,4,3,3,2,2];
// Four COLUPF writes per line. The right PF0/PF1 stores fall between
// the second and third paints. PF2 follows before the last paint.
const clear=(start,n,reg='x')=>lines(n,i=>'    st'+reg+' Deltas+'+(start+i))+'\n';
const sectionSize=code=>{
 const result=dasm(names+org(0xf000)+code,{format:3,quick:true});
 if(!result.success)throw Error(result.output.join('\n'));
 return result.data.length;
};
const middle=new Map(),art=new Map();
const begin=`    ldy #0
    sty NextEven
    lda #152
    sta NextRow
    lda (Foe),y
    tax
    bit $ffef
`;
middle.set(0xf000,begin);
art.set(0xf000,'    .byte 0');
// Start on the last two lines of row 0. Preload the next page so
// P1 can be enabled at cycle 0 without touching the upper border.
const ready=`
Ready
    lda $284
    bne Ready
    sta $01
    lda Glow
    sta $02
    sta $09
    lda $f050+1,y
    sta NextEven+1
    ldy #9
Delay
    dey
    bne Delay
    ldy #0
    bit.w Deltas
    lda (Tint),y
    sta $07
    bit $ffee
`;
art.set(0xf000+sectionSize(begin),ready);
middle.set(0xf000+sectionSize(begin+ready),'    stx $1c\n    jmp $f29d\n');
// Bank 15 draws three lines and prefetches the missile for bank 14.
// Bank 14 draws one or two lines and prefetches the next player bitmap.
// LAX loads A and X together in five cycles. Keep both tables page-local.
const pages=seq(21,y=>0xf2+min(9,y,20-y));
// The single-line bands have just enough time for a direct jump.
// Separate return pages select the upward or downward step.
const single=new Map([[1,0xf0],[2,0xf1],[3,0xfc],[4,0xfd],[6,0xfe]]);
const tails=seq(20,y=>single.get(19-y)??0xf2+min(y,19-y)).concat(0xff);
middle.set(0xf140,dat(pages.slice(1)));
art.set(0xf067,dat([0])+lines(6,k=>tab(5,y=>y>=[5,1,1,1,1,0][k]&&y<=[0,3,3,2,1,0][k]?2:0)));
art.set(0xf050,dat(tails));
middle.set(0xff98,'    jmp ToHUD\n');
const color=i=>'    lda '+coats[i]+'\n    sta $08\n';
const band=(d,i)=>d>=12?'Full':'Deltas+'+(maskOffset(d)+i);
// Six playfield writes and four paints take 60 cycles. On the split
// row X and Y hold both right masks to free cycle 41 for RESP0.
function scan(d,reset=false){
 const reg=i=>reset&&i===3?'    sty $0d\n    ldy #15\n':
   reset&&i===4?'    sta $10\n    stx.w $0e\n':
   '    lda '+band(d,i)+'\n    sta '+hex(13+i%3)+'\n';
 return reg(0)+reg(1)+color(0)+reg(2)+color(1)+reg(3)+reg(4)+color(2)+reg(5)+color(3);
}
const dispatch='    jmp (NextRow)\n';
for(let d=0;d<10;d++){
 const page=0xf200+256*d,a=layerAt(2*d),b=layerAt(2*d+1);
 const first=`    lda $f050,y
    sta NextRow+1
`+scan(a)+`    lda (Tint),y
    sta $07
    stx $1c
    lax (Bolt),y
`+scan(a);
 const front=first+`    lda (Steel),y
    sta $06
    lda (Gun),y
    sta $1b
`+scan(a)+'    bit $ffee\n';
 // At d=5 the Y index selects Angle or Shooter, redirecting row 15
 // to the gun reset when P0 was drawing the second actor.
 const rear=`    lda ${d===5?'$00ec':'$f140'},y
    sta NextEven+1
`+scan(b)+`    stx ${d>=7?'$1d':'Scratch'}
    iny
    lax (Foe),y
    lda Ground
    sta ${d===9?'$09':'Scratch'}
`+scan(b)+'    bit $ffef\n';
 if(d===5){
   const reset=first+`    lda #0
    sta $1b
    ldx ${band(a,4)}
    lda #7
    sta $04
    ldy ${band(a,3)}
`+scan(a,true)+'    bit $ffee\n';
   art.set(0xf100,reset);
   middle.set(0xf100+sectionSize(reset),dispatch);
 }
 art.set(page,front);
 middle.set(page+sectionSize(front),dispatch);
 if(single.has(d)){
   const short='    iny\n    lax (Foe),y\n'+scan(b)+'    bit $ffef\n';
   for(const [at,next] of [[page,d+1],[single.get(d)*256,d]]){
     middle.set(at+152,short);
     art.set(at+152+sectionSize(short),'    nop\n    jmp '+hex(0xf200+256*next)+'\n');
   }
 }else{
   middle.set(page+152,rear);
   art.set(page+152+sectionSize(rear),'    jmp (NextEven)\n');
 }
}
// Fill page-local gaps around the timed code in each bank.
function gaps(code){
 const free=[];
 let cursor=0xf000;
 for(const at of [...code.keys(),0xffa0].sort((a,b)=>a-b)){
   if(cursor>at)throw Error('raster overlap '+[hex(cursor),hex(at)]);
   while(cursor<at){
     const end=min(at,(cursor|255)+1);
     free.push([cursor,end]);cursor=end;
   }
   if(at!==0xffa0)cursor=at+sectionSize(code.get(at).replace('jmp ToHUD','jmp $ffa0'));
 }
 return free;
}
const room=gaps(middle),free=gaps(art);
// Keep all 22 reads on the same page. A transparent player can share
// its color byte, except on rows where P0 supplies the missile's color.
function place(bank,space,packets){
 const unique=new Map(packets.map(a=>[a.join(),a]));
 const bytes=new Map(),locations=new Map();
 const slots=space.flatMap(([a,b])=>seq(max(0,b-a-21),i=>a+i));
 const list=[...unique.values()].sort((a,b)=>a.filter(v=>v!==null).length-b.filter(v=>v!==null).length);
 for(const a of list.reverse()){
   let pos=-1,best=-1;
   outer:for(const start of slots){
     let score=0;
     for(let i=0;i<a.length;i++){
       const value=bytes.get(start+i);
       if(value===undefined)continue;
       if(a[i]!=null&&a[i]!==value)continue outer;
       if(a[i]!=null)score++;
     }
     if(score>best){best=score;pos=start;}
   }
   if(pos===-1)throw Error('sprite overflow '+[bank,locations.size,unique.size,bytes.size,space.reduce((n,[a,b])=>n+b-a,0)]);
   locations.set(a.join(),pos);
   a.forEach((v,i)=>{if(v!=null)bytes.set(pos+i,v);});
 }
 const data=bank===14?middle:art;
 for(const [a,b] of space)if(b>a)data.set(a,tab(b-a,i=>bytes.get(a+i)||0));
 build(bank,[...data.keys()].sort((a,b)=>a-b).map(a=>org(a)+data.get(a)).join(''));
 return a=>locations.get(a.join());
}
const masks=place(14,room,sprites.map(t=>t[0]));
const tint=([mask,ink],player0=false)=>ink.map((c,i)=>mask[i]||player0&&i>=8&&i<=11?c:null);
const colors=place(15,free,[...sprites.map(t=>tint(t)),...[...guns,...extras].flatMap(t=>[t[0],tint(t,true)])]);
const pack=list=>[list.map(t=>list===sprites?masks(t[0]):colors(t[0])),list.map(t=>colors(tint(t,list!==sprites)))];
const ptr=(name,reg)=>`    lda ${name}Lo,x
    sta ${reg}
    lda ${name}Hi,x
    sta ${reg}+1
`;
const tables=(names,t)=>names.map((n,i)=>n+'Lo'+dat(t[i])+n+'Hi'+dat(t[i].map(v=>v>>8))).join('');
const addr=tables(['Shape','Ink'],pack(sprites))+tables(['Barrel','Metal'],pack(guns))+tables(['ExtraShape','ExtraInk'],pack(extras));
const nus=i=>factors[i]===4?7:factors[i]===2?5:0;
const backSize=i=>max(split,grade(i));
const setup=org(0xf000)+`
    lda ArcSide
    and #3
    sta Shooter
    ldx Flight
    lda Diameter,x
    sta BoltWidth
    lda Onscreen
    bne Visible
    lda Sound
    cmp #2
    bne Dark
    lda Tick
    cmp #9
    bcc Dark
    lda #${4*scaleCount}
    sta Tmp+1
    lda #19
    sta Tmp+2
    lda #97
    jmp Scale
Dark
    lda #0
    sta $05
    ldx #${13*scaleCount}
    jmp Assign
Visible
    ldx Target
    cpx #4
    bcs Loot
    cpx Shooter
    bne TestHit
    lda Flight
    cmp #${flight-4}
    bcc TestHit
    lda #${12*scaleCount}
    bne Chosen
TestHit
    cpx Wound
    bne Active
    lda Hurt
    beq Active
    lda #${3*scaleCount}
    bne Chosen
Active
    lda HP,x
    ldx Level
    cmp Warn,x
    bcc March
    lda #${2*scaleCount}
    bne Chosen
March
    lda Variant,x
    bne Chosen
    lda Time
    lsr
    and #4
    beq Chosen
    lda #${scaleCount}
    bne Chosen
Loot
    lda Item,x
    cpx #7
    bne Chosen
    ldx Alive
    txa
    and #16
    beq Open
    lda #${8*scaleCount}
    bne Chosen
Open
    lda #${9*scaleCount}
Chosen
    sta Tmp+1
    lda Angle
    sec
    sbc Theta
    clc
    adc #19
    sta Tmp+2
    lda Range
Scale
    tay
    ldx Size,y
    lda NUS,x
    sta $05
    lda Tmp+2
    asl
    asl
    clc
    adc Bias,x
    bpl Positive
    cmp #220
    bcc Positive
    lda #0
Positive
    cmp Maximum,x
    bcc Position
    lda Maximum,x
Position
    stx Tmp+3
    ldx #1
    jsr Pos
    lda Tmp+3
    clc
    adc Tmp+1
    tax
Assign
`+ptr('Ink','Tint')+`    cpx #${2*scaleCount}
    bcc ShapeReady
    cpx #${4*scaleCount}
    bcs ShapeReady
    ldy Level
    lda Variant,y
    beq ShapeReady
    clc
    adc Tmp+3
    tax
ShapeReady
`+ptr('Shape','Foe')+`
    lda Onscreen
    cmp #2
    beq Split
    jmp Solo
Split
    ldx Distance
    lda BoltWidth
    ora ExtraWidth,x
    sta $04
    jsr Kick
    lda Bearing
    sec
    sbc Theta
    clc
    adc #19
    asl
    asl
    sec
    sbc ExtraBias,x
    bcs Clamp
    lda #0
Clamp
    cmp #128
    bcc SetExtra
    lda #128
SetExtra
    ldx #0
    jsr Pos
    ldx Other
    cpx #4
    bcs Prize
    cpx Shooter
    bne TestSecond
    lda Flight
    cmp #${flight-4}
    bcc TestSecond
    ldx #9
    bne SetArt
TestSecond
    cpx Wound
    bne CheckWarn
    lda Hurt
    beq CheckWarn
    ldx #3
    bne SetArt
CheckWarn
    lda HP,x
    ldx Level
    cmp Warn,x
    bcc Patrol
    ldx #2
    bne SetArt
Patrol
    lda Time
    lsr
    lsr
    lsr
    and #1
    tax
    jmp SetArt
Prize
    cpx #7
    bne SetArt
    lda Alive
    and #16
    bne SetArt
    inx
SetArt
    txa
    ldx Distance
    clc
    adc ExtraScale,x
    adc ExtraOffset,y
    tax
`+ptr('ExtraShape','Gun')+ptr('ExtraInk','Steel')+`    jmp Illuminate
Solo
    lda BoltWidth
    ora #7
    sta $04
    lda #60
    ldx #0
    jsr Pos
    jsr Kick
    cmp #1
    bne Pose
    lda Walk
    lsr
    lsr
    lsr
    and #1
Pose
    tax
    bit Alive
    bvs Regular
    clc
    adc #5
    tax
Regular
`+ptr('Barrel','Gun')+ptr('Metal','Steel')+`
Illuminate
    sta $02
    sta $2a
    lda #255
    sta Full
    lda #$f8
    sta Angle
    lda Onscreen
    cmp #2
    lda #$f1
    bcs Pair
    lda #$f7
Pair
    sta Shooter
; The first VSYNC line also asserts sync, so finish its last mask here.
    lda Deltas+66
    eor Deltas+72
    sta Deltas+72
`+lines(3,i=>accumulate(i+3))+`
    lda #$f0
    sta Bolt+1
    lda Bolt
    ora #96
    sta Bolt
    ldx Shake
    lda Wash,x
    sta Glow
    ora #2
    sta Ground
    jmp ToRaster
`+poscode+`
Kick
    ldy Heat
    bit Alive
    bvs Pistol
    lda RapidKick,y
    tay
    rts
Pistol
    lda PistolKick,y
    tay
    rts
Warn`+dat(threshold.map(n=>round(n/4)*8-40))+`
Variant`+dat([0,10*scaleCount,0,11*scaleCount])+'NUS'+dat(widths.map((w,i)=>nus(i)))+
'Bias'+dat(widths.map(w=>2-w/2))+'Maximum'+dat(widths.map(w=>143-w))+
'Item'+dat([0,0,0,0,5,6,7,8].map(id=>id*scaleCount))+`ExtraOffset
    .byte 0,0,10,10,0
Diameter`+tab(flight+1,t=>[0,48,48,48,32,16][phase(t)])+'PistolKick'+dat(recoil)+'RapidKick'+dat(rapid.concat(Array(16-rapid.length).fill(0)))+
'Wash'+tab(16,t=>t===0?0:(ntsc?64:96)+[0,2,4,6,10][Math.floor((t-1)/3)])+addr+
 org(0xf67e)+'ExtraWidth'+tab(130,i=>nus(backSize(i)))+
 org(0xf900)+'Size'+tab(130,grade)+
 'ExtraBias'+tab(130,i=>widths[backSize(i)]/2-2)+
 'ExtraScale'+tab(130,i=>(backSize(i)-split)*20);

// HUD. Health cells, remaining sentries, key possession, deck number.
const pf=(str)=>[...str].reduce((a,c,i)=>{
 if(c!==' '&&c!=='.'&&c!=='0'){
   const b=i%20;
   a[(i<20?0:3)+(b<4?0:b<12?1:2)]|=1<<(b<4?b+4:b<12?11-b:b-12);
 }
 return a;
},[0,0,0,0,0,0]);
const digits=[[2,6,2,2,7],[7,1,7,4,7],[7,1,7,1,7],[5,5,7,1,1]];
const leftHUD=seq(35,i=>{
 const h=floor(i/5),y=i%5;
 return pf(seq(6,j=>j<h||y===4?'# ':'  ').join(''));
});
const rightHUD=seq(200,i=>{
 const y=i%5,h=floor(i/5)%5,card=floor(i/25)%2,deck=floor(i/50);
 const enemies=seq(4,j=>j<h&&y!==0&&y!==4?'# ':'  ').join('');
 const key=card?[' ##    ','#  #   ','#  ####',' ## # #','       '][y]:'       ';
 return pf(' '+enemies+key+' '+digits[deck][y].toString(2).padStart(3,'0')+' ');
});
build(12,setup+org(0xfa90)+`
    lda #0
    sta $09
    sta $08
    sta $1c
    sta $1b
`+clear(60,14,'a')+`    sta $02
    sta $0d
    sta $0e
    sta $0f
`+clear(10,8,'a')+clear(74,4,'a')+`    lda Alive
    and #31
    tay
    lda ScoreIdx,y
    ldy Level
    clc
    adc StageIdx,y
    tay
    sta $02
    ldx Shake
    lda Rail,x
    sta $09
    lda #0
`+clear(0,10,'a')+`    ldx Armor
; Restore the control bytes after the last scanline.
    lda PlayState,x
    sta Mode
    sta Release
    lda HealthIdx,x
    clc
    tax
    adc #5
    sta Tmp
    sta $02
    lda #0
    sta $09
`+clear(18,22,'a')+`Loop
`+lines(ntsc?2:3,()=>`    sta $02
    lda #${red+10}
    sta $08
    lda L0,x
    sta $0d
    lda L1,x
    sta $0e
    lda L2,x
    sta $0f
    lda R0,y
    sta $0d
    lda #${ice+14}
    sta $08
    lda R1,y
    sta $0e
    lda #${gold+12}
    sta $08
    lda R2,y
    sta $0f
`)+`    inx
    iny
    cpx Tmp
    beq EndScore
    jmp Loop
EndScore
    sta $02
    lda #0
    sta $0d
    sta $0e
    sta $0f
`+clear(40,8,'a')+clear(54,6,'a')+`    lda Level
    and #2
    asl
    sta SectorBase
    jmp ToControl
`+lines(3,i=>org(0xfc10+256*i)+'R'+i+dat(rightHUD.map(row=>row[i])))+
org(0xfed8)+`Rail`+tab(16,i=>i?red+8:ice+4)+'HealthIdx'+tab(7,i=>i*5)+'ScoreIdx'+tab(32,i=>5*((i&15).toString(2).split('1').length-1)+(i<16?25:0))+
'StageIdx'+dat([0,50,100,150])+'PlayState'+dat([2,0,0,0,0,0,0])+
lines(3,i=>org(0xff20+40*i)+'L'+i+dat(leftHUD.map(row=>row[i]))));
// Title, retry, and extraction screens.
const font={
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],D:[30,17,17,17,17,17,30],
 E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],
 I:[7,2,2,2,2,2,7],J:[7,1,1,1,1,17,14],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
 M:[17,27,21,21,17,17,17],N:[17,25,21,19,17,17,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],
 Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],
 U:[17,17,17,17,17,17,14],V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,21,10],X:[17,17,10,4,10,17,17],
 Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],' ':[0,0,0,0,0,0,0]
};
const center=(s)=>s.padStart(floor((40+s.length)/2),' ').padEnd(40,' ');
function word(s,y,bold=false){
 return center([...s].map(c=>{
   const n=font[c][y];
   return bold?((n<<1)|n).toString(2).padStart(6,'0'):n.toString(2).padStart(c==='I'?3:5,'0');
 }).join('0'));
}
const skull=['  ########  ',' ########## ','############','##   ##   ##','##   ##   ##',' ####  #### ','   ######   ','   # ## #   '];
const lock=['    ####    ','   ##  ##   ','   ##  ##   ','  ########  ','  ###  ###  ','  ###  ###  ','  ########  ','  ########  '];
const ship=['     ##     ','    ####    ','    #  #    ','##  ####  ##','############','  ########  ','    #  #    ','   ##  ##   '];
const frame=(i)=>{
 const y=i%40,k=floor(i/40),line=(s,c)=>[...pf(s),c];
 if(y===0||y===39)return line('#'.repeat(40),ice+6);
 if(y>=2&&y<10){
   const t=y-2,edge='###'+(' '.repeat(t+1))+'##';
   const mid=[lock,skull,ship][k][t];
   return line(edge.padEnd(14,' ')+mid+edge.split('').reverse().join('').padStart(14,' '),[gold,red,green][k]+[4,6,8,10,12,10,8,6][t]);
 }
 if(y>=12&&y<19)return line(word(['VAULT','SUIT','VAULT'][k],y-12,true),[gold,red,green][k]+14-2*floor((y-12)/2));
 if(y>=20&&y<27)return line(word(['ZERO','LOST','CLEAR'][k],y-20,true),ice+[14,12,10,8,6,8,10][y-20]);
 if(y===29)return line(center('## ## ## ## ## ## ## ## ## ## ## ##'),4);
 if(y>=31&&y<38)return line(word(['FIRE','RETRY','AGAIN'][k],y-31),14);
 return line('',0);
};
const cards=seq(120,frame);
const sync=`
Sync
    lda $284
    bne Sync
    sta $02
    lda #2
    sta $00
    sta $02
    sta $02
    sta $02
    lda #0
    sta $00
    lda #${ntsc?69:81}
    sta $296
`;
const sceneStart=`
Ready
    lda $284
    bne Ready
    sta $01
`;
const bars=n=>n?`    ldy #${n}
Gap${n}
    sta $02
    dey
    bne Gap${n}
`:'';
build(13,org(0xf000)+sync+`
    lda #0
`+clear(0,48,'a')+clear(54,24,'a')+sceneVoices+`
    ldy Mode
    ldx Begin,y
    lda End,y
    sta Tmp
`+sceneStart+bars(ntsc?0:10)+`
Rows
    ldy #3
Row
    sta $02
    lda Card6,x
    sta $08
`+lines(6,i=>`    lda Card${i},x
    sta $${(13+i%3).toString(16)}`)+`
    dey
    bne Row
    inx
    cpx Tmp
    bne Rows
`+(ntsc?'':`    sta $02
    lda #0
    sta $08
`+bars(9))+`
    jmp ToControl
Begin
    .byte 0,0,40,80
End
    .byte 0,40,80,120
`+lines(7,i=>org(0xf200+128*i)+'Card'+i+dat(cards.map(r=>r[i])))+sceneData);
// Only the ray casting banks differ.
if(half)fs.writeFileSync('out/Half.bin',Buffer.concat(banks.slice(0,9)));
else fs.writeFileSync(ntsc?'VaultZero-NTSC.bin':'VaultZero-PAL.bin',Buffer.concat(banks));
