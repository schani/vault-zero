// Offline model. Positive Z points toward the viewer.
const {abs,min,max,sqrt,sin,cos,atan2,hypot,floor,PI}=Math;
const mix=(a,b,t)=>a+(b-a)*t, clamp=t=>min(1,max(0,t));
function join(a,b,k){
  const h=max(k-abs(a-b),0);
  return min(a,b)-h*h/(4*k);
}
function model(x,y,z,jaw){
  x=abs(x);
  const ell=(a,b,c,w,h,d)=> (sqrt(((x-a)/w)**2+((y-b)/h)**2+((z-c)/d)**2)-1)*min(w,h,d);
  let d=ell(0,-3.7,-.9,10.4,10.5,9.5);
  d=join(d,ell(0,-.6,2,9.25,7.7,6.65),1.6);
  d=join(d,ell(6.6,2.55,5.1,3.05,2.35,2.4),.85);
  d=join(d,ell(0,5,6.4,5.7,2.8,3.2),1);
  d=join(d,ell(0,.4,8.2,1.6,3.5,1.8),1);
  // Slanted orbital rims and hollow sockets.
  d=join(d,ell(4.55,-2.75-.42*(x-4.55),7.25,4.5,1.22,1.48),1);
  const socket=ell(4.88,-.16-.32*(x-4.88),7.55,3.64,2.85,4.8);
  d=-join(-d,socket,.6);
  d=-join(-d,ell(.95,3.78,9.5,.95,1.9,2.15),.32);
  d=-join(-d,ell(0,3,9.9,1.1,2.1,1.8),.55);
  d=max(d,y-7.08);
  d=max(d,min(y-4.5,5-z,7.6-x));
  // A hinged mandible and two arcs of teeth.
  const t=jaw*.6, Y=(y-4)*cos(t)-z*sin(t)+4,Z=(y-4)*sin(t)+z*cos(t);
  const lower=(u,v,w,a,b,c)=>(sqrt(((x-u)/a)**2+((Y-v)/b)**2+((Z-w)/c)**2)-1)*min(a,b,c);
  let bone=lower(0,11.45,6.3,5.55,2.22,2.9);
  bone=join(bone,lower(6.1-.31*(Y-9),8.4,1+(Y-8.4)*.52,1.8,4.65,3.75),1.4);
  bone=join(bone,lower(4,11,4.5,2.98,1.9,3),1.5);
  d=min(d,bone);
  const tooth=1.82*(min(2,floor(x/1.82))+.5), tz=8.73-.102*tooth*tooth;
  const fang=tooth>4;
  const enamel=min(ell(tooth,7.34,tz,.82,fang?1.85:1.12,1.0),
                   lower(tooth,9.85,tz-.32,.82,1.24,.95));
  // Fluted, swept horns.
  if(x>6&&y<0){
    const h=clamp((-y-4)/10.9);
    const radius=2.82*(1-h**1.6)+.12*sin(h*42);
    const hx=9+9.3*sqrt(h+.03)-2*h;
    const horn=sqrt((x-hx)**2+(z+1.7-3*h)**2)-radius;
    d=join(d,max(horn*.62,y+4,-14.88-y),1.35);
  }
  const fire=ell(4.75,-.12-.28*(x-4.75),5,1.52,.79,1.45);
  return min(d,fire,enamel);
}
function skull(id){
  const yaw=id<231?(id%21-10)*.126:0, cs=cos(yaw), sn=sin(yaw);
  const pitch=id<231?(floor(id/21)-5)*PI/22.5:0, cp=cos(pitch), sp=sin(pitch);
  const jaw=clamp((id-230)/4),zoom=1+max(0,id-234)**2*.146;
  // Transform each ray into the skull's local coordinates before sampling.
  function map(x,y,z){
    const depth=x*sn+z*cs;
    return model(x*cs-z*sn,y*cp-depth*sp,y*sp+depth*cp,jaw);
  }
  function sample(x,y){
    x/=zoom;
    y=y/zoom+10.4*(1-1/zoom)+1.5*jaw;
    let z=22;
    for(let k=0;k<95;k++){
      const d=map(x,y,z);
      if(d<.017)break;
      z-=max(.02,d*.78);
      if(z< -22)return 0;
    }
    if(map(x,y,z)>.06)return 0;
    const u=abs(x*cs-z*sn),depth=x*sn+z*cs;
    const v=y*cp-depth*sp,w=y*sp+depth*cp;
    if(abs(u-4.75)<1.54&&abs(v+.12+.28*(u-4.75))<.81&&w<6.53&&w>4.3)return 4;
    let a=map(x+.06,y,z)-map(x-.06,y,z);
    let b=map(x,y+.06,z)-map(x,y-.06,z);
    let c=map(x,y,z+.06)-map(x,y,z-.06);
    const len=hypot(a,b,c)||1;
    a/=len;b/=len;c/=len;
    const rim=(1-abs(c))**2;
    const metal=.5+.5*sin((b*c*2+.27*a)*8+.9);
    const lamp=clamp(-a*.53-b*.67+c*.48);
    const contact=clamp(map(x+a*1.7,y+b*1.7,z+c*1.7)/1.45);
    let light=(.12+.41*lamp+.29*metal**3+.75*rim+.39*lamp**10)*(.3+.7*contact);
    if(u<8&&v>-2.8&&v<5.4&&w<5.5)light*=.13;
    if(u<2&&v>1.55&&v<5.7&&w<8.64)light*=.08;
    if(v>6.83&&u<5.32&&w>5)light=abs(u%1.82-.91)>.59||abs(v-8.63)<.42?.01:.8+.14*sin(v*4);
    if(v>4.5&&w<3)light*=.35;
    return light;
  }
  return (i,j)=>{
    const x=i-19.5,y=(j-31.5)*.475;
    let v=0;
    for(const dx of [-.28,0,.28])for(const dy of [-.12,.12]){
      const s=sample(x+dx,y+dy);
      if(s===4)return 4;
      v+=s/6;
    }
    return v<.10?0:v<.32?1:v<.495?2:v<.67?3:v<.81?6:7;
  }
}
function portal(id){
  const phase=(id-30)/9;
  return (i,j)=>{
    const x=i-19.5,y=(j-31.5)*.45;
    const r=hypot(x,y),a=atan2(y,x);
    const z=28/(r+1.4)+phase;
    const u=(a/PI*4+phase+.28*(z-phase)+10)%1,v=z%1;
    if(r<1.4)return 0;
    if(v<.13||u<.095)return r>7?7:2;
    if(v<.24||u<.22)return 2;
    if(v>.81)return 4;
    return v>.54?1:0;
  }
}
function iris(id){
  const open=min(1,(44-id)/3);
  return (i,j)=>{
    const x=i-19.5, y=(j-31.5)*.46, u=x+(id===39?4:id===41?-4:0), r=hypot(u,y), a=atan2(y,u);
    const lid=abs(y)-open*(10.5-.032*x*x);
    if(lid>.1)return lid<1.1?4:lid<1.8?1:0;
    if(hypot(u+3.5,y+3.7)<1.85||hypot(u-4,y-3)<.95)return 7;
    if(r<3.2)return 0;
    if(r<4)return 4;
    if(r<8.6)return [1,2,3,6,2,1][floor(3+2.98*sin(a*27+r*.5))];
    if(r<9.4)return 0;
    return lid>-1.5?1:lid>-3?2:3;
  }
}
module.exports=id=>id<240?skull(id):id<249?portal(id-210):iris(id-210);


