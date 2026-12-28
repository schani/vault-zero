const fs=require('fs');
const palette=Array.from(require('6502.ts/lib/machine/stella/tia/palette').PAL);
const index=new Map(palette.map((c,i)=>[c,i]));
const pixels=fs.readFileSync('out/pal.rgba'),frame=160*168;
const samples=Buffer.alloc(1024*frame);
for(let f=0;f<1024;f++)for(let j=0;j<frame;j++)
 samples[f*frame+j]=index.get(pixels.readUInt32LE(4*((248*f+26)*160+j)));
const data=require('zlib').gzipSync(samples).toString('base64');
const walls=Array.from(fs.readFileSync('Afterglow.bin').subarray(0x800,0x900),v=>+!v);
const trace=fs.readFileSync('out/trace.json','utf8');
fs.writeFileSync('Frame-inspector.html',fs.readFileSync('inspector.html','utf8')
 .replace('__DATA__',data).replace('__MAP__',JSON.stringify(walls)).replace('__PALETTE__',JSON.stringify(palette)).replace('__TRACE__',trace));
