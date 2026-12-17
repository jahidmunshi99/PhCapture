#!/usr/bin/env bash
# Fetches the official FFmpeg source at a release tag.
#   scripts/ffmpeg/fetch-source.sh <repo-url> <tag> <expected-commit-or-empty> <dir>
# Prints the commit so it can be pinned, and fails if a pinned commit differs.
set -euo pipefail
repo="$1"; tag="$2"; expected="$3"; dir="$4"
echo "Release tags available (newest last):"
git ls-remote --tags --refs "$repo" 'n[0-9]*' | sed 's#.*refs/tags/##' | grep -E '^n[0-9]+\.[0-9]+(\.[0-9]+)?$' | sort -V | tail -8
git clone --depth 1 --branch "$tag" "$repo" "$dir"
commit="$(git -C "$dir" rev-parse HEAD)"
echo "FFmpeg $tag is commit $commit"
if [ -n "$expected" ] && [ "$commit" != "$expected" ]; then
  echo "Commit does not match the pinned $expected" >&2
  exit 1
fi
