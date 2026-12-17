#include "libretro.h"
#include <stdio.h>
#include <stdlib.h>
#include <assert.h>
#include <string.h>
static int frame,buttons,checked;
static FILE *out;
static bool env(unsigned cmd, void *data){return cmd==RETRO_ENVIRONMENT_SET_PIXEL_FORMAT;}
static void video(const void *data,unsigned w,unsigned h,size_t pitch){
  if(!frame)fprintf(stderr,"Display %ux%u\n",w,h);
  if(data && w==160 && (h==228 || h==274)){
    const int top=h==228?40:60,lines=6;
    const unsigned char *pic=data;
    const unsigned char *hud=pic+(top+18*lines+1)*pitch;
    // A solid, colored separator identifies the gameplay screen.
    if(memcmp(pic,hud,4) && !memcmp(hud,hud+4,4*(w-1))){
      assert(!memcmp(pic,pic+(top-1)*pitch,w*4));
      for(int y=0;y<18;y++){
        const unsigned char *row=pic+(top+y*lines)*pitch;
        assert(!memcmp(row+pitch,row+4*pitch,w*4));
        assert(!memcmp(row+2*pitch,row+5*pitch,w*4));
      }
      checked++;
    }
  }
  if(data && frame%60==25)for(unsigned y=0;y<h;y++)fwrite((char*)data+y*pitch,4,w,out);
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
 if(argc!=4)return 1;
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
 retro_unload_game();retro_deinit();return won?0:3;
}
