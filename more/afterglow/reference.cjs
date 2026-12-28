// Pass a checkout of Javanaise/vcs-demo-raycaster at 952618041ec1038fc86f830d7f29b910e989714b.
const fs=require('fs'),dasm=require('dasm').default,assert=require('node:assert/strict');
const dir=process.argv[2]+'/demo-raycaster/';
const includes=Object.fromEntries(fs.readdirSync(dir).filter(n=>n.match(/\.(h|asm)$/)).map(f=>[f,fs.readFileSync(dir+f,'utf8')]));
const a=dasm(includes['DixVeauxMongoles.asm_player_framework.asm'],{format:3,parameters:'-p99',includes,quick:true});
assert.equal(require('crypto').createHash('sha256').update(a.data).digest('hex'),'c842707c850f497e50842b7c6443eebd0056b8d6e8b140961382c5b3cfbb43b6');
fs.writeFileSync('out/reference.bin',a.data);
const cells=includes['raycast.asm'].split(/^Map\s*$/m).pop().match(/#\$0[01]/g).slice(0,256).map(b=>b==='#$01'?0:255);
assert.equal(cells.length,256);
const rom=fs.readFileSync('Afterglow.bin');
// Replace the occupancy data in the four ray banks and in the movement bank.
for(const offset of [0x800,0x1800,0x2800,0x3800,0x5400])rom.set(cells,offset);
const init=rom.indexOf(Buffer.from([169,55,133,236,169,40,133,237,169,0,133,238]),0x5000);
assert.ok(init>0x5000&&init<0x5300);
rom[init+1]=0xb7;
rom[init+5]=0xdc;
rom[init+9]=222;
fs.writeFileSync('out/matched.bin',rom);
