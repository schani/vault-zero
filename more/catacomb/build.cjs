const fs=require('fs'), dasm=require('dasm').default;
const {sin,cos,PI,round,floor}=Math, tau=PI*2;
const hex=n=>'$'+n.toString(16);
const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const data=(arr)=>arr.map((v,i)=>(i%16?',':'\n    .byte ')+(v&255)).join('')+'\n';
const wide=process.argv.includes('--3f');
const nx=wide?21:7, ny=wide?11:3, head=nx*ny;
const turn=(x,y)=>round((y+1)*(ny-1)/2)*nx+round((x+1)*(nx-1)/2);
function sequence(t){
 if(t<128)return turn(0,-sin(tau*t/128));
 if(t<256)return turn(sin(tau*t/128),0);
 if(wide&&t<352)return turn(.92*sin(tau*(t-256)/64),0);
 if(wide&&t<416)return turn(0,0);
 if(t<384)return turn(-sin(tau*t/128),sin(2*tau*t/128));
 if(t<416)return turn(0,0);
 if(t>=925)return turn(sin(PI*(t-925)/99),-sin(tau*(t-925)/99));
 return head+scene(t)-21;
}
function scene(t){
 if(t<448)return 21+Math.min(3,floor((t-416)/7));
 if(t<480)return 24+floor((t-448)*6/32);
 if(t<704){
    const p=t-480;
    return 30+(p<64?floor(p/3):p<128?21+floor((p-64)/2):p<192?53+p-128:117-floor((p-192)/2))%9;
 }
 if(t<730)return 44-Math.min(4,floor((t-704)/5));
 if(t<832)return t<747?39:t<775?41:t<800?40:Math.min(44,40+Math.max(0,5-Math.abs((t-816)>>1)));
 if(t<864)return 40+Math.min(4,floor((t-832)/6));
 if(t<896)return 29-Math.min(5,floor((t-864)/5));
 return 24-Math.min(3,floor((t-896)/6));
}
const orbit=p=>round(49*sin(tau*p/64));
const motion=p=>16*(orbit(p)-orbit(p+1));
function control(){
 let asm=`
WIDE = ${+wide}
MID_X = ${(nx-1)/2}
MID_Y = ${(ny-1)/2}
MAX_X = ${nx-1}
MAX_Y = ${ny-1}
DELAY = ${wide?1:5}
MOTION = ${wide?'$f4':'$fd'}
`+fs.readFileSync('score.asm','utf8');
 const table=(s,a)=>asm+=s+data(a);
 table('PitchRows',series(ny,i=>nx*i));
 if(!wide){
 table('Positions',[248,249,250,251]);
 table('Bank',series(45,i=>1+floor(i/3)));
 table('Lo',series(45,i=>i%3*1152));
 table('Hi',series(45,i=>240+floor(i%3*1152/256)));
 }
 // Each cue lasts 16 frames. The low seven bits encode the page, bit 7 selects its half.
 const cues=[
 //   shadow, key, fill, player 0, player 1
   [0x80,0,1,0xae,0x4a], // blue steel, amber eyes
   [0x40,1,4,0x1e,0x42], // hot copper
   [0xb0,2,3,0xbe,0x5e], // jade
   [0x60,3,0,0x5c,0xac], // orchid
   [0x40,4,1,0x48,0x1e], // lava
   [0x70,5,3,0xae,0x5e], // prism
   [0x90,0,2,0xac,0xbc], // turquoise
   [0x50,3,1,0x5a,0x1c], // garnet
 ];
 const track=[
   0,0,0,0, 6,6,6,6, 1,1,1,1, 4,4,4,4,
   2,2,2,2, 5,5,5,5, 3,3,4,4, 4,4,7,7,
   3,3,3,3, 6,6,6,6, 5,5,5,5, 2,2,2,2,
   2,2,2,2, 7,7,4,4, 4,4,1,1, 1,1,0,0
 ];
 const ramp=r=>wide?0x75+(r>>1)+(r%2)*128:0x7e+[0,1,0,1,1,0][r]*128;
 for(const [col,name] of ['Shade','Key','Fill','Glow','Glow2'].entries())
    table(name,track.map((c,i)=>col===1||col===2?ramp(cues[c][col]):cues[c][col]+(col?0:i%2?0:4)));
 table('Center',series(64,i=>76+orbit(i)));
 if(!wide)table('Wave',series(192,i=>63+(i>=128?0:round(3*sin(i*tau/16)))));
 const riff=[[15,23,19,15,11,19,15,23],[19,15,12,9,15,19,12,15],[17,13,11,17,13,8,11,13],[23,15,11,7,11,15,19,15]];
 table('Lead',series(128,i=>{
    const key=riff[(i>>3)%4];
    return i<64?key[(i+(i>>5)*2)%8]:i<88?key[7-i%8]:i<108?key[(i>>2)%4]:key[i%4];
 }));
 table('Roots',series(128,i=>[5,7,6,5][(i>>3)%4]));
 table('Drums',series(128,i=>[1,0,2,0,10,0,2,1,1,0,2,0,10,0,2,0][i%16]));
 if(wide)return asm;
 asm+='    org $f800\n';
 for(let i=0;i<4;i++)asm+=data(series(256,k=>sequence(k+i*256)));
 return asm;
}
function kernel(){
 let asm='    org $ff00\n'+(wide?'':'    ldx #63\n')+'Row\n    sta $02\n    sta $2a\n';
 for(let plane=0;plane<3;plane++){
   if(plane)asm+='    sta $02\n    lda ('+hex(0xe4+2*plane)+'),y\n';
   else asm+='    lda $ea\n';
   asm+='    sta $08\n';
   for(let reg=0;reg<6;reg++)
     asm+='    lda ('+hex(0xc0+plane*12+reg*2)+'),y\n    sta '+hex(13+reg%3)+'\n';
   if(plane===0)asm+='    lda ($e4),y\n    sta $20\n';
   if(plane===1)asm+='    lda #0\n    sec\n    sbc ($e4),y\n    sta $21\n';
 }
 // 56 cycles through PF2, 16 to advance and switch banks, 3 for WSYNC.
 if(wide)return asm+'    iny\n    cpy #64\n    beq Done\n    ldx $80,y\n    stx $3f\n    jmp Row\nDone\n    jmp $ffda\n';
 return asm+'    dex\n    bmi Done\n    ldy $80,x\n    jmp Row\nDone\n    jmp $ffda\n';
}
const ice='84 96 9a aa ac ae 0e ae ac 9c 9a 88 76 64 66 74';
const gold='34 38 3a 2c 2e fe 1e 0e 1e fe 2e 2c 3a 38 36 34';
const jade='a4 a8 aa bc be 0e ce de 1e dc ca c8 b6 b8 b6 a4';
const orchid='56 58 5a 4c 3e 5e 6e 0e 7e 7c 8a 88 76 64 54 52';
const flame='40 42 44 46 48 38 3a 3c 2e 3c 3a 38 48 46 44 42';
const prism='4a 38 2c 1e ec cc bc ac 9c 8a 7a 6a 5c 5a 48 48';
function tables(i){
 const tunnel=i>=240&&i<249,eye=i>=249;
 let ramps=[ice,gold,jade,orchid,flame,prism];
 if(tunnel)ramps=[ice,flame,jade,orchid,gold,prism];
 if(eye)ramps=[ice,gold,jade,flame];
 if(!wide)ramps=eye?[jade,flame]:tunnel?[prism,ice]:i>=231?[gold,flame]:[ice,gold];
 const bytes=series(128,motion);
 for(const r of ramps){
   const steps=r.split(' ').map(s=>parseInt(s,16));
   bytes.push(...series(128,j=>steps[j>>2&15]));
 }
 return Buffer.from(bytes);
}
const all=fs.readFileSync('build/all-poses');
const art=wide?all:Buffer.concat([
 ...series(21,k=>{
    const index=[1,5,9][floor(k/7)]*21+[0,4,7,10,13,16,20][k%7];
    return all.subarray(index*1152,(index+1)*1152);
 }),all.subarray(231*1152)
]);
fs.writeFileSync(wide?'build/poses-3f':'build/poses',art);
function assemble(asm,name,size){
 asm='    processor 6502\n'+asm;
 fs.writeFileSync('build/'+name+'.asm',asm);
 const a=dasm(asm,{format:3});
 if(!a.success||a.data.length!==size)throw Error([a.output,a.errors,a.data.length].join(' '));
 return Buffer.from(a.data);
}
const banks=[];
if(wide){
 for(let i=0;i<255;i++){
    const bank=Buffer.alloc(2048);
    art.copy(bank,0,i*1152,(i+1)*1152);
    tables(i).copy(bank,1152);
    if(i>=251)bank.set(series(256,k=>sequence((i-251)*256+k)),1792);
    banks.push(bank);
 }
 // Use TIA mirrors above $3f while a picture bank is selected.
 const display=kernel().replace(/sta \$(\w+)\n/g,(_,reg)=>'sta '+hex(parseInt(reg,16)+64)+'\n');
 banks.push(assemble('    org $f800\n'+control()+display+`
    org $ffd4
    txa
    sta $3f
    jmp $ff00
    jmp Over
    org $fffc
    .word Reset,Reset
`,'fixed',2048));
}else{
 for(let i=0;i<16;i++){
   let asm='    org $f000\n';
   if(!i)asm+=control();
   else{
     asm+=data(Array.from(art.subarray((i-1)*3456,i*3456)));
     asm+=data(Array.from(tables(i<=7?0:210+(i-1)*3)));
     asm+=kernel();
   }
   asm+=`
    org $ffd4
    lda $ffe0,x
    jmp $ff00
    bit $ffe0
    jmp ${i?'$f000':'Over'}
    org $fff0
    lda $ffe0
    jmp $f000
    org $fff8
    .byte "EFEF"
    .word $fff0,$fff0
`;
   banks.push(assemble(asm,i,4096));
 }
}
fs.writeFileSync(wide?'Catacomb.3F':'Catacomb.bin',Buffer.concat(banks));


