// Compare the player's console with a stock 6502.ts board, frame by frame, over a recorded game.
// Half steps must fall between the two frames around them and leave no trace.
const fs=require('fs'),assert=require('node:assert/strict');
const lib=n=>require('6502.ts/lib/'+n).default;
const parts=['machine/stella/Board','machine/stella/Config','machine/stella/cartridge/CartridgeEF','video/surface/ArrayBufferSurface','tools/AudioOutputBuffer'].map(lib);
const names=['Board','Config','Cartridge','Surface','AudioOutput'];
const load=hurry=>Function(...names,hurry+fs.readFileSync('console.js','utf8')+';return machine')(...parts);
const fast=load(fs.readFileSync('fast.js','utf8')),stock=load('function hurry(board){return n=>board.tick(n)}\n');
const rom=fs.readFileSync('VaultZero-NTSC.bin'),odd=fs.readFileSync('out/Half.bin'),tape=fs.readFileSync('out/NTSC.joy');
const sounds=[[],[]];
const [a,b]=[fast,stock].map((m,i)=>m(rom,odd,s=>sounds[i].push(Buffer.from(Float32Array.from(s).buffer))));
const changed=(p,q)=>{let n=0;for(let i=0;i<p.length;i+=4)n+=p.readUInt32LE(i)!==q.readUInt32LE(i);return n};
let prev,halves=0,before=0,after=0,whole=0,wild=[];
tape.forEach((bits,i)=>{
 const p=Buffer.from(a.run(bits)),q=Buffer.from(b.run(bits));
 assert.ok(p.equals(q),'picture '+i);
 assert.ok(a.main.ram.every((v,k)=>v===b.main.ram[k]),'memory '+i);
 const h=a.half(bits),g=b.half(bits);
 assert.equal(!h,!g);
 if(h){
   const half=Buffer.from(h);
   assert.ok(half.equals(Buffer.from(g)),'half '+i);
   const x=changed(prev,half),y=changed(half,p),z=changed(prev,p);
   halves++;before+=x;after+=y;whole+=z;
   if(Math.max(x,y)>1.6*z+300)wild.push(i);
 }
 prev=p;
});
assert.deepEqual(sounds[0],sounds[1]);
assert.ok(sounds[0].length>3000);
assert.equal(a.main.ram[0x6a],3,'the recorded game did not reach the ending');
assert.ok(before<.65*whole&&after<.65*whole);
assert.ok(wild.length<=8,'wild half steps '+wild);
console.log(tape.length,'frames match;',halves,'half steps; pixels changed',[before,after,whole].map(n=>Math.round(n/halves)).join(' + ')+' of whole step; wild',wild.join(' ')||'none');
