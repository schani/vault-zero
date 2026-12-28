#include "Core/gb.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
static FILE *audio;
static void sample(GB_gameboy_t*g,GB_sample_t*s){fwrite(s,4,1,audio);}
static uint32_t rgb(GB_gameboy_t*g,uint8_t r,uint8_t green,uint8_t b){return r;}
int main(int argc,char**argv){
 FILE *city=fopen("build/scenes.bin","rb");
 if(!city)return 2;
 FILE *symbols=fopen("build/race.sym","r");
 char buf[128];int camera=-1,exhaust=-1;
 while(fgets(buf,sizeof buf,symbols)){
   if(strstr(buf," Camera"))sscanf(buf,"00:%x",&camera);
   if(strstr(buf," Exhaust"))sscanf(buf,"00:%x",&exhaust);
 }
 fclose(symbols);
 if(camera<0||exhaust<0)return 2;
 GB_gameboy_t *g=GB_init(GB_alloc(),GB_MODEL_DMG_B);
 uint8_t boot[256]={0x3e,0x91,0xe0,0x40,0x3e,0x01,0xc3,0xfe,0};
 boot[254]=0xe0;boot[255]=0x50;
 GB_load_boot_rom_from_buffer(g,boot,256);
 if(GB_load_rom(g,"Slipstream.gb"))return 2;
 size_t romSize;
 const uint8_t *rom=GB_get_direct_access(g,GB_DIRECT_ACCESS_ROM,&romSize,NULL);
 if(romSize!=2097152||rom[0x148]!=6||rom[0x147]!=0x19||rom[0x143]!=0)return 2;
 GB_set_rgb_encode_callback(g,rgb);
 uint32_t pixels[160*144]={0};
 GB_set_pixels_output(g,pixels);
 GB_set_turbo_mode(g,true,false);
 GB_set_sample_rate(g,48000);
 GB_set_highpass_filter_mode(g,GB_HIGHPASS_ACCURATE);
 GB_apu_set_sample_callback(g,sample);
 GB_set_emulate_joypad_bouncing(g,false);
 FILE *out=fopen("build/frames.raw","wb"),*log=fopen("build/state.bin","wb");
 audio=fopen("build/sound.raw","wb");
 uint8_t row[160*144];
 int n=atoi(argv[1]),mode=argc>2?atoi(argv[2]):1;
 const int drivers[]={13,61,64};
 int shownBank=7,beams=0,views=0;
 int displayedGap=0,displayedZoom=0,sizes=0,passes=0,closeups=0;
 int field=0,seen=0,places=0,displayedRank=69,displayedField=7;
 int displayedLights=0,displayedAngle=0,lastStep=0,lastTurn=-4,poses=0;
 int shifts=0,waves=0,releases=0,musicBanks=0,engineFrames=0,tireFrames=0;
 uint8_t display[2304];
 int haveScene=0,screenErrors=0;
 int errors=0,checks=0,drifts=0,turbo=0,pausedAt=-1,hits=0,finish=0;
 for(int i=0;i<n;i++){
   uint8_t *r=GB_get_direct_access(g,GB_DIRECT_ACCESS_HRAM,NULL,NULL);
   int x=(int8_t)r[17],v=(int8_t)r[19],corner=(int8_t)r[21];
   int pos=(r[10]+256*r[11])/32;
   int keys=i>=90&&i<98?GB_KEY_START_MASK:0;
   if(i>110){
     keys=GB_KEY_A_MASK;
     if(mode==1||mode==3||mode==4){
       int target=0;
       for(int j=0;j<3;j++){
         int k=drivers[j];
         int gap=r[k]+256*r[k+1]+65536*r[k+2]-r[10]-256*r[11]-65536*r[12];
         if(gap>=-52&&gap<360&&r[k+2]<2){
           target=j==0?24:j==1?-24:-50;
           break;
         }
       }
       int drift=abs(corner)>=3 && r[16]>88 && !r[33] && !r[23] && r[22]<22;
       int error=target-x-v/(drift?3:6)+corner*(r[16]>153?6:3);
       if(error>4)keys|=GB_KEY_RIGHT_MASK;
       if(error< -4)keys|=GB_KEY_LEFT_MASK;
       if(drift)keys|=GB_KEY_B_MASK;
     }
   }
   if(mode==4&&i>=1720&&i<1830)keys=GB_KEY_A_MASK|GB_KEY_B_MASK|(i<1754?GB_KEY_RIGHT_MASK:GB_KEY_LEFT_MASK);
   if(mode==3&&i>=195&&i<205)keys|=GB_KEY_UP_MASK;
   int angle=(int8_t)r[24];
   if(mode==2){
     if(i>=365&&i<371)keys=GB_KEY_START_MASK;
     if(i>=435&&i<441)keys=GB_KEY_START_MASK;
     if(i>=490&&i<=705)keys|=GB_KEY_LEFT_MASK;
     if(i>=720&&i<=840)keys=GB_KEY_B_MASK;
     if(i>=860&&i<870)keys=GB_KEY_SELECT_MASK;
     if(i>=940&&i<950)keys=GB_KEY_START_MASK;
   }
   int gap=2048,rank=66,visible=0;
   for(int j=0;j<3;j++){
     int k=drivers[j];
     int dist=r[k]+256*r[k+1]+65536*r[k+2]-r[10]-256*r[11]-65536*r[12];
     if(r[k+2]>=2||(!r[27]&&dist>=0))rank++;
     if(dist>=-52&&dist<2048&&r[k+2]<2){
       visible|=1<<j;
       if(dist<gap)gap=dist;
     }
   }
   GB_set_key_mask(g,keys);
   GB_run_frame(g);
   if(i>150&&(mode!=2||i<855||i>=995)&&haveScene){
     const uint8_t *oam=GB_get_direct_access(g,GB_DIRECT_ACCESS_OAM,NULL,NULL);
     uint8_t covered[120][160]={0};
     for(int k=0;k<160;k+=4)for(int y=oam[k]-16;y<oam[k]&&y<120;y++)if(y>=0)
       for(int x=oam[k+1]-8;x<oam[k+1]&&x<160;x++)if(x>=0)covered[y][x]=1;
     for(int y=0;y<120;y++){
       int shift=rom[camera+128*r[40]+y];
       for(int x=0;x<160;x++)if(!covered[y][x]){
         int sx=x+shift,id=display[1728+24*(y/8)+sx/8];
         const uint8_t *tile=id>=170?rom+0x7000+(id-170)*16:display+(id>=128?id-67:id)*16;
         int bit=7-sx%8,offset=2*(y%8);
         int shade=((tile[offset]>>bit)&1)+2*((tile[offset+1]>>bit)&1);
         if(pixels[y*160+x]!=85*shade){
           if(screenErrors<20)fprintf(stderr,"Raster %d at %d,%d cam %d shift %d half %d: %d vs %d\n",i,x,y,r[40],shift,r[36],pixels[y*160+x],85*shade);
           screenErrors++;
           break;
         }
       }
     }
   }

   if(i>150&&r[36]==0&&!(mode==2&&i>=860&&i<990)){
     const uint8_t *vram=GB_get_direct_access(g,GB_DIRECT_ACCESS_VRAM,NULL,NULL);
     int lit=pos>=992&&pos<1288;
     uint8_t scene[2304];
     if(fseek(city,pos*2304,SEEK_SET)||fread(scene,1,sizeof scene,city)!=sizeof scene)return 2;
     memcpy(display,scene,sizeof scene);haveScene=1;
     // At the HUD split the left half is ready for the upcoming VBlank.
     if(r[71]<5||r[71]>9||r[56]>=96||memcmp(vram+0x780,rom+r[71]*16384+128*r[56],64)){
       if(errors<10)fprintf(stderr,"Bad flank %d at frame %d\n",r[56],i);
       errors++;
     }
     const uint8_t *tiles=vram+((r[37]&16)?0:4096);
     const uint8_t *map=vram+((r[37]&8)?7168:6144);
     const uint8_t *car=vram+((r[37]&16)?1024:1408);
     int before=errors;
     if(memcmp(vram+0xaa0,rom+16384+0x3000,1376))errors++;
     if(memcmp(tiles,scene,976))errors++;
     if(memcmp(vram+2048,scene+976,672))errors++;
     for(int j=0;j<15;j++){
       const uint8_t *src=scene+1728+24*j;
       int edge=j<6?2:j<8?1:0;
       if(!memcmp(map+32*j+edge,src+edge,24-2*edge))continue;
       errors++;
       if(errors<10)for(int k=edge;k<24-edge;k++)if(map[32*j+k]!=src[k])fprintf(stderr," %d:%d",j,k);
     }
     if(errors!=before&&errors<20)fprintf(stderr,"world mismatch frame %d, position %d, layer %02x, half %d\n",i,pos,r[37],r[36]);
     if(abs(angle)>8)return 2;
     const uint8_t *pose=rom+(8+lit)*16384+12288+384*abs(angle);
     if(memcmp(pose,car,384)){
       if(errors<20)for(int j=0;j<384;j++)if(car[j]!=pose[j]){fprintf(stderr,"pose %d mismatch at frame %d, byte %d\n",angle,i,j);break;}
       errors++;
     }
     const uint8_t *oam=GB_get_direct_access(g,GB_DIRECT_ACCESS_OAM,NULL,NULL);
     // OAM shows the previous pose while the next one streams into VRAM.
     int step=angle-displayedAngle;
     if(abs(step)>1||(step*lastStep<0&&checks-lastTurn<4))errors++;
     if(step){lastStep=step;lastTurn=checks;}
     for(int j=0;j<12;j++){
       int mirror=displayedAngle<0;
       int dx=(j%6)*(mirror?-8:8);
       if(oam[4*j+1]!=oam[1]+dx||oam[4*j+3]!=(mirror?0x20:0))errors++;
     }
     // The lamps and car use the same displayed pose, including the
     // first and last lit frame at the portals.
     int carLeft=oam[1]-(displayedAngle<0?40:0);
     int aim=(9*abs(displayedAngle)+2)/4;
     if(displayedAngle<0)aim=-aim;
     for(int j=0;j<4;j++){
       const uint8_t *lamp=oam+112+4*j;
       if(!displayedLights){
         if(lamp[0])errors++;
         continue;
       }
       int expected=carLeft+16+(j<2?-7:7)+aim+8*(j&1);
       int slope=abs(displayedAngle)<2?0:abs(displayedAngle)<6?4:8;
       int tile=50+slope+2*((j&1)^(displayedAngle<0));
       if(lamp[0]!=88||lamp[1]!=expected||lamp[2]!=(tile==60?62:tile)||
          lamp[3]!=(displayedAngle<0?0xb0:0x90))errors++;
       if(tile!=60&&memcmp(vram+16*tile,scene+16*tile,32))errors++;
     }
     if(displayedLights)beams|=1<<(displayedAngle+8);
     displayedLights=lit;
     poses|=1<<(displayedAngle+8);
     displayedAngle=angle;
     int scan[136]={0};
     for(int k=0;k<160;k+=4){
       for(int y=oam[k];y<oam[k]+16&&y<136;y++)if(y>=16&&++scan[y]>10)errors++;
     }
     if(vram[0x1a13]!=displayedRank){
       if(errors<5)fprintf(stderr,"Rank mismatch at %d: %d expected %d\n",i,vram[0x1a13],displayedRank);
       errors++;
     }
     places|=1<<(rank-66);
     int drawn=0;
     for(int j=0;j<3;j++)if(oam[72+8*j])drawn|=1<<j;
     if(oam[48]){
       int zoom=displayedZoom;
       if(zoom>=96||shownBank<5||shownBank>9||memcmp(vram+0x7c0,rom+shownBank*16384+128*zoom+64,64)){
         if(errors<4)fprintf(stderr,"Bad zoom %d at frame %d\n",zoom,i);
         errors++;
       }else{
         views|=1<<(shownBank-5);
         int carBit=1<<(zoom>>5);
         if(drawn&carBit)errors++;
         drawn|=carBit;
         if((zoom&15)==15)seen|=carBit;
         sizes|=1<<(zoom&15);
       }
       if(displayedGap>=0&&displayedGap<8){
         if((zoom&15)!=15||oam[64]+16!=oam[48]||oam[61]-oam[49]!=24)errors++;
         closeups++;
       }
       if(displayedGap<0&&displayedGap>=-52)passes++;
     }
     if(!r[27]&&drawn!=displayedField)errors++;
     if(drawn==7)field++;
     checks++;
     if(r[22])drifts++;
     if(r[23])turbo++;
   }
   // The newly assembled sprites go live at the next VBlank.
   if(!r[36]){
     displayedField=visible;
     displayedRank=rank;
     displayedGap=gap;
     displayedZoom=r[56];
     shownBank=r[71];
   }
   if((mode==1||mode==3)&&i>160&&!r[26]&&!r[27]){
     unsigned active=GB_safe_read_memory(g,0xff26);
     if(!(active&4)||!(GB_safe_read_memory(g,0xff1c)&0x60))errors++;
     if(r[50]!=(mode==3))errors++;
     const uint8_t *io=GB_get_direct_access(g,GB_DIRECT_ACCESS_IO,NULL,NULL);
     int wave=r[54];
     if(wave>112||wave%16||memcmp(io+0x30,rom+exhaust+wave,16))errors++;
     waves|=1<<(wave/16);
     if(r[53]==5)shifts++;
     if(!r[22]&&r[55])releases++;
     if((r[22]||r[55])&&(wave<64||wave>96))errors++;
     if(r[22]){
       if(!(active&2)||!r[49])errors++;
       tireFrames++;
     }else if(r[49])errors++;
     engineFrames++;
   }
   if(i>150&&r[47]>=2&&r[47]<=8)musicBanks|=1<<(r[47]-2);
   if(i>150 && r[33])hits++;
   if(i>150 && r[27])finish=1;
   if(mode==2){
     if(i==380)pausedAt=pos;
     if(i==420&&(!r[34]||pos!=pausedAt))errors++;
     if(i==470&&(r[34]||pos==pausedAt))errors++;
     if(i==839&&(!hits||r[16]))errors++;
     if(i==1000&&(!r[26]||r[12]||pos))errors++;
   }
   fwrite(r,1,72,log);
   for(int j=0;j<160*144;j++)row[j]=pixels[j];
   // The top scanline above the tachometer stays clear of scenery.
   if(i>150&&(mode==1||mode==3)){
     for(int x=0;x<112;x++)if(row[120*160+x]){
       if(errors<5)fprintf(stderr,"Late dashboard at frame %d\n",i);
       errors++;
       break;
     }
   }
   fwrite(row,1,sizeof row,out);
 }
 if(mode==3&&n>=1450&&(!passes||!closeups||__builtin_popcount(sizes)<10))errors++;
 if(mode==1&&n>=6900&&(!field||seen!=7||places!=15))errors++;
 if(mode==1&&n>=6900&&(views!=31||!beams))errors++;
 if(mode==4&&n>=2020&&beams!=0x1ffff)errors++;
 fprintf(stderr,"Lights %x poses %x\n",beams,views);
 fprintf(stderr,"Field %d frames, rivals %x, places %x\n",field,seen,places);
 if(mode==1&&n>=6900&&poses!=0x1ffff)errors++;
 fprintf(stderr,"%d player angles\n",__builtin_popcount(poses));
 if(sizes)fprintf(stderr,"Rival zoom mask %04x, %d alongside, %d passing frames\n",sizes,closeups,passes);
 if(mode==3&&n>=1450&&(!tireFrames||!engineFrames||shifts<3||!releases||waves!=254))errors++;
 if(engineFrames)fprintf(stderr,"Waves %02x, %d shifts, %d grip recovery refreshes\n",waves,shifts,releases);
 if(mode==1&&n>=6900&&(!finish||!drifts||!turbo||checks!=3374||musicBanks!=127))errors++;
 if(engineFrames)fprintf(stderr,"%d motor refreshes, %d tire refreshes\n",engineFrames,tireFrames);
 fprintf(stderr,"%d frame checks, %d errors, %d drift frames, %d boost frames\n",checks,errors,drifts,turbo);
 fclose(city);
 fclose(out);fclose(audio);fclose(log);
 fprintf(stderr,"%d raster errors\n",screenErrors);
 return errors>0||screenErrors>0;
}
