// Each group shares its paint and normal across two half-rows.
// The gray scanline carries the outer silhouette independently.
const clamp=value=>Math.min(255,Math.max(0,Math.round(value)));
function display(raw,top=28,repeat=2){
 const out=new Uint32Array(160*120),rail=(top+106)*160;
 if(raw[rail]===raw[0]||!raw.subarray(rail,rail+160).every(v=>v===raw[rail])){
   const title=repeat===3?44:27;
   out.set(raw.subarray(title*160,(title+120)*160));
   return out;
 }
 const pal=repeat===3;
 const edge=pal?0xff979797:0xffaaaaaa,base=pal?82:111;
 const floor=pal?0xff141414:0xff2b2b2b;
 for(let row=0;row<21;row++){
   const i=(top+row*5)*160,y=Math.round(row*100/21);
   const mid=Math.round((row*2+1)*100/42),next=Math.round((row+1)*100/21);
   for(let x=0;x<160;x++){
     const g=raw[i+x],a=raw[i+x+160],outer=raw[i+x+320],b=raw[i+x+480],lit=raw[i+x+640];
     let inner,far;
     if(g===a&&a===b&&b===outer&&outer===lit){
       inner=far=g;
     }else{
       const bg=g===a||g===b?g:a;
       const paint=g!==bg?g:a!==bg?a:b;
       const ground=row>10&&bg===0xff000000?floor:bg;
       if(paint===bg&&lit===bg&&outer!==edge)inner=far=ground;
       else{
         // Linear-light blend with the same neutral reference for both halves.
         const channel=s=>Math.sqrt((base**2+2*(paint>>s&255)**2+(lit>>s&255)**2+2*(bg>>s&255)**2)/6);
         const r=channel(0),g=channel(8),b=channel(16);
         const gray=(r+g+b)/3,offset=Math.max(-1.43*gray-40,-1.83*gray);
         inner=0xff000000|clamp(2.8*r+offset)|clamp(2.8*g+offset)<<8|clamp(2.8*b+offset)<<16;
         far=outer===edge?inner:ground;
       }
     }
     out[y*160+x]=row<10?far:inner;
     out[mid*160+x]=row<10?inner:far;
   }
   for(let k=y+1;k<next;k++)if(k!==mid){
     const src=k<mid?y:mid;
     out.copyWithin(k*160,src*160,src*160+160);
   }
 }
 for(let y=0;y<20;y++){
   const n=y<3?y:y>=18?3+5*repeat+y-18:3+repeat*Math.floor((y-3)/3);
   const i=(top+105+n)*160;
   out.set(raw.subarray(i,i+160),(100+y)*160);
 }
 return out;
}
module.exports=display;
