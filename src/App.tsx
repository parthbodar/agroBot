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
import { Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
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

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-[#F8FAF6]">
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

  return (
    <ErrorBoundary>
      <div className="h-screen w-full overflow-hidden selection:bg-emerald-100 selection:text-emerald-900">
        <AnimatePresence mode="wait">
          {!user ? (
            <AuthPage key="auth" onSuccess={() => {}} />
          ) : (
            <ChatInterface key="chat" />
          )}
        </AnimatePresence>
        <OfflineIndicator />
      </div>
    </ErrorBoundary>
  );
}
