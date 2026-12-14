import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Smartphone,
  Download,
  X,
  Check,
  Copy,
  FolderArchive,
  Terminal,
  ExternalLink,
  Loader2,
  WifiOff
} from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';

interface MobileApkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CAPACITOR_COMMANDS = `npm install
npm install @capacitor/core @capacitor/cli @capacitor/android
npm run build
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug`;

export const MobileApkModal: React.FC<MobileApkModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleDownloadZip = async () => {
    setIsDownloading(true);
    setDownloadError(null);
    try {
      const response = await fetch('/api/download-apk-project');
      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || !contentType.includes('application/zip')) {
        throw new Error('The ZIP download endpoint is initializing. Please refresh the page and try again.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'AgroBot-Android-APK-Project.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopyCommands = async () => {
    try {
      await navigator.clipboard.writeText(CAPACITOR_COMMANDS);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be blocked in some contexts
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            className="relative z-10 w-full max-w-xl bg-[#FAF9F6] border border-[#2D4635]/15 rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            {/* Header */}
            <div className="px-6 py-5 bg-[#2D4635] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                  <Smartphone className="w-5 h-5 text-emerald-300" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold tracking-tight leading-none">
                    AgroBot Android APK &amp; Source ZIP
                  </h2>
                  <p className="text-[11px] text-white/60 mt-1">
                    Full Capacitor APK project package + installable mobile app
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg hover:bg-white/10 transition-colors"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar">
              {/* Step 1: Download full ZIP */}
              <div className="p-5 bg-white border border-[#2D4635]/10 rounded-xl space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[#2D4635] font-bold text-sm">
                      <FolderArchive className="w-4 h-4 text-emerald-600" />
                      <span>1. Download Complete APK Project (.zip)</span>
                    </div>
                    <p className="text-xs text-black/60 leading-relaxed">
                      Includes all React + TypeScript code, Firebase config, Android launcher icons, <code className="font-mono text-[11px] bg-black/5 px-1 rounded">capacitor.config.json</code>, and automated <code className="font-mono text-[11px] bg-black/5 px-1 rounded">build-apk.sh</code> script.
                    </p>
                  </div>
                </div>

                {downloadError && (
                  <p className="text-xs text-red-600 font-medium">{downloadError}</p>
                )}

                <button
                  type="button"
                  onClick={handleDownloadZip}
                  disabled={isDownloading}
                  className="w-full py-3.5 px-4 bg-[#2D4635] hover:bg-[#1A2E21] text-white rounded-xl font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2.5 shadow-lg shadow-emerald-900/15 transition-all disabled:opacity-50"
                >
                  {isDownloading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Packaging ZIP Archive...
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      Download AgroBot-Android-APK-Project.zip
                    </>
                  )}
                </button>
              </div>

              {/* Step 2: Build APK commands */}
              <div className="p-5 bg-white border border-[#2D4635]/10 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#2D4635] font-bold text-sm">
                    <Terminal className="w-4 h-4 text-emerald-600" />
                    <span>2. Build Android APK (Capacitor + Gradle)</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCommands}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold text-[#2D4635] bg-[#2D4635]/5 hover:bg-[#2D4635]/10 rounded-md transition-colors"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className="p-3.5 bg-[#1A2E21] text-emerald-100 rounded-lg text-[11px] font-mono overflow-x-auto leading-relaxed">
{CAPACITOR_COMMANDS}
                </pre>
                <p className="text-[11px] text-black/50">
                  Output APK path: <code className="font-mono bg-black/5 px-1 rounded">android/app/build/outputs/apk/debug/app-debug.apk</code>
                </p>
              </div>

              {/* Step 3: Instant Install / PWABuilder */}
              <div className="p-5 bg-emerald-50/70 border border-emerald-900/10 rounded-xl space-y-3">
                <div className="text-[#2D4635] font-bold text-sm">
                  3. Install on Phone Immediately (No Android Studio)
                </div>

                {!isInstalled && isInstallable && (
                  <button
                    type="button"
                    onClick={install}
                    className="w-full py-3 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-colors"
                  >
                    <Smartphone className="w-4 h-4" />
                    Install AgroBot App Now
                  </button>
                )}

                {!isInstalled && isIOS && (
                  <p className="text-xs text-[#2D4635]/80 leading-relaxed">
                    On iPhone/iPad: tap the Safari <strong>Share</strong> button, then tap <strong>Add to Home Screen</strong>.
                  </p>
                )}

                <p className="text-xs text-[#2D4635]/75 leading-relaxed">
                  You can also package your published app URL into a signed Android <code className="font-mono text-[11px] bg-white px-1 rounded">.apk</code> online without Android Studio using PWABuilder.
                </p>
                <a
                  href="https://www.pwabuilder.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2D4635] hover:underline"
                >
                  Open PWABuilder APK Generator
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, install } = usePWAInstall();

  if (isInstalled || !isInstallable) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={install}
      className="flex items-center gap-1.5 px-3 py-2 bg-[#2D4635] text-white rounded-sm text-[10px] font-bold uppercase tracking-widest hover:bg-[#1A2E21] transition-colors cursor-pointer"
      title="Install AgroBot as an app"
    >
      <Smartphone className="w-3.5 h-3.5" />
      <span>Install App</span>
    </button>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-[90] flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline Mode — Cached app shell active.</span>
    </div>
  );
};
