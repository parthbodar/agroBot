#!/usr/bin/env bash
set -euo pipefail

echo "==> Installing project and Capacitor Android dependencies..."
npm install --legacy-peer-deps
npm install --legacy-peer-deps @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7

echo "==> Building production web bundle..."
npm run build

if [ ! -d "android" ]; then
  echo "==> Initializing Capacitor Android project..."
  npx cap add android
fi

echo "==> Syncing web assets to Android project..."
npx cap sync android

echo "==> Building debug APK with Gradle..."
cd android
./gradlew assembleDebug

echo ""
echo "APK built successfully:"
echo "  android/app/build/outputs/apk/debug/app-debug.apk"
