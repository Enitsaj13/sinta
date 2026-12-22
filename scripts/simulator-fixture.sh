#!/bin/bash
# Seed only a fresh simulator app. A saved session or allowance must never be overwritten.
set -eu
device="${1:-booted}"
bundle="${SINTA_BUNDLE_ID:-com.antinho.sinta}"
data="$(xcrun simctl get_app_container "$device" "$bundle" data)"
root="$data/Library/Application Support"
if [[ -e "$root/Sinta-v1" ]]; then
  echo "A Sinta data directory already exists. Use a fresh simulator." >&2
  exit 1
fi
scratch="$(mktemp -d)"
trap 'rm -f "$scratch/seed"; rmdir "$scratch"' EXIT
xcrun --sdk iphonesimulator swiftc -D SINTA_FIXTURES -target arm64-apple-ios17.0-simulator \
  -sdk "$(xcrun --sdk iphonesimulator --show-sdk-path)" \
  modules/sinta-imaging/ios/{FilmLooks,Draft,Renderer,Exports}.swift scripts/MakeFixture.swift -o "$scratch/seed"
xcrun simctl spawn "$device" "$scratch/seed" "$root" "$PWD/modules/sinta-imaging/ios/Looks" "${SINTA_LOW_LIGHT_SHOTS:-none}" "${2:-}"
