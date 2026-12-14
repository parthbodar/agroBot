import React, { useEffect, useState } from 'react';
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
  WifiOff,
  GitBranch,
  RefreshCw,
  Share,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';

interface MobileApkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface GitHubRepoInfo {
  connected: boolean;
  fullName: string;
  htmlUrl: string;
  defaultBranch: string;
  description: string;
  actionsUrl: string;
  releasesUrl: string;
  latestRelease: {
    tagName: string;
    name: string;
    htmlUrl: string;
    publishedAt: string;
    androidApkUrl: string | null;
    androidApkName: string | null;
    iosIpaUrl: string | null;
    iosIpaName: string | null;
  } | null;
}

type ModalTab = 'android' | 'ios' | 'github';

const STORAGE_KEY = 'agrobot_github_repo';

const ANDROID_COMMANDS = `npm install --legacy-peer-deps
npm install --legacy-peer-deps @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7
npm run build
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug`;

const IOS_COMMANDS = `npm install --legacy-peer-deps
npm install --legacy-peer-deps @capacitor/core@7 @capacitor/cli@7 @capacitor/ios@7
npm run build
npx cap add ios
npx cap sync ios
npx cap open ios`;

export const MobileApkModal: React.FC<MobileApkModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [activeTab, setActiveTab] = useState<ModalTab>(isIOS ? 'ios' : 'android');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [repoInput, setRepoInput] = useState('');
  const [repoInfo, setRepoInfo] = useState<GitHubRepoInfo | null>(null);
  const [isCheckingRepo, setIsCheckingRepo] = useState(false);
  const [repoError, setRepoError] = useState<string | null>(null);

  const fetchGitHubRepo = async (targetRepo: string) => {
    const trimmed = targetRepo.trim();
    if (!trimmed) {
      setRepoError('Enter a GitHub repository such as username/agrobot.');
      return;
    }

    setIsCheckingRepo(true);
    setRepoError(null);
    try {
      const resp = await fetch(`/api/github/releases?repo=${encodeURIComponent(trimmed)}`);
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not connect to GitHub repository.');
      }
      setRepoInfo(data);
      setRepoInput(data.fullName);
      localStorage.setItem(STORAGE_KEY, data.fullName);
    } catch (err) {
      setRepoInfo(null);
      setRepoError(err instanceof Error ? err.message : 'GitHub connection failed.');
    } finally {
      setIsCheckingRepo(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const savedRepo = localStorage.getItem(STORAGE_KEY);
    if (savedRepo) {
      setRepoInput(savedRepo);
      if (!repoInfo) {
        fetchGitHubRepo(savedRepo);
      }
    }
  }, [isOpen]);

  const handleDisconnectRepo = () => {
    localStorage.removeItem(STORAGE_KEY);
    setRepoInfo(null);
    setRepoInput('');
    setRepoError(null);
  };

  const handleDownloadZip = async () => {
    setIsDownloading(true);
    setDownloadError(null);
    try {
      const response = await fetch('/api/download-mobile-project');
      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || !contentType.includes('application/zip')) {
        throw new Error('The ZIP download endpoint is initializing. Please refresh and try again.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'AgroBot-Mobile-Android-iOS-GitHub.zip';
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

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard API may be blocked in some contexts
    }
  };

  const gitPushCommands = `git init
git add .
git commit -m "Add AgroBot Android, iOS, and GitHub Actions workflow"
git branch -M main
git remote add origin https://github.com/${repoInfo?.fullName || repoInput.trim() || 'YOUR_USERNAME/agrobot'}.git
git push -u origin main
git tag v1.0.0 && git push origin v1.0.0`;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 w-full max-w-2xl bg-[#F6F7F4] border border-[#1F3A2B]/15 rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            {/* Header */}
            <div className="px-6 py-5 bg-[#1B3325] text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white/12 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-emerald-300" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold tracking-tight leading-tight">
                    Download AgroBot &amp; GitHub Sync
                  </h2>
                  <p className="text-xs text-white/70 mt-0.5 truncate">
                    Android APK, iOS App, and automated GitHub Releases
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Platform Tabs */}
            <div className="px-6 pt-4 pb-3 bg-white border-b border-[#1F3A2B]/10 shrink-0">
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#EFF3F0] rounded-xl">
                <button
                  type="button"
                  onClick={() => setActiveTab('android')}
                  className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    activeTab === 'android'
                      ? 'bg-[#1F3A2B] text-white shadow-xs'
                      : 'text-[#35463B] hover:text-[#102419]'
                  }`}
                >
                  Android (.apk)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('ios')}
                  className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    activeTab === 'ios'
                      ? 'bg-[#1F3A2B] text-white shadow-xs'
                      : 'text-[#35463B] hover:text-[#102419]'
                  }`}
                >
                  iOS (iPhone / iPad)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('github')}
                  className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
                    activeTab === 'github'
                      ? 'bg-[#1F3A2B] text-white shadow-xs'
                      : 'text-[#35463B] hover:text-[#102419]'
                  }`}
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>GitHub</span>
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar flex-1 min-h-0">
              {activeTab === 'android' && (
                <>
                  {/* Direct GitHub Release APK if connected */}
                  {repoInfo?.latestRelease?.androidApkUrl ? (
                    <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-emerald-900 font-semibold text-sm">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                          <span>Android APK Ready ({repoInfo.latestRelease.tagName})</span>
                        </div>
                        <span className="text-xs text-emerald-800/80 font-mono">
                          {repoInfo.latestRelease.androidApkName}
                        </span>
                      </div>
                      <a
                        href={repoInfo.latestRelease.androidApkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-3 px-4 bg-[#1F3A2B] hover:bg-[#14291E] text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        Download Android APK
                      </a>
                    </div>
                  ) : (
                    <div className="p-4 bg-white border border-[#1F3A2B]/12 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="text-sm font-semibold text-[#102419]">Automatic Android APK Releases</p>
                        <p className="text-xs text-[#4B5B51]">
                          Connect your GitHub repo to auto-build and download <code className="font-mono bg-[#EFF3F0] px-1 rounded">AgroBot-Android.apk</code> directly here.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('github')}
                        className="px-3.5 py-2 bg-[#EDF3EF] hover:bg-[#E1ECE5] text-[#1F3A2B] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                      >
                        Connect GitHub
                      </button>
                    </div>
                  )}

                  {/* Instant Install on Android Chrome */}
                  {!isInstalled && isInstallable && (
                    <div className="p-5 bg-white border border-[#1F3A2B]/12 rounded-xl space-y-3">
                      <p className="text-sm font-semibold text-[#102419]">Instant Install (No APK File Needed)</p>
                      <p className="text-xs text-[#4B5B51] leading-relaxed">
                        Install AgroBot directly onto your Android home screen with offline caching and full-screen support.
                      </p>
                      <button
                        type="button"
                        onClick={install}
                        className="w-full py-3 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                      >
                        <Smartphone className="w-4 h-4" />
                        Install AgroBot App Now
                      </button>
                    </div>
                  )}

                  {/* Download Source Package */}
                  <div className="p-5 bg-white border border-[#1F3A2B]/12 rounded-xl space-y-3">
                    <div className="flex items-center gap-2 text-[#102419] font-semibold text-sm">
                      <FolderArchive className="w-4 h-4 text-[#1F3A2B]" />
                      <span>Download Full Mobile &amp; GitHub Project (.zip)</span>
                    </div>
                    <p className="text-xs text-[#4B5B51] leading-relaxed">
                      Includes the complete React app, Firebase config, Capacitor Android &amp; iOS configs, build scripts, and the GitHub Actions workflow (<code className="font-mono bg-[#EFF3F0] px-1 rounded">.github/workflows/build-mobile.yml</code>).
                    </p>
                    {downloadError && (
                      <p className="text-xs text-red-700 font-medium">{downloadError}</p>
                    )}
                    <button
                      type="button"
                      onClick={handleDownloadZip}
                      disabled={isDownloading}
                      className="w-full py-3 px-4 bg-[#1F3A2B] hover:bg-[#14291E] text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                    >
                      {isDownloading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Packaging Project ZIP...</span>
                        </>
                      ) : (
                        <>
                          <Download className="w-4 h-4" />
                          <span>Download Android + iOS + GitHub ZIP</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Local Android Gradle Commands */}
                  <div className="p-5 bg-white border border-[#1F3A2B]/12 rounded-xl space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[#102419] font-semibold text-sm">
                        <Terminal className="w-4 h-4 text-[#1F3A2B]" />
                        <span>Build Android APK Locally</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy('android', ANDROID_COMMANDS)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#1F3A2B] bg-[#EFF3F0] hover:bg-[#E1ECE5] rounded-md transition-colors"
                      >
                        {copiedKey === 'android' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'android' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <pre className="p-3.5 bg-[#16241C] text-emerald-100 rounded-xl text-xs font-mono overflow-x-auto leading-relaxed">
{ANDROID_COMMANDS}
                    </pre>
                    <p className="text-xs text-[#4B5B51]">
                      Output APK: <code className="font-mono bg-[#EFF3F0] px-1 rounded">android/app/build/outputs/apk/debug/app-debug.apk</code>
                    </p>
                  </div>
                </>
              )}

              {activeTab === 'ios' && (
                <>
                  {/* Direct GitHub Release IPA if connected */}
                  {repoInfo?.latestRelease?.iosIpaUrl ? (
                    <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-emerald-900 font-semibold text-sm">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                          <span>iOS IPA Ready ({repoInfo.latestRelease.tagName})</span>
                        </div>
                        <span className="text-xs text-emerald-800/80 font-mono">
                          {repoInfo.latestRelease.iosIpaName}
                        </span>
                      </div>
                      <a
                        href={repoInfo.latestRelease.iosIpaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-3 px-4 bg-[#1F3A2B] hover:bg-[#14291E] text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        Download iOS IPA
                      </a>
                      <p className="text-xs text-emerald-900/75">
                        Install the unsigned <code className="font-mono bg-white/70 px-1 rounded">.ipa</code> via AltStore / Sideloadly, or sign in Xcode for TestFlight &amp; App Store.
                      </p>
                    </div>
                  ) : (
                    <div className="p-4 bg-white border border-[#1F3A2B]/12 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="text-sm font-semibold text-[#102419]">Automatic macOS iOS Builds via GitHub</p>
                        <p className="text-xs text-[#4B5B51]">
                          Connect your GitHub repo to auto-build <code className="font-mono bg-[#EFF3F0] px-1 rounded">AgroBot-iOS.ipa</code> on GitHub&apos;s macOS runner.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('github')}
                        className="px-3.5 py-2 bg-[#EDF3EF] hover:bg-[#E1ECE5] text-[#1F3A2B] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                      >
                        Connect GitHub
                      </button>
                    </div>
                  )}

                  {/* Instant iOS Safari Home Screen Install */}
                  <div className="p-5 bg-white border border-[#1F3A2B]/12 rounded-xl space-y-3">
                    <div className="flex items-center gap-2 text-[#102419] font-semibold text-sm">
                      <Share className="w-4 h-4 text-[#1F3A2B]" />
                      <span>Install Instantly on iPhone &amp; iPad (Safari)</span>
                    </div>
                    <ol className="space-y-2 text-xs text-[#35463B] list-decimal pl-5 leading-relaxed">
                      <li>Open AgroBot in <strong>Safari</strong> on your iPhone or iPad.</li>
                      <li>Tap the <strong>Share</strong> icon in the Safari toolbar.</li>
                      <li>Select <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li>
                    </ol>
                    <p className="text-xs text-[#4B5B51]">
                      Works immediately without an Apple Developer account or Mac, with full-screen launch and offline support.
                    </p>
                  </div>

                  {/* Download Source & Xcode Commands */}
                  <div className="p-5 bg-white border border-[#1F3A2B]/12 rounded-xl space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[#102419] font-semibold text-sm">
                        <Terminal className="w-4 h-4 text-[#1F3A2B]" />
                        <span>Build Native iOS App (Capacitor + Xcode)</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy('ios', IOS_COMMANDS)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#1F3A2B] bg-[#EFF3F0] hover:bg-[#E1ECE5] rounded-md transition-colors"
                      >
                        {copiedKey === 'ios' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'ios' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <pre className="p-3.5 bg-[#16241C] text-emerald-100 rounded-xl text-xs font-mono overflow-x-auto leading-relaxed">
{IOS_COMMANDS}
                    </pre>
                    <button
                      type="button"
                      onClick={handleDownloadZip}
                      disabled={isDownloading}
                      className="w-full py-2.5 px-4 bg-[#EDF3EF] hover:bg-[#E1ECE5] text-[#1F3A2B] rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                    >
                      {isDownloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                      <span>Download Complete Project ZIP (includes ios-setup/)</span>
                    </button>
                  </div>
                </>
              )}

              {activeTab === 'github' && (
                <>
                  {/* Connect GitHub Repo Form */}
                  <div className="p-5 bg-white border border-[#1F3A2B]/12 rounded-xl space-y-4">
                    <div>
                      <p className="text-sm font-semibold text-[#102419]">Connect GitHub Repository</p>
                      <p className="text-xs text-[#4B5B51] mt-1 leading-relaxed">
                        Link your GitHub repository to automatically detect published Android (<code className="font-mono bg-[#EFF3F0] px-1 rounded">.apk</code>) and iOS (<code className="font-mono bg-[#EFF3F0] px-1 rounded">.ipa</code>) release downloads.
                      </p>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        fetchGitHubRepo(repoInput);
                      }}
                      className="flex flex-col sm:flex-row gap-2"
                    >
                      <input
                        type="text"
                        value={repoInput}
                        onChange={(e) => setRepoInput(e.target.value)}
                        placeholder="username/agrobot-app or https://github.com/..."
                        className="flex-1 bg-white border-[1.5px] border-[#1F3A2B]/35 hover:border-[#1F3A2B]/55 focus:border-[#1F3A2B] focus:ring-4 focus:ring-emerald-600/15 rounded-xl px-3.5 py-2.5 text-sm text-[#102419] placeholder:text-[#5B6B61] outline-none transition-all"
                      />
                      <button
                        type="submit"
                        disabled={isCheckingRepo}
                        className="px-4 py-2.5 bg-[#1F3A2B] hover:bg-[#14291E] text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        {isCheckingRepo ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <GitBranch className="w-4 h-4" />
                        )}
                        <span>{repoInfo ? 'Refresh' : 'Connect'}</span>
                      </button>
                    </form>

                    {repoError && (
                      <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2 text-xs text-red-800">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                        <span>{repoError}</span>
                      </div>
                    )}

                    {repoInfo && (
                      <div className="p-4 bg-[#F2F7F4] border border-emerald-200 rounded-xl space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                            <a
                              href={repoInfo.htmlUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-semibold text-[#102419] hover:underline truncate"
                            >
                              {repoInfo.fullName}
                            </a>
                          </div>
                          <button
                            type="button"
                            onClick={handleDisconnectRepo}
                            className="text-xs font-medium text-[#4B5B51] hover:text-red-700 transition-colors"
                          >
                            Disconnect
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <a
                            href={repoInfo.actionsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#1F3A2B]/15 rounded-lg text-xs font-semibold text-[#1F3A2B] hover:bg-[#EBF2ED] transition-colors"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Open GitHub Actions</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <a
                            href={repoInfo.releasesUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#1F3A2B]/15 rounded-lg text-xs font-semibold text-[#1F3A2B] hover:bg-[#EBF2ED] transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>View Releases</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>

                        {repoInfo.latestRelease ? (
                          <div className="pt-2 border-t border-emerald-200/80 text-xs text-[#24382C] space-y-1.5">
                            <p className="font-semibold">
                              Latest release: {repoInfo.latestRelease.tagName}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {repoInfo.latestRelease.androidApkUrl ? (
                                <a
                                  href={repoInfo.latestRelease.androidApkUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1F3A2B] text-white rounded-lg font-semibold hover:bg-[#14291E] transition-colors"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download Android APK</span>
                                </a>
                              ) : (
                                <span className="text-[#4B5B51]">No .apk asset in latest release yet.</span>
                              )}
                              {repoInfo.latestRelease.iosIpaUrl ? (
                                <a
                                  href={repoInfo.latestRelease.iosIpaUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1F3A2B] text-white rounded-lg font-semibold hover:bg-[#14291E] transition-colors"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download iOS IPA</span>
                                </a>
                              ) : (
                                <span className="text-[#4B5B51]">No .ipa asset in latest release yet.</span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-[#4B5B51]">
                            Repository connected. Push a tag like <code className="font-mono bg-white px-1 rounded">v1.0.0</code> or run the workflow in GitHub Actions to publish Android &amp; iOS downloads.
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Step-by-Step Push to GitHub to Trigger Auto-Builds */}
                  <div className="p-5 bg-white border border-[#1F3A2B]/12 rounded-xl space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[#102419] font-semibold text-sm">
                        <Terminal className="w-4 h-4 text-[#1F3A2B]" />
                        <span>Push to GitHub &amp; Auto-Build APK + IPA</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy('git', gitPushCommands)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#1F3A2B] bg-[#EFF3F0] hover:bg-[#E1ECE5] rounded-md transition-colors"
                      >
                        {copiedKey === 'git' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'git' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <p className="text-xs text-[#4B5B51] leading-relaxed">
                      Download the ZIP below (or export directly to GitHub from AI Studio), then push to GitHub. The included <code className="font-mono bg-[#EFF3F0] px-1 rounded">.github/workflows/build-mobile.yml</code> workflow automatically builds both Android APK and iOS IPA and attaches them to a GitHub Release.
                    </p>
                    <pre className="p-3.5 bg-[#16241C] text-emerald-100 rounded-xl text-xs font-mono overflow-x-auto leading-relaxed">
{gitPushCommands}
                    </pre>
                    <button
                      type="button"
                      onClick={handleDownloadZip}
                      disabled={isDownloading}
                      className="w-full py-2.5 px-4 bg-[#EDF3EF] hover:bg-[#E1ECE5] text-[#1F3A2B] rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                    >
                      {isDownloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                      <span>Download Complete Project ZIP</span>
                    </button>
                  </div>
                </>
              )}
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
      className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#1F3A2B] text-white rounded-lg text-xs font-semibold hover:bg-[#14291E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
