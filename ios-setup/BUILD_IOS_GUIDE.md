# Building AgroBot for iOS (iPhone & iPad)

## Option 1: Instant Install via Safari (Recommended — No Mac Required)
1. Open the published AgroBot web URL in **Safari** on your iPhone or iPad.
2. Tap the **Share** button at the bottom of Safari.
3. Scroll down and tap **Add to Home Screen**, then tap **Add**.
4. AgroBot launches full-screen with offline caching like a native app.

## Option 2: Automatic GitHub Actions iOS Build (`.ipa`)
1. Push this repository to GitHub.
2. Open the **Actions** tab and run **Build AgroBot Android APK & iOS IPA** (or push a tag like `v1.0.0`).
3. Download `AgroBot-iOS.ipa` from the workflow artifacts or GitHub Releases.

## Option 3: Local Xcode Build (App Store / TestFlight)
```bash
bash ios-setup/build-ios.sh
npx cap open ios
```
Select your Apple Developer Team in Xcode (`Signing & Capabilities`) and run **Product → Archive** to upload to TestFlight or the App Store.
