const palettes=(ntsc)=> {
 const [r,g,b,a,v,o,m,t]=ntsc?[64,192,144,32,112,48,80,160]:[96,80,176,32,208,64,128,112];
 // Pairs of byte masks and TIA colors. Each sprite is sampled at four depths.
 const bot=[0x18,0x3c,0x7e,0x66,0x3c,0x7e,0xff,0xdb,0xff,0xdb,0x7e,0x3c,0x24,0x66,0x66,0x42,0x63,0x63];
 const chrome=[14,r+8,14,14,r+6,o+8,r+6,14,a+12,o+8,r+4,r+8,10,12,8,6,r+6,14];
 const mix=(length,fn)=>Array.from({length},(_,i)=>fn(i));
 const actors=[
  [bot,chrome],
  [bot.slice(0,12).concat([0x24,0x66,0x66,0x46,0x62,0x62]),chrome],
  [[24,60,126,102,60,126,255,189,255,189,126,60,36,102,102,66,195,195],chrome.map((c,i)=>i>=6&&i<=10?[a+8,14,a+12,14,o+12][i-6]:r+6)],
  [bot,chrome.map((_,i)=>i%3?14:r+12)],
  [[0x81,0x42,0x99,0x5a,0x24,0x5a,0xe7,0x7e,0x3c,0xff,0x5a,0xa5,0x5a,0x81,0x42,0x81,0,0],chrome.map((_,i)=>[14,a+10,r+6][i%3])],
  [[0,0,0,0x3c,0x7e,0x66,0x66,0x7e,0x3c,0x18,0x1e,0x18,0x1e,0x1e,0,0,0,0],chrome.map((_,i)=>[a+10,14,a+8][i%3])],
  [[0,0,0,0,0,0,0,0,0x3c,0x24,0xff,0xe7,0x81,0x81,0xe7,0xff,0xff,0],chrome.map((_,i)=>i>10&&i<16?r+10:14)],
  [[0,0,0,0,0x18,0x3c,0x7e,0xdb,0x18,0x18,0x18,0x18,0x7e,0x7e,0,0,0,0],chrome.map((_,i)=>g+8)],
  [[0xff,0xff,0xc3,0xbd,0xbd,0x81,0xa5,0xa5,0x81,0x81,0x99,0x99,0x99,0x99,0x99,0x99,0x99,0x99],chrome.map((_,i)=>i<9?r+8:6)],
  [[0xff,0x81,0x99,0xbd,0xff,0x99,0x99,0x81,0x81,0x81,0x81,0x81,0x81,0x81,0x81,0x81,0xff,0xff],chrome.map((_,i)=>i<9?g+10:g+6)],
  [[0,0,0x81,0x42,0x7e,0xdb,0xff,0xe7,0xc3,0xdb,0x7e,0x3c,0xa5,0x81,0x24,0,0,0],
   [0,0,a+8,14,a+6,a+10,a+12,14,r+10,14,a+8,o+4,14,b+12,b+8,0,0,0]],
  [[0x42,0x66,0x7e,0x66,0x3c,0xff,0xbd,0xff,0xbd,0xad,0xdb,0x7e,0x24,0x66,0x66,0x66,0x66,0xe7],
   [14,8,m+10,14,m+8,v+12,m+6,14,a+8,r+12,m+8,8,4,v+12,m+8,6,14,8]],
  [[24,60,126,102,60,129,90,60,255,126,219,24,60,102,102,66,195,195],
   [14,r+8,r+12,14,r+6,o+10,a+10,14,14,a+12,o+10,r+10,10,12,8,6,r+6,14]]
 ];
 // Sample each pose around the horizon. Keep the last boot row at
 // every distance, including the two sizes that share P0 with the gun.
 const samples=[
   [0,1,2,3,3,4,5,6,7,8,9,9,10,11,12,13,14,15,15,16,17],
   [0,1,1,3,4,5,7,8,9,9,10,12,13,14,16,17,17],
   [0,2,4,6,8,10,12,14,17],
   [1,3,6,8,11,13,17]
 ];
 const sprites=actors.flatMap((actor,id)=>samples.map(rows=>{
   const top=(21-rows.length)/2;
   // The medkit ends one row above the bottom of the source art.
   return actor.map(a=>mix(22,y=>{
     const k=rows[y-top];
     return a[id===6&&k===17?16:k]||0;
   }));
 }));
 sprites.push([Array(22).fill(0),Array(22).fill(0)]);
 const plasma=[o+10,a+12,14,o+10,r+8];
 const guns=[];
 for(const light of [14,g+10]){
   // Two walking heights, ignition, muzzle rise and recovery.
   for(const [shift,flash] of [[13,false],[14,false],[12,true],[11,false],[12,false]]){
     const bits=[24,60,60,102,126,126,255,255,255,255];
     const metal=[light,8,2,light,6,4,2,8,4,2];
     const p=[[],[]];
     for(let y=0;y<20;y++){
       const j=y-shift;
       p[0].push(bits[j]||(flash&&[0x24,0x5a,0x3c,0x18][j+4])||0);
       p[1].push(metal[j]||(flash&&[o+8,a+12,14,a+12][j+4])||0);
     }
     // Missile 0 uses the idle gun's spare color rows for the incoming round.
     for(let y=9;y<=13;y++)p[1][y]||=plasma[y-9];
     guns.push(p);
   }
 }
 const walls=[b,ntsc?176:112,g,a,r];
 // One sprite sample per five scanlines. The last two bytes allow
 // prefetching past the final row without crossing a page.
 const scale=a=>mix(22,y=>y===21?0:a[Math.floor(1+(y+.5)*18/21)]);
 for(const tuple of guns){
   tuple[0]=scale(tuple[0]);
   tuple[1]=scale(tuple[1]);
 }
 for(const [mask,ink] of guns)for(let y=8;y<=11;y++)if(!mask[y])ink[y]=plasma[y-8];
 // P0 switches back to the gun in the blank row below the boots.
 const extras=[];
 for(const size of [2,3])for(const kick of [false,true]){
   const barrel=kick?[[24,60,60,102,126],[14,8,2,14,6]]:[[0,24,60,102,126],[0,14,4,14,6]];
   for(const id of [0,1,2,3,5,6,7,8,9,12]){
     const pickup=id>=5&&id<=7;
     const actor=sprites[id*4+(pickup?2:size)];
     const pose=actor.map((a,i)=>a.slice(0,15).concat(0,barrel[i],0));
     for(let y=8;y<=11;y++)pose[1][y]||=plasma[y-8];
     extras.push(pose);
   }
 }
 return {sprites,guns,walls,extras};
};
module.exports=palettes;
