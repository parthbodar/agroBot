import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Mail,
  Lock,
  User,
  Phone,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Leaf,
  ShieldCheck,
} from 'lucide-react';
import {
  auth,
  googleProvider,
  microsoftProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  fetchSignInMethodsForEmail,
  signOut,
  updateProfile,
  onAuthStateChanged,
  ensureUserProfileDocument,
} from '../services/firebase';
import { resolveApiUrl } from '../services/geminiService';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AgroBotLogoMark,
  CornerBotanicalLeaves,
  RollingHillsFooter,
  SunlitFarmlandIllustration,
} from './AuthArtwork';

interface AuthPageProps {
  onSuccess: () => void;
  onRegistrationFlowChange?: (pending: boolean) => void;
}

type AuthView = 'welcome' | 'login' | 'register' | 'forgot';

const FIREBASE_AUTH_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;
const FIREBASE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;

const GoogleIcon = () => (
  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

const MicrosoftIcon = () => (
  <svg className="w-5 h-5 shrink-0" viewBox="0 0 21 21" aria-hidden="true">
    <rect x="1" y="1" width="9" height="9" fill="#F25022" />
    <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
    <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
    <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
  </svg>
);

const INPUT_WRAPPER =
  'relative flex items-center bg-white/95 border-[1.5px] border-[#D5DFD4] hover:border-[#9EB89D] focus-within:border-[#1B4324] focus-within:ring-4 focus-within:ring-[#1B4324]/12 rounded-full transition-all shadow-[0_1px_2px_rgba(20,55,29,0.03)]';

const INPUT_FIELD =
  'w-full h-[46px] min-[390px]:h-12 bg-transparent pl-11 min-[390px]:pl-12 pr-4 text-[16px] text-[#14261A] placeholder:text-[14px] min-[390px]:placeholder:text-[15px] placeholder:text-[#78887D] outline-none rounded-full';

function evaluatePasswordStrength(pw: string): { label: string; score: number; color: string } {
  if (!pw) return { label: '', score: 0, color: 'bg-[#DCE4DA]' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;

  if (pw.length < 6) {
    return { label: 'Too short (min 6 characters)', score: 1, color: 'bg-red-500' };
  }
  if (score <= 2) {
    return { label: 'Fair password', score: 2, color: 'bg-amber-500' };
  }
  if (score === 3) {
    return { label: 'Good password', score: 3, color: 'bg-emerald-500' };
  }
  return { label: 'Strong password', score: 4, color: 'bg-[#1B4324]' };
}

function formatSignInMethodNames(methods: string[]): string {
  const labels = methods.map((m) => {
    if (m === 'password') return 'Email & Password';
    if (m === 'google.com') return 'Google';
    if (m === 'microsoft.com') return 'Microsoft';
    return m;
  });
  return labels.join(' or ');
}

function isNativeCapacitorApp(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as any;
  return (
    Boolean(win?.Capacitor?.isNativePlatform?.()) ||
    window.location.protocol === 'capacitor:' ||
    window.location.protocol === 'ionic:'
  );
}

export const AuthPage: React.FC<AuthPageProps> = ({
  onSuccess,
  onRegistrationFlowChange,
}) => {
  const [view, setView] = useState<AuthView>('welcome');

  const [isLoading, setIsLoading] = useState(false);
  const [activeAction, setActiveAction] = useState<'email' | 'google' | 'microsoft' | 'reset' | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [disabledProviderLabel, setDisabledProviderLabel] = useState<string | null>(null);
  const [unauthorizedDomainHost, setUnauthorizedDomainHost] = useState<string | null>(null);
  const [existingAccountEmailHint, setExistingAccountEmailHint] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const emailInputRef = useRef<HTMLInputElement>(null);
  const loginPasswordInputRef = useRef<HTMLInputElement>(null);

  const passwordStrength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const clearFeedback = () => {
    setError(null);
    setSuccessMessage(null);
    setDisabledProviderLabel(null);
    setUnauthorizedDomainHost(null);
    setExistingAccountEmailHint(null);
  };

  const navigateTo = (nextView: AuthView, options?: { keepSuccess?: boolean; keepEmail?: boolean }) => {
    setError(null);
    setDisabledProviderLabel(null);
    setUnauthorizedDomainHost(null);
    setExistingAccountEmailHint(null);
    if (!options?.keepSuccess) {
      setSuccessMessage(null);
    }
    if (options?.keepEmail === false) {
      setEmail('');
    }
    setPassword('');
    setConfirmPassword('');
    setView(nextView);
  };

  const handleSocialAuthError = async (
    err: any,
    providerType: 'google' | 'microsoft'
  ) => {
    const code = err?.code || '';
    const rawMsg = String(err?.message || '').toLowerCase();
    const providerLabel = providerType === 'microsoft' ? 'Microsoft' : 'Google';
    const isNativeCapacitor = isNativeCapacitorApp();

    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      setError(`${providerLabel} sign-in window was closed before completing.`);
      return;
    }

    if (
      rawMsg.includes('disallowed_useragent') ||
      (isNativeCapacitor &&
        (code === 'auth/unauthorized-domain' ||
          code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment' ||
          code === 'auth/web-storage-unsupported' ||
          code === 'auth/internal-error'))
    ) {
      setError(
        providerType === 'google'
          ? 'Google Sign-In is restricted inside mobile APK WebViews by Google security policy. Please sign in with your Email & Password above (or tap Register to create a new account).'
          : 'Microsoft Sign-In could not open inside the mobile app WebView. Please sign in with Email & Password above or tap Register to create an account.'
      );
      return;
    }

    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
      setUnauthorizedDomainHost(host);
      setError(
        `This domain ("${host}") is not yet in Firebase Authorized Domains for ${providerLabel} sign-in. Add it in Firebase Console or sign in with Email & Password below.`
      );
      return;
    }

    if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
      if (isNativeCapacitor) {
        setError(
          providerType === 'microsoft'
            ? 'Microsoft Sign-In is not enabled for this app yet. Please use Email & Password above or tap Register to create an account.'
            : 'Google Sign-In is currently unavailable. Please sign in with Email & Password above.'
        );
        return;
      }
      setDisabledProviderLabel(providerLabel);
      setError(
        providerType === 'microsoft'
          ? 'Microsoft sign-in is not enabled in Firebase Console yet. Enable Microsoft under Authentication -> Sign-in method, or use Google / Email sign-in.'
          : 'Google sign-in is currently unavailable in Firebase Authentication settings. Please enable Google in Firebase Console or use Email & Password.'
      );
      return;
    }

    if (code === 'auth/account-exists-with-different-credential') {
      const conflictEmail = (err?.customData?.email as string | undefined) || email.trim();
      if (conflictEmail) {
        setEmail(conflictEmail);
        try {
          const methods = await fetchSignInMethodsForEmail(auth, conflictEmail);
          if (methods.length > 0) {
            setExistingAccountEmailHint(conflictEmail);
            setError(
              `An account for ${conflictEmail} already exists using ${formatSignInMethodNames(methods)}. Sign in with that method below to open your account.`
            );
            return;
          }
        } catch {
          // Fall back to generic message if sign-in methods lookup is restricted by email enumeration protection
        }
      }
      setError('An account already exists with this email using a different sign-in method (such as Email & Password or Google).');
      return;
    }

    if (code === 'auth/network-request-failed' || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      setError(`Network error during ${providerLabel} sign-in. Please check your internet connection and try again.`);
      return;
    }

    setError(
      providerType === 'microsoft'
        ? 'Microsoft sign-in could not be completed. Please try again or sign in with Email & Password.'
        : 'Google sign-in could not be completed. Please try again or sign in with Email & Password.'
    );
  };

  const waitForAuthSignedOut = (): Promise<void> =>
    new Promise((resolve) => {
      if (!auth.currentUser) {
        resolve();
        return;
      }
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsubscribe();
        resolve();
      };
      const timer = setTimeout(done, 1500);
      const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
        if (!currentUser) {
          done();
        }
      });
    });

  // Complete any pending Google/Microsoft redirect flow cleanly on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await getRedirectResult(auth);
        if (!active || !result?.user) return;
        setIsLoading(true);
        const providerId = result.providerId || result.user.providerData?.[0]?.providerId || '';
        setActiveAction(providerId.includes('microsoft') ? 'microsoft' : 'google');
        onRegistrationFlowChange?.(false);
        await ensureUserProfileDocument(result.user, {
          email: result.user.email,
          displayName: result.user.displayName,
          photoURL: result.user.photoURL,
        });
        onSuccess();
      } catch (err: any) {
        if (!active) return;
        const providerId = String(err?.customData?.providerId || '');
        const providerType: 'google' | 'microsoft' = providerId.includes('microsoft') ? 'microsoft' : 'google';
        setView('login');
        await handleSocialAuthError(err, providerType);
      } finally {
        if (active) {
          setIsLoading(false);
          setActiveAction(null);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError('Please enter both your email address and password.');
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setError('You are offline. Please connect to the internet to sign in.');
      return;
    }

    setIsLoading(true);
    setActiveAction('email');
    onRegistrationFlowChange?.(false);

    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      await ensureUserProfileDocument(cred.user, {
        email: cred.user.email || cleanEmail,
        displayName: cred.user.displayName,
        photoURL: cred.user.photoURL,
      });
      onSuccess();
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setDisabledProviderLabel('Email/Password');
        setError(
          'Email/Password sign-in is not enabled in Firebase Console yet. Continue with Google below or enable Email/Password in Firebase Authentication.'
        );
      } else if (
        code === 'auth/user-not-found' ||
        code === 'auth/wrong-password' ||
        code === 'auth/invalid-credential'
      ) {
        setError('Invalid email address or password. Double-check your credentials or reset your password.');
      } else if (code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else if (code === 'auth/too-many-requests') {
        setError('Too many login attempts. Please wait a moment and try again.');
      } else if (code === 'auth/network-request-failed') {
        setError('Network error while signing in. Please check your internet connection.');
      } else {
        setError('Unable to sign in right now. Please try again or use Google / Microsoft sign-in.');
      }
    } finally {
      setIsLoading(false);
      setActiveAction(null);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanMobile = mobileNumber.trim();

    if (!cleanName || cleanName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (cleanMobile && !/^[+\d\s\-()]{6,30}$/.test(cleanMobile)) {
      setError('Please enter a valid mobile number (digits, spaces, +, or dashes).');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter your confirmation password.');
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setError('You are offline. Please connect to the internet to create your account.');
      return;
    }

    setIsLoading(true);
    setActiveAction('email');
    // Hold App.tsx on AuthPage while we create the account, save Firestore profile, then return to Login
    onRegistrationFlowChange?.(true);

    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName });

      const profileSaved = await ensureUserProfileDocument(cred.user, {
        email: cleanEmail,
        displayName: cleanName,
        mobileNumber: cleanMobile,
        photoURL: cred.user.photoURL,
      });

      // Best-effort notification log (never blocks registration)
      fetch(resolveApiUrl('/api/notify-registration'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          displayName: cleanName,
          uid: cred.user.uid,
        }),
      }).catch(() => {});

      // Switch UI to Login first, then sign out and wait for Auth listener to settle before releasing hold
      setFullName('');
      setMobileNumber('');
      setEmail(cleanEmail);
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      setShowConfirmPassword(false);
      setView('login');
      setSuccessMessage(
        profileSaved
          ? `Account created for ${cleanEmail}! Enter your email and password below to open your account.`
          : `Account created for ${cleanEmail}! Enter your email and password below to sign in.`
      );

      await signOut(auth);
      await waitForAuthSignedOut();
      onRegistrationFlowChange?.(false);
      setTimeout(() => loginPasswordInputRef.current?.focus(), 220);
    } catch (err: any) {
      await signOut(auth).catch(() => {});
      onRegistrationFlowChange?.(false);
      const code = err?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setDisabledProviderLabel('Email/Password');
        setError(
          'Email/Password registration is not enabled in Firebase Console yet. Continue with Google below or enable Email/Password in Firebase Authentication.'
        );
      } else if (code === 'auth/email-already-in-use') {
        setExistingAccountEmailHint(cleanEmail);
        setError(`An account with ${cleanEmail} already exists. Use your existing password on the Login page to open it.`);
      } else if (code === 'auth/weak-password') {
        setError('Please choose a stronger password (at least 6 characters).');
      } else if (code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else if (code === 'auth/network-request-failed') {
        setError('Network error while creating your account. Check your connection and try again.');
      } else {
        setError('Could not create your account right now. Please try again or use Google sign-in.');
      }
    } finally {
      setIsLoading(false);
      setActiveAction(null);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Enter your email address to receive a password reset link.');
      return;
    }

    setIsLoading(true);
    setActiveAction('reset');
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setSuccessMessage(`Password reset link sent to ${cleanEmail}. Check your inbox and spam folder.`);
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else if (code === 'auth/user-not-found') {
        setError('No account was found with that email address.');
      } else if (code === 'auth/operation-not-allowed') {
        setDisabledProviderLabel('Email/Password');
        setError('Password reset requires Email/Password authentication to be enabled in Firebase Console.');
      } else {
        setError('Could not send password reset email. Please try again.');
      }
    } finally {
      setIsLoading(false);
      setActiveAction(null);
    }
  };

  const handleSocialSignIn = async (providerType: 'google' | 'microsoft') => {
    clearFeedback();
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setError('You are offline. Please connect to the internet to continue.');
      return;
    }

    setIsLoading(true);
    setActiveAction(providerType);
    onRegistrationFlowChange?.(false);

    const provider = providerType === 'google' ? googleProvider : microsoftProvider;
    const isNativeCapacitor = isNativeCapacitorApp();
    const isAndroidWebView =
      isNativeCapacitor &&
      typeof navigator !== 'undefined' &&
      /Android/i.test(navigator.userAgent);

    try {
      const cred = await signInWithPopup(auth, provider);
      await ensureUserProfileDocument(cred.user, {
        email: cred.user.email,
        displayName: cred.user.displayName,
        photoURL: cred.user.photoURL,
      });
      onSuccess();
    } catch (err: any) {
      const code = err?.code || '';
      const canTryRedirect =
        (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment') &&
        !(isAndroidWebView && providerType === 'google');

      if (canTryRedirect) {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr: any) {
          await handleSocialAuthError(redirectErr, providerType);
        }
      } else {
        await handleSocialAuthError(err, providerType);
      }
    } finally {
      setIsLoading(false);
      setActiveAction(null);
    }
  };

  const renderSocialButtons = () => (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={() => handleSocialSignIn('google')}
        disabled={isLoading}
        className="w-full h-12 rounded-full bg-white hover:bg-[#F2F7F0] border-[1.5px] border-[#D7E1D6] text-[#17281D] font-semibold text-[15px] flex items-center justify-center gap-3 transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer whitespace-nowrap shadow-[0_1px_2px_rgba(20,55,29,0.04)]"
      >
        {isLoading && activeAction === 'google' ? (
          <Loader2 className="w-5 h-5 animate-spin text-[#1B4324]" />
        ) : (
          <>
            <GoogleIcon />
            <span>Continue with Google</span>
          </>
        )}
      </button>

      <button
        type="button"
        onClick={() => handleSocialSignIn('microsoft')}
        disabled={isLoading}
        className="w-full h-12 rounded-full bg-white hover:bg-[#F2F7F0] border-[1.5px] border-[#D7E1D6] text-[#17281D] font-semibold text-[15px] flex items-center justify-center gap-3 transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer whitespace-nowrap shadow-[0_1px_2px_rgba(20,55,29,0.04)]"
      >
        {isLoading && activeAction === 'microsoft' ? (
          <Loader2 className="w-5 h-5 animate-spin text-[#1B4324]" />
        ) : (
          <>
            <MicrosoftIcon />
            <span>Continue with Microsoft</span>
          </>
        )}
      </button>

      {isNativeCapacitorApp() && (
        <p className="text-[11px] text-center text-[#526557] px-2 pt-0.5 leading-snug">
          For the fastest sign-in inside the mobile APK, use Email &amp; Password above.
        </p>
      )}
    </div>
  );

  const renderFeedbackBanner = () => (
    <AnimatePresence>
      {(error || successMessage) && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16 }}
          className={`rounded-2xl p-3.5 text-xs font-medium space-y-2.5 border ${
            successMessage
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {successMessage ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            )}
            <span className="leading-relaxed">{successMessage || error}</span>
          </div>

          {existingAccountEmailHint && view === 'register' && (
            <div className="flex flex-wrap items-center gap-2 pl-6">
              <button
                type="button"
                onClick={() => {
                  setEmail(existingAccountEmailHint);
                  navigateTo('login', { keepEmail: true });
                  setSuccessMessage(
                    `Enter your existing password for ${existingAccountEmailHint} to open your account.`
                  );
                  setTimeout(() => loginPasswordInputRef.current?.focus(), 220);
                }}
                className="px-3.5 py-1.5 bg-[#1B4324] text-white rounded-full text-[11px] font-semibold hover:bg-[#14331B] transition-colors whitespace-nowrap cursor-pointer"
              >
                Open Login with this email
              </button>
            </div>
          )}

          {disabledProviderLabel && (
            <div className="flex flex-wrap items-center gap-2 pl-6">
              {disabledProviderLabel !== 'Google' && (
                <button
                  type="button"
                  onClick={() => handleSocialSignIn('google')}
                  disabled={isLoading}
                  className="px-3 py-1.5 bg-[#1B4324] text-white rounded-full text-[11px] font-semibold hover:bg-[#14331B] transition-colors whitespace-nowrap"
                >
                  Continue with Google
                </button>
              )}
              <a
                href={FIREBASE_AUTH_PROVIDERS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-red-200 text-red-800 rounded-full text-[11px] font-semibold hover:bg-red-100/60 transition-colors whitespace-nowrap"
              >
                Enable {disabledProviderLabel}
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {unauthorizedDomainHost && (
            <div className="flex flex-wrap items-center gap-2 pl-6">
              <a
                href={FIREBASE_AUTH_SETTINGS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-red-200 text-red-800 rounded-full text-[11px] font-semibold hover:bg-red-100/60 transition-colors whitespace-nowrap"
              >
                Authorize &quot;{unauthorizedDomainHost}&quot;
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );

  const renderWelcomeHero = () => (
    <div className="relative flex flex-col justify-between min-h-[100dvh] w-full bg-gradient-to-b from-[#F9FBF7] via-[#F4F8F0] to-[#E6F1DD] overflow-hidden pt-safe pl-safe pr-safe">
      <CornerBotanicalLeaves
        side="left"
        className="absolute -top-2 -left-4 w-32 min-[390px]:w-36 sm:w-44 opacity-95 z-10"
      />

      <div
        className="pointer-events-none absolute top-0 right-0 w-64 h-64 rounded-full bg-[#DCEFD0]/55 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative z-20 flex flex-col items-center text-center px-5 min-[390px]:px-6 pt-10 min-[390px]:pt-14 pb-4">
        <AgroBotLogoMark size="lg" />

        <h1 className="mt-5 min-[390px]:mt-6 text-[clamp(2.15rem,9.5vw,2.85rem)] font-bold tracking-tight text-[#14371D] leading-none">
          AgroBot
        </h1>

        <p className="mt-2.5 min-[390px]:mt-3 text-base min-[390px]:text-lg font-medium text-[#1F3A26]">
          Your AI Farming Assistant
        </p>

        <div className="mt-4 min-[390px]:mt-5 flex items-center justify-center gap-3 w-full max-w-[210px] min-[390px]:max-w-[230px]" aria-hidden="true">
          <div className="h-[1.5px] flex-1 bg-gradient-to-r from-transparent to-[#88B86A]" />
          <Leaf className="w-4 h-4 text-[#4B8A38] fill-[#4B8A38]/85 shrink-0" />
          <div className="h-[1.5px] flex-1 bg-gradient-to-l from-transparent to-[#88B86A]" />
        </div>

        <p className="mt-3.5 min-[390px]:mt-4 text-[15px] min-[390px]:text-base font-medium text-[#1E3323] leading-snug max-w-[260px] text-balance">
          Smarter Farming for a Greener Tomorrow
        </p>
      </div>

      <div className="relative w-full mt-auto">
        <SunlitFarmlandIllustration className="w-full min-h-[220px] min-[390px]:min-h-[265px] sm:min-h-[300px]" />

        <div className="absolute inset-x-0 bottom-5 min-[390px]:bottom-7 pb-safe px-5 min-[390px]:px-6 flex justify-center z-20">
          <button
            type="button"
            onClick={() => {
              navigateTo('login');
              setTimeout(() => emailInputRef.current?.focus(), 220);
            }}
            className="w-full max-w-[330px] h-12 min-[390px]:h-[52px] rounded-full bg-[#1B4324] hover:bg-[#14331B] active:scale-[0.98] text-white font-semibold text-[15px] min-[390px]:text-base tracking-tight shadow-[0_12px_28px_-6px_rgba(14,42,20,0.6)] flex items-center justify-center gap-2.5 transition-all cursor-pointer whitespace-nowrap"
          >
            <span>Get Started</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  const renderFormStage = (currentView: Exclude<AuthView, 'welcome'>) => (
    <div className="relative flex flex-col justify-between min-h-[100dvh] w-full bg-[#F8FAF6] overflow-hidden pt-safe pl-safe pr-safe">
      <CornerBotanicalLeaves
        side="right"
        className="absolute -top-2 -right-3 w-32 min-[390px]:w-36 sm:w-44 opacity-95 z-10"
      />

      <div className="relative z-20 flex items-center justify-between px-3 min-[390px]:px-4 pt-2.5 min-[390px]:pt-4">
        <button
          type="button"
          onClick={() => {
            if (currentView === 'forgot' || currentView === 'register') {
              navigateTo('login');
            } else {
              navigateTo('welcome');
            }
          }}
          aria-label="Go back"
          className="w-11 h-11 rounded-full flex items-center justify-center text-[#14371D] hover:bg-[#1B4324]/8 active:scale-95 transition-all cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
      </div>

      <div className="relative z-20 flex-1 flex flex-col justify-center px-4 min-[390px]:px-6 sm:px-8 py-2 min-[390px]:py-3">
        <div className="w-full max-w-[380px] mx-auto">
          <AnimatePresence mode="wait">
            {currentView === 'login' && (
              <motion.div
                key="login"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="space-y-5"
              >
                <div className="text-center">
                  <AgroBotLogoMark size="md" />
                  <h2 className="mt-5 text-[30px] font-bold tracking-tight text-[#142F1C] leading-tight">
                    Welcome Back
                  </h2>
                  <p className="mt-1.5 text-[15px] text-[#354B3B]">
                    Sign in with your email and password to open your account
                  </p>
                </div>

                <form onSubmit={handleLoginSubmit} className="space-y-3.5 pt-1">
                  <div className={INPUT_WRAPPER}>
                    <Mail className="w-[18px] h-[18px] text-[#324938] absolute left-4 pointer-events-none" />
                    <input
                      ref={emailInputRef}
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email Address"
                      aria-label="Email Address"
                      className={INPUT_FIELD}
                    />
                  </div>

                  <div className={INPUT_WRAPPER}>
                    <Lock className="w-[18px] h-[18px] text-[#324938] absolute left-4 pointer-events-none" />
                    <input
                      ref={loginPasswordInputRef}
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                      aria-label="Password"
                      className={`${INPUT_FIELD} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1.5 w-10 h-10 rounded-full flex items-center justify-center text-[#5A6D60] hover:text-[#1B4324] transition-colors cursor-pointer"
                    >
                      {showPassword ? <Eye className="w-[18px] h-[18px]" /> : <EyeOff className="w-[18px] h-[18px]" />}
                    </button>
                  </div>

                  <div className="flex justify-end px-1">
                    <button
                      type="button"
                      onClick={() => navigateTo('forgot', { keepEmail: true })}
                      className="text-xs font-semibold text-[#1B4324] hover:underline py-1 cursor-pointer"
                    >
                      Forgot Password?
                    </button>
                  </div>

                  {renderFeedbackBanner()}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-12 rounded-full bg-[#1B4324] hover:bg-[#14331B] active:scale-[0.99] text-white font-semibold text-[15px] shadow-[0_10px_22px_-8px_rgba(27,67,36,0.55)] flex items-center justify-center gap-2 transition-all disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    {isLoading && activeAction === 'email' ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        <span>Login</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="relative flex items-center py-1">
                  <div className="flex-1 border-t border-[#DCE4DA]" />
                  <span className="px-3 text-xs font-medium text-[#5B6C60]">OR</span>
                  <div className="flex-1 border-t border-[#DCE4DA]" />
                </div>

                {renderSocialButtons()}

                <p className="text-center text-sm text-[#354B3B] pt-1">
                  Don&apos;t have an account?{' '}
                  <button
                    type="button"
                    onClick={() => navigateTo('register', { keepEmail: true })}
                    className="font-bold text-[#1B4324] hover:underline cursor-pointer"
                  >
                    Register
                  </button>
                </p>
              </motion.div>
            )}

            {currentView === 'register' && (
              <motion.div
                key="register"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="space-y-4"
              >
                <div className="text-center">
                  <AgroBotLogoMark size="md" />
                  <h2 className="mt-4 text-[29px] font-bold tracking-tight text-[#142F1C] leading-tight">
                    Create Account
                  </h2>
                  <p className="mt-1 text-[14px] text-[#354B3B]">
                    Register your AgroBot farm account, then sign in to open it
                  </p>
                </div>

                <form onSubmit={handleRegisterSubmit} className="space-y-3 pt-1">
                  <div className={INPUT_WRAPPER}>
                    <User className="w-[18px] h-[18px] text-[#324938] absolute left-4 pointer-events-none" />
                    <input
                      type="text"
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full Name"
                      aria-label="Full Name"
                      className={INPUT_FIELD}
                    />
                  </div>

                  <div className={INPUT_WRAPPER}>
                    <Mail className="w-[18px] h-[18px] text-[#324938] absolute left-4 pointer-events-none" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email Address"
                      aria-label="Email Address"
                      className={INPUT_FIELD}
                    />
                  </div>

                  <div className={INPUT_WRAPPER}>
                    <Phone className="w-[18px] h-[18px] text-[#324938] absolute left-4 pointer-events-none" />
                    <input
                      type="tel"
                      autoComplete="tel"
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      placeholder="Mobile Number (Optional)"
                      aria-label="Mobile Number"
                      className={INPUT_FIELD}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className={INPUT_WRAPPER}>
                      <Lock className="w-[18px] h-[18px] text-[#324938] absolute left-4 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create Password (min 6 chars)"
                        aria-label="Password"
                        className={`${INPUT_FIELD} pr-12`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 w-10 h-10 rounded-full flex items-center justify-center text-[#5A6D60] hover:text-[#1B4324] transition-colors cursor-pointer"
                      >
                        {showPassword ? <Eye className="w-[18px] h-[18px]" /> : <EyeOff className="w-[18px] h-[18px]" />}
                      </button>
                    </div>

                    {password.length > 0 && (
                      <div className="px-2 space-y-1">
                        <div className="grid grid-cols-4 gap-1">
                          {[1, 2, 3, 4].map((step) => (
                            <div
                              key={step}
                              className={`h-1 rounded-full transition-colors ${
                                passwordStrength.score >= step ? passwordStrength.color : 'bg-[#DCE4DA]'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-[11px] font-medium text-[#475E4E]">{passwordStrength.label}</p>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className={INPUT_WRAPPER}>
                      <ShieldCheck className="w-[18px] h-[18px] text-[#324938] absolute left-4 pointer-events-none" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm Password"
                        aria-label="Confirm Password"
                        className={`${INPUT_FIELD} pr-12`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute right-1.5 w-10 h-10 rounded-full flex items-center justify-center text-[#5A6D60] hover:text-[#1B4324] transition-colors cursor-pointer"
                      >
                        {showConfirmPassword ? (
                          <Eye className="w-[18px] h-[18px]" />
                        ) : (
                          <EyeOff className="w-[18px] h-[18px]" />
                        )}
                      </button>
                    </div>
                    {confirmPassword.length > 0 && (
                      <p
                        className={`px-2 text-[11px] font-medium ${
                          password === confirmPassword ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {password === confirmPassword ? 'Passwords match' : 'Passwords do not match yet'}
                      </p>
                    )}
                  </div>

                  {renderFeedbackBanner()}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-12 rounded-full bg-[#1B4324] hover:bg-[#14331B] active:scale-[0.99] text-white font-semibold text-[15px] shadow-[0_10px_22px_-8px_rgba(27,67,36,0.55)] flex items-center justify-center gap-2 transition-all disabled:opacity-60 cursor-pointer whitespace-nowrap mt-1"
                  >
                    {isLoading && activeAction === 'email' ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        <span>Create Account</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="relative flex items-center py-0.5">
                  <div className="flex-1 border-t border-[#DCE4DA]" />
                  <span className="px-3 text-xs font-medium text-[#5B6C60]">OR</span>
                  <div className="flex-1 border-t border-[#DCE4DA]" />
                </div>

                {renderSocialButtons()}

                <p className="text-center text-sm text-[#354B3B] pt-0.5">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => navigateTo('login', { keepEmail: true })}
                    className="font-bold text-[#1B4324] hover:underline cursor-pointer"
                  >
                    Login
                  </button>
                </p>
              </motion.div>
            )}

            {currentView === 'forgot' && (
              <motion.div
                key="forgot"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="space-y-5"
              >
                <div className="text-center">
                  <AgroBotLogoMark size="md" />
                  <h2 className="mt-5 text-[28px] font-bold tracking-tight text-[#142F1C] leading-tight">
                    Reset Password
                  </h2>
                  <p className="mt-1.5 text-sm text-[#354B3B] max-w-[300px] mx-auto">
                    Enter your registered email and we&apos;ll send you a reset link.
                  </p>
                </div>

                <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                  <div className={INPUT_WRAPPER}>
                    <Mail className="w-[18px] h-[18px] text-[#324938] absolute left-4 pointer-events-none" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email Address"
                      aria-label="Email Address"
                      className={INPUT_FIELD}
                    />
                  </div>

                  {renderFeedbackBanner()}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-12 rounded-full bg-[#1B4324] hover:bg-[#14331B] active:scale-[0.99] text-white font-semibold text-[15px] shadow-[0_10px_22px_-8px_rgba(27,67,36,0.55)] flex items-center justify-center gap-2 transition-all disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    {isLoading && activeAction === 'reset' ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        <span>Send Reset Link</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                <p className="text-center text-sm text-[#354B3B]">
                  Remembered your password?{' '}
                  <button
                    type="button"
                    onClick={() => navigateTo('login', { keepEmail: true })}
                    className="font-bold text-[#1B4324] hover:underline cursor-pointer"
                  >
                    Back to Login
                  </button>
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <RollingHillsFooter className="relative z-10 mt-1 shrink-0 pb-safe" />
    </div>
  );

  return (
    <div className="h-full w-full overflow-y-auto bg-[#EEF4EB] selection:bg-emerald-100 selection:text-emerald-900">
      <div className="min-h-full w-full sm:max-w-[430px] md:max-w-[480px] mx-auto bg-[#F8FAF6] sm:shadow-[0_0_40px_rgba(20,55,29,0.08)]">
        <AnimatePresence mode="wait">
          {view === 'welcome' ? (
            <motion.div
              key="app-welcome"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.2 }}
              className="min-h-[100dvh] w-full"
            >
              {renderWelcomeHero()}
            </motion.div>
          ) : (
            <motion.div
              key={`app-${view}`}
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.2 }}
              className="min-h-[100dvh] w-full"
            >
              {renderFormStage(view)}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
