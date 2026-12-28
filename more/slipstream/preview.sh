#!/bin/sh
set -eu
palette="format=rgb24,lutrgb=r='if(lt(val,43),17,if(lt(val,128),76,if(lt(val,212),161,235)))':g='if(lt(val,43),37,if(lt(val,128),107,if(lt(val,212),183,241)))':b='if(lt(val,43),44,if(lt(val,128),91,if(lt(val,212),129,193)))'"
video() {
  ffmpeg -loglevel error -y -f rawvideo -pixel_format gray -s 160x144 -framerate 4194304/70224 -i build/frames.raw "$@"
}
video -f s16le -ar 48000 -ac 2 -i build/sound.raw \
  -vf "trim=start_frame=12:end_frame=6150,framestep=2,setpts=PTS-STARTPTS,$palette,scale=640:576:flags=neighbor,format=yuv420p" \
  -af "atrim=start=0.20,asetpts=PTS-STARTPTS,afade=t=out:st=102.27:d=0.44" \
  -c:v libx264 -preset veryfast -crf 18 -c:a aac -b:a 192k -shortest -movflags +faststart Slipstream.mp4
# The same deterministic drive with the Up toggle enabled.
video -f s16le -ar 48000 -ac 2 -i build/engine.raw \
  -vf "trim=start_frame=120:end_frame=1410,framestep=2,setpts=PTS-STARTPTS,$palette,scale=640:576:flags=neighbor,format=yuv420p" \
  -af "atrim=start=2.009,asetpts=PTS-STARTPTS,afade=t=out:st=21.2:d=0.36" \
  -c:v libx264 -preset veryfast -crf 18 -c:a aac -b:a 192k -shortest -movflags +faststart Engine.mp4
video -vf "select='(between(n,774,954)+between(n,1050,1194)+between(n,1910,2090)+between(n,2590,2764))*not(mod(n,2))',setpts=N/(30*TB),fps=30,$palette,scale=480:432:flags=neighbor,split[v][p];[p]palettegen=reserve_transparent=0[pal];[v][pal]paletteuse=dither=none" -loop 0 Slipstream.gif
