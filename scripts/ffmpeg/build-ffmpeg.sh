#!/usr/bin/env bash
# Builds the LGPL FFmpeg that PhCapture ships (13-OPEN-SOURCE-LICENSING.md §2).
#
#   scripts/ffmpeg/build-ffmpeg.sh <target> <source-dir> <output-dir>
#
# target:      win32-x64 (cross-compiled on Ubuntu with mingw-w64),
#              darwin-arm64 or darwin-x64 (built on macOS)
# source-dir:  an FFmpeg source checkout at the pinned release tag
# output-dir:  receives ffmpeg(.exe), LICENSE-FFmpeg.md and BUILD-INFO.txt
#
# Only what PhCapture needs is enabled: read the recorder's WebM (VP8/VP9 +
# Opus), write MP4 (H.264 + AAC), and the export presets: animated GIF and
# audio-only M4A. H.264 uses the platform encoder. There is no
# --enable-gpl and no --enable-nonfree, so the result is LGPL 2.1 or later.
set -euo pipefail

target="$1"
src="$(cd "$2" && pwd)"
out="$3"
mkdir -p "$out"
out="$(cd "$out" && pwd)"
build="$(mktemp -d)"

common=(
  --disable-everything --disable-autodetect --disable-network
  --disable-doc --disable-debug --disable-ffplay --disable-ffprobe
  --enable-static --disable-shared --enable-pic
  --enable-avcodec --enable-avformat --enable-avfilter --enable-swscale --enable-swresample
  --enable-protocol=file,pipe
  --enable-demuxer=matroska,mov,gif
  --enable-muxer=mp4,mov,null,gif
  --enable-decoder=vp8,vp9,opus,h264,aac,gif
  --enable-parser=vp8,vp9,opus,h264,aac
  --enable-bsf=vp9_superframe_split
  --enable-encoder=aac,gif
  --enable-filter=scale,format,split,palettegen,paletteuse,aformat,aresample,anull,null,fps,setpts,asetpts,trim,atrim,copy,buffer,buffersink,abuffer,abuffersink
)

case "$target" in
  win32-x64)
    platform=(
      --target-os=mingw32 --arch=x86_64 --cross-prefix=x86_64-w64-mingw32-
      --enable-mediafoundation --enable-d3d11va --enable-encoder=h264_mf
      --extra-ldflags=-static --pkg-config-flags=--static
    )
    exe=ffmpeg.exe
    ;;
  darwin-arm64 | darwin-x64)
    arch="${target#darwin-}"
    [ "$arch" = x64 ] && arch=x86_64
    platform=(
      --enable-videotoolbox --enable-audiotoolbox --enable-encoder=h264_videotoolbox
      --arch="$arch" --extra-cflags="-arch $arch -mmacosx-version-min=11.0" --extra-ldflags="-arch $arch -mmacosx-version-min=11.0"
    )
    if [ "$(uname -m)" != "$arch" ]; then
      platform+=(--enable-cross-compile --target-os=darwin)
    fi
    exe=ffmpeg
    ;;
  *)
    echo "Unknown target: $target" >&2
    exit 2
    ;;
esac

cd "$build"
"$src/configure" "${common[@]}" "${platform[@]}"

# Refuse anything that is not an LGPL build.
if grep -qE '^CONFIG_(GPL|NONFREE)=yes' ffbuild/config.mak; then
  echo "Configuration is not LGPL" >&2
  exit 1
fi

make -j"$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)"
cp "$exe" "$out/$exe"
[ "$exe" = ffmpeg ] && strip "$out/$exe" || true

version="$(cd "$src" && git describe --tags --exact-match 2>/dev/null || cat VERSION 2>/dev/null || echo unknown)"
commit="$(cd "$src" && git rev-parse HEAD 2>/dev/null || echo unknown)"
{
  echo "FFmpeg build for PhCapture"
  echo "Target:    $target"
  echo "Version:   $version"
  echo "Commit:    $commit"
  echo "Source:    https://ffmpeg.org/download.html (git: https://git.ffmpeg.org/ffmpeg.git)"
  echo "Licence:   LGPL 2.1 or later (see LICENSE-FFmpeg.md)"
  echo "Built by:  scripts/ffmpeg/build-ffmpeg.sh in the PhCapture repository"
  echo
  echo "Configure:"
  grep -E '^#define FFMPEG_CONFIGURATION' config.h | sed -e 's/^#define FFMPEG_CONFIGURATION //' -e 's/^"//' -e 's/"$//'
} > "$out/BUILD-INFO.txt"
{
  echo "# FFmpeg licence"
  echo
  echo "PhCapture runs FFmpeg as a separate program. This copy of FFmpeg is licensed under the"
  echo "GNU Lesser General Public License version 2.1 or later. Its exact version, source commit and"
  echo "build options are in BUILD-INFO.txt. The corresponding source code is available from"
  echo "https://ffmpeg.org/ at that commit, and the build script is in the PhCapture repository."
  echo
  echo '```'
  cat "$src/COPYING.LGPLv2.1"
  echo '```'
} > "$out/LICENSE-FFmpeg.md"

rm -rf "$build"
echo "Built $out/$exe"
