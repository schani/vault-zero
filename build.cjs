const ntsc=process.argv.includes('--ntsc');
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
Normals = $b6
CoatA = $ff
CoatB = $f4
NextRow = $fd
Fine = $c8
BlueGold = $bc
TealRed = $c2
GreenMask = $d7
Phase = $d6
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
SplitGreen = $f2
Onscreen = $f3
Stick = $f4
Hurt = $f5
Phrase = $f6
Beat = $fb
Sound = $f8
Tick = $f9
`;
const gates=()=>org(0xffa0)+`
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
    jmp $f800
ToDraw
    bit $ffec
    jmp $f000
ToCard
    bit $ffed
    jmp $f000
ToHUD
    bit $ffee
    jmp $f000
ToRaster
    bit $ffef
    jmp $f000
    org $fff5
    .byte $ad,$e0,$ff
    .byte $45,$46,$45,$46
    .word Entry,Entry
`;
const banks=[];
function build(bank,body){
 const src=names+body+gates();
 fs.writeFileSync('out/'+bank+'.asm',src);
 const a=dasm(src,{format:3,quick:true});
 if(a.data.length!==4096||a.exitStatus!==0||!a.success)throw Error([bank,a.data.length,...a.output.slice(-18)].join(' '));
 banks[bank]=Buffer.from(a.data);
}

const slope=(q,y)=>{
 const a=(64*q+y+.5)*PI/128;
 const u=abs(cos(a)),v=abs(sin(a));
 return 2*round(128*u/(u+v));
};
// A panel can be at most four open crossings from the player. Four
// tiles per band means only the current band and its neighbors can show.
// Blue and gold share one mask, teal and red another. Green fills the rest.
const panelBits=[1,2,0,1,2];
for(const [i,band] of paints.entries()){
 const map=grids[i>>8],cell=i&255;
 if(map[cell]==='#')continue;
 const reach=new Set([cell]);
 for(let n=1;n<limit;n++)for(const p of [...reach])for(const step of [1,-1,16,-16]){
   if(!solid(map[p+step]))reach.add(p+step);
 }
 for(const p of reach)if(abs(paints[i+p-cell]-band)>1)throw Error('paint range '+i);
}
// Round the log depth of each axial distance to the closest value
// that keeps the projected edge of a flat wall monotone as it recedes.
// The bias gives the full five-crossing range an 8-bit index.
const precision=37.796875,bias=55;
const attenuation=x=>round(precision*log2(x));
const angular=t=>attenuation(1/abs(cos(t*PI/128)));
const height=d=>min(21,max(4,round(22.4*32/2**(d/precision))));
function straight(distance){
 const d=precision*log2(distance);
 const mid=round(d),step=d>mid?1:-1;
 for(const candidate of [mid,mid+step,mid-step]){
   let good=true;
   for(let a=0;a<64&&good;a+=2){
     let prev=21;
     for(let col=0;col<40;col++){
       const t=col-19.5;
       if(a+t>=64)break;
       const h=height(candidate+angular(a+t)-angular(t));
       if(h>prev){good=false;break;}
       prev=h;
     }
   }
   if(good)return candidate;
 }
 throw Error('wall projection reversal at '+distance);
}
// The bank switch lands directly on Begin in each quadrant.
const entry=0xfb00;
const depths=seq(16*limit,i=>straight(2*i+1));

for(let bank=0;bank<8;bank++){
 const q=bank&3, walls=Array.from(grids[bank>>2],c=>solid(c)?0:255);
 const sx=q===1||q===2?-1:1,sy=q>=2?-1:1;
 let body=org(0xf000);
 // P is the chance of crossing a vertical grid line on a DDA step.
 // Even phase and step guarantee that the accumulator never holds $ff.
 for(const isY of [false,true]){
   body+=tab(1024,i=>{
     const f=(i>>6)^((isY?sy>0:sx<0)?15:0);
     const p=slope(q,i%64);
     return 2*round((f+.5)*(isY?p:256-p)/32);
   });
 }
 body+='Grid'+dat(walls)+'Slope'+tab(64,y=>slope(q,y));
 for(const [name,f] of [['LogCos',cos],['LogSin',sin]])
   body+=name+tab(64,y=>attenuation(1/abs(f((q*64+y+.5)*PI/128))));
 for(const axis of ['X','Y'])body+='Depth'+axis+tab(16*limit,i=>depths[i^((axis==='X'?sx:sy)>0?15:0)]-bias-Number(i>=16));
 body+=org(entry)+`
Begin
    ldx Cell
    lda (FX),y
    clc
    adc (FY),y
`;
 // Each node has a fixed offset from the camera cell. CMP sets carry
 // on a wall and clears it for the next ADC when the cell is empty.
 for(let d=0;d<limit;d++){
   if(d===limit-1)body+='Far\n    jmp Fog\n';
   for(let x=0;x<=d;x++){
     const y=d-x;
     body+='N'+x+'_'+y+'\n    adc Slope,y\n    bcs Cross'+x+'_'+y+'\n';
     for(const vertical of [0,1]){
       const i=x+vertical,j=y+1-vertical;
       if(vertical)body+='Cross'+x+'_'+y+'\n';
       body+='    cmp Grid+'+(256+sx*i+16*sy*j)+'-256,x\n';
       const empty=d===limit-1?(x<3?'Far':'Fog'):'N'+i+'_'+j;
       const hit=vertical?'HitX'+i:'HitY'+j;
       const paint='    lda Panels+'+(256+sx*x+16*sy*y)+'-256,x\n';
       if(d===limit-1)body+=paint;
       if(d===3&&!vertical&&x>0)body+='Forward'+x+'\n';
       body+='    bcc '+(d===3&&vertical&&x<3?'Forward'+(x+1):empty)+'\n';
       if(d<limit-1)body+=paint;
       body+='    jmp '+hit+'\n';
     }
   }
 }
 body+='Fog\n    ldx #250\n    clc\n    jmp Back\n'+org(0xfd00);
 // Each return switches back to an RTS at the same offset in bank 8.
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
    tax
    lda Phase
    ${vertical?'clc':'sec'}
    bit $ffe8
    nop
`;
   for(let i=1;i<=limit;i++)body+=`Hit${a}${i}
    sta Phase
    ldx D${a}
    lda Depth${a}+${16*(i-1)},x
${i===1?`    cmp #${256-bias}
    beq Near${a}
`:''}    adc ${vertical?'LogCos':'LogSin'},y
    tax
    lda Phase
    ${vertical?'clc':'sec'}
    bit $ffe8
    nop
`;
 }
 body+=org(0xfe00)+'Panels'+tab(256,i=>panelBits[paints[(bank>>2)*256+i]]);
 body+=org(0xff99)+`Back
    bit $ffe8
`;
 build(bank,body);
}

// A ray contributes a depth, a wall normal and two permanent paint bits.
function rays(first,end){
 let code='';
 for(let col=first;col<end;col++){
   const k=col%20, r=(col<20?0:3)+(k<4?0:k<12?1:2);
   const bit=k<4?k+4:k<12?11-k:k-12,shift=k>=4&&k<12?'rol':'ror';
   const correction=angular(col-19.5);
   code+=`    jsr Cast
    ${shift} Normals+${r}
    lsr
    ${shift} BlueGold+${r}
    lsr
    ${shift} TealRed+${r}
    lda Projection+${8-correction},x
    lsr
    ${shift} Fine+${r}
    tax
    lda $30+${r},x
    ora #${1<<bit}
    sta $30+${r},x
    iny
${col&1?`    cpy #64
    bne Next${col}
    ldy #0
    lda Quadrant
    clc
    adc #1
    and #3
    ora SectorBase
    sta Quadrant
Next${col}
`:''}`;
 }
 return code;
}

// Each column appears in exactly one bucket. XOR integrates a byte
// of columns from the nearest bucket out to the horizon.
const accumulate=i=>`    lda Deltas+${i}
`+lines(7,j=>`    eor Deltas+${i+(j+1)*6}
    sta Deltas+${i+(j+1)*6}`);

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
    ldx Angle
    jsr Inspect
    cmp Range
    bcc NextSight
    inc Onscreen
NextSight
    lda Other
    bmi NoSight
    ldx Bearing
    jsr Inspect
    cmp Distance
    bcc Hide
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
    sbc #20
    tax
    and #63
    tay
    lda Sector,x
    ora SectorBase
    sta Quadrant
`+rays(0,22)+`
    sty Cursor
    jmp ToSync
Inspect
    lda Sector,x
    ora SectorBase
    sta Quadrant
    txa
    and #63
    tay
    jsr Cast
    lda SightRange,x
    rts
`+org(0xf800)+`
    ldy Cursor
`+rays(22,40)+`
    jmp ToDraw
AddrLow`+tab(16,x=>x*64)+'AddrHigh'+tab(32,x=>240+(x>>2))+org(entry-5)+'Cast\n    ldx Quadrant\n    lda $ffe0,x\n'+org(0xfb00)+'Sector'+tab(256,x=>x>>6)+'SightRange'+tab(256,i=>round((i+bias)*18/precision))+
org(0xfd00)+tab(256,()=>0x60)+'Projection'+tab(264,i=>{
 // The low bit adds the outer half of a row. Bits 1..7 select one
 // of eight masks. The ninth band is full, so its writes go to the
 // unused TIA register range $30..$35 instead of console RAM.
 const d=21-height(i+bias-8);
 return (d<16?2*(80+6*(d>>1)):0)+1-(d&1);
})+org(0xff9c)+`
    rts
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
const over=ntsc?89:108,blank=ntsc?76:110;
const coords=(c,axis)=>tab(4,i=>point(i,c)[axis]);
const maze=c=>c==='#'?0:items.includes(c)?1<<items.indexOf(c):255;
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
    inc Beat
    lda Beat
    cmp #${ntsc?240:200}
    bcc PlayOn
    lda #0
    sta Beat
    lda Phrase
    clc
    adc #32
    sta Phrase
PlayOn
    lda $282
    and #1
    bne Input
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
    jmp ToCard
NewLevel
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
; The missile must start beyond the ENAM0 write at cycle 29.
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
    lda #2
    sta Mode
    sta Release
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
'Arc'+tab(flight,t=>40*(phase(t)-1))+'Profile'+tab(flight,t=>22*phase(t))+
[-1,1].map((side,j)=>org(0xf300+256*j)+(j?'BendRight':'BendLeft')+tab(200,i=>{
 const k=floor(i/40),delta=(i%40)-20;
 return max(24,min(145,round(76+delta*(k+1)*.8+[4,18,24,18,9][k]*side)));
})).join('')+org(0xf500)+'Maze'+dat(Array.from(grids.join(''),maze))+[cos,sin].map((f,k)=>{
 const axis=k?'Y':'X',speed=a=>round((ntsc?156:188)*f(a*PI/128));
 return 'V'+axis+tab(256,speed)+'S'+axis+tab(256,i=>speed(i)>>8)+'Pad'+axis+tab(256,i=>Math.sign(speed(i))*3);
}).join(''));
// Cull candidates offline. Each of the two slots gets a live sight ray.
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
'ListL'+dat(lists)+'ListH'+dat(lists.map(v=>v>>8))+org(0xfb00)+'Pool'+dat(pool));

const music=['Step','Age','LeadPitch','Melody','LeadVol','BassPitch','Bass','BassVol'];
const pattern=require('./score.cjs')(ntsc).map((table,i)=>music[i]+dat(table)).join('');
const melody=`
    ldy Beat
    lda Step,y
    ora Phrase
    tax
    lda #12
    sta $15
    lda LeadPitch,x
    sta $17
    lda Melody,x
    ora Age,y
    tay
    lda LeadVol,y
    sta $19
`;
const rhythm=`
    lda #12
    sta $16
    lda BassPitch,x
    sta $18
    ldy Beat
    lda Bass,x
    ora Age,y
    tay
    lda BassVol,y
    sta $1a
`;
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
`+lines(3,i=>accumulate(i)+'\n    sta $02')+`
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
`+melody+`    lda Tick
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
    lda #2
    sta $1a
    jmp ToRight
Music
`+rhythm+`
    jmp ToRight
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
org(0xf300)+'Width'+tab(130,i=>i<100?6:i<112?5:i<124?3:2)+'Span'+tab(130,i=>i<100?12:i<112?10:i<124?6:4)+org(0xf500)+pattern);

// Indexed by remaining cooldown. 1 follows the walk cycle, 0 holds steady.
const recoil=ntsc?[1,1,1,1,1,0,0,0,4,4,4,3,3,3,2,2]:[1,1,1,1,0,0,0,4,4,3,3,3,2,2];
const rapid=ntsc?[1,1,0,4,4,3,3,2,2]:[1,1,0,4,3,3,2,2];
const {sprites,guns,walls,extras}=require('./art.cjs')(ntsc);
// The high byte of NextRow selects a page. Every page starts at the
// same beam position. Bank 15 owns the sprite data, bank 14 the two
// side colors and the second, finer silhouette between successive masks.
const greenByte=i=>i===5?'$fc':'GreenMask+'+i;
const clear=(start,n,reg='x')=>lines(n,i=>'    st'+reg+' Deltas+'+(start+i))+'\n';
const pfStore=i=>'    sta '+hex(13+i%3)+'\n';
const ink=src=>`    lda ${src}
    sta $08
`;
const plane=(d,src,i)=>'    lda '+(src==='G'?greenByte(i):src+'+'+i)+'\n'+
 (d===8?'':'    and Deltas+'+(6*d+i)+'\n')+pfStore(i);
const layer=(d,src,start=0,n=6-start)=>seq(n,i=>plane(d,src,start+i)).join('');
const edge=(d,i)=>`    lda Deltas+${6*d+i}
    and Fine+${i}
    ${d?'ora Deltas+'+(6*d+i-6):'bit Fine'}
`+pfStore(i);
// Resolve the landing address of each bank switch with the same
// assembler that emits the final ROM.
const sectionSize=code=>{
 const layout=names+middleTables;
 const result=dasm(layout+org(0xf200)+code,{format:3,quick:true});
 if(!result.success)throw Error(result.output.join('\n'));
 return result.data.length-0x80;
};
const pages=seq(21,y=>0xf2+min(8,y,20-y)).concat(0xff);
// X carries the background luminance. Its unused low bit flags two actors.
const link=0xfc00;
const middleTables=org(0xf180)+'Page'+dat(pages)+'Fill'+tab(22,y=>y>=9&&y<=11?255:0)+'Ground'+tab(22,y=>y>=11?2:0)+
 'Link'+dat([pages[7],pages[7],pages[15],link>>8]);
let middle=middleTables;
const art=new Map();
art.set(0xf000,`
    ldy #0
    sty NextRow
    ldx #0
    stx $06
    stx $07
    lda (Foe),y
    sta $1c
Ready
    lda $284
    bne Ready
    sta $01
    lda Glow
    sta $02
    sta $09
    ldx #9
Delay
    dex
    bne Delay
    nop
    nop
    jmp $f200
`);
const free=[[0xf033,0xf100],[0xf184,0xf200],[0xfb20,0xfc00],[link+0x30,0xfd00],[0xfd00,0xfe00],[0xfe00,0xff00],[0xff03,0xffa0]];
art.set(0xf100,'Shots'+lines(6,k=>tab(22,y=>y>=[22,9,9,9,9,8][k]&&y<=[0,11,11,10,9,8][k]?2:0)));
for(let d=0;d<=8;d++){
 const page=0xf200+256*d;
 // C56. GRP0 latches the upcoming GRP1. The middle five bands are
 // completely covered at their inner edge and can also show missile 0.
 const first=plane(d,'G',0)+(d===8?plane(d,'G',1):'')+`    lda (Gun),y
    sta $1b
    lda (Tint),y
    sta $07
    lda (Steel),y
    sta $06
`+ink('#'+(walls[2]+8))+(d===8?'':plane(d,'G',1))+(d===8?`    lda (Bolt),y
    sta $1d
`:'')+layer(d,'G',2)+`    bit $ffee
`;
 const core=d<8?
 // C67. Each inner mask is split into an outer edge and an inner
 // edge. Columns already present in the previous mask stay solid.
 plane(d,'BlueGold',0)+ink('CoatA')+layer(d,'BlueGold',1)+`
    iny
    lda ${d===6?'Link,x':'Page,y'}
    sta NextRow+1
`+edge(d,0)+ink('#8')+'    stx $09\n'+seq(5,i=>edge(d,i+1)).join('')+
 plane(d,'TealRed',0)+ink('CoatB')+`    lda Glow
    sta $09
`+layer(d,'TealRed',1)+'    bit $ffef\n':
 // Spare center cycles precompute row 15's right PF0. This leaves
 // time to reset P0 without advancing the GRP0 latch at the right edge.
 plane(d,'BlueGold',0)+`    bit Fine
    nop
`+plane(d,'BlueGold',1)+ink('CoatA')+`    lda GreenMask+3
    and Deltas+33
    sta SplitGreen
`+plane(d,'BlueGold',2)+`    nop
    nop
    nop
    nop
`+layer(d,'BlueGold',3,2)+`    bit Fine
    bit Fine
`+plane(d,'BlueGold',5)+`    bit Fine
`+seq(6,i=>`    lda Deltas+${42+i}
    ora Fine+${i}
    ora Fill,y
`+pfStore(i)+(i===1?ink('#8')+'    stx $09\n':'')).join('')+
 plane(d,'TealRed',0)+'    bit Fine\n    nop\n'+ink('CoatB')+`    lda Glow
    sta $09
`+plane(d,'TealRed',1)+`    iny
    lda Page,y
    sta NextRow+1
`+layer(d,'TealRed',2,3)+`    ldx Ground,y
`+plane(d,'TealRed',5)+`
    bit $ffef
`;
 const last=`    lda (Foe),y
    sta $1c
    nop
`+(d===8?`    lda Onscreen
    cmp #2
    txa
    adc #0
    tax
    nop
`:'')+plane(d,'Normals',0)+ink('#14')+plane(d,'Normals',1)+(d===8?'    nop\n    bit Fine\n':'')+layer(d,'Normals',2)+`    jmp (NextRow)
`;
 const a=page+sectionSize(first),b=a+sectionSize(core),c=b+sectionSize(last);
 if(c>page+(d===8?288:256))throw Error('raster page '+[d,a-page,b-page,c-page]);
 free.push([a,b]);
 if(c<page+256)free.push([c,page+256]);
 middle+=org(a)+core;
 if(d===5){
   // Two actors only. Clear P0 on row 15 and reset it at C42 for
   // the gun. Rejoin the ordinary row at the right half of the wall.
   const split=plane(d,'G',0)+`    lda (Gun),y
    sta $1b
    lda (Tint),y
    sta $07
    lda #7
    sta $04
`+ink('#'+(walls[2]+8))+layer(d,'G',1,2)+`    lda SplitGreen
    sta $0d
    sta $10
    jmp ResumeGun
`;
   if(sectionSize(split.replace('ResumeGun','$f700'))>0x30)throw Error('gun reset overflow');
   art.set(link,split);
   const right=layer(d,'G',4);
   art.set(page,first.replace(right,'ResumeGun\n'+right));
 }else art.set(page,first);
 art.set(b,last);
}
art.set(0xff00,'    jmp ToHUD\n');
// Fill the holes around each raster routine with page-local sprites.
// Color bytes underneath transparent pixels may overlap other data.
const tuples=[...sprites,...guns,...extras];
const packets=tuples.flatMap(([mask,ink])=>[mask,ink.map((c,i)=>mask[i]||i>=8&&i<=11?c:null)]);
const unique=new Map(packets.map(a=>[a.join(),a]));
const bytes=new Map(),locations=new Map();
const slots=free.flatMap(([a,b])=>seq(max(0,b-a-21),i=>a+i));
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
 if(pos===-1)throw Error('sprite overflow '+[locations.size,unique.size,bytes.size,free.reduce((n,[a,b])=>n+b-a,0)]);
 locations.set(a.join(),pos);
 a.forEach((v,i)=>{if(v!=null)bytes.set(pos+i,v);});
}
const pack=list=>[0,1].map(i=>list.map(tuple=>locations.get(packets[tuples.indexOf(tuple)*2+i].join())));
for(const [a,b] of free)art.set(a,tab(b-a,i=>bytes.get(a+i)||0));
build(15,[...art.keys()].sort((a,b)=>a-b).map(a=>org(a)+art.get(a)).join(''));
const ptr=(name,reg)=>`    lda ${name}Lo,x
    sta ${reg}
    lda ${name}Hi,x
    sta ${reg}+1
`;
const tables=(names,t)=>names.map((n,i)=>n+'Lo'+dat(t[i])+n+'Hi'+dat(t[i].map(v=>v>>8))).join('');
const addr=tables(['Shape','Ink'],pack(sprites))+tables(['Barrel','Metal'],pack(guns))+tables(['ExtraShape','ExtraInk'],pack(extras));
build(12,org(0xf000)+`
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
    lda #16
    sta Tmp+1
    lda #19
    sta Tmp+2
    lda #99
    jmp Scale
Dark
    lda #0
    sta $05
    ldx #52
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
    lda #48
    bne Chosen
TestHit
    cpx Wound
    bne Active
    lda Hurt
    beq Active
    lda #12
    bne Chosen
Active
    lda HP,x
    ldx Level
    cmp Warn,x
    bcc March
    lda #8
    bne Chosen
March
    lda Variant,x
    bne Chosen
    lda Time
    lsr
    and #4
    jmp Chosen
Loot
    lda Item,x
    cpx #7
    bne Chosen
    ldx Alive
    txa
    and #16
    beq Open
    lda #32
    bne Chosen
Open
    lda #36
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
    ldx #0
    cmp #100
    bcc Sized
    inx
    cmp #112
    bcc Sized
    inx
    cmp #124
    bcc Sized
    inx
Sized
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
`+ptr('Ink','Tint')+`    cpx #8
    bcc ShapeReady
    cpx #16
    bcs ShapeReady
    ldy Level
    lda Variant,y
    beq ShapeReady
    ora Tmp+3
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
    ldx Cell
    lda SectorBase
    beq WingA
    ldy Band+256,x
    jmp Colors
WingA
    ldy Band,x
Colors
    lda PaintA,y
    sta CoatA
    lda PaintB,y
    sta CoatB
`+lines(6,i=>`    lda BlueGold+${i}
    ora TealRed+${i}
    eor #255
    sta ${greenByte(i)}`)+ '\n'+lines(3,i=>accumulate(i+3))+`
    lda #$f1
    sta Bolt+1
    ldx Shake
    lda Wash,x
    sta Glow
    lda #1
    sta $26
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
Variant
    .byte 0,40,0,44
NUS
    .byte 7,7,5,0
Bias
    .byte -14,-14,-6,-2
; GRP0 latches P1 before the next row. Keep its right edge clear.
Maximum
    .byte 111,111,127,135
Item
    .byte 0,0,0,0,20,24,28,32
ExtraOffset
    .byte 0,0,10,10,0
Diameter`+tab(flight+1,t=>[0,48,48,48,32,16][phase(t)])+'PistolKick'+dat(recoil)+'RapidKick'+dat(rapid.concat(Array(16-rapid.length).fill(0)))+
'Wash'+tab(16,t=>t===0?0:(ntsc?64:96)+[0,2,4,6,10][Math.floor((t-1)/3)])+addr+
 'PaintA'+tab(5,i=>walls[i<2?0:3]+8)+'PaintB'+tab(5,i=>walls[i<3?1:4]+8)+
 org(0xf700)+'Band'+dat(paints)+
 org(0xf900)+'ExtraWidth'+tab(130,i=>i<124?5:0)+
 org(0xfa00)+'ExtraBias'+tab(130,i=>i<124?6:2)+
 org(0xfb00)+'ExtraScale'+tab(130,i=>i<124?0:20));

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
build(14,org(0xf000)+`
    sta $02
    lda #0
    sta $09
    sta $08
    sta $26
    sta $1c
    sta $1b
    sta $0d
    sta $0e
    sta $0f
`+clear(10,8,'a')+`    lda Alive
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
`+clear(40,8,'a')+`    jmp ToControl
Rail`+tab(16,i=>i?red+8:ice+4)+'HealthIdx'+tab(7,i=>i*5)+'ScoreIdx'+tab(32,i=>5*((i&15).toString(2).split('1').length-1)+(i<16?25:0))+
'StageIdx'+dat([0,50,100,150])+middle+
lines(3,i=>org(0xfb00+256*i)+'R'+i+dat(rightHUD.map(row=>row[i])))+
lines(3,i=>org(0xfe00+48*i)+'L'+i+dat(leftHUD.map(row=>row[i]))));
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
    lda #${ntsc?76:93}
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
`+clear(0,48,'a')+melody+rhythm+`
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
`+lines(7,i=>org(0xf200+128*i)+'Card'+i+dat(cards.map(r=>r[i])))+org(0xf600)+pattern);
fs.writeFileSync(ntsc?'VaultZero-NTSC.bin':'VaultZero-PAL.bin',Buffer.concat(banks));
