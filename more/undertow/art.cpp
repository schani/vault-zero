// Film coordinates are upright after a clockwise quarter turn.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>
using namespace std;
constexpr double pi=M_PI,tau=2*pi;
constexpr int W=144,H=192,frames=2688;
double sat(double x){return clamp(x,0.,1.);}
double mix(double a,double b,double t){return a+(b-a)*t;}
double ease(double x){x=sat(x);return x*x*(3-2*x);}
double fract(double x){return x-floor(x);}
double noise(int x,int y){
 uint32_t h=(x*1597334677u)^(y*3812015801u);
 h=(h^(h>>16))*0x7feb352dU;h=(h^(h>>15))*0x846ca68bU;
 return (h^(h>>16))/4294967296.;
}
double mist(double x,double y){
 int i=floor(x),j=floor(y); double u=ease(x-i),v=ease(y-j);
 return mix(mix(noise(i,j),noise(i+1,j),u),mix(noise(i,j+1),noise(i+1,j+1),u),v);
}
int frame;
double t,pulse;
double sky(double x,double y,double r){
 double m=hypot(x,y-43);
 double c=.16+1.4*exp(-y*.052)+.42*exp(-abs(m-r)*.13);
 double cloud=mist(x*.035+t*1.4,y*.22)+.45*mist(x*.13+t*2,y*.6);
 c+=max(0.,cloud-.87)*1.1;
 if(m<r)c=3.25-.54*cloud;
 else if(noise(int(x+140),int(y))>.994)c+=1.8+sin(4*t+y);
 return c;
}
double cathedral(double X,double Y,double u){
 // Fly through successive arches, with buttresses extending over the lake.
 double h=81+2*sin(t*1.4), y=h-Y, x=X-72;
 bool water=y<0;
 if(water){
   y=-y; double w=.45+y*.053;
   x+=w*(sin(y*2.6+t*17+x*.033)+.68*sin(y*.71-t*10+x*.05));
   y+=sin(y*.9-t*9+x*.087)*.88;
 }
 double z=9*u+u*u*4;
 double vx=sin(u*9)*12+sin(u*24)*4;
 double l=x-vx;
 double c=sky(l,y,16+sin(t*.7));
 double v=abs(l),k=floor(v/4),s=noise(k,8);
 double spire=11+s*13+6*sin(k*3)+max(0.,1-abs(fract(v/4)-.5)*4)*12;
 if(y<spire)c=(fmod(y,4)<1.3&&fmod(v,2.6)<1.35&&s>.4)?2.7:.67;
 if(y<9)c=1.8;
 for(int n=4;n>=0;--n){
   double d=n+1-fract(z), sc=1.19/(d+.02);
   double cx=sin((floor(z)+n)*.86)*9;
   double a=abs(l/sc-cx), b=y/sc;
   double arch=48+sqrt(max(0.,104.*104-(a+42)*(a+42)));
   if(a>96||b>196)continue;
   double val=-1;
   if(a>60&&a<87&&b<153){
     val=.2+(a<64?1.55:a<66?.19:a<70?.65:a<72?.14:a<75?.88:.1);
     if(b<12||abs(b-46)<5||abs(b-116)<3)
       val=fmod(b,5)<1.7?1.55:.14;
     if(b>61&&b<106&&fmod(a,9)<3.4)val=2.5;
   }
   if(a<=63&&b>arch&&b<arch+16){
     double f=b-arch;
     val=f<2.8?1.8:f<5?.07:f<7?.9:f<13?.09:1.1;
     if(fmod(a,9)<1)val=.1;
   }
   if(a>55&&a<91&&(abs(b-48)<3||b<7))val=fmod(b,4)<1.7?1.4:0;
   if(abs(a-72)<(176-b)*.26&&b>127)val=.13;
   if(abs(a-72)<1&&b>149&&b<196)val=1.;
   if(a<6&&b>128&&b<172)val=.28;
   if(a<1&&n<2&&b>108&&b<138)val=.08;
   if(abs(b-107)+a<4.2)val=3.;
   if(val>=0 && !(n>=2&&hypot(l,y-43)<17))c=mix(val,.94,min(.78,n*.19));
 }
 if(y<1.4)c=2.9;
 if(water){
   c=c*.74+.16;
   if(sin(y*3+x*.06+t*9)+sin(y*1.46-x*.04-t*5)>1.58)c+=.69;
   if(v<8+y*.23&&sin(y*2.2+t*8)>.52)c+=1.4;
 }
 return c;
}
double rose(double x,double y,double u){
 double z=exp2(u*5.5),r=hypot(x,y)/z,a=atan2(y,x)+3.5*u;
 double c=.4+.3*cos(6*a)+.3*cos(r);
 for(int n=0;n<4;n++){
   if(r<61){
     double k=a+((n&1)?-1:1)*t*.48;
     double d=hypot(r*cos(remainder(k,tau/12))-36,r*sin(remainder(k,tau/12))*1.84);
     double b=sin(k*12)*sin(r*.53);
     c=1.36+.81*sin(k*6)+.67*b;
     if(d<15)c=2.65-.8*cos(6*k);
     if(abs(d-15)<2||abs(d-9)<1.2||abs(sin(k*6))<.05||r>54)c=.08;
     if(abs(r-52)<1||abs(r-59)<1||abs(r-18)<1)c=2.8;
     if(r<17)c=.05;
   }
   r*=3.6; a+=.21;
 }
 return c;
}
struct V{
 double x,y,z;
 V operator+(V b)const{return{x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return{x-b.x,y-b.y,z-b.z};}
 V operator*(double k)const{return{x*k,y*k,z*k};}
 double dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 double len()const{return sqrt(dot(*this));}
 V norm()const{return *this*(1/max(1e-6,len()));}
 void rot(double a){double u=x*cos(a)-y*sin(a);y=x*sin(a)+y*cos(a);x=u;}
 void turn(double a){double u=x*cos(a)-z*sin(a);z=x*sin(a)+z*cos(a);x=u;}
};
V ball[7]; double radii[7];
void blobs(double u){
 for(int i=0;i<7;i++){
   double w=i*2.399+t*1.6, k=37+17*sin(i+t*2.1);
   ball[i]={k*sin(w),k*1.25*cos(w*1.22),23*sin(t*2+i)};
   radii[i]=18+8*sin(i*11+t*1.7)+pulse*2;
 }
 ball[0]={0,0,0}; radii[0]=27+10*sin(t*2)+63*ease((u-.72)*4);
}
double field(V p){
 double d=999;
 for(int j=0;j<7;j++){
   double q=(p-ball[j]).len()-radii[j],h=max(13.-abs(d-q),0.);
   d=min(q,d)-h*h/52;
 }
 return d;
}
double chrome(double x,double y){
 V p{x,y,-110};double v=100;
 for(int j=0;j<35;j++){
   double d=field(p);v=min(v,d);
   if(d<.28){
     V n=V{field(p+V{.3,0,0})-d,field(p+V{0,.3,0})-d,field(p+V{0,0,.3})-d}.norm();
     V r=V{0,0,1}-n*(2*n.z);r.rot(.4*sin(t));
     double f=r.y+.17*sin(r.x*4+t*3)+.14*r.z;
     double c=f<-.12?2.85+f*2:f<.03?3.15:f<.19?.03:f<.52?.53:1.52;
     if(abs(r.x+.38)<.23&&r.y<-.16)c=3.2;
     if(abs(r.x-.52)<.12&&r.z<-.28)c=2.9;
     return c+2*pow(1-abs(n.z),3);
   }
   p.z+=d;if(p.z>80)break;
 }
 return .07+1.15*exp(-v*.13)+.28*sin(y*.09+x*.03-t*2);
}
double eye(double x,double y,double u){
 double k=.91+1.5*ease((u-.48)*2)+18*pow(u,10);
 x/=k;y/=k;
 double h=(1-.96*exp(-pow((u-.29)*39,2)))*35*max(.01,1-pow(abs(x)/78,1.55));
 double d=h-abs(y+.11*x);
 double a=atan2(y,x),r=hypot(x,y);
 if(d<0){
   double s=sin(d*.65+sin(x*.17))+sin(x*.5+2*sin(y*.1));
   return d>-2?.04:d>-4?2.7:d>-7?.35: .84+s*.38+mist(x*.32,y*.28)*.7;
 }
 x-=sin(t*1.4)*7*(1-u);y-=cos(t)*4*(1-u);
 a=atan2(y,x);r=hypot(x,y);
 double g=mist(a*25,r*.095);
 double c=2.95-1.25*exp(-d*.23);
 if(r<35)c=.12;
 if(r<32)c=1.22+g*1.3+.28*sin(a*51+sin(r*.17)+t)+.24*cos(a*83)+.38*cos(r*.6+sin(13*a)+t*3);
 double pupil=hypot(x*1.38,y*.81)-13-1.7*sin(3*t);
 if(pupil<1)c=2.9;
 if(pupil<0)c=.05;
 if(hypot(x+10,y+13)<5||hypot(x+3,y+17)<1.8)c=3.3;
 return d<2?0:c;
}
double img[H][W];
void dot(double x,double y,double radius,double light){
 for(int j=max(0,int(96+y-radius-1));j<min(H,int(96+y+radius+2));j++)
 for(int i=max(0,int(72+x-radius-1));i<min(W,int(72+x+radius+2));i++){
   double d=hypot(i-x-72,j-y-96);
   img[j][i]=max(img[j][i],light*sat(radius+.6-d));
 }
}
void stars(double u){
 for(int i=0;i<220;i++){
   double q=fract(noise(i,5)-u*4),a=i*2.39+u*4+q*.3;
   double r=5/(q+.035)+18*noise(i,9);
   double l=(1-q)*2.6;
   for(int j=0;j<1+int(9*ease((u-.56)*4));j++){
     double v=r*(1-.022*j);
     dot(cos(a)*v,sin(a)*v,.65+j*.01,l*(1-.075*j));
   }
 }
}
double tunnel(double x,double y,double u){
 double r=hypot(x,y),a=atan2(x,y);
 double q=134/(r+4)+u*10;
 double b=sin(5*a+q+sin(3*a+t*1.3)+u*9);
 double c=cos(9*a-q+u*5);
 return .77*sat((r-5)/28)*(.33+.66*b+.32*c+1.62*pow(.5+.5*cos(q*5.2+b),6)+.82*pow(.5+.5*c,4));
}
double jewel(double x,double y,double u){
 // Intersect orthographic rays with the half-spaces of a spinning gem.
 double scale=(.66+.13*cos(u*tau*4)+pulse*.045)*ease(u*7)*(1-ease((u-.81)*6));
 double r=hypot(x,y);
 if(r>78*scale||scale<.01)return 0;
 V p{x/scale,y/scale,0}, v{0,0,1};
 for(V* q:{&p,&v}){q->rot(t*.83);q->turn(t*1.29);q->rot(.52);}
 double front=-500,back=500,next=-500,shade=0;
 for(int i=0;i<12;i++){
   V n={(i&1)?-.525731:.525731,(i&2)?-.850651:.850651,0};
   for(int j=0;j<(i>>2);j++)n={n.z,n.x,n.y};
   double w=n.dot(v),q=(38-n.dot(p))/w;
   if(w>0)back=min(back,q);
   else if(q>front){
     next=front; front=q;
     shade=1.23+1.06*sin(7*w+.6*t+i)+.41*cos(n.dot(p)*.37+t*3);
   }else next=max(next,q);
 }
 if(front>back)return 0;
 if(front-next<2.8||back-front<4)return 3.4;
 return shade;
}
void rings(double u){
 for(int i=0;i<5;i++){
   for(int j=0;j<500;j++){
     double a=tau*j/500,r=53+i*5;
     V p{r*cos(a),r*sin(a),0};
     p.turn(1.17+.23*sin(t*1.4+i));p.rot(i*.628+u*tau);
     if(p.z>0&&hypot(p.x,p.y)<44)continue;
     double q=1+.28*p.z/70;
     dot(p.x*q,p.y*q,j%100==0?2.3:.74,j%25==0?3.1:1.26);
   }
 }
}
const int letters[][7]={
 {17,17,17,17,17,17,14},{17,25,25,21,19,19,17},{30,17,17,17,17,17,30},
 {31,16,16,30,16,16,31},{30,17,17,30,20,18,17},{31,4,4,4,4,4,4},
 {14,17,17,17,17,17,14},{17,17,17,21,21,21,10}
};
void title(double u){
 double f=ease(u/18)*(1-ease((u-90)/30));
 for(int j=0;j<35;j++)for(int i=0;i<126;i++){
   int a=i-16,b=j-7;
   bool ink=a>=0&&a<95&&b>=0&&b<21&&a%12<10&&(letters[a/12][b/3]&(16>>((a%12)/2)));
   int x=i+9,y=j+78;
   double c=ink?3.4:.02;
   if(j==2||j==32)c=abs(i-63)<46?2.35:.05;
   if(abs(i-63)+min(abs(j-2),abs(j-32))<=2)c=3.4;
   img[y][x]=mix(img[y][x],c,f*min(sat((63-abs(i-63))*.11),sat((17-abs(j-17))*.45)));
 }
}
void lanterns(int f){
 double z=fract(f/98.);
 for(int i=0;i<3;i++){
   double w=1./(1.08-z+i);
   double x=(i+int(f/98))%2==0?-42*w:42*w;
   double y=-80+48*w;
   x+=4*sin(2.5*t+i);
   if(abs(x)>76)continue;
   for(int j=10;j<y+95;j++){
     double u=x+sin(j*.12+t)*.6;
     img[j][clamp(72+int(u),0,143)]=j%4==0?1.7:.04;
   }
   for(int j=0;j<76;j++)for(int l=max(0,int(x+60));l<min(144,int(x+84));l++){
     double d=abs(l-72-x)+.69*abs(j-96-y);
     if(d<5*w)img[j][l]=d>3.6*w?.04:3.2;
     else img[j][l]+=.92*exp(-d*.16);
   }
 }
 for(int i=0;i<10;i++){
   double x=220*fract(f/332.+.032*i)-111,y=-36+sin(i*2.32)*9+7*cos(x*.058);
   for(int j=-3;j<=3;j++){
     int a=72+round(x+j),b=96+round(y+abs(j)*(.8*cos(10*t+i)-.36));
     if(a>=0&&a<144)img[b][a]=0;
   }
 }
}
void spiral(double u){
 // Falling through nested, independently rotating triangular frames.
 for(int i=0;i<12;i++){
   double z=fract((i-u*18)/12.);
   double r=5.5/(.015+z*z);
   if(r>168)continue;
   double a=z*5+u*8;
   for(int j=0;j<3;j++){
     double x=cos(a)*r,y=sin(a)*r;a+=tau/3;
     double X=cos(a)*r,Y=sin(a)*r;
     for(int d=0;d<int(r*2);d++){
       double v=d/(r*2),p=mix(x,X,v),q=mix(y,Y,v);
       dot(p,q,min(3.2,r*.022+.4),min(3.,(1-z)*4.1));
       if(!d)dot(p,q,min(5.,r*.05+1),3.);
     }
   }
 }
}
void render(int f){
 frame=f;t=f/29.86375;pulse=exp(-(f%14)*.31);
 double u=0;
 if(f>=672&&f<1120){u=(f-672)/448.;blobs(u);}
 for(int j=0;j<H;j++)for(int i=0;i<W;i++){
   double x=i-71.5,y=j-95.5,c;
   if(f<448||f>=2464){
      u=(f<448?f:f-frames)/448.;
      c=cathedral(i,j-16,u);
   }else if(f<672){
      u=(f-448)/224.;
      c=rose(x,y,u);
   }else if(f<1120)c=chrome(x,y);
   else if(f<1456)c=eye(x,y,(f-1120)/336.);
   else if(f<1904)c=tunnel(x,y,(f-1456)/448.);
   else{
     u=(f-1904)/560.;
     double r=hypot(x,y);
     c=max(.01+exp(-abs(r-57)*.084)*.69,jewel(x,y,u));
     if(u>.7){
       double m=82*ease((u-.7)*3.33);
       if(r<m)c=r<m-2?.07:3.;
       else c+=3*exp(-abs(r-m)*.13);
     }
   }
   img[j][i]=c;
 }
 if(f<448||f>=2464)lanterns(f);
 if(f>=1456&&f<1904)spiral((f-1456)/448.);
 if(f>=1456&&f<2464)stars((f-1456)/448.);
 if(f>=1904&&f<2408)rings((f-1904)/560.);
 if(f<120)title(f);
 // Displace the picture into a bright caustic at each crossing.
 for(int cut:{448,672,1120,1456,1904,2464}){
   int d=f-cut;if(abs(d)>24)continue;
   double w=ease(1-abs(d)/24.);
   double prev[H][W];copy_n(&img[0][0],H*W,&prev[0][0]);
   for(int j=0;j<H;j++)for(int i=0;i<W;i++){
     double r=hypot(i-72,j-96);
     int b=clamp(int(j+(.36*sin(r*.13-t*6)+.14*sin(i*.28+t*8))*w*47),0,H-1);
     int a=clamp(int(i+sin(j*.16+t*5)*w*14),0,W-1);
     double val=prev[b][a];
     img[j][i]=cut==1456?val*(1-w):val+max(0.,w*4.9-1.62);
   }
 }
}

using Tile=array<uint8_t,64>;
using Byte=uint8_t;
Tile base[128];
int dist(const Tile&a,const Tile&b){
 int sum=0;
 for(int i=0;i<64;i++){int v=a[i]-b[i];sum+=v*v;}
 return sum;
}
int nearest(const Tile&a,int n,int&error){
 int best=0;error=10000;
 for(int k=0;k<n;k++){
   int d=dist(a,base[k]);if(d<error){best=k;error=d;if(!d)break;}
 }
 return best;
}
Tile tile(int row,int col){
 static const int bayer[4][4]={{0,8,2,10},{12,4,14,6},{3,11,1,9},{15,7,13,5}};
 Tile a{};
 for(int j=0;j<8;j++)for(int i=0;i<8;i++){
   int x=143-8*row-j,y=8*col+i;
   double l=img[y][x];
   a[j*8+i]=3-clamp(int(l+.5+.58*((bayer[x%4][y%4]+.5)/16.-.5)),0,3);
 }
 return a;
}
void pack(const Tile&a,Byte* out){
 for(int j=0;j<16;j++){
   int v=0;for(int i=0;i<8;i++)v=2*v+((a[j/2*8+i]>>(j%2))&1);out[j]=v;
 }
}
void train(){
 vector<Tile> samples;
 for(int i=0;i<frames;i+=59){
   render(i);
   for(int y=0;y<18;y+=2)for(int x=2;x<22;x+=2)samples.push_back(tile(y,x));
 }
 for(int i=0;i<4;i++)base[i].fill(i);
 for(int i=4;i<128;i++)base[i]=samples[(i*1711)%samples.size()];
 for(int pass=0;pass<8;pass++){
   int sum[128][64]={},n[128]={};
   for(auto &a:samples){
     int err,k=nearest(a,128,err);n[k]++;
     for(int j=0;j<64;j++)sum[k][j]+=a[j];
   }
   for(int k=4;k<128;k++){
     if(n[k]<3)base[k]=samples[(k*881+pass*417)%samples.size()];
     else for(int j=0;j<64;j++)base[k][j]=(sum[k][j]+n[k]/2)/n[k];
   }
 }
}
void encode(FILE* out){
 Byte data[2048]={};
 Tile a[432];
 array<pair<int,int>,432> order{};
 for(int i=0;i<432;i++){
   a[i]=tile(i/24,i%24);
   int err;data[1536+i]=128+nearest(a[i],128,err);
   int w=min(i%24,23-i%24);
   order[i]={-err*(w==0?0:w==1?1:9),i};
 }
 partial_sort(order.begin(),order.begin()+96,order.end());
 for(int i=0;i<96;i++){
   int j=order[i].second;data[1536+j]=i;pack(a[j],data+i*16);
 }
 fwrite(data,1,2048,out);
}
int main(int argc,char** argv){
 train();FILE* f=fopen("build/common.bin","wb");
 for(auto&a:base){Byte b[16];pack(a,b);fwrite(b,1,16,f);}fclose(f);
 FILE* out=fopen(argc>1?"build/test.bin":"build/film.bin","wb");
 if(argc>1)for(int i=1;i<argc;i++){render(atoi(argv[i]));encode(out);}
 else for(int i=0;i<frames;i++){render(i);encode(out);}
 fclose(out);
}

