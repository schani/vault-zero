// Assemble a 4K NTSC cartridge per theme and record its TIA output from 6502.ts.
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),dasm=require('dasm').default;
const lib=n=>require('6502.ts/lib/'+n).default;
const Board=lib('machine/stella/Board'),Config=lib('machine/stella/Config'),Cart=lib('machine/stella/cartridge/Cartridge4k');
const Surface=lib('video/surface/ArrayBufferSurface'),AudioBuffer=lib('tools/AudioOutputBuffer');
const clock=31440;
const dat=a=>a.map((v,i)=>(i%16?',':'\n    .byte ')+(v&255)).join('')+'\n';

function build(track){
 const beats=[],ages=[];
 for(let s=0;s<32;s++)for(let f=0,n=track.frames[s%track.frames.length];f<n;f++){beats.push(s);ages.push(Math.min(f,7))}
 if(beats.length>256)throw Error('phrase too long');
 const v=track.voices;
 const play=i=>`
    ldx Step
    lda Notes${i},x
    lsr
    lsr
    and #$38
    ldy Beat
    ora Age,y
    tay
    lda Ctl${i},y
    sta $${15+i}
    lda Fixed${i},y
    bne *+5
    lda Notes${i},x
    sta $${17+i}
    lda Vol${i},y
    sta $${i?'1a':'19'}
`;
 const data=v.map((x,i)=>Object.entries(x).map(([k,t])=>k+i+dat(t)).join('')).join('');
 const result=dasm(`
    processor 6502
Beat = $80
Phrase = $81
Step = $82
    org $f000
Start
    sei
    cld
    ldx #$ff
    txs
    lda #0
    tax
Clear
    sta $00,x
    inx
    bne Clear
    ldx #0
Frame
    lda #2
    sta $02
    sta $01
    sta $00
    sta $02
    sta $02
    sta $02
    lda #0
    sta $00
    ldy Beat
    lda Row,y
    ora Phrase
    sta Step
`+play(0)+play(1)+`
    inc Beat
    lda Beat
    cmp #${beats.length&255}
    bne Wait
    lda #0
    sta Beat
    lda Phrase
    clc
    adc #32
    sta Phrase
Wait
    ldx #0
Line
    sta $02
    dex
    bne Line
    sta $02
    sta $02
    jmp Frame
    org $f200
Row`+dat(beats)+'Age'+dat(ages)+data+`
    org $fffc
    .word Start,Start
`,{format:3,quick:true});
 if(!result.success)throw Error(result.output.join('\n'));
 return {rom:Buffer.from(result.data),v,beats,ages};
}
const out=path.join(__dirname,'out');
fs.mkdirSync(out,{recursive:true});
Object.values(require('../score.cjs').tracks).forEach((track,index)=>{
 const {rom,v,beats,ages}=build(track);
 const name=`${index+1}-${track.title.replaceAll(' ','')}`;
 if(rom.length!==4096)throw Error('ROM size '+rom.length);
 fs.writeFileSync(path.join(out,name+'.bin'),rom);
 const board=new Board(Config.create({tvMode:0,randomSeed:2,enableAudio:true,pcmAudio:true}),new Cart(rom));
 const video=board.getVideoOutput(),w=video.getWidth(),h=video.getHeight(),pcm=board.getPCMChannel();
 video.setSurfaceFactory(()=>Surface.createFromArrayBuffer(w,h,new ArrayBuffer(4*w*h)));
 const chunks=[],regs=Array(6).fill(0),trace=[],sync=[];
 pcm.setFrameBufferFactory(()=>new AudioBuffer(new Float32Array(pcm.getFrameSize()),pcm.getSampleRate()));
 pcm.newFrame.addHandler(b=>chunks.push(Buffer.from(b.getContent().buffer.slice(0))));
 const bus=board.getBus(),write=bus.write.bind(bus);
 let on=false,lines=0;
 bus.write=(a,x)=>{
   write(a,x);
   if(a>=0x15&&a<=0x1a)regs[a-0x15]=x;
   if(a===2)lines++;
   if(a===0){if(x&2&&!on){sync.push(lines);lines=0;trace.push(regs.slice())}on=!!(x&2)}
 };
 board.boot();board.resume();
 const loop=8*beats.length;
 while(trace.length<loop+2*beats.length+2)board.tick(262*228);
 // Every register on every frame must match the score.
 let bad=0;
 for(let f=0;f<loop;f++){
   const step=beats[f%beats.length]+32*Math.floor(f/beats.length),got=trace[f+1];
   v.forEach((x,i)=>{
     const note=x.Notes[step],at=(note>>5)*8+ages[f%beats.length];
     const want=[x.Ctl[at],(x.Fixed[at]||note)&31,x.Vol[at]];
     if(want[0]!==got[i]||want[1]!==(got[2+i]&31)||want[2]!==got[4+i])bad++;
   });
 }
 const raw=path.join(out,name+'.pcm');
 fs.writeFileSync(raw,Buffer.concat(chunks));
 const seconds=loop*262/(clock/2),bpm=3600/(track.frames.reduce((a,b)=>a+b)/track.frames.length*4);
 execFileSync('ffmpeg',['-v','error','-y','-f','f32le','-ar',String(clock),'-ac','1','-i',raw,
  '-af',`atrim=end=${seconds*1.25},highpass=f=32,aresample=44100,afade=t=out:st=${seconds*1.25-3}:d=3`,
  '-b:a','192k','-metadata','title='+track.title,'-metadata','album=Vault Zero',path.join(__dirname,name+'.mp3')]);
 fs.unlinkSync(raw);
 if(bad||sync.slice(2).some(n=>n!==262))throw Error(name+' does not match the score');
 console.log(name,seconds.toFixed(1)+' s loop',bpm.toFixed(0)+' BPM');
});
