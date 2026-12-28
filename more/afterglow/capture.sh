#!/bin/sh
set -eu
encode(){
  ffmpeg -v error -y -f rawvideo -pix_fmt rgba -s "$input" -framerate "$fps" -i "out/$region.rgba" \
    -f f32le -ar "$rate" -ac 1 -i "out/$region.pcm" \
    -vf "crop=160:$scan:0:$first,$1,setsar=1,format=yuv420p" \
    -af "atrim=start_sample=$delay,asetpts=PTS-STARTPTS,highpass=f=28,aresample=48000" \
    -c:a aac -b:a 128k -c:v libx264 -preset veryfast -crf 13 -movflags +faststart -shortest "$2"
}
blend(){
  encode "format=gbrp,lutrgb=r='gammaval(2.2)':g='gammaval(2.2)':b='gammaval(2.2)',scale=160:$rows:flags=area,lutrgb=r='gammaval(0.4545)':g='gammaval(0.4545)':b='gammaval(0.4545)',scale=960:$out:flags=neighbor" "$1"
}
region=pal fps=50 rate=31200 delay=1872 input=160x248 scan=168 first=26 rows=28 out=540
blend Afterglow.mp4
encode "scale=960:504:flags=neighbor" Scanlines.mp4
region=ntsc fps=60 rate=31440 delay=1572 input=160x212 scan=125 first=29 rows=25 out=450
blend Afterglow-NTSC.mp4
ffmpeg -v error -y -i Afterglow.mp4 -filter_complex "fps=25,scale=480:270:flags=area,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none" -loop 0 Afterglow.gif
