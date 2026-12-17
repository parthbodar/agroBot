#!/usr/bin/env bash
set -euo pipefail

echo "=== AgroBot iOS App Builder (Capacitor + Xcode) ==="

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js 20+ is required."
  exit 1
fi

npm install --legacy-peer-deps
npm install --legacy-peer-deps @capacitor/core@7 @capacitor/cli@7 @capacitor/ios@7 @capacitor/geolocation@7 @capacitor/camera@7 @capacitor-community/admob@7
npm run build

if [ ! -d "ios" ]; then
  npx cap add ios
fi

node -e '
  const fs = require("fs");
  const p = "ios/App/App/Info.plist";
  let plist = fs.readFileSync(p, "utf8");
  const rawIosAppId = (process.env.VITE_ADMOB_IOS_APP_ID || "").trim();
  const safeIosAppId = /^ca-app-pub-\d{10,}~\d{10,}$/.test(rawIosAppId)
    ? rawIosAppId
    : "ca-app-pub-3940256099942544~1458002511";
  const keys = {
    NSLocationWhenInUseUsageDescription: "AgroBot uses your live farm location to tailor crop, soil, and pest recommendations to your area.",
    NSLocationAlwaysAndWhenInUseUsageDescription: "AgroBot uses your location when you enable live GPS tracking across your fields.",
    NSCameraUsageDescription: "AgroBot uses your camera to capture crop and leaf photos for disease and pest diagnostics.",
    NSPhotoLibraryUsageDescription: "AgroBot accesses your photo library so you can upload crop and leaf images for diagnosis.",
    NSPhotoLibraryAddUsageDescription: "AgroBot saves captured diagnostic crop photos when requested.",
    NSMicrophoneUsageDescription: "AgroBot uses your microphone for voice crop queries.",
    NSUserTrackingUsageDescription: "This identifier helps show relevant agricultural product recommendations and keep AgroBot free.",
    GADApplicationIdentifier: safeIosAppId
  };
  let inject = "";
  for (const [k, v] of Object.entries(keys)) {
    if (!plist.includes(`<key>${k}</key>`)) {
      inject += `\t<key>${k}</key>\n\t<string>${v}</string>\n`;
    }
  }
  if (!plist.includes("<key>GADIsAdManagerApp</key>")) {
    inject += `\t<key>GADIsAdManagerApp</key>\n\t<true/>\n`;
  }
  if (inject) {
    plist = plist.replace("</dict>\n</plist>", `${inject}</dict>\n</plist>`);
    fs.writeFileSync(p, plist, "utf8");
  }
'

npx cap sync ios

echo ""
echo "iOS project synced successfully!"
echo "Open in Xcode with: npx cap open ios"
echo "In Xcode, select your Apple Developer Team under Signing & Capabilities, then click Product -> Archive."
