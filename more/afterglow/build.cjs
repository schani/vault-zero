const ntsc=process.argv.includes('--ntsc');
const fs=require('fs'),dasm=require('dasm').default;
const {sin,cos,atan2,hypot,floor,round,abs,PI,min,max,log2}=Math;
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const hex=n=>'$'+(n&65535).toString(16);
const lines=(n,fn)=>seq(n,fn).join('\n');
const dat=a=>a.map((v,i)=>(i%16?',':'\n    .byte ')+(v&255)).join('')+'\n';
const tab=(n,fn)=>dat(seq(n,fn));
const org=n=>'\n    org '+hex(n)+'\n';
const map=[
'################',
'#...#.#..#...###',
'#..............#',
'#..#.#....#..#.#',
'##..#..#.#...#.#',
'#..#..#...##...#',
'##..#..#.#..##.#',
'#....#....#....#',
'##.............#',
'#...##.....#.#.#',
'#.#....#.#.....#',
'#....#...#..#..#',
'#.##..##..##...#',
'#....#....#.#..#',
'#.##..#........#',
'################'];
const walls=Array.from(map.join(''),s=>s==='#'?0:255);
const names=`
    processor 6502
Deltas = $80
Face = $d4
Glint = $da
FX = $e0
FY = $e2
Cell = $e4
Quadrant = $e5
DX = $f8
DY = $f9
Tmp = $fa
Sample = $fb
Mask = $e0
Shade = $e6
PX = $ec
PY = $ed
Theta = $ee
Time = $ef
Epoch = $f0
Manual = $f1
SubX = $f2
SubY = $f3
Phase = $f4
View = $f5
Color = $f6
Pulse = $f7
`;
// All banks use the same restart and cross-bank jump locations.
const gates=bank=>org(0xffc0)+`
Entry
    bit $fff9
    jmp $f000
ToCast
    bit $fff8
    jmp $f000
ToDraw
    bit $fffa
    jmp $f000
ToMusic
    bit $fffb
    jmp $f000
ToControl
    bit $fff9
    jmp $f010
ToRight
    bit $fff8
    jmp $f800
    org $fffc
    .word Entry,Entry
`;
const banks=[];
function build(bank,body){
 const src=names+body+gates(bank);
 fs.writeFileSync('out/'+bank+'.asm',src);
 const a=dasm(src,{format:3,quick:true});
 if(a.data.length!==4096||a.exitStatus!==0||!a.success)throw Error([bank,a.data.length,...a.output.slice(-18)].join(' '));
 banks[bank]=Buffer.from(a.data);
}
const limit=7;
const slope=(q,y)=>{
 const a=(64*q+y+.5)*PI/128;
 const u=abs(cos(a)),v=abs(sin(a));
 return 2*round(128*u/(u+v));
};
const attenuation=x=>2*round(9*log2(x));
for(let q=0;q<4;q++){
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
 body+='EdgeX'+tab(64,y=>round(slope(q,y)*.87));
 body+='EdgeY'+tab(64,y=>round(256-(256-slope(q,y))*.13));
 for(const axis of ['X','Y'])body+='Depth'+axis+tab(16*limit,i=>attenuation(1+2*(i^((axis==='X'?sx:sy)>0?15:0))));
 body+=`
Begin
    ldx Cell
    lda (FX),y
    clc
    adc (FY),y
`;
 // Each node has a fixed offset from the camera cell. CMP sets carry
 // on a wall and clears it for the next ADC when the cell is empty.
 for(let d=0;d<limit;d++){
   if(d===6)body+='Far\n    jmp Fog\n';
   for(let x=0;x<=d;x++){
     const y=d-x;
     body+='N'+x+'_'+y+'\n    adc Slope,y\n    bcs Cross'+x+'_'+y+'\n';
     for(const vertical of [0,1]){
       const i=x+vertical,j=y+1-vertical;
       if(vertical)body+='Cross'+x+'_'+y+'\n';
       body+='    cmp Grid+'+(256+sx*i+16*sy*j)+'-256,x\n';
       const empty=d===limit-1?(x<3?'Far':'Fog'):'N'+i+'_'+j;
       const hit=vertical?'HitX'+i:'HitY'+j;
       const id='Exit'+d+hit;
       // Reuse the absolute jumps from the preceding diagonal for short branches.
       body+='    bcc '+empty+'\n';
       body+=id+'\n';
       if((d===5||d===6&&vertical)&&(vertical?y:x)>0)
          body+='    bcs Exit'+(d-1)+hit+'\n';
       else body+='    jmp '+hit+'\n';
     }
   }
 }
 body+='Fog\n    lda #0\n    sta Sample\n    ldx #250\n    clc\n    jmp Back\n';
 // Pack a sub-wall highlight in the low bit of log distance.
 for(const vertical of [0,1]){
   const a=vertical?'X':'Y';
   for(let i=1;i<=limit;i++)body+=`Hit${a}${i}
${ntsc?'':'    sta Sample\n'}    cmp Edge${a},y
    ldx D${a}
    lda Depth${a}+${16*(i-1)},x
    adc ${vertical?'LogCos':'LogSin'},y
    tax
    ${vertical?'sec':'clc'}
    jmp Back
`;
 }
 body+=org(0xff90)+`    .byte 0,0,0
    jmp Begin
Back
    bit $fff8
`;
 build(q,body);
}

// Return from the DDA with a wall direction in C and distance in X.
// Each set bit goes into exactly one depth bucket.
function half(first){
 let code='';
 for(let col=first;col<first+20;col++){
   const k=col%20, r=(col<20?0:3)+(k<4?0:k<12?1:2);
   const bit=k<4?k+4:k<12?11-k:k-12,shift=k>=4&&k<12?'rol':'ror';
   const correction=-attenuation(cos((col-19.5)*PI/128));
   code+=`    jsr Cast
    ${shift} Face+${r}
    lda Projection+${4-correction},x
    lsr
    ${shift} Glint+${r}
    tax
${ntsc?'':`    lda Sample\n    and #16\n    cmp #16\n    ${shift} Shade+${r}\n`}    lda Deltas+${r},x
    ora #${1<<bit}
    sta Deltas+${r},x
    iny
    cpy #64
    bne Next${col}
    ldy #0
    lda Quadrant
    clc
    adc #1
    and #3
    sta Quadrant
Next${col}
`;
 }
 return code;
}
build(4,org(0xf000)+`
    lda PX
    and #$f0
    lsr
    lsr
    lsr
    lsr
    sta Cell
    lda PY
    and #$f0
    ora Cell
    sta Cell
`+['X','Y'].map((axis,k)=>`    lda P${axis}
    and #15
    sta D${axis}
    tax
    lda AddrLow,x
    sta F${axis}
    lda AddrHigh+${k*16},x
    sta F${axis}+1
`).join('')+`
    lda Theta
    sec
    sbc #20
    tax
    and #63
    tay
    lda Sector,x
    sta Quadrant
`+half(0)+`
    sty Tmp
    jmp ToMusic
`+org(0xf800)+`
    ldy Tmp
`+half(20)+`
    jmp ToDraw
AddrLow`+tab(16,x=>x*64)+'AddrHigh'+tab(32,x=>240+(x>>2))+org(0xfc00)+'Sector'+tab(256,x=>x>>6)+'Projection'+tab(260,i=>{
 const h=min(14,max(1,round(12.2*32/2**((floor(i/2)-2)/9))));
 return (14-h)*12+(i&1);
})+org(0xff8e)+`Cast
    ldx Quadrant
    org $ff90
    lda $fff4,x
    org $ff99
    rts
`);

// The attract controller sends movement commands through the player physics.
const stick=seq(1024,i=>{
 const corner=[8,0,4,4,4,0,8,8][i>>7];
 const t=i%128;
 const look=round(3+1.8*sin(2*PI*i/256)+sin(2*PI*i/128));
 return (look<<5)|(!corner?17:1+(t>=96?corner:0));
});
build(5,org(0xf000)+`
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
    lda #${ntsc?81:84}
    sta $296
    lda #0
    sta $0d
    sta $0e
    sta $0f
    sta $09
    sta $1b
    sta $1c
`+lines(84,i=>'    sta Deltas+'+i)+`
    lda $282
    and #1
    beq Restart
    inc Time
    bne Input
    inc Epoch
    lda Epoch
    and #3
    sta Epoch
    bne Input
    lda Manual
    bne Input
Restart
    jsr Home
Input
    lda $280
    eor #$ff
    lsr
    lsr
    lsr
    lsr
    beq Idle
    sta Manual
    bne FromStick
Idle
    ldx Manual
    bne FromStick
    ldx Epoch
    lda #0
    sta Tmp
    lda FilmPages,x
    sta Tmp+1
    ldy Time
    lda (Tmp),y
    sta Tmp
    lsr
    lsr
    lsr
    lsr
    lsr
    clc
    adc #${ntsc?2:1}
    sta View
    lda Tmp
    jmp Steer
FromStick
    bit $0c
    bmi Steer
    ora #16
Steer
    sta Tmp
    and #8
    beq Left
    inc Theta
    inc Theta
    lda #8
    sta Pulse
Left
    lda Tmp
    and #4
    beq Walk
    dec Theta
    dec Theta
    lda #$f8
    sta Pulse
Walk
    lda Tmp
    and #3
    bne Move
    jmp Style
Move
    ldx Theta
    and #2
    beq Forward
    txa
    eor #128
    tax
Forward
    inc Phase
    lda Tmp
    and #16
    beq Cruise
    clc
    lda SubX
    adc BoostX,x
    sta SubX
    lda PX
    adc SX,x
    sta Tmp+1
    txa
    sec
    sbc #64
    tay
    clc
    lda SubY
    adc BoostX,y
    sta SubY
    lda PY
    adc SY,x
    sta Tmp+2
    jmp Advance
Cruise
    lda PX
    sta Tmp+1
    lda PY
    sta Tmp+2
Advance
    clc
    lda SubX
    adc VX,x
    sta SubX
    lda Tmp+1
    adc SX,x
    sta Tmp+1
    clc
    lda SubY
    adc VY,x
    sta SubY
    lda Tmp+2
    adc SY,x
    sta Tmp+2
    lda Tmp+1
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
    lda Maze,y
    beq TryY
    lda Tmp+1
    sta PX
TryY
    lda Tmp+2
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
    lda Maze,y
    beq Style
    lda Tmp+2
    sta PY
Style
    lda Manual
    beq Theme
    lda Time
    and #3
    bne Theme
    lda $280
    and #1
    bne TiltDown
    lda View
    beq Theme
    dec View
TiltDown
    lda $280
    and #2
    bne Theme
    lda View
    cmp #8
    bcs Theme
    inc View
Theme
    lda Time
    asl
    lda Epoch
    rol
    tax
    lda Themes,x
    sta Color
    lda Pulse
    beq Go
    bmi LessLeft
    dec Pulse
    jmp Go
LessLeft
    inc Pulse
Go
    jmp ToCast
Themes
    .byte 0,40,80,120,160,200,40,0
Setup
    ldx #$ff
    txs
    lda #0
    sta $281
    sta $283
    jsr Home
    jmp Frame
Home
    lda #0
    sta Manual
    sta SubX
    sta SubY
    sta Epoch
    sta Time
    sta Phase
    lda #${ntsc?5:4}
    sta View
    lda #0
    sta Pulse
    lda #55
    sta PX
    lda #40
    sta PY
    lda #0
    sta Theta
    rts
FilmPages
    .byte $fb,$fc,$fd,$fe
`+org(0xf300)+'BoostX'+tab(256,i=>Math.sign(round(180*cos(i*PI/128)))*12)+org(0xf400)+'Maze'+dat(walls)+[cos,sin].map((f,k)=>{
 const axis=k?'Y':'X',speed=a=>round(180*f(a*PI/128));
 return 'V'+axis+tab(256,speed)+'S'+axis+tab(256,i=>speed(i)>>8)+'Pad'+axis+tab(256,i=>Math.sign(speed(i))*4);
}).join('')+'Film'+dat(stick));

build(7,org(0xf000)+`
    lda $284
    bne $f000
    sta $02
    lda #2
    sta $00
    sta $02
    sta $02
    sta $02
    lda #0
    sta $00
    lda #${ntsc?78:83}
    sta $296
    lda Epoch
    asl
    asl
    asl
    asl
    asl
    sta $fc
    lda Time
    lsr
    lsr
    lsr
    ora $fc
    tay
    lda Time
    and #7
    tax
    lda Voice,y
    sta $16
    lda Notes,y
    sta $18
    lda Pluck,x
    sta $1a
    lda Beat,y
    beq Bass
    cpx #4
    bcs Bass
    cmp #1
    bne Snare
    lda #6
    sta $15
    lda K,x
    sta $17
    lda #15
    sta $19
    jmp ToRight
Snare
    sta $17
    lda #8
    sta $15
    lda Hat,x
    sta $19
    jmp ToRight
Bass
    lda #6
    sta $15
    lda Root,y
    sta $17
    lda BassVol,x
    sta $19
    jmp ToRight
K
    .byte 1,3,5,8
Hat
    .byte 12,8,4,2
BassVol
    .byte 10,9,8,8,8,7,6,5
Pluck
    .byte 6,6,5,4,3,2,2,1
Voice`+tab(128,i=>i>=64&&i<80?4:12)+'Notes'+tab(128,i=>{
  const hook=[15,11,19,7,15,11,9,19,17,11,8,11,17,13,8,11,19,15,12,9,19,12,9,7,23,15,11,7,15,11,9,7];
  if(i<32)return hook[i];
  if(i<64)return hook[(i&24)+[2,3,2,6,5,3,2,4][i%8]];
  if(i<80)return [23,23,29,23,26,29,29,26][i%8];
  if(i<96)return hook[(i&24)+7-i%8];
  return i<120?hook[i%32]:[23,19,15,11,9,7,11,19][i%8];
})+'Root'+tab(128,i=>[5,6,7,4][i>>3&3])+'Beat'+tab(128,i=>[1,0,2,0,10,0,2,1,1,0,2,0,10,0,2,0][i%16]));

const update=r=>`    lda Deltas+${r},x
    eor Mask+${r}
    sta Mask+${r}
`;
const row=what=>seq(6,i=>{
 let code='    lda Mask+'+i+'\n';
 if(what)code+='    and '+what+'+'+i+'\n';
 return code+'    sta '+hex(13+i%3)+'\n';
}).join('');
const colors=[
 // Shadow, lit face, trim, sky, floor
 [0xc0,0x70,0x90,0x80,0xb0],
 [0x60,0x20,0x40,0xa0,0x60],
 [0x90,0x50,0x30,0x70,0x90],
 [0x80,0x90,0x60,0x40,0xa0],
 [0xb0,0x90,0x70,0x60,0xd0],
 [0xa0,0x60,0x80,0x70,0xa0]
];
const ntscHue=[0,0,0xf0,0xd0,0x30,0xc0,0x40,0xb0,0x50,0xa0,0x60,0x90,0x70,0x80,0,0];
const paint=p=>ntsc?ntscHue[p>>4]+(p&15):p;
const shade=(i,f)=>paint(f(colors[floor(i/40)%6],min(28,max(0,i%40-4))));
const jet=[0x01,0x03,0x03,0x87,0x8f,0xde,0xfb,0x70,0x20];
const jetCol=[14,0x7e,0xb8,0x0e,0x08,0x04,0x6c,0x2e,0x46];
build(6,org(0xf000)+`
    lda #7
    sta $04
    sta $05
    lda #8
    sta $0c
    lda Pulse
    asl
    clc
    adc #47
    ldx #0
    jsr Pos
    lda Pulse
    asl
    clc
    adc #79
    inx
    jsr Pos
    sta $02
    sta $2a
    lda Phase
    and #31
    tax
    lda Tide,x
    clc
    adc #$fc
    sta $f9
    lda #0
    sta $f8
    ldx #5
    lda #0
Clean
    sta Mask,x
    sta $fa,x
    dex
    bpl Clean
    lda View
    clc
    adc Color
    tay
    adc #${ntsc?25:28}
    sta Color
    lda View
    cmp #5
    bcc Start
    jmp Crop
Start
    ldx Offset,y
`+update(0)+update(3)+update(4)+`
    lda Sky,y
    sta $09
    lda Rim,y
    sta $08
Ready
    lda $284
    bne Ready
    sta $01
    jmp NextRow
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
Tide`+tab(32,i=>floor(i*6/32)%3)+`
    align 256
NextRow
    sta $02
    lda Mask
    sta $0d
`+update(1)+`    sta $0e
`+update(2)+`    sta $0f
    lda Mask+3
    sta $0d
    lda Mask+4
    sta $0e
`+update(5)+`    sta $0f
    ldx #0
    lda Lit,y
    sta $02
    sta $08
    stx $09
`+row('Face')+`${ntsc?`    lda Paint,y
    sta $06
    sta $07
    sta $02
    lda Strip,y`:`    lda Strip,y
    sta $02`}
    sta $08
`+row('Glint')+`    lda Jet,y
    sta $1b
    sta $1c
${ntsc?'    sta $02\n    lda Main,y':'    lda Main,y\n    sta $02'}
    sta $08
    lda ($f8),y
    sta $09
${ntsc?'':'    nop'}
`+row('')+(ntsc?'    iny\n':`    lda Paint,y
    sta $06
    sta $07
    iny
    lda Rim-1,y
    sta $02
    sta $08
`+row('Shade'))+`    lda Sky,y
    ldx Offset,y
    cpy Color
    beq EndPic
    sta $02
    sta $09
    lda Mask
    sta $0d
    lda Mask+1
    sta $0e
    lda Mask+2
    sta $0f
`+update(0)+`    lda Mask+3
    sta $0d
    lda Mask+4
    sta $0e
    lda Mask+5
    sta $0f
`+update(3)+update(4)+`    jmp NextRow
EndPic
    sta $02
    sta $09
    nop
    nop
    nop
    nop
    nop
`+row('')+`    jmp ToControl
Crop
`+lines(4,k=>`    cmp #${5+k}
    bne More${k}
`+lines(6,r=>`    lda Deltas+${r}
`+lines(k,i=>`    eor Deltas+${6*(i+1)+r}`)+`
    sta Mask+${r}`)+`
    jmp Start
More${k}`)+`
    jmp Start
`+org(0xf400)+'Offset'+tab(256,i=>{
 const y=i%40-4;
 return y>28||y<0?122:y<14?y*6:y===14?122:(28-y)*6;
})+'Lit'+tab(256,i=>shade(i,([s,l],y)=>l+[4,6,8,10,12,14,12,10,8,6,8,10,12,14,14,12,10,8,6,4,6,8,8,6,6,4,4,2,2][min(28,y)]))+
'Strip'+tab(256,i=>shade(i,([s,l,t],y)=>y%3?t+8:14))+
'Main'+tab(256,i=>shade(i,([s],y)=>y%4===1?s+6:s))+
'Rim'+tab(256,i=>shade(i,([s,l,t],y)=>y%3?0:l+4))+
'Sky'+tab(256,i=>shade(i,([s,l,t,sky,ground],y)=>y<14?sky+2*floor(y/2):ground+max(0,10-2*floor((y-14)/2))))+
'Jet'+tab(256,i=>jet[i%40-20]||0)+'Paint'+tab(256,i=>paint(jetCol[i%40-20]||0))+
tab(768,i=>shade(i%256,([s,l,t,sky,ground],y)=>y<14?sky+min(14,2*floor(y/2)+2):((floor(72/(y-13))+(i>>8))%3===0?t+12:ground))));
fs.writeFileSync(ntsc?'Afterglow-NTSC.bin':'Afterglow.bin',Buffer.concat(banks));
