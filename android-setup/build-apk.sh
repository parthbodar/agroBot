#!/usr/bin/env bash
set -euo pipefail

echo "==> Installing project and Capacitor Android dependencies..."
npm install --legacy-peer-deps
npm install --legacy-peer-deps @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7 @capacitor/geolocation@7 @capacitor/camera@7

echo "==> Building production web bundle..."
npm run build

if [ ! -d "android" ]; then
  echo "==> Initializing Capacitor Android project..."
  npx cap add android
fi

echo "==> Configuring Android GPS & Camera permissions..."
node -e '
  const fs = require("fs");
  const p = "android/app/src/main/AndroidManifest.xml";
  let xml = fs.readFileSync(p, "utf8");
  const perms = [
    "android.permission.INTERNET",
    "android.permission.ACCESS_NETWORK_STATE",
    "android.permission.ACCESS_COARSE_LOCATION",
    "android.permission.ACCESS_FINE_LOCATION",
    "android.permission.CAMERA",
    "android.permission.READ_MEDIA_IMAGES",
    "android.permission.RECORD_AUDIO"
  ];
  let inject = "";
  for (const perm of perms) {
    if (!xml.includes(perm)) {
      inject += `    <uses-permission android:name="${perm}" />\n`;
    }
  }
  if (!xml.includes("android.permission.READ_EXTERNAL_STORAGE")) {
    inject += `    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />\n`;
  }
  if (!xml.includes("android.hardware.location.gps")) {
    inject += `    <uses-feature android:name="android.hardware.location.gps" android:required="false" />\n`;
  }
  if (!xml.includes("android.hardware.camera")) {
    inject += `    <uses-feature android:name="android.hardware.camera" android:required="false" />\n`;
  }
  if (!xml.includes("android.media.action.IMAGE_CAPTURE")) {
    inject += `    <queries>\n        <intent>\n            <action android:name="android.media.action.IMAGE_CAPTURE" />\n        </intent>\n    </queries>\n`;
  }
  if (inject) {
    xml = xml.replace("</manifest>", `${inject}</manifest>`);
    fs.writeFileSync(p, xml, "utf8");
  }
'

echo "==> Syncing web assets to Android project..."
npx cap sync android

echo "==> Building debug APK with Gradle..."
cd android
./gradlew assembleDebug

echo ""
echo "APK built successfully:"
echo "  android/app/build/outputs/apk/debug/app-debug.apk"
