const fs=require('fs'),art=require('./art.cjs');
const poses=[];
for(let id=0;id<255;id++){
  const pixel=art(id),bytes=Buffer.alloc(1152);
  for(let y=0;y<64;y++)for(let x=0;x<40;x++){
    const m=pixel(x,y), k=x%20;
    const bit=k<4?k+4:k<12?11-k:k-12;
    const reg=(x<20?0:3)+(k<4?0:k<12?1:2);
    for(let plane=0;plane<3;plane++)
      if(m&(1<<plane))bytes[(plane*6+reg)*64+y]|=1<<bit;
  }
  poses.push(bytes);
}
fs.writeFileSync('build/all-poses',Buffer.concat(poses));

