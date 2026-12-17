#!/usr/bin/env bash
set -euo pipefail

echo "==> Installing project and Capacitor Android dependencies..."
npm install --legacy-peer-deps
npm install --legacy-peer-deps @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7 @capacitor/geolocation@7 @capacitor/camera@7 @capacitor-community/admob@7

echo "==> Building production web bundle..."
npm run build

if [ ! -d "android" ]; then
  echo "==> Initializing Capacitor Android project..."
  npx cap add android
fi

echo "==> Configuring Android GPS, Camera & AdMob settings..."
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
    "android.permission.RECORD_AUDIO",
    "com.google.android.gms.permission.AD_ID"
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
  }
  if (!xml.includes("com.google.android.gms.ads.APPLICATION_ID")) {
    xml = xml.replace(
      "</application>",
      `        <meta-data\n            android:name="com.google.android.gms.ads.APPLICATION_ID"\n            android:value="@string/admob_app_id" />\n    </application>`
    );
  }
  fs.writeFileSync(p, xml, "utf8");

  const sp = "android/app/src/main/res/values/strings.xml";
  let stringsXml = fs.readFileSync(sp, "utf8");
  const rawAppId = (process.env.VITE_ADMOB_ANDROID_APP_ID || "").trim();
  const safeAppId = /^ca-app-pub-\d{10,}~\d{10,}$/.test(rawAppId)
    ? rawAppId
    : "ca-app-pub-2941311272497431~7608110709";
  if (!stringsXml.includes("admob_app_id")) {
    stringsXml = stringsXml.replace(
      "</resources>",
      `    <string name="admob_app_id">${safeAppId}</string>\n</resources>`
    );
  }
  fs.writeFileSync(sp, stringsXml, "utf8");
'

echo "==> Syncing web assets to Android project..."
npx cap sync android

echo "==> Building debug APK with Gradle..."
cd android
./gradlew assembleDebug

echo ""
echo "APK built successfully:"
echo "  android/app/build/outputs/apk/debug/app-debug.apk"
