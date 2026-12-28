#include "libretro.h"
#include <stdio.h>
#include <stdlib.h>
#include <assert.h>
#include <string.h>
static int frame,buttons,checked,all;
static FILE *out;
static bool env(unsigned cmd, void *data){return cmd==RETRO_ENVIRONMENT_SET_PIXEL_FORMAT;}
static void video(const void *data,unsigned w,unsigned h,size_t pitch){
  if(!frame)fprintf(stderr,"Display %ux%u\n",w,h);
  if(data && w==160 && (h==228 || h==274)){
    const int top=h==228?50:66;
    const unsigned char *pic=data;
    const unsigned char *hud=pic+(top+92)*pitch;
    // The rail spans the entire picture below the viewport.
    if(memcmp(pic,hud,4) && !memcmp(hud,hud+4,4*(w-1))){
      const unsigned char *sky=pic+(top-1)*pitch;
      assert(!memcmp(sky,sky+4,4*(w-1)));
      int line=top;
      for(int y=0;y<20;y++){
        int band=y<10?y:19-y;
        if((band>=1 && band<=4) || band==6){line+=4;continue;}
        // Only the eight-pixel missile can change during the two-line band.
        const unsigned char *a=pic+line*pitch;
        line+=5;
        unsigned changed=0;
        for(unsigned x=0;x<w;x++)
          if(memcmp(a+4*x,a+pitch+4*x,4))changed++;
        assert(!changed || (y>=7 && y<=12 && changed<=8));
      }
      checked++;
    }
  }
  if(data && (all || frame%60==25))for(unsigned y=0;y<h;y++)fwrite((char*)data+y*pitch,4,w,out);
  frame++;
}
static void sample(int16_t a,int16_t b){}
static size_t batch(const int16_t *a,size_t n){return n;}
static void poll(void){}
static int16_t input(unsigned port,unsigned device,unsigned idx,unsigned id){
 if(port||device!=RETRO_DEVICE_JOYPAD)return 0;
 switch(id){
   case RETRO_DEVICE_ID_JOYPAD_UP: return !!(buttons&1);
   case RETRO_DEVICE_ID_JOYPAD_DOWN: return !!(buttons&2);
   case RETRO_DEVICE_ID_JOYPAD_LEFT: return !!(buttons&4);
   case RETRO_DEVICE_ID_JOYPAD_RIGHT: return !!(buttons&8);
   case RETRO_DEVICE_ID_JOYPAD_B: return !!(buttons&16);
   default: return 0;
 }
}
int main(int argc,char**argv){
 all=argc==5 && !strcmp(argv[4],"all");
 if(argc!=4 && !all)return 1;
 FILE *f=fopen(argv[1],"rb"),*tape=fopen(argv[2],"rb");
 out=fopen(argv[3],"wb");
 if(!f||!out||!tape)return 1;
 static unsigned char data[65536];
 if(fread(data,1,sizeof(data),f)!=sizeof(data))return 1;
 fclose(f);
 struct retro_game_info info={argv[1],data,sizeof(data),NULL};
 retro_set_environment(env);retro_set_video_refresh(video);retro_set_input_poll(poll);retro_set_input_state(input);
 retro_set_audio_sample_batch(batch);retro_set_audio_sample(sample);retro_init();
 if(!retro_load_game(&info))return 2;
 while((buttons=fgetc(tape))!=EOF)retro_run();
 unsigned char *ram=retro_get_memory_data(RETRO_MEMORY_SYSTEM_RAM);
 if(ram)fprintf(stderr,"Frames %d level index %d, mode %d, shield %d\n",frame,ram[98],ram[106],ram[105]);
 fprintf(stderr,"Checked %d gameplay frames\n",checked);
 int won=ram && ram[106]==3 && ram[98]==4;
 fclose(out);fclose(tape);
 retro_unload_game();retro_deinit();return won && checked>frame-200?0:3;
}
