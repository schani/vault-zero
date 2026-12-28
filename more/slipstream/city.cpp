// Render the circuit along its tangent. Cartridge coordinates are 1/32 of a section.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <map>
#include <string>
using namespace std;
using U=uint8_t;
constexpr int W=192,H=120,N=2048;
constexpr double PI=3.14159265359;
int ring(int n){return n&(N-1);}
double sinstep(double u){return .5-.5*cos(PI*clamp(u,0.,1.));}
uint32_t rnd(int x){
 uint32_t v=x*15731u+789221u;v=(v^(v>>16))*0x9e3779b1u;return v^(v>>15);
}
struct Section {int start,turn;};
constexpr Section bends[]={{0,0},{90,2},{210,0},{290,-4},{388,0},{470,3},{574,0},
 {665,4},{746,-3},{825,0},{925,2},{1050,0},{1140,-4},{1268,0},{1350,3},{1440,0},
 {1530,-3},{1626,4},{1710,0},{1780,-2},{1910,0}};
double turn[N],alt[N],yaw[N];
void course(){
 int k=0;
 for(int i=0;i<N;i++){
   if(k+1<int(size(bends))&&i>=bends[k+1].start)k++;
   auto b=bends[k];
   turn[i]=k?bends[k-1].turn+(b.turn-bends[k-1].turn)*sinstep((i-b.start)/24.):0;
   alt[i]=3.6*sin(i*PI/256)+2.4*cos(i*PI/128)+1.6*sin(i*PI/64);
   // Long climbs and two sharper crests over the waterfront.
   auto hill=[&](int peak,double height,int run){
      if(abs(i-peak)<run)alt[i]+=height*(.5+.5*cos(PI*(i-peak)/run));
   };
   hill(199,17,100);hill(494,24,130);hill(720,17,96);
   hill(938,-13,100);hill(1360,19,104);hill(1634,26,116);hill(1850,-15,109);
   if(i)yaw[i]=yaw[i-1]+turn[i]*.0039;
 }
}
U image[H][W];
void rect(int x,int y,int r,int b,int c){
 if(x>r)swap(x,r);
 if(y>b)swap(y,b);
 x=max(x,0);r=min(W-1,r);
 if(x<=r)for(int j=max(y,0);j<=min(H-1,b);j++)fill(image[j]+x,image[j]+r+1,c);
}
void line(int x,int y,int x1,int y1,int c,int width=1){
 int n=max({1,abs(x1-x),abs(y1-y)});
 for(int i=0;i<=n;i++){
   int xx=x+(x1-x)*i/n,yy=y+(y1-y)*i/n;
   rect(xx,yy,xx+width-1,yy+width-1,c);
 }
}
struct Slice {
 double cx,cy,k;
 int X(double x) const {return round(cx+x*k);}
 int Y(double y) const {return round(cy-y*k);}
};
Slice p[128];
void project(int s){
 double x=0,a=0,grade=(alt[ring(s+12)]-alt[ring(s-6)])/18.;
 for(int i=0;i<128;i++){
   int t=ring(s+i);
   double k=92./(i+1.5);
   p[i]={96+x*k,48+(3.98-clamp(alt[t]-alt[s]-grade*i,-.23*i,.23*i))*k,k};
   a+=turn[t]*.0062;x+=a;
 }
}
void gate(Slice a,int direction,bool finish){
 int top=a.Y(8.4),bottom=a.Y(6),l=a.X(-7.2),r=a.X(7.2),w=max(1,int(.36*a.k));
 if(bottom<0)return;
 for(int x:{l,r}){
   rect(x-w,top,x+w,a.Y(0),3);
   rect(x-w,top,x-w,a.Y(0),0);
 }
 rect(l,top,r,bottom,3);rect(l,bottom,r,bottom,2);
 if(finish){
   int cell=clamp(int(round((bottom-top)/3.)),1,8);
   if(cell>=6)cell=8;
   int center=a.X(0);
   for(int x=center; x<r;x+=cell)for(int j=0;j<3;j++){
     int y=top+(bottom-top)*j/3,z=top+(bottom-top)*(j+1)/3-1;
     if(z<y)continue;
     if(((x-center)/cell+j)%2)rect(x,y,min(x+cell-1,r),z,0);
     else rect(max(2*center-x-cell,l),y,2*center-x-1,z,0);
   }
 }else{
   int d=max(1,(bottom-top)/3),v=(bottom+top)/2;
   int pitch=max(4,int(round(2.2*a.k/4))*4);
   for(int i=-2;i<=2;i++){
     int u=a.X(0)+i*pitch;
     for(int j=-d;j<=d;j++)rect(u-direction*abs(j),v+j,u-direction*abs(j)+w,v+j,0);
   }
 }
}
struct Span {int start,end;};
constexpr Span spans[]={{490,780},{1650,1870}};
bool crossing(int j){
 for(auto span:spans)if(j>=span.start&&j<span.end)return true;
 return false;
}
// Distance inland, negative on the deck.
int shore(int j){
 int d=N;
 for(auto span:spans)d=min(d,max(span.start-j,j-span.end));
 return d;
}
// Keep the same silhouettes while the sky bands and waterline move.
void skyline(int s){
 double water=sinstep((44-shore(s+16))/80.);
 int high=round(8*(1-water)),low=round(24-12*water);
 int quay=88-round(32*water),mist=64-round(40*water);
 int shift=round(35*(yaw[s]-yaw[N-1]*s/N));
 int sun=96-round(36*sin(shift*.024));
 for(int y=0;y<H;y++){
   int c=y<high?3:y<low?2:1;
   rect(0,y,W-1,y,c);
   if(y>37||(y>23&&y%4==0))continue;
   int r=round(sqrt(max(0,17*17-(y-21)*(y-21))));
   if(r)rect(sun-r,y,sun+r,y,0);
 }
 for(int i=-1;i<25;i++){
    int n=i+int(floor(shift/8.)),x=i*8-((shift&7)/2)*2;
    int y=24+8*(rnd(n+141)%3);
    rect(x,y,x+7,72,2);
    if(y<30)rect(x+3,y-5,x+3,y,2);
 }
 for(int i=-1;i<14;i++){
    int n=i+int(floor(shift/8.)),x=i*16-4*((shift&7)/2);
    int y=32+8*(rnd(n+72)%2);
    if((n+256)%9==2){
       rect(x+5,6,x+6,y,3);
       rect(x+3,15,x+8,y,2);
       rect(x+1,18,x+10,21,3);
       rect(x+2,19,x+9,19,0);
       rect(x+4,22,x+7,y,3);
    }
    rect(x,y,x+15,88,3);

    // Lift the far shore out of shadow before the cables cross it.
    if(mist<quay)rect(x,max(mist,y),x+15,quay,2);
    for(int k=y+2;k<56;k+=4)rect(x+1,k,x+6,k,k<mist?2:1);
    rect(x,quay,x+15,90,1);
    rect(x,quay,x+15,quay+1,2);
    rect(x,quay+8,x+15,quay+8,2);
 }
}
bool lit[360];
void block(Slice a,Slice b,int id,int side,int j){
 // Warehouses step back from the water. A distant facade has finite
 // frontage so a new block cannot cover the entire far bank at once.
 double waterfront=sinstep((68-shore(j))/58.);
 double setback=9.3+(rnd(id)%4)*.7+5*waterfront;
 int l=a.X(side*setback),edge=side<0?0:W-1;
 if(l<0||l>=W)return;
 if(a.k<3.6)l=(l/8)*8+(side<0?7:0);
 double emerge=sinstep((a.k-1.31)/.55);
 int height=round((9+rnd(id+13)%16)*(1-.57*waterfront)*emerge);
 if(!height)return;
 double reach=(12.-6*waterfront)*a.k*emerge;
 edge=clamp(l+side*int(round(reach)),0,W-1);
 int top=8*int(floor(a.Y(height)/8.)),bottom=a.Y(0);
 int kind=rnd(id+29)%5;
 if(kind==4&&waterfront<.5&&emerge==1){
    rect(l+side*2,top-5,edge,top,3);
    rect(l+side*5,top-10,edge,top-5,3);
    rect(l+side*7,top-15,l+side*7,top-8,3);
 }
 // Repeated lit floors on the near face, with recessed shopfronts below.
 rect(l,top,edge,bottom,3);
 for(int y=max(0,top)+2;y<a.Y(2.6);y+=kind==0?8:4){
   if(kind==4){
      rect(l+side,y,edge,y,1);
      for(int p=4;p<abs(l-edge);p+=8)rect(l+side*p,y-2,l+side*(p+1),y+1,2);
   }else if(kind==1||kind==2)rect(l+side*2,y,edge,y+1,kind==1?1:2);
   else for(int p=2;p<abs(edge-l);p+=8){
      int start=(l+p*side)/4*4;
      rect(start,y,start+4*side,y+(kind?1:4),kind?2:1);
   }
 }
 int base=a.Y(3.25);
 if(a.k>4){
    rect(l,base,edge,base+1,0);
    for(int p=2;p<abs(edge-l);p+=8)
      rect(l+p*side,base+4,l+(p+5)*side,bottom,1);
 }
 // The side of each building recedes toward the tangent of the road.
 int r=b.X(side*setback);
 if(a.k<3.6)r=(r/8)*8+(side<0?7:0);
 int n=abs(r-l);
 bool glass=(rnd(id+15)&1);
 for(int j=0;j<=n;j++){
   double f=double(j)/max(n,1);
   double k=a.k+f*(b.k-a.k),v=a.cy+f*(b.cy-a.cy);
   int u=l+(r-l)*j/max(1,n);
   int roof=round(v-height*k);
   if(a.k<3.6)roof=top;
   rect(u,roof,u,round(v),glass?3:2);
   if(j==0&&a.k>=3.6){
      rect(u,roof,u,round(v),1);
      continue;
   }
   if(k<1.6)continue;
   if(a.k<3.6){
      for(int y=max(0,roof)+1;y<v-2;y+=4)
         if((u&3)!=0)rect(u,y,u,y+1,glass?2:3);
      continue;
   }
   // Window strips use the same diagonal pitch on each side of a block.
   int phase=(side*u)>>3;
   int frame=u&7;
   int awning=round(v-2.75*k);
   for(int y=max(0,roof)-((phase%8+8)%8);y<awning-3;y+=8){
     if(frame<6&&y+2>=roof)rect(u,max(y,roof),u,y+2,glass?1:3);
   }
   rect(u,awning,u,awning+1,0);
   if(frame<6)rect(u,awning+4,u,round(v),glass?2:3);
 }
 if(a.k<4.2||waterfront>.5||!(rnd(id+135)%3))return;
 int sign=((l-side*4+4)/8)*8+(side<0?7:0), end=sign+side*7;
 if(min(sign,end)<0||max(sign,end)>=W)return;
 for(int row=1;row<=4;row++)for(int col=min(sign,end)/8;col<=max(sign,end)/8;col++)lit[row*24+col]=true;
 int y=8;
 rect(sign,y,end,y+31,0);
 // Vertical neon panels.
 const int forms[][7]={
 {21,21,16,24,22,17,16},{17,17,17,17,1,2,4},{0,31,1,1,2,4,8},
 {8,8,8,12,10,8,8},{30,17,17,30,20,18,17},{14,17,17,31,17,17,17},
 {15,16,16,16,16,16,15},{31,16,16,30,16,16,31},
 {15,16,16,16,16,16,15},{14,4,4,4,4,4,14},
 {31,4,4,4,4,4,4},{17,17,17,14,4,4,4},
 {17,17,17,17,17,10,4},{14,17,17,17,17,17,14},
 {16,16,16,16,16,16,31},{31,4,4,4,4,4,4}};
 int face=4*(rnd(id+124)%4);
 for(int j=0;j<4;j++)for(int i=0;i<7;i++)for(int k=0;k<5;k++)
    if(forms[face+j][i]&(16>>k))rect(min(sign,end)+1+k,y+8*j+i,min(sign,end)+1+k,y+8*j+i,3);
}
void bridge(Slice a,Slice b,int j){
 // The same parabola carries both cables from one tower to the next.
 auto height=[](int t){
    double x=(t%48-24)/24.;
    for(auto span:spans){
       int first=(span.start+47)/48*48,last=(span.end-1)/48*48;
       if(t<span.start||t>span.end)continue;
       if(t<first)return 1.+14.*(t-span.start)/(first-span.start);
       if(t>last)return 1.+14.*(span.end-t)/(span.end-last);
    }
    return 5.+10*x*x;
 };
 int y=a.Y(height(j)),far=b.Y(height(j+1));
 for(int side:{-1,1}){
   int x=a.X(7.15*side),r=b.X(7.15*side);
   if(j%8==0&&a.k>2.8)rect(x,y,x+(a.k>4),a.Y(0),3);
   line(x,y,r,far,3,2);
   if(j%48)continue;
   int w=max(2,int(a.k*.54));
   rect(x-w,y-w,x+w,a.Y(0),3);
   rect(x-side*(w-1),y,x-side*(w-1),a.Y(0),1);
   if(side<0){
     int end=a.X(7.15);
     rect(x,y,end,y+w,3);
     rect(x,y+2*w,end,y+2*w,3);
     for(int k=0;k<6;k++){
       int u=x+(end-x)*k/6,v=x+(end-x)*(k+1)/6;
       line(u,y+w,v,y+2*w,3);
     }
   }
 }
}

void street(int s,int horizon){
 // Project at pixel centers. Interpolating rounded endpoints makes the kerb shimmer.
 for(int i=101;i>=2;i--){
   Slice a=p[i],b=p[i+1];
   int j=ring(s+i);
   bool dark=j>=1000&&j<=1295;
   for(int y=max(horizon,int(ceil(b.cy)));y<min(H,int(ceil(a.cy)));y++){
      double f=(y-b.cy)/(a.cy-b.cy);
      double k=b.k+(a.k-b.k)*f,c=b.cx+(a.cx-b.cx)*f;
      auto X=[&](double v){return int(round(c+v*k));};
      int l=X(-6),r=X(6);
      rect(l,y,r,y,dark?3:2);
      // Project a virtual lamp below the asphalt, then break up its reflection.
      if(k>7){
         double z=i+1-f;
         double lampZ=(z+1.5)*(dark?3.:2.8)-1.5;
         int light=ring(s+int(lampZ));
         int phase=dark?light%10:(light+10)%16;
         bool glint=phase<(dark?6:5);
         if(glint){
            double q=dark?3.2:5.7;
            auto &source=p[int(lampZ)];
            for(int side:{-1,1}){
               int x=source.X(q*side);
               int w=clamp(int(round(source.k*.55)),1,4);
               if(x-w<=l||x+w>=r)continue;
               if((y&3)==3)continue;
               rect(x-w,y,x+w-1,y,1);
               if((y&3)==1&&w>1)rect(x-w+1,y,x+w-2,y,0);
            }
         }
      }
      for(int side:{-1,1}){
         int u=X(6*side);
         rect(u,y,X(9*side),y,3);
         rect(X(5.65*side),y,u,y,1);

         if(dark&&k>8&&j%10<6){
            double pool=1.-abs((j%10)+1-f-3)/3;
            rect(X((5.6-1.65*pool)*side),y,X(5.62*side),y,2);
         }
         if(j%9<4&&k>2)rect(X(1.83*side),y,X(2.02*side),y,0);
      }
      if(j<2){
         int width=k>11?8:k>6?4:2;
         for(int x=X(-5.25);x<=X(5.25);x++)if(x>=0&&x<W)image[y][x]=((x/width+j)&1)?3:0;
      }
   }
 }
 for(int i=80;i>=2;i--){
   Slice a=p[i],b=p[i+1];int j=ring(s+i);
   for(int side:{-1,1}){
     int x=a.X(6.65*side),r=b.X(6.65*side);
     int y=a.Y(1.1),z=b.Y(1.1);
     int n=max(1,abs(x-r));
     for(int v=0;v<=n;v++){
       int u=x+(r-x)*v/n,t=y+(z-y)*v/n;
       if(t<horizon||a.k<5.5)continue;
       rect(u,t,u,t+int(a.k),3);
       rect(u,t,u,t+int(a.k*.2),1);
       if((j<1000||j>1295)&&a.k>9&&j%8<5)
         rect(u,t+3,u,t+max(3,int(a.k*.68)),0);
     }
   }
 }
}
int overpass(Slice a,Slice far){
 // A narrow silhouette emerges at the same draw distance as the buildings.
 // Project both ends and every mullion in world units.
 double reveal=sinstep((a.k-1.32)/.65);
 int top=a.Y(6+4*reveal),bottom=a.Y(6);
 if(top>=bottom||far.Y(6)<0)return -1;
 int left=a.X(-9),right=a.X(9);
 for(int side:{-1,1}){
    int x=a.X(8.6*side),back=far.X(8.6*side);
    rect(x,bottom,back,a.Y(0),2);
    rect(a.X(8.1*side),top,a.X(9*side),a.Y(0),3);
    rect(x,bottom,x,a.Y(0),1);
 }
 // Recessed underside, with a light along the far edge.
 int soffit=far.Y(6);
 if(soffit>bottom){
    for(int y=bottom;y<=soffit;y++){
       double u=double(y-bottom)/(soffit-bottom);
       int l=round(left+u*(far.X(-9)-left)),r=round(right+u*(far.X(9)-right));
       rect(l,y,r,y,y==soffit?1:3);
    }
 }
 rect(left,top,right,bottom,3);
 int sill=a.Y(6.9),lintel=top+max(1,int(round(.45*a.k)));
 if(lintel<=sill){
    for(int i=-3;i<3;i++){
       int l=a.X(2.6*i)+max(1,int(round(.28*a.k))),r=a.X(2.6*(i+1));
       // Preserve thin window frames during tile reduction.
       if(l>0&&l<=W&&sill>=0)
          for(int y=max(0,lintel)/8;y<=min(H-1,sill)/8;y++)lit[y*24+(l-1)/8]=true;
       rect(l,lintel,r-1,sill,1);
       if(lintel<sill)rect(l,lintel,r-1,lintel,2);
       if(sill-lintel>=4)rect(l,sill-1,r-1,sill,2);
    }
 }
 if(bottom-top>=5)rect(left,bottom-1,right,bottom-1,2);
 return max(bottom,soffit);
}
void draw(int s){
 fill_n(lit,360,false);
 project(s);skyline(s);
 int horizon=0;
 for(int i=68;i>=1;i--){
   int j=ring(s+i);
   Slice a=p[i];
   if(j==1325||j==1450||j==1497||j==1574)horizon=max(horizon,overpass(a,p[i+2])+1);
   if(i<3)continue;
   bool span=crossing(j);
   if(j>=1000&&j<=1295){
      int roof=a.Y(8),x=a.X(-7),r=a.X(7);
      if(j==1000||i==68){
        rect(0,0,W-1,roof,3);
        rect(0,roof,x,78,2);rect(r,roof,W-1,78,2);
      }
      Slice b=p[i+1];
      double z=a.cy-8*a.k,far=b.cy-8*b.k;
      for(int y=max(0,int(ceil(z)));y<min(H,int(ceil(far)));y++){
        double f=(y-z)/(far-z);
        double c=a.cx+f*(b.cx-a.cx),k=a.k+f*(b.k-a.k);
        rect(round(c-7.2*k),y,round(c+7.2*k),y,3);
        if(k>2.9&&j%10<6)for(int side:{-1,1})
          rect(round(c+side*2.8*k),y,round(c+side*3.6*k),y,0);
      }
      for(int side:{-1,1}){
        double x=a.cx+side*7*a.k,t=b.cx+side*7*b.k;
        for(int u=max(0,int(ceil(min(x,t))));u<min(W,int(ceil(max(x,t))));u++){
          double f=(u-x)/(t-x);
          double base=a.cy+f*(b.cy-a.cy),k=a.k+f*(b.k-a.k);
          int phase=j%10;
          rect(u,round(base-8*k),u,round(base),phase==9&&k>7?3:2);

          if(k>2)rect(u,round(base-5.1*k),u,round(base-4.8*k),0);
        }
      }
   }else if(span){
      bridge(a,p[i+1],j);
   }else{
      for(int side:{-1,1})if((j+side*2)%10==0)block(a,p[i+10],j/10+side*17,side,j);
   }
 }
 street(s,horizon);
 for(int i=38;i>=2;i--){
   int j=ring(i+s);
   Slice a=p[i];
   if(j%16==8&&i<24&&(j<1000||j>1295)&&(crossing(j)||i<17)){
     for(int side:{-1,1}){
       int x=a.X(6.85*side),y=a.Y(7.2),tip=a.X(5.25*side);
       int w=max(2,int(a.k*.19));
       rect(x,y,x+w-1,a.Y(1.2),3);
       if(!crossing(j))rect(x,y,x,a.Y(1.2),1);
       line(x,y,tip,y-w*2,3,w+1);
       rect(tip,y-w*2,tip+side*int(a.k*1.2),y-w,0);
     }
   }
   if(j==0)gate(a,0,true);
   for(auto turnAt:bends)if(turnAt.turn&&j==turnAt.start-10)gate(a,turnAt.turn>0?1:-1,false);
 }
}
using Tile=array<uint8_t,64>;
using Byte=uint8_t;
int dist(const Tile&a,const Tile&b){
 int sum=0;
 for(int i=0;i<64;i++){int v=a[i]-b[i];sum+=v*v+3*(v!=0);}
 return sum;
}
Tile tile(int row,int col){
 Tile a;
 for(int i=0;i<64;i++)a[i]=image[row*8+i/8][col*8+i%8];
 return a;
}
void pack(const Tile&a,Byte* out){
 for(int j=0;j<16;j++){
   int v=0;for(int i=0;i<8;i++)v=2*v+((a[j/2*8+i]>>(j%2))&1);out[j]=v;
 }
}
// Tile IDs 0..60 alternate with the background address mode. The next
// 42 slots are refreshed behind the raster during the second refresh.
constexpr int Front=61,Local=103,Shared=86,Static=128+Local-Front;
Tile base[Shared];
void train(){
 constexpr int cutoff=28;
 map<Tile,int> freq;
 for(int s=0;s<N;s++){
   draw(s);
   map<Tile,int> seen;
   for(int i=0;i<360;i++){
      int col=i%24;
      if(i<120&&(col<2||col>21))continue;
      Tile a=tile(i/24,col);
      int count=++seen[a];
      if(count<=4)freq[a]+=(count==1?5:1)*(s>=984&&s<1304?2:1);
   }
 }
 // Pick representatives by the pixel errors they remove across nearby
 // patterns. Cap each improvement so rare shapes stay in the local set.
 vector<pair<int,Tile>> order;
 for(auto &a:freq)if(a.second>=70)order.emplace_back(-a.second,a.first);
 sort(order.begin(),order.end());
 for(int i=0;i<4;i++)base[i].fill(i);
 int n=min(4200,int(order.size()));
 vector<int> error(n,cutoff);
 vector<vector<pair<int,int>>> near(n);
 for(int x=0;x<n;x++){
   auto& t=order[x].second;
   for(int i=0;i<4;i++)error[x]=min(error[x],dist(t,base[i]));
   for(int j=0;j<n;j++){
     int d=dist(t,order[j].second);
     if(d<cutoff)near[x].push_back({j,d});
   }
 }
 for(int i=4;i<Shared;i++){
   int best=-1,k=-1;
   for(int x=0;x<n;x++){
     int gain=0;
     for(auto [j,d]:near[x])gain+=max(0,error[j]-d)*-order[j].first;
     if(gain>best)best=gain,k=x;
   }
   base[i]=order[k].second;
   for(auto [j,d]:near[k])error[j]=min(error[j],d);
 }
}
int lane(int s){return round(11*sin(s*PI/128.)-2*sin(s*PI/64.));}
int widthAt(int s){return round(37+5*sin(s*PI/256.));}
struct Bits {
 uint64_t lo=0,hi=0;
 Bits()=default;
 Bits(const Tile& t){
    for(U c:t){lo=2*lo+(c&1);hi=2*hi+(c>>1);}
 }
 uint64_t diff(Bits b)const{return (lo^b.lo)|(hi^b.hi);}
};
// Four scanlines fit in one eight-byte transfer. Learn the banked
// dictionary once, then choose the two halves of each tile independently.
using Half=array<U,32>;
map<Half,Half> book;
void trainBook(){
 map<Half,int> counts;
 for(int s=0;s<N;s++){
   draw(s);
   for(int j=0;j<360;j++){
     int w=min(j%24,23-j%24);
     int weight=w>=2?100:w==1?max(0,4*(j/24-4)):max(0,2*(j/24-9));
     if(!weight)continue;
     auto t=tile(j/24,j%24);
     for(int p:{0,32}){
       Half h;
       copy_n(&t[p],32,h.begin());
       // Cable silhouettes have fewer repeats than building facades.
       counts[h]+=weight*(crossing(s)?4:3);
     }
   }
 }
 struct Entry{uint32_t lo,hi; int count,error,match;};
 vector<Entry> items;
 vector<Half> data;
 for(auto &p:counts){
   uint32_t lo=0,hi=0;
   for(auto c:p.first)lo=lo*2+(c&1),hi=hi*2+(c>>1);
   data.push_back(p.first);
   items.push_back({lo,hi,p.second,32,-1});
 }
 // Each extra pattern goes to the largest remaining weighted error.
 constexpr int Capacity=16*2048-20; // Reserve ten whole tiles for lamps.
 int best=0;
 for(int i=0;i<Capacity;i++){
   Entry a=items[best];
   int high=0;
   for(auto &b:items){
      unsigned lo=a.lo^b.lo,hi=a.hi^b.hi;
      int d=__builtin_popcount(lo|hi);
      if(d<b.error)b.error=d,b.match=best;
   }
   for(int j=0;j<items.size();j++){
      int v=items[j].error*items[j].count;
      if(v>high)best=j,high=v;
   }
   if(!high)break;
 }
 for(int j=0;j<items.size();j++)book.emplace(data[j],data[items[j].match]);
}
Tile quantize(Tile t){
 for(int p:{0,32}){
   Half h;
   copy_n(&t[p],32,h.begin());
   auto &v=book.at(h);
   copy(v.begin(),v.end(),&t[p]);
 }
 return t;
}
struct History { Bits source,display; };
void encode(int s,FILE* out){
 U data[2304]={};
 bool tunnel=s>=984&&s<1304;
 draw(s);
 static History prev[360];
 static int last=-1;
 Tile tiles[Local];
 Bits reduced[360],src[360],shown[360];
 uint64_t still[360];
 int weight[360],error[360],indices[360],count=0;
 for(int j=0;j<360;j++){
    src[j]=tile(j/24,j%24);
    still[j]=last==s-1&&s&&s!=984&&s!=1304?~src[j].diff(prev[j].source):0;
    int w=min(j%24,23-j%24);
    // Weight edge tiles by the portion revealed as the camera swings.
    int depth=j/24;
    weight[j]=(w>=2?100:w==1?max(0,4*(depth-4)):max(0,2*(depth-9)))*(lit[j]?3:1);
    error[j]=100000;
 }
 auto cost=[&](int j,Bits v){
    Bits t=src[j];
    uint64_t large=(t.hi^v.hi)&(~(t.lo^v.lo)|~(t.hi^t.lo));
    return 16*__builtin_popcountll(v.diff(t))+2*__builtin_popcountll(large)
         +8*__builtin_popcountll(still[j]&v.diff(prev[j].display));
 };
 auto add=[&](Bits b,int id){
    for(int j=0;j<360;j++)if(error[j]){
       int d=cost(j,b);
       if(d<error[j]){error[j]=d;shown[j]=b;data[1728+j]=id;}
    }
 };
 for(int i=0;i<Shared;i++)add(base[i],Static+i);
 for(int j=0;j<360;j++)if(weight[j]&&error[j]){
    indices[count++]=j;
    reduced[j]=quantize(tile(j/24,j%24));
 }
 static uint16_t delta[360][360];
 for(int i=0;i<count;i++)for(int j=0;j<count;j++)delta[i][j]=cost(indices[j],reduced[indices[i]]);
 // Reserve ten pattern slots for the headlight sprites in the tunnel.
 for(int i=0;i<Local;i++){
    if(tunnel&&i>=50&&i<60){tiles[i]=base[0];continue;}
    int best=0,k=-1;
    for(int x=0;x<count;x++){
       if(!error[indices[x]])continue;
       int gain=0;
       for(int t=0;t<count;t++){
          int m=indices[t];
          int priority=weight[m];
          gain+=priority*max(0,error[m]-delta[x][t]);
       }
       if(gain>best){best=gain;k=indices[x];}
    }
    tiles[i]=k<0?base[0]:quantize(tile(k/24,k%24));
    add(tiles[i],i<Front?i:128+i-Front);
 }
 last=s;
 for(int i=0;i<Local;i++){
    pack(tiles[i],data+16*i);
 }
 for(int j=0;j<360;j++){
    prev[j]={src[j],shown[j]};
    if(!weight[j])data[1728+j]=Static;
 }
 // Signed turn, advisory direction, opponent lane and projection table.
 data[2088]=int(round(turn[s]));
 data[2089]=int(round(turn[ring(s+22)]));
 data[2090]=lane(s);
 data[2091]=widthAt(s);
 // Keep distant cars on the visible crest when the road falls away.
 int visible[67]={};
 for(int j=1;j<=66;j++)visible[j]=p[j].cy<p[visible[j-1]].cy?j:visible[j-1];
 // Quarter-section samples through the pass, coarser steps on the horizon.
 for(int i=0;i<60;i++){
   double gap=i<32?i*.25:8.+2*(i-32);
   int a=int(gap),b=a+1;
   auto at=[&](int j){
     auto& q=p[visible[j+4]];
     double weight=min(1.,j/6.);
     return Slice{96+(q.cx-96)*weight,q.cy+(1-weight),16*5.5/(5.5+j)};
   };
   auto left=at(a),right=at(b);
   double frac=gap-a;
   double x=(1-frac)*left.X(lane(ring(s+a))/16.)+frac*right.X(lane(ring(s+b))/16.);
   double y=(1-frac)*left.cy+frac*right.cy;
   data[2092+2*i]=clamp(int(round(x))-16,0,159);
   data[2093+2*i]=clamp(int(round(y)),16,116);
   // The outside lines converge on the same vanishing point as the road.
   data[2212+i]=round(((1-frac)*left.k*widthAt(ring(s+a))+frac*right.k*widthAt(ring(s+b)))/16.);
 }
 fwrite(data,1,2304,out);
}
// Decode directly from the cartridge. Compare every pixel before
// compositing the HUD and sprites, including the road under the car.
int quality(){
 FILE* file=fopen("Slipstream.gb","rb");
 vector<U> rom(2097152);
 if(!file||fread(rom.data(),1,rom.size(),file)!=rom.size())return 2;
 fclose(file);
 auto word=[](const U* p){return p[0]+256*p[1];};
 auto unpack=[&](const U* p,U* dst,int count,int len){
    for(int j=0;j<count;j++){
       int code=word(p+2*j);
       int bank=112+4*(code&7)+(code>>14);
       if(bank>127)exit(2);
       copy_n(&rom[bank*16384+(code&0x3ff8)],len,dst+j*len);
    }
 };
 long long center=0,road=0,allCams=0,stable=0,flicker=0;
 U lastSrc[H][W]={},lastDisplay[H][W]={};
 int worst=0,where=0;
 for(int s=0;s<N;s++){
    draw(s);
    const U* entry=&rom[0x5800+s*3];
    const U* v=&rom[(entry[0]-1)*16384+word(entry+1)];
    U tiles[4096]={},cells[360];
    fill_n(cells,360,Static);
    int offset=0;
    for(int j=0;j<15;j++){
       int edge=j<6?2:j<8?1:0;
       copy_n(v+offset,24-2*edge,cells+24*j+edge);
       offset+=24-2*edge;
    }
    copy_n(&rom[0x7000],Shared*16,tiles+Static*16);
    unpack(v+332,tiles,122,8);
    unpack(v+576,tiles+128*16,84,8);
    int err=0;
    for(int y=0;y<H;y++){
       const U* row=cells+24*(y/8);
       int sum[W+1]={};
       for(int x=0;x<W;x++){
          int id=row[x/8],bit=7-x%8;
          const U* line=tiles+16*id+2*(y%8);
          int c=((line[0]>>bit)&1)+2*((line[1]>>bit)&1);
          if(s&&x>=16&&x<176&&lastSrc[y][x]==image[y][x]){
             stable++;
             flicker+=lastDisplay[y][x]!=c;
          }
          lastSrc[y][x]=image[y][x];
          lastDisplay[y][x]=c;
          sum[x+1]=sum[x]+(3-c!=image[y][x]);
       }
       for(int k=0;k<32;k++){
          int x=16+int(floor(.5+(k-16)*clamp((y-46)*.75/26,0.,.75)));
          allCams+=sum[x+160]-sum[x];
       }
       int d=sum[176]-sum[16];
       err+=d;
       if(y>=64)road+=d;
    }
    if(err>worst){where=s;worst=err;}
    center+=err;
 }
 printf("Course %.4f%%, road %.4f%%, all camera offsets %.4f%%, worst %.4f%% at %d\n",
        center/(192.*N),road/(89.6*N),allCams/(192.*32*N),worst/192.,where);
 printf("Stationary pixels changing between views %.4f%%\n",100.*flicker/stable);
 return center>0.8634*192*N||road>0.8750*89.6*N||allCams>0.9864*192*32*N
        ||worst>584||100.*flicker>0.5296*stable;
}
int main(int argc,char**argv){
 course();
 if(argc==2&&string(argv[1])=="--quality")return quality();
 train();trainBook();
 FILE* f=fopen("build/tiles.bin","wb");
 for(auto&a:base){U b[16];pack(a,b);fwrite(b,1,16,f);}fclose(f);
 FILE* out=fopen(argc>1?"build/test.bin":"build/city.bin","wb");
 if(argc>1)for(int i=1;i<argc;i++)encode(atoi(argv[i]),out);
 else for(int i=0;i<N;i++)encode(i,out);
 fclose(out);
 return 0;
}
