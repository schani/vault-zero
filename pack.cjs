// Embed the installed CommonJS modules and license notices in one offline page.
// docs/ holds the same page for GitHub Pages with the room images as separate files.
const fs=require('fs'),path=require('path'),{createRequire}=require('module');
const names=['machine/stella/Board','machine/stella/Config','machine/stella/cartridge/CartridgeEF','video/surface/ArrayBufferSurface','tools/AudioOutputBuffer'];
const roots=names.map(n=>require.resolve('6502.ts/lib/'+n));
roots.forEach(n=>require(n));
const files=Object.keys(require.cache).filter(s=>s.includes('/node_modules/'));
const index=n=>files.indexOf(n);
const modules=files.map(file=>{
 const local=createRequire(file);
 const js=fs.readFileSync(file,'utf8').replace(/^\/\/# sourceMappingURL=.*$/gm,'').replace(/require\((['"])([^'"]+)\1\)/g,(s,q,name)=>{
    if(name==='crypto'||name==='xor4096')return 'undefined';
    const id=index(local.resolve(name));
    if(id<0)throw Error(name);
    return 'load('+id+')';
 });
 return 'function(module,exports){\n'+js+'\n}';
});
const source='const modules=['+modules.join(',\n')+'],cache=[];\n'+
 'function load(i){if(!cache[i]){const m=cache[i]={exports:{}};modules[i](m,m.exports)}return cache[i].exports}\n'+
 'const [Board,Config,Cartridge,Surface,AudioOutput]='+JSON.stringify(roots.map(index))+'.map(i=>load(i).default);';
const notices=['6502.ts/LICENSE.md','microevent.ts/LICENSE','tslib/LICENSE.txt'].map(name=>{
 const [pkg,file]=name.split('/');
 const dir=files.find(n=>n.includes('/node_modules/'+pkg+'/')).split('/node_modules/'+pkg+'/')[0];
 return fs.readFileSync(path.join(dir,'node_modules',pkg,file),'utf8');
});
const base64=file=>fs.readFileSync(file).toString('base64');
const page=fs.readFileSync('player.html','utf8').replace('/* emulator */',()=>source.replaceAll('</script','<\\/script'))
 .replace('/* rights */',()=>notices.join('\n'))
 .replace('/* display */',()=>fs.readFileSync('crt.js','utf8'))
 .replace('/* fast */',()=>fs.readFileSync('fast.js','utf8'))
 .replace('/* console */',()=>fs.readFileSync('console.js','utf8'))
 .replace('/* engine */',()=>fs.readFileSync('engine.js','utf8'))
 .replace('ROM_BYTES',base64('VaultZero-NTSC.bin'))
 .replace('ODD_BYTES',base64('out/Half.bin'));
fs.mkdirSync('docs',{recursive:true});
fs.writeFileSync('docs/index.html',page);
const rooms=['Room.webp','Tall.webp'];
rooms.forEach(n=>fs.copyFileSync(n,'docs/'+n));
fs.writeFileSync('Play.html',rooms.reduce((s,n)=>s.replace('url('+n+')',()=>'url(data:image/webp;base64,'+base64(n)+')'),page));
