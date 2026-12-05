#!/bin/sh
# Generates a clear (no DRM) test-pattern HLS stream: 720p, 360p and audio, 40 x 6s fMP4 segments.
set -e
cd "$(dirname "$0")"
mkdir -p public/media
DURATION=240

video() { # name width height profile level bitrate
  ffmpeg -v error -y -f lavfi -i "testsrc2=size=$2x$3:rate=30:duration=$DURATION" \
    -c:v libx264 -profile:v "$4" -level "$5" -b:v "$6" -pix_fmt yuv420p \
    -g 180 -keyint_min 180 -sc_threshold 0 \
    -f hls -hls_time 6 -hls_playlist_type vod -hls_segment_type fmp4 \
    -hls_fmp4_init_filename "init_$1.mp4" -hls_segment_filename "public/media/seg_$1_%05d.m4s" "public/media/vod_$1.m3u8"
}

video 720p 1280 720 main 3.1 2400k
video 360p 640 360 main 3.0 550k
ffmpeg -v error -y -f lavfi -i "sine=frequency=440:sample_rate=48000:duration=$DURATION" \
  -c:a aac -b:a 128k -ac 2 \
  -f hls -hls_time 6 -hls_playlist_type vod -hls_segment_type fmp4 \
  -hls_fmp4_init_filename "init_audio.mp4" -hls_segment_filename "public/media/seg_audio_%05d.m4s" "public/media/vod_audio.m3u8"

echo "media generated in $(pwd)/public/media"
