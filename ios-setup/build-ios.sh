#!/usr/bin/env bash
set -euo pipefail

echo "=== AgroBot iOS App Builder (Capacitor + Xcode) ==="

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js 20+ is required."
  exit 1
fi

npm install --legacy-peer-deps
npm install --legacy-peer-deps @capacitor/core@7 @capacitor/cli@7 @capacitor/ios@7
npm run build

if [ ! -d "ios" ]; then
  npx cap add ios
fi

npx cap sync ios

echo ""
echo "iOS project synced successfully!"
echo "Open in Xcode with: npx cap open ios"
echo "In Xcode, select your Apple Developer Team under Signing & Capabilities, then click Product -> Archive."
