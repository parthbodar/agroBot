/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import ChatInterface from './components/ChatInterface';
import { AuthPage } from './components/AuthPage';
import { AgroBotLogoMark } from './components/AuthArtwork';
import { OfflineIndicator } from './components/MobileApkModal';
import { auth, onAuthStateChanged, User } from './services/firebase';
import { warmupBackendServer } from './services/geminiService';
import { Loader2, AlertCircle, RefreshCw, AlertTriangle, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, errorMessage: '' };
  public declare props: Readonly<{ children: React.ReactNode }>;

  constructor(props: { children: React.ReactNode }) {
    super(props);
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred.'
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full flex items-center justify-center bg-[#FDFCF9] p-6">
          <div className="max-w-md w-full bg-white border border-black/5 rounded-3xl p-8 shadow-xl text-center space-y-5">
            <div className="w-14 h-14 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto">
              <AlertCircle className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <h2 className="font-serif text-2xl italic text-[#2D4635]">Something went wrong</h2>
              <p className="text-xs text-black/50 leading-relaxed break-words">
                {this.state.errorMessage.startsWith('{')
                  ? 'A database permission or connection issue occurred. Please reload or sign in again.'
                  : this.state.errorMessage}
              </p>
            </div>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#2D4635] text-white text-xs font-bold uppercase tracking-widest rounded-xl hover:bg-[#1A2E21] transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRegisteringFlow, setIsRegisteringFlow] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setIsRegisteringFlow(false);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    warmupBackendServer();
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  if (loading) {
    return (
      <div className="h-[100dvh] w-full flex flex-col items-center justify-center bg-[#F8FAF6] pt-safe pb-safe">
        <motion.div
          animate={{ scale: [1, 1.05, 1] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          className="mb-5"
        >
          <AgroBotLogoMark size="md" />
        </motion.div>
        <Loader2 className="w-5 h-5 text-[#1B4324] animate-spin opacity-50" />
      </div>
    );
  }

  const showChatWorkspace = Boolean(user) && !isRegisteringFlow;

  return (
    <ErrorBoundary>
      <div className="h-[100dvh] w-full overflow-hidden selection:bg-emerald-100 selection:text-emerald-900 flex flex-col">
        {gmpQuotaExceeded && (
          <div
            role="alert"
            className="sticky top-0 z-50 w-full bg-amber-50 border-b border-amber-300 text-amber-950 px-3 py-2 text-xs flex items-center justify-between gap-2 pt-safe shrink-0"
          >
            <div className="flex items-start sm:items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
              <p className="leading-snug">
                This app uses a free Google Maps Platform demo key with limited daily quota, which has been reached. To continue without interruption, connect your own Google Cloud project with a Google Maps API key.{' '}
                <a
                  href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline text-amber-900 hover:text-amber-700"
                >
                  Learn more
                </a>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setGmpQuotaExceeded(false)}
              aria-label="Dismiss quota notice"
              className="p-1 rounded-md hover:bg-amber-200/60 text-amber-800 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        <div className="flex-1 min-h-0 w-full overflow-hidden">
          <AnimatePresence mode="wait">
            {!showChatWorkspace ? (
              <AuthPage
                key="auth"
                onSuccess={() => setIsRegisteringFlow(false)}
                onRegistrationFlowChange={setIsRegisteringFlow}
              />
            ) : (
              <ChatInterface key="chat" />
            )}
          </AnimatePresence>
        </div>
        <OfflineIndicator />
      </div>
    </ErrorBoundary>
  );
}
