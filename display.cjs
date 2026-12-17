// Combine the six scanlines of each projected row in linear light.
// The solid HUD rail separates gameplay from the title and result cards.
const clamp=value=>Math.min(255,Math.max(0,Math.round(value)));
function display(raw,top=26,repeat=2) {
 const out=new Uint32Array(160*120),rail=(top+109)*160;
 if(raw[rail]===raw[0]||!raw.subarray(rail,rail+160).every(v=>v===raw[rail])){
   out.set(raw.subarray(29*160,149*160));
   return out;
 }
 for(let row=0;row<18;row++){
   const i=(top+row*6)*160,y=Math.round(row*100/18),next=Math.round((row+1)*100/18);
   for(let x=0;x<160;x++){
     if(raw[i+x]===raw[i+x+160]&&raw[i+x]===raw[i+x+320]){
       out[y*160+x]=raw[i+x];
       continue;
     }
     // Blue/gold and teal/red each use one line. Give the active
     // sample the same weight as the two green lines.
     const first=raw[i+x+160],last=raw[i+x+640];
     const paint=first===raw[i+x+320]?last:first;
     let r=0,g=0,b=0;
     for(let j=i+x;j<i+x+960;j+=160){
       const c=j===i+x+160||j===i+x+640?paint:raw[j];
       r+=(c&255)**2;g+=(c>>8&255)**2;b+=(c>>16&255)**2;
     }
     // Fixed contrast and saturation for the interleaved color signal.
     r=Math.sqrt(r/6);g=Math.sqrt(g/6);b=Math.sqrt(b/6);
     const gray=(r+g+b)/3,offset=Math.max(-1.43*gray-40,-1.83*gray);
     out[y*160+x]=0xff000000|clamp(2.8*r+offset)|clamp(2.8*g+offset)<<8|clamp(2.8*b+offset)<<16;
   }
   for(let k=y+1;k<next;k++)out.copyWithin(k*160,y*160,y*160+160);
 }
 for(let y=0;y<20;y++){
   const n=y<3?y:y>=18?3+5*repeat+y-18:3+repeat*Math.floor((y-3)/3);
   const i=(top+108+n)*160;
   out.set(raw.subarray(i,i+160),(100+y)*160);
 }
 return out;
}
module.exports=display;
