# AgroBot Android APK Build Guide

This package contains the complete AgroBot source code configured for **Android APK packaging** via **Capacitor** as well as **Progressive Web App (PWA)** installation.

---

## Option 1: Fastest Way — Generate an Android `.apk` Online (No Android Studio Needed)

Because AgroBot is a full Progressive Web App (PWA) with a Web App Manifest, service worker, and compliant Android icons:

1. Deploy or publish your AgroBot app to a public HTTPS URL (for example, your Shared App URL).
2. Open [https://www.pwabuilder.com](https://www.pwabuilder.com) and paste your AgroBot URL.
3. Click **Package for Stores** → **Android** → **Generate Package**.
4. Download the generated `.zip` containing your signed/unsigned Android `.apk` (and `.aab` for Google Play Store).

---

## Option 2: Build Native Android `.apk` Locally with Capacitor & Android Studio

### Prerequisites
- **Node.js 18+** (`https://nodejs.org`)
- **Java JDK 17** and **Android Studio** (`https://developer.android.com/studio`)

### Step-by-Step Commands

1. Extract this ZIP archive and open a terminal inside the project folder.
2. Create a `.env` file with your Gemini API key:
   ```bash
   GEMINI_API_KEY="your_gemini_api_key_here"
   ```
3. Install dependencies and Capacitor Android runtime:
   ```bash
   npm install
   npm install @capacitor/core @capacitor/cli @capacitor/android
   ```
4. Build the web bundle:
   ```bash
   npm run build
   ```
5. Generate the native Android project and sync assets:
   ```bash
   npx cap add android
   npx cap sync android
   ```
6. Build the Debug APK directly from the terminal (or open Android Studio with `npx cap open android`):
   ```bash
   cd android
   ./gradlew assembleDebug
   ```
   On Windows PowerShell / CMD:
   ```powershell
   cd android
   gradlew.bat assembleDebug
   ```
7. Your installable APK will be created at:
   ```
   android/app/build/outputs/apk/debug/app-debug.apk
   ```

---

## Option 3: Install Directly on Android Phone as an App (Zero Build Required)

1. Open your AgroBot URL in **Google Chrome** on your Android phone.
2. Tap the **Install App** button in the AgroBot header (or Chrome menu `⋮` → **Install app** / **Add to Home screen**).
3. AgroBot installs onto your home screen and launches full-screen like a native Android app.
