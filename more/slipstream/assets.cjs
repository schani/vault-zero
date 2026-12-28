const range=n=>Array.from({length:n},(_,i)=>i);
function canvas(w,h){
 const pix=range(h).map(()=>new Uint8Array(w));
 function set(x,y,c){if(x>=0&&x<w&&y>=0&&y<h)pix[y][x]=c}
 function rect(l,t,r,b,c){for(let y=t;y<=b;y++)for(let x=l;x<=r;x++)set(x,y,c)}
 function line([x,y],[x2,y2],c){
   const n=Math.ceil(Math.max(Math.abs(x2-x),Math.abs(y2-y),1));
   for(let i=0;i<=n;i++)set(Math.round(x+(x2-x)*i/n),Math.round(y+(y2-y)*i/n),c);
 }
 function poly(points,c,ink=c){
   for(let y=0;y<h;y++){
     const hits=[];
     points.forEach(([x1,y1],i)=>{
       const [x2,y2]=points[(i+1)%points.length];
       if((y1<=y)!=(y2<=y))hits.push(x1+(x2-x1)*(y-y1)/(y2-y1));
     });
     hits.sort((a,b)=>a-b);
     for(let j=1;j<hits.length;j+=2)rect(Math.ceil(hits[j-1]),y,Math.floor(hits[j]),y,c);
   }
   points.forEach((p,i)=>line(p,points[(i+1)%points.length],ink));
 }
 return {pix,rect,line,set,poly};
}
function coupe(angle,scale=1){
 const s=Math.sin(angle),c=Math.cos(angle),C=canvas(48*scale,32*scale);
 // Keep the outer corners inside the six-sprite row at full lock.
 const width=scale===1?Math.min(1,1.075-.21*angle):1;
 const map=([x,y,z])=>{
   const dx=x*c+(z-19)*s,dz=(z-19)*c-x*s;
   const p=1/(1+dz*.005);
   return [(23.5+dx*p*width)*scale,(22.4-(y+.28*dz)*p)*scale];
 };
 const poly=(shade,...v)=>C.poly(v.map(map),shade,3);
 const paint=(shade,...v)=>C.poly(v.map(map),shade);
 const band=(shade,l,b,r,t,z=0)=>paint(shade,[l,b,z],[r,b,z],[r,t,z],[l,t,z]);
 poly(3,[-16,0,0],[16,0,0],[16,0,41],[-16,0,41]);
 poly(1,[-16,3,40],[16,3,40],[15,9,41],[-15,9,41]);
 poly(1,[-16,10,26],[16,10,26],[15,9,41],[-15,9,41]);
 for(const sign of [-1,1]){
   const x=16*sign;
   poly(1,[x,3,0],[x,3,40],[x,9,41],[x,10,26],[x,11,6],[x,10,0]);
   paint(2,[x,4,0],[x,4,39],[x,5,39],[x,7,0]);
   poly(3,[x,10,6],[11*sign,17,14],[11*sign,17,23],[x,10,30]);
   for(let z of [7,33]){
     for(let r of [4.8,2.8,1.4]){
       const pts=range(14).map(i=>[x,4+r*Math.cos(i*Math.PI/7),z+1.2*r*Math.sin(i*Math.PI/7)]);
       paint(r===2.8?2:3,...pts);
     }
   }
 }
 poly(3,[-11,17,23],[11,17,23],[15,10,30],[-15,10,30]);
 poly(1,[-11,17,13],[11,17,13],[11,17,23],[-11,17,23]);
 poly(1,[-16,10,6],[-11,17,13],[11,17,13],[16,10,6]);
 paint(3,[-13,11,6],[-10,16,13],[10,16,13],[13,11,6]);
 paint(2,[-12,12,8],[-10,15,12],[4,15,12],[-6,12,8]);
 poly(1,[-16,10,0],[16,10,0],[16,10,6],[-16,10,6]);
 poly(1,[-16,10,0],[16,10,0],[16,3,0],[14,1,0],[-14,1,0],[-16,3,0]);
 band(3,-16,1,16,3);band(3,-15,6,15,9);band(3,-5,3,5,7);
 band(1,-3,4,3,5);band(2,-1,8,1,8);
 for(let dir of [-1,1]){
   band(3,11*dir,0,15*dir,2);
   band(2,6*dir,7,14*dir,8);
   band(1,12*dir,7,14*dir,8);
   band(3,10*dir,7,10*dir,8);
   band(2,9*dir,2,11*dir,2);
   band(3,10*dir,10,11*dir,12,3);
 }
 band(1,-15,10,15,10);
 band(2,-14,3,14,3);
 band(3,-5,3,5,6);
 band(1,-3,4,3,5);
 for(let d of [-1,1]){
   band(3,d*11,0,d*15,2);
   band(1,d*9,2,d*10,2);
   band(3,d*11,10,d*12,13,2);
 }
 poly(1,[-17,12,2],[17,12,2],[17,14,3],[-17,14,3]);
 band(1,-16,13,16,13,2);
 if(!angle&&scale===1){
   const body=[
     '       33333333333',
     '      311111111111',
     '     3133333333333',
     '    31322222222223',
     '   313222222222333',
     '   313222222233333',
     '  3132222223333333',
     '333333333333333333',
     '311111111111111111',
     '333333333333333333',
     ' 33313313333333333',
     ' 31111111111111111',
     ' 33333333333333333',
     ' 31112221113333322',
     ' 31112221113333333',
     ' 33333333333333333',
     ' 31111111111133333',
     ' 32222222222231111',
     ' 31111111111131111',
     ' 33333333333333333',
     ' 33333311233333333',
     ' 33333333333333333',
     ' 33333            '];
   C.pix.forEach(row=>row.fill(0));
   body.forEach((row,y)=>[...row].forEach((v,x)=>{
     C.set(x+6,y+5,+v);C.set(41-x,y+5,+v);
   }));
 }
 return C.pix;
}
// Each rear panel runs from the outside tire to the centerline.
// L marks a brake lamp. The shared roof extends above the 16-line body.
function rivalArt(){
 const roof=['  333333',' 3111111',' 3333333','31222223','32222333','32223333'];
 const rears=[
  [ // Rally coupe, high wing and split tail lights
   '      3122233333',
   '     31223333333',
   ' 333333333333333',
   ' 311111111111111',
   ' 333333333333333',
   '  31133111111111',
   ' 333333333333333',
   ' 31LL3LL33333322',
   ' 31LL3LL33333333',
   ' 333333333333333',
   ' 311111111133111',
   ' 322222222233111',
   ' 333333333333333',
   ' 333331133333333',
   ' 33333          ',
   ' 33333          '],
  [ // Fastback, louvered glass and a full-width light bar
   '      3223333333',
   '     33333333333',
   '    322222222222',
   '   3333333333333',
   '  33222222222222',
   ' 333333333333333',
   '  31111111111111',
   ' 333333333333333',
   ' 31LLLLLLLLLLLLL',
   ' 333333333333333',
   ' 311122222333111',
   ' 322222222333111',
   ' 333333333333333',
   ' 333311311333333',
   ' 33333          ',
   ' 33333          '],
  [ // GT, twin round lamps and center stripes
   '      3122233333',
   '     31222333333',
   '    312233333333',
   '   3333333333333',
   '  31111111113221',
   ' 333333333333333',
   ' 33LL33LL3333333',
   ' 31LLL1LLL333322',
   ' 33LL33LL3333333',
   ' 333333333333333',
   ' 322222222213111',
   ' 322222222213111',
   ' 333333333333333',
   ' 333333333331133',
   ' 33333          ',
   ' 33333          ']
 ];
 const distant={
   4:['33','13','33'],
   6:[' 33','323','333','311','333'],
   8:[' 333','3223','3333','3113','3333','33  '],
   10:['  333',' 3223','33333','32222','31133','33331','32233','33   '],
   12:['  3333',' 32223',' 33333','311111','333333','311313','333331','322233','333   '],
   14:['   3333','  31223',' 322333',' 333333','3111111','3333333','3113133','3333311','3222333','333    ']
 };
 function half(rows){
   const c=canvas(16,16);
   rows.forEach((row,y)=>[...row].forEach((v,x)=>c.set(16-row.length+x,16-rows.length+y,+v)));
   return strip(c.pix);
 }
 function body(model,w){
   const n=w/2,h=Math.min(16,Math.round(w*.64));
   if(w>=28)return rears[model].map((row,y)=>{
     const trim=16-n;
     const x=y<2?row.slice(trim):row.slice(0,9)+row.slice(9+trim);
     return y>=6&&y<=12?'3'+x.slice(1):x;
   });
   const pad=(v,ch='3')=>v.padEnd(n,ch).slice(0,n);
   const inset=Math.floor(n/2);
   const glass=range(h-Math.round(w*.41)).map(y=>{
     const side=' '.repeat(inset-y);
     if(y===0)return pad(side);
     if(y===1)return pad(side+'3','1');
     return pad(side+'31'+'2'.repeat(Math.max(1,n-inset+2-y)));
   });
   const rows=h-glass.length;
   const lights=pad(['31L3LL','31LLLL','33LL33LL'][model],model===1?'L':'3');
   const panel=[
     '3'.repeat(n),
     lights,
     ...(rows>=9?[model===2?pad('31LL31LL'):lights]:[]),
     '3'.repeat(n),
     '3'+(model===0?'1':'2').repeat(n-4)+'311',
     '3'.repeat(n),
     '3'.repeat(Math.ceil(n*.34)).padEnd(n)
   ];
   const trim=[pad('3','1'),pad(' 3','2'),pad(' 3','1')][model];
   const deck=[trim];
   if(rows>=8)deck.unshift('3'.repeat(n));
   if(rows>=10)deck.unshift(pad(' 3','2'));
   if(rows>=11)deck.push(pad(' 313','1'));
   return [...glass,...deck,...panel];
 }
 // Project the tail panel, rear quarter window, fender and visible wheels.
 function turn(rows,w,braking,yaw){
   const c=canvas(32,16),left=16-w/2;
   const flank=w<12?0:Math.round(w*Math.abs(yaw)*.105);
   const panel=w-flank,top=16-rows.length;
   function pixel(x,y,v){c.set(yaw<0?31-x:x,y,v)}
   rows.forEach((row,j)=>{
      const full=row+[...row].reverse().join('');
      const inset=Math.round(flank*Math.max(0,.6-j/rows.length));
      for(let x=0;x<panel;x++){
         const ch=full[Math.floor((x+.5)*w/panel)];
         if(+ch||ch==='L')pixel(left+x+inset,top+j,ch==='L'?(braking?1:2):+ch);
      }
   });
   // Fill the side glass up to the C-pillar and slope down to the hood.
   for(let i=-Math.floor(flank/2);i<flank;i++){
      const x=left+panel+i,f=i/flank;
      const y=16-Math.round(w*(.29+.09*f)),base=15-Math.round(f*w*.13);
      const glass=Math.max(top+1,y-Math.round((1-f)*w*.14));
      for(let v=glass;v<y;v++)if(i>=0||v<top+5)pixel(x,v,v===glass+1&&i>0?2:3);
      if(i<0)continue;
      for(let v=y;v<=base;v++)pixel(x,v,3);
      if(i<flank-1){
         pixel(x,y,1);
         if(w>20)pixel(x,y+1,2);
      }
      if(flank>=3&&(i===0||i===flank-2)){
         pixel(x,base-1,2);pixel(x,base-2,1);
      }
   }
   return strip(c.pix);
 }
 const zoom=range(5).flatMap(pose=>{
   const bank=range(6).flatMap(id=>range(16).flatMap(i=>{
     const w=Math.max(4,i*2+2);
     const model=id>>1;
     if(w>14)return turn(body(model,w),w,id&1,pose-2);
     const rows=distant[w].slice();
     if(w>=8){
       const lamps=rows.findIndex(row=>row.startsWith('3113'));
       rows[lamps]=['31L3L','31LLLLL','3131L'][model].padEnd(w/2,'3').slice(0,w/2);
       if(model===1)rows[lamps-1]='3'.repeat(w/2);
     }
     return turn(rows,w,id&1,pose-2);
   }));
   return bank.concat(Array(16384-bank.length).fill(0));
 });
 const fixed=[8,12].flatMap(w=>half(distant[w]).slice(32));
 return {zoom,fixed:[...fixed,...half(roof).slice(32),...strip(smoke()),...Array(128).fill(0)]};
}

const chars=' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ./:';
const font=[
'00000','3E4551493E','00427F4000','6251494946','2241494936','1814127F10','2745454539','3E49494932','0171090503','3649494936','264949493E',
'7E1111117E','7F49494936','3E41414122','7F4141221C','7F49494941','7F09090901','3E4149497A','7F0808087F','00417F4100','2040413F01','7F08142241','7F40404040','7F020C027F','7F0408107F','3E4141413E','7F09090906','3E4151215E','7F09192946','2649494932','01017F0101','3F4040403F','1F2040201F','7F2018207F','6314081463','0708700807','6151494543','0060600000','6010080601','0036360000'];
function glyph(ch,x,y){
 const col=font[chars.indexOf(ch)]||'';
 return !!(parseInt(col.slice(x*2,x*2+2),16)&(1<<y));
}
function tile(data,x=0,y=0){
 let dst=[];
 for(let j=0;j<8;j++)for(let p=0;p<2;p++){
   let v=0;for(let i=0;i<8;i++)v=v*2+((data[y+j][x+i]>>p)&1);
   dst.push(v);
 }
 return dst;
}
function strip(p){
 const bytes=[];
 for(let y=0;y<p.length;y+=16)for(let x=0;x<p[0].length;x+=8)
   bytes.push(...tile(p,x,y),...tile(p,x,y+8));
 return bytes;
}
function hud(){
 let out=[];
 for(let n=0;n<64;n++){
   let pix=range(8).map(y=>range(8).map(x=>{
     if(n<40)return x>=1&&x<=5&&glyph(chars[n],x-1,y)?0:3;
     if(n<44){
       const edge=(x+(y>>1))%8;
       return y>0&&y<6&&edge<6?(n===40?0:2):3;
     }
     const k=(n-44)%10,Y=y+(n>=54?8:0);
     const mask=[119,36,93,109,46,107,123,37,127,111][k];
     let bar=Y<3?1:Y>12?64:Y===7||Y===8?8:0;
     if(x===0||Y===0||Y===15)return 3;
     if(x<=2&&Y>=2&&Y<=13)bar|=Y<=7?2:16;
     if(x>=6&&Y>=2&&Y<=13)bar|=Y<=7?4:32;
     return mask&bar?0:3;
   }));
   out.push(...tile(pix));
 }
 return out;
}
function smoke(){
 const C=canvas(8,16);
 for(let y=0;y<16;y++)for(let x=0;x<8;x++){
   const r=Math.hypot(x-3.6,y-8);
   if(r<3.9)C.set(x,y,y<8?1:2);
   if(r<2.4&&y>=8)C.set(x,y,0);
   if(y===4&&x===1)C.set(x,y,1);
 }
 return C.pix;
}
function text(C,x,y,s,k=1,shade=0,italics=false){
 for(const ch of s){
   for(let j=0;j<7;j++)for(let i=0;i<5;i++)if(glyph(ch,i,j)){
     const X=x+i*k+(italics?Math.floor((6-j)*.84):0);
     C.rect(X,y+j*k,X+k-1,y+(j+1)*k-1,shade);
   }
   x+=6*k;
 }
}
function title(){
 const C=canvas(160,144);
 C.rect(0,0,159,143,3);
 for(let y=36;y<97;y++)for(let x=0;x<160;x++){
   let v=y<47?2:y<64?1:0;
   if(Math.hypot(x-110,y-65)<26)v=0;
   if(y>81-((x>>3)*37%27))v=((x>>3)&1)?2:3;
   if(y>=85)v=2;
   C.set(x,y,v);
 }
 for(let i=0;i<9;i++)C.line([0,90+i*2],[159,89+i*3],i%3===0?3:2);
 C.rect(0,32,159,33,1);
 text(C,20,10,'SLIPSTREAM',2,1,true);
 text(C,18,8,'SLIPSTREAM',2,0,true);
 text(C,9,42,'01',2,3);
 const p=coupe(.54,3);
 p.forEach((row,y)=>row.forEach((v,x)=>{if(v)C.set(8+x,y+22,v===1?0:v===2?1:3)}));
 text(C,47,117,'PRESS START');
 text(C,29,131,'A THROTTLE B DRIFT',1,1);
 const keys=[],map=[];
 for(let y=0;y<144;y+=8)for(let x=0;x<256;x+=8){
   if(x>=160){map.push(0);continue;}
   const a=tile(C.pix,x,y);let id=keys.findIndex(b=>b.every((v,i)=>v===a[i]));
   if(id<0){id=keys.length;keys.push(a);}
   map.push(id);
 }
 if(keys.length>256)throw Error('title '+keys.length);
 return [...keys.flat(),...Array((256-keys.length)*16).fill(0),...map,...Array(16384-4096-map.length).fill(0)];
}
const fs=require('fs');
function save(name,data){fs.writeFileSync('build/'+name+'.bin',Buffer.from(data))}
const rival=rivalArt(),bank=title();
bank.splice(0x1400,1024,...hud().map(x=>x^255));

bank.splice(0x3000,1376,...fs.readFileSync('build/tiles.bin'));

// Two 16x16 pools cast onto the road. Mirror the pattern for left turns.
function spread(angle){return angle<2?0:angle<6?4:8;}
function lightPool(slope){
 const C=canvas(16,16);
 for(let y=0;y<16;y++){
   const u=y/15,center=7.5+slope*(.5-u);
   const width=Math.min(3.5+2*y,8.5-4*u,7.95-Math.abs(center-7.5));
   for(let x=0;x<16;x++)if(Math.abs(x-center)<=width){
     const edge=width-Math.abs(x-center);
     const stipple=(x^y)&1;
     if((edge<1||y<2)&&stipple)continue;
     C.set(x,y,edge>1.4&&y>5+3*stipple?1:2);
   }
 }
 return strip(C.pix);
}
const lamps=[0,4,8].flatMap(lightPool);
save('lampTip',lamps.slice(160));
const beamTable=[];
for(let yaw=-8;yaw<=8;yaw++){
 const a=Math.abs(yaw),slope=spread(a);
 for(const side of [-1,1]){
   const x=16+side*7+Math.sign(yaw)*Math.round(a*2.25);
   for(let half=0;half<2;half++){
     const tile=50+slope+2*(yaw<0?1-half:half);
     beamTable.push(x+half*8,tile===60?62:tile,yaw<0?0xb0:0x90);
   }
 }
}
save('aim',beamTable);
function nightCar(a){
 const body=coupe(a*.08);
 // Continue each cone under the bumper without adding sprites on the car lines.
 for(const side of [-1,1]){
   const start=23.5+side*7+Math.round(a*2.25)-spread(a)/2;
   const nose=23.5+side*10*Math.cos(a*.08)+19*Math.sin(a*.08);
   for(let y=0;y<12;y++){
     const cx=start+(nose-start)*y/11;
     for(let x=0;x<48;x++)if(!body[y][x]&&Math.abs(x-cx)<=4.5-y*.20)
       body[y][x]=2;
   }
 }
 return body;
}
const cars=[...range(9).flatMap(i=>strip(coupe(i*.08))),...range(9).flatMap(i=>strip(nightCar(i)))];
save('extras',rival.fixed);
save('camera',range(32).flatMap(i=>range(128).map(y=>16+Math.round((i-16)*Math.min(.75,Math.max(0,(y-46)*.75/26))))));

const city=fs.readFileSync('build/city.bin');
save('pace',range(3).flatMap(driver=>range(256).map(i=>{
 const turn=city.readInt8(2304*((i*8+12)%2048)+2088);
 const pace=[[45,42,40],[48,45,41],[49,47,42]][driver];
 return i>=238?45:pace[Math.abs(turn)>=3?2:turn?1:0];
})));

const shared=fs.readFileSync('build/tiles.bin');
const pageSize=16384,first=10,track=Buffer.alloc((128-first)*pageSize,255);
const rivals=Buffer.from(rival.zoom);
const lanes=new Map(),deltas=new Map(),pool=new Map();
const offsets=Buffer.alloc(12288);
const slot=id=>id>=128?id-67:id;
const id=k=>k>=61?k+67:k;
const deadline=k=>36+2*k;
function schedule(v,tunnel){
 // Reuse $8800 after the last row that needs each tile. Earliest
 // deadline first, with the double-buffered slots available all frame.
 const end=Array(103).fill(0);
 for(let j=0;j<360;j++){
   const k=slot(v[1728+j]);
   if(k<103)end[k]=8*(1+Math.floor(j/24));
 }
 const queue=range(103).filter(i=>!tunnel||i<50||i>=60).sort((a,b)=>end[a]-end[b]);
 const order=[];
 for(let i=61;i<103;i++)order[i]=queue.shift();
 for(let i=0;i<61;i++)order[i]=tunnel&&i>=50&&i<60?i:queue.shift();
 const remap=[],raw=Buffer.from(v);
 order.forEach((j,k)=>{
   remap[id(j)]=id(k);
   raw.copy(v,k*16,j*16,j*16+16);
 });
 for(let j=0;j<360;j++){
   const t=raw[1728+j],y=(1+Math.floor(j/24))*8;
   if(t>=170)continue;
   const k=slot(remap[t]);
   if(k<61||deadline(k-61)>=y){v[1728+j]=id(k);continue;}
   let best=65;
   for(let q=0;q<189;q++){
     if(q>=61&&q<103&&deadline(q-61)<y)continue;
     if(tunnel&&q>=50&&q<60)continue;
     const data=q<103?v:shared,p=q<103?q*16:(q-103)*16;
     let diff=0;
     for(let r=0;r<16;r+=2){
       let bits=(data[p+r]^v[k*16+r])|(data[p+r+1]^v[k*16+r+1]);
       while(bits){bits&=bits-1;diff++;}
     }
     if(diff<best){v[1728+j]=id(q);best=diff;}
   }
 }
}
function pointer(word){
 if(!pool.has(word)){
   const idx=pool.size;
   if(idx>=16*2048)throw Error('Tile dictionary full');
   const page=idx>>11;
   pool.set(word,(idx&2047)*8+(page>>2)+((page&3)<<14));
   track.writeBigUInt64LE(word,(112-first)*pageSize+idx*8);
 }
 return pool.get(word);
}
for(let i=0;i<shared.length;i++)bank[0x3000+i]^=255;
for(let s=0;s<2048;s++){
 const v=city.subarray(s*2304,(s+1)*2304),tunnel=s>=984&&s<1304;
 schedule(v,tunnel);
 for(let j=0;j<1648;j++)v[j]^=255;
 if(tunnel)v.set(lamps.slice(0,160),800);
 const key=v.subarray(2212,2272).toString('hex');
 if(!lanes.has(key)){
   const p=lanes.size*60;
   if(p+60>pageSize)throw Error('Lane table full');
   v.copy(track,p,2212,2272);lanes.set(key,0x4000+p);
 }
 // Each group of four rival projections shares a reference point.
 // The first group uses absolute coordinates and holds the lane pointer.
 const meta=pageSize+s*64;
 v.copy(track,meta,2088,2092);
 for(let i=0;i<15;i++){
   const p=2092+8*i,dst=meta+4+i*4;
   const delta=Buffer.from(v.subarray(p,p+8));
   if(i)for(let j=0;j<8;j++)delta[j]-=v[p+j%2];
   const shape=delta.toString('hex');
   if(!deltas.has(shape)){
     const a=deltas.size*8;
     if(a+8>offsets.length)throw Error('Projection bank full');
     delta.copy(offsets,a);deltas.set(shape,0x5000+a);
   }
   track.writeUInt16LE(i?v.readUInt16LE(p):lanes.get(key),dst);
   track.writeUInt16LE(deltas.get(shape),dst+2);
 }
 // Camera travel widens from 20 to 24 columns. Store only reachable cells.
 const rec=Buffer.alloc(744);
 let p=0;
 for(let j=0;j<15;j++){
   const edge=j<6?2:j<8?1:0;
   p+=v.copy(rec,p,1728+24*j+edge,1752+24*j-edge);
 }
 for(let j=0;j<1648;j+=8){rec.writeUInt16LE(pointer(v.readBigUInt64LE(j)),p);p+=2;}
 const tail=s>=2046,page=tail?5:19+Math.floor(s/22);
 const pos=tail?12288+(s-2046)*744:(s%22)*744;
 bank[0x1800+s*3]=page;
 bank[0x1801+s*3]=pos&255;bank[0x1802+s*3]=64+(pos>>8);
 if(tail)rec.copy(rivals,pos);
 else rec.copy(track,(page-first)*pageSize+pos);
}
for(let i=0;i<2;i++)rivals.set(cars.slice(i*3456,(i+1)*3456),(3+i)*pageSize+12288);
console.log(pool.size,'patterns,',deltas.size,'projection groups,',lanes.size,'lane tables');
save('deltas',offsets);
save('rivals',rivals);
save('scenes',city);
save('title',bank);
save('track',track);
