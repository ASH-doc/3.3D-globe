#!/usr/bin/env bash
set -euo pipefail

# Reproducible build script for Terra-3D-Globe.apk using Android SDK Build-Tools 35 + JDK 21.
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
SDK="${ANDROID_HOME:-$HOME/.local/android-sdk}"
JDK="${JAVA_HOME:-$HOME/.local/jdks/jdk-21.0.13.1+2/Contents/Home}"
BT="$SDK/build-tools/35.0.0"
ANDROID_JAR="$SDK/platforms/android-35/android.jar"

BUILD_DIR="$(mktemp -d /tmp/terra3d_apk_build.XXXXXX)"
trap 'rm -rf "$BUILD_DIR"' EXIT

mkdir -p "$BUILD_DIR/assets" "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex"
cp -R "$REPO_DIR/gravity" "$BUILD_DIR/assets/gravity"

"$BT/aapt2" compile --dir "$SCRIPT_DIR/res" -o "$BUILD_DIR/res.zip"
"$BT/aapt2" link \
  -o "$BUILD_DIR/unaligned.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$SCRIPT_DIR/AndroidManifest.xml" \
  -A "$BUILD_DIR/assets" \
  --java "$BUILD_DIR/gen" \
  --min-sdk-version 24 \
  --target-sdk-version 35 \
  --version-code 7 \
  --version-name 2.0.0 \
  "$BUILD_DIR/res.zip"

"$JDK/bin/javac" -source 11 -target 11 -classpath "$ANDROID_JAR" -d "$BUILD_DIR/classes" \
  "$SCRIPT_DIR/src/com/ashdoc/terra3d/MainActivity.java" \
  "$BUILD_DIR/gen/com/ashdoc/terra3d/R.java"

JAVA_HOME="$JDK" "$BT/d8" --release --min-api 24 --lib "$ANDROID_JAR" \
  --output "$BUILD_DIR/dex" $(find "$BUILD_DIR/classes" -name '*.class')

(cd "$BUILD_DIR/dex" && zip -q "$BUILD_DIR/unaligned.apk" classes.dex)
"$BT/zipalign" -p -f 4 "$BUILD_DIR/unaligned.apk" "$BUILD_DIR/aligned.apk"

KEYSTORE="${KEYSTORE_PATH:-$BUILD_DIR/signing.jks}"
if [[ ! -f "$KEYSTORE" ]]; then
  "$JDK/bin/keytool" -genkeypair -keystore "$KEYSTORE" -alias terra3d \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass terra3d123 -keypass terra3d123 \
    -dname "CN=ASH-doc, OU=THE 50 Apps, O=ASH-doc, C=US"
fi

JAVA_HOME="$JDK" "$BT/apksigner" sign \
  --ks "$KEYSTORE" --ks-pass pass:terra3d123 --key-pass pass:terra3d123 \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out "$REPO_DIR/Terra-3D-Globe.apk" \
  "$BUILD_DIR/aligned.apk"

JAVA_HOME="$JDK" "$BT/apksigner" verify --verbose "$REPO_DIR/Terra-3D-Globe.apk"
rm -f "$REPO_DIR/Terra-3D-Globe.apk.idsig"
echo "Built: $REPO_DIR/Terra-3D-Globe.apk"
