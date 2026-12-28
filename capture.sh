#!/bin/sh
set -eu
if [ "${1:-}" = stella ]; then
  ffmpeg -v error -y -f rawvideo -pix_fmt bgra -s 160x228 -framerate 60 -ss 3 -i out/full-NTSC.bgra -t 15 \
    -vf "crop=160:126:0:37,scale=960:560:flags=neighbor,setsar=1,format=yuv420p" \
    -c:v libx264 -preset veryfast -crf 11 -movflags +faststart Texture.mp4
  ffmpeg -v error -y -f rawvideo -pix_fmt bgra -s 160x228 -i out/full-NTSC.bgra \
    -vf "select='eq(n,245)+eq(n,273)+eq(n,301)',crop=160:126:0:37,scale=384:224:flags=neighbor,tile=3x1:padding=5:color=0x202124" \
    -frames:v 1 Texture.png
  ffmpeg -v error -y -f rawvideo -pix_fmt bgra -s 160x228 -i out/full-NTSC.bgra \
    -vf "select=eq(n\,90),crop=160:126:0:37,scale=960:560:flags=neighbor,setsar=1" -frames:v 1 Raw.png
  exit 0
fi
ffmpeg -v error -y -f rawvideo -pix_fmt rgba -s 160x126 -framerate 60 -i out/NTSC.rgba \
  -f f32le -ar 31440 -ac 1 -i out/NTSC.pcm \
  -vf "scale=960:560:flags=neighbor,setsar=1,format=yuv420p" \
  -af "atrim=start_sample=358,asetpts=PTS-STARTPTS,highpass=f=32,aresample=48000" \
  -c:a aac -b:a 128k -c:v libx264 -preset veryfast -crf 13 -movflags +faststart -shortest VaultZero.mp4
ffmpeg -v error -y -f rawvideo -pix_fmt rgba -s 160x126 -framerate 60 -i out/NTSC.rgba -filter_complex \
  "select='between(n,95,240)+between(n,604,711)+between(n,730,837)+between(n,996,1076)+between(n,1307,1405)+between(n,3870,4000)+between(n,4560,4695)+between(n,6804,6994)',setpts=N/60/TB,fps=20,scale=480:280:flags=neighbor,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none" \
  -loop 0 VaultZero.gif
ffmpeg -v error -y -f f32le -ar 31440 -ac 1 -i out/score.pcm \
  -af "atrim=end_sample=1006080,highpass=f=32,aresample=44100" -b:a 160k -metadata title="Red Shift" -metadata album="Vault Zero" RedShift.mp3
ffmpeg -v error -y -f rawvideo -s 160x126 -pix_fmt rgba -i out/NTSC.rgba \
  -vf "select='eq(n,76)+eq(n,812)+eq(n,1049)+eq(n,1359)',scale=480:280:flags=neighbor,tile=2x2:padding=5:color=0x29282e" -frames:v 1 Route.png
ffmpeg -v error -y -f rawvideo -s 160x126 -pix_fmt rgba -framerate 60 -i out/NTSC-turn.rgba \
  -f f32le -ar 31440 -ac 1 -i out/NTSC-turn.pcm \
  -vf "scale=960:560:flags=neighbor,setsar=1,format=yuv420p" \
  -af "atrim=start_sample=358,asetpts=PTS-STARTPTS,highpass=f=32,aresample=48000" \
  -c:a aac -b:a 128k -c:v libx264 -preset veryfast -crf 13 -movflags +faststart -shortest Turn.mp4

ffmpeg -v error -y -f rawvideo -s 160x126 -pix_fmt rgba -framerate 60 -i out/NTSC.rgba -filter_complex \
  "trim=start_frame=102:end_frame=215,setpts=2*(PTS-STARTPTS),fps=30,scale=480:280:flags=neighbor,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none" -loop 0 Incoming.gif
ffmpeg -v error -y -f rawvideo -s 160x126 -pix_fmt rgba -framerate 60 -i out/NTSC.rgba -filter_complex \
  "trim=start_frame=202:end_frame=302,setpts=PTS-STARTPTS,fps=30,scale=480:280:flags=neighbor,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none" -loop 0 Recoil.gif
ffmpeg -v error -y -f rawvideo -s 160x126 -pix_fmt rgba -i out/NTSC-turn.rgba \
  -vf "select='eq(n,4)+eq(n,64)+eq(n,104)',scale=400:233:flags=neighbor,tile=3x1:padding=5:color=0x29282e" -frames:v 1 Turn.png
