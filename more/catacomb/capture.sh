#!/bin/sh
set -eu
encode() {
  ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgba -s 160x212 -framerate 60 -i build/v.rgba \
    -f f32le -ar 31440 -ac 1 -i build/a.pcm -vf "crop=160:192:0:0,$1,setsar=1,format=yuv420p" \
    -af 'atrim=start_sample=1572,asetpts=PTS-STARTPTS,highpass=f=30,aresample=48000' \
    -c:a aac -b:a 128k -c:v libx264 -preset veryfast -crf 14 -movflags +faststart -shortest "$2"
}
encode "format=gbrp,lutrgb=r='gammaval(2.2)':g='gammaval(2.2)':b='gammaval(2.2)',scale=160:64:flags=area,lutrgb=r='gammaval(0.4545)':g='gammaval(0.4545)':b='gammaval(0.4545)',scale=960:720:flags=neighbor" Catacomb.mp4
encode 'scale=960:768:flags=neighbor' Scanlines.mp4
ffmpeg -loglevel error -y -i Catacomb.mp4 -filter_complex "fps=20,scale=480:360:flags=neighbor,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none" -loop 0 Catacomb.gif
if [ -f build/rigid.rgba ] && [ -f build/trail.rgba ]; then
  ffmpeg -v error -y -f rawvideo -pix_fmt rgba -s 160x212 -framerate 60 -i build/rigid.rgba -f rawvideo -pix_fmt rgba -s 160x212 -framerate 60 -i build/trail.rgba -filter_complex "[0:v][1:v]hstack,crop=320:192:0:0,trim=end_frame=384,fps=20,format=gbrp,lutrgb=r='gammaval(2.2)':g='gammaval(2.2)':b='gammaval(2.2)',scale=320:64:flags=area,lutrgb=r='gammaval(0.4545)':g='gammaval(0.4545)':b='gammaval(0.4545)',scale=640:240:flags=neighbor,setsar=1,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none" -loop 0 Twist.gif
fi
ffmpeg -v error -y -i Catacomb.mp4 -filter_complex "trim=end_frame=384,fps=20,scale=480:360:flags=area,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none" -loop 0 Pitch.gif
