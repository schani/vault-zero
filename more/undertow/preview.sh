#!/bin/sh
set -eu
palette="format=rgb24,lutrgb=r='if(lt(val,43),17,if(lt(val,128),76,if(lt(val,212),161,235)))':g='if(lt(val,43),37,if(lt(val,128),107,if(lt(val,212),183,241)))':b='if(lt(val,43),44,if(lt(val,128),91,if(lt(val,212),129,193)))'"
video() {
  ffmpeg -loglevel error -y -f rawvideo -pixel_format gray -s 144x160 -framerate 4194304/70224 -i build/frames.raw "$@"
}
video -f s16le -ar 48000 -ac 2 -i build/sound.raw \
  -vf "trim=start_frame=6:end_frame=5382,setpts=PTS-STARTPTS,$palette,scale=720:800:flags=neighbor,format=yuv420p" \
  -af "atrim=start=0.10,asetpts=PTS-STARTPTS,afade=t=out:st=89.55:d=0.44" \
  -c:v libx264 -preset veryfast -crf 15 -c:a aac -b:a 192k -shortest -movflags +faststart Undertow.mp4
video -vf "select='(between(n,36,126)+between(n,455,550)+between(n,1050,1145)+between(n,1590,1685)+between(n,2320,2415)+between(n,3230,3325)+between(n,4280,4375))*not(mod(n,4))',setpts=N/(15*TB),fps=15,$palette,scale=432:480:flags=neighbor,split[v][p];[p]palettegen=reserve_transparent=0[pal];[v][pal]paletteuse=dither=none" -loop 0 Undertow.gif
