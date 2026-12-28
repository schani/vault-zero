#include "Core/gb.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
static FILE *audio;
static void sample(GB_gameboy_t*g,GB_sample_t*s){fwrite(s,4,1,audio);}
static uint32_t rgb(GB_gameboy_t*g,uint8_t r,uint8_t green,uint8_t b){return r;}
int main(int argc,char**argv){
 GB_gameboy_t *g=GB_init(GB_alloc(),GB_MODEL_DMG_B);
 uint8_t boot[256]={0x3e,0x91,0xe0,0x40,0x3e,0x01,0xc3,0xfe,0};
 boot[254]=0xe0;boot[255]=0x50;
 GB_load_boot_rom_from_buffer(g,boot,256);
 GB_load_rom(g,"Undertow.gb");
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
 int errors=0,expected=-1;
 int last=-1,reversed=0,seen=0,peak=0;
 int mode=argc>2?atoi(argv[2]):0;
 for(int i=0;i<atoi(argv[1]);i++){
   uint8_t *ram=GB_get_direct_access(g,GB_DIRECT_ACCESS_HRAM,NULL,NULL);
   unsigned keys=0;
   if(mode==1&&i>290){
     int x=ram[0x17],y=ram[0x18];
     if(x>=88)x=175-x;
     if(ram[0x14]<x-2)keys|=GB_KEY_RIGHT_MASK;
     if(ram[0x14]>x+2)keys|=GB_KEY_LEFT_MASK;
     if(ram[0x13]<y-2)keys|=GB_KEY_DOWN_MASK;
     if(ram[0x13]>y+2)keys|=GB_KEY_UP_MASK;
     if(ram[0x17]>88)keys|=GB_KEY_B_MASK;
     if(i%224>190)keys|=GB_KEY_A_MASK;
   }
   if(mode==2&&i>=100&&i<105)keys=GB_KEY_START_MASK;
   if(mode==3&&((i<35&&i>12)||(i>=4180&&i<4300)))keys=GB_KEY_SELECT_MASK;
   GB_set_key_mask(g,keys);
   GB_run_frame(g);
   if(i>5 && ram[13]==0 && expected>=0 && expected<2688){
     uint8_t *v=GB_get_direct_access(g,GB_DIRECT_ACCESS_VRAM,NULL,NULL);
     uint8_t *r=GB_get_direct_access(g,GB_DIRECT_ACCESS_ROM,NULL,NULL);
     const uint8_t *data=r+16384+2048*expected;
     const uint8_t *tiles=v+((ram[14]&16)?0:4096);
     const uint8_t *map=v+((ram[14]&8)?7168:6144);
     for(int k=0;k<2;k++){
       if(memcmp(tiles+768*k,data+k*984,768)) errors++;
       for(int j=0;j<9;j++)if(memcmp(map+32*(9*k+j),data+k*984+768+24*j,24)) errors++;
     }
   }
   if(i>=3 && ram[13]==0)expected=8*(ram[10]+256*ram[11]-1)+(ram[12]-64)/8;
   if(i>=5){
     const int tick=16*(ram[10]+256*ram[11]-1)+(ram[12]-64)/4+ram[13];
     if(last>=0){
       const int delta=(tick-last+5376)%5376;
       if(delta==5373 && mode==3)reversed++;
       else if(delta!=1)errors++;
     }
     if(ram[18])seen++;
     if(ram[27]>peak)peak=ram[27];
     last=tick;
   }
   fwrite(ram,1,32,log);
   for(int y=0;y<160;y++)for(int x=0;x<144;x++)row[y*144+x]=pixels[(143-x)*160+y];
   fwrite(row,1,sizeof row,out);
 }
 if(atoi(argv[1])>=5400){
   if(mode==3&&reversed!=71)errors++;
   if(mode==2&&seen<5200)errors++;
   if(mode==1&&peak!=0x90)errors++;
 }
 fprintf(stderr,"Mode %d, reverse steps %d, high score %02x, errors %d\n",mode,reversed,peak,errors);
 fclose(out);fclose(audio);fclose(log);return errors!=0;
}
