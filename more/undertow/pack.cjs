const fs=require('fs');
const write=(name,data)=>fs.writeFileSync('build/'+name+'.bin',data);
const gfx=Buffer.alloc(512);
function tile(id,fn){
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const p=fn(7-y,x);
    for(let b=0;b<2;b++)gfx[(id-96)*16+2*y+b]|=((p>>b)&1)<<(7-x);
  }
}
function sprite(id,fn){
  for(let i=0;i<4;i++)tile(id+i,(x,y)=>{
    const u=x+(i<2?8:0),v=y+(i%2)*8;
    const c=fn(u,v);
    if(c)return c;
    return fn(u-1,v)||fn(u+1,v)||fn(u,v-1)||fn(u,v+1)?3:0;
  });
}
for(let pose=0;pose<3;pose++)sprite(96+4*pose,(x,y)=>{
  const a=Math.abs(x-7.5);
  if(y<1||y>14||a>6.5)return 0;
  if(a<1&&y>=3&&y<=13)return y<10?1:2;
  const edge=5+(pose-1)*(a-1)*.82;
  if(y<edge||y>edge+7-a)return 0;
  return y<edge+2?1:2;
});
sprite(108,(x,y)=>{
  const d=Math.abs(x-7.5)+Math.abs(y-7.5);
  return d===6||d===5||d===1?1:0;
});
sprite(112,(x,y)=>{
  const a=Math.abs(x-7.5),b=Math.abs(y-7.5);
  return (a+b<3||a===b&&a>3&&a<6||Math.min(a,b)<1&&Math.max(a,b)>4)?1:0;
});
const numbers=['75557','26227','71747','71717','55711','74717','74757','71111','75757','75717'];
numbers.forEach((s,i)=>tile(116+i,(x,y)=>{
  const p=(x,y)=>x>=2&&x<=4&&y>=1&&y<=5&&(Number(s[y-1])&(1<<(4-x)));
  return p(x,y)?1:p(x-1,y)||p(x+1,y)||p(x,y-1)||p(x,y+1)?3:0;
}));
for(let k=0;k<2;k++)tile(126+k,(x,y)=>{
  const d=Math.abs(x-3)+Math.abs(y-3);
  return d<=1-k?1:d<=2-k?3:0;
});
write('sprites',gfx);
const waves=Buffer.alloc(14*256);
for(let a=0;a<14;a++)for(let j=0;j<256;j++){
  const x=j-140,d=Math.abs(x);
  let v=0;
  if(a===1)v=2.4*Math.cos(x*.18);
  if(a>1&&a<6)v=(a-1)*2.7*Math.cos((d+6*a)*.23)*Math.exp(-(((d+6*a-40)/17)**2));
  if(a>=6)v=(10+2*Math.sin(a*Math.PI/4))*Math.cos(x*.19)*Math.exp(-((x/23)**2));
  waves[256*a+j]=16+Math.round(v);
}
write('waves',waves);

// 48 bars. One beat is 28 refreshes. Each entry lists register/value pairs.
const chords=[
 [38,45,53,57,60,64],[34,41,50,53,57,60],[41,48,53,57,60,67],[36,43,52,55,62,64],
 [31,38,46,53,57,62],[33,40,49,55,58,64],[29,36,45,52,55,60],[36,43,50,55,60,64]
];
const changes=[[0,1,2,3,0,1,4,5],[0,3,1,5,4,6,1,5],[0,0,1,3,4,1,3,5],
 [1,3,0,6,4,4,5,5],[0,3,4,1,0,3,1,5],[1,2,3,0,4,1,5,0]];
const melody=[
 [0,4,5,3,0,4,2,3],[5,4,2,3,4,0,2,4],[2,3,5,4,2,0,3,4],
 [5,0,4,0,2,0,3,4],[4,5,4,3,2,3,4,2],[5,4,3,2,0,3,2,0]
];
function music(k){
  let bar=Math.floor(k/112),part=bar>>3,step=(k/7|0)%16,q=k%7;
  let c=chords[changes[part][bar%8]],a=[];
  function note(ch,n,volume,duty){
    const f=2048-Math.round((ch===3?65536:131072)/(440*2**((n-69)/12)));
    const b=0x10+(ch-1)*5;
    if(ch!==3)a.push(b+1,duty,b+2,volume);
    else a.push(0x1a,0,0x1a,0x80);
    a.push(b+3,f&255,b+4,128+(f>>8));
  }
  if(q===0){
    if(step%4===0||(part===4&&step%4===2))
      note(3,c[step===12||step===6?1:0]+(step%4===2?12:0));
    let m=melody[part][((step>>1)+(bar%2)*3)%8];
    if(step%2===0&&m&&!(part===3&&step%4))note(1,c[m]+(bar%4===3?24:12),0x83,0x80);
    if(part!==3&&(step%4===0||step%8===6&&part>=2))
      a.push(0x21,step%8===4?0x73:0x91,0x22,step%8===4?0x34:0x62,0x23,0x80);
  }
  if(q===2&&!(part===3&&step%4)&&!(part===0&&bar<4&&step%2)){
    const pattern=[2,3,4,5,3,4,2,4];
    note(2,c[pattern[step%8]]+(part===4?12:0),step%4?0x42:0x62,0x40);
  }
  if(q===4&&step%2&&part!==3)a.push(0x21,0x41,0x22,0x13,0x23,0x80);
  if(a.length>=28)throw Error('tick overflow');
  return Buffer.from(a);
}
if(process.argv[2]==='assets')process.exit(0);
const film=fs.readFileSync('build/film.bin');
const game=Buffer.alloc(8*1024*1024,255);
const code=fs.readFileSync('build/code.gb');
code.copy(game,0,0,16384);
for(let n=0;n<2688;n++){
 const b=n*2048,o=b+16384;
 film.copy(game,o,b,b+768);
 film.copy(game,o+768,b+1536,b+1752);
 film.copy(game,o+984,b+768,b+1536);
 film.copy(game,o+1752,b+1752,b+1968);
 game.fill(0,o+1968,o+2048);
 music(n*2).copy(game,o+1968);
 music(n*2+1).copy(game,o+1996);
 const id=Math.floor(n/28),z=n%28;
 const side=(id%4===1||id%4===2);
 let x=72+Math.round(42*Math.sin(id*.98)+5*Math.sin(z*.15)),y=42+Math.round(20*Math.cos(id*1.61));
 let drift=Math.round((n<224?0:n<448?10:15)*Math.sin(n*.078));
 const amp=n>=672&&n<1120?1:0;
 const active=n<140||n>=2660?0:z+1;
 const autoX=Math.round(51+17*Math.cos(n*.067)+8*Math.sin(n*.18));
 const autoY=Math.round(88+39*Math.sin(n*.047)+15*Math.sin(n*.104));
 game.set([side?167-y:y+8,159-x,drift&255,96+4*[0,1,2,1][(n>>2)%4],active,amp,autoX,autoY],o+2024);
}
fs.writeFileSync('Undertow.gb',game);

