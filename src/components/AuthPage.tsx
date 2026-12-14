import React, { useRef, useState } from 'react';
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
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  microsoftProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from '../services/firebase';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AgroBotLogoMark,
  CornerBotanicalLeaves,
  RollingHillsFooter,
  SunlitFarmlandIllustration,
} from './AuthArtwork';

interface AuthPageProps {
  onSuccess: () => void;
}

type AuthView = 'welcome' | 'login' | 'register' | 'forgot';

const FIREBASE_AUTH_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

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
  'w-full h-12 bg-transparent pl-12 pr-4 text-[15px] text-[#14261A] placeholder:text-[#78887D] outline-none rounded-full';

export const AuthPage: React.FC<AuthPageProps> = ({ onSuccess }) => {
  // On mobile, start at the Welcome screen; on desktop, the Welcome panel is always visible on the left while Login/Register is active on the right.
  const [mobileView, setMobileView] = useState<AuthView>('welcome');
  const [desktopFormView, setDesktopFormView] = useState<Exclude<AuthView, 'welcome'>>('login');

  const [isLoading, setIsLoading] = useState(false);
  const [activeAction, setActiveAction] = useState<'email' | 'google' | 'microsoft' | 'reset' | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [disabledProviderLabel, setDisabledProviderLabel] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const emailInputRef = useRef<HTMLInputElement>(null);

  const clearFeedback = () => {
    setError(null);
    setSuccessMessage(null);
    setDisabledProviderLabel(null);
  };

  const navigateTo = (nextView: AuthView) => {
    clearFeedback();
    setMobileView(nextView);
    if (nextView !== 'welcome') {
      setDesktopFormView(nextView);
    }
  };

  const ensureUserProfileDocument = async (
    uid: string,
    info: { email?: string | null; displayName?: string | null; mobileNumber?: string; photoURL?: string | null }
  ) => {
    try {
      const profileRef = doc(db, 'users', uid);
      const snap = await getDoc(profileRef);
      const trimmedPhone = info.mobileNumber?.trim().slice(0, 30);

      if (!snap.exists()) {
        const createPayload: Record<string, unknown> = {
          uid,
          email: (info.email || '').slice(0, 320),
          displayName: (info.displayName || '').slice(0, 200),
          location: 'Not Specified',
          typicalCrops: 'Not Specified',
          farmingPractices: 'Traditional / Sustainable',
          role: 'user',
          status: 'active',
          createdAt: serverTimestamp(),
          lastLogin: serverTimestamp(),
        };
        if (trimmedPhone) {
          createPayload.mobileNumber = trimmedPhone;
        }
        if (info.photoURL) {
          createPayload.photoURL = info.photoURL.slice(0, 2048);
        }
        await setDoc(profileRef, createPayload);
      } else {
        const updatePayload: Record<string, unknown> = {
          lastLogin: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (info.displayName) {
          updatePayload.displayName = info.displayName.slice(0, 200);
        }
        if (trimmedPhone) {
          updatePayload.mobileNumber = trimmedPhone;
        }
        if (info.photoURL) {
          updatePayload.photoURL = info.photoURL.slice(0, 2048);
        }
        await setDoc(profileRef, updatePayload, { merge: true });
      }
    } catch (profileErr) {
      // Never block sign-in if Firestore profile initialization encounters a transient error
      console.warn('Could not sync user profile document:', profileErr);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setIsLoading(true);
    setActiveAction('email');
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      await ensureUserProfileDocument(cred.user.uid, {
        email: cred.user.email,
        displayName: cred.user.displayName,
        photoURL: cred.user.photoURL,
      });
      onSuccess();
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setDisabledProviderLabel('Email/Password');
        setError(
          'Email/Password sign-in is not enabled in Firebase Console yet. You can continue with Google below or enable it in Firebase Authentication.'
        );
      } else if (
        code === 'auth/user-not-found' ||
        code === 'auth/wrong-password' ||
        code === 'auth/invalid-credential'
      ) {
        setError('Invalid email address or password. Please check your credentials and try again.');
      } else if (code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else if (code === 'auth/too-many-requests') {
        setError('Too many login attempts. Please wait a moment and try again.');
      } else {
        setError('Unable to sign in right now. Please try again or use Google sign-in.');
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

    if (!cleanName) {
      setError('Please enter your full name.');
      return;
    }
    if (!cleanEmail) {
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

    setIsLoading(true);
    setActiveAction('email');
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName });
      await ensureUserProfileDocument(cred.user.uid, {
        email: cred.user.email,
        displayName: cleanName,
        mobileNumber: cleanMobile,
        photoURL: cred.user.photoURL,
      });
      onSuccess();
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setDisabledProviderLabel('Email/Password');
        setError(
          'Email/Password registration is not enabled in Firebase Console yet. Continue with Google below or enable Email/Password in Firebase Authentication.'
        );
      } else if (code === 'auth/email-already-in-use') {
        setError('An account with this email already exists. Try logging in instead.');
      } else if (code === 'auth/weak-password') {
        setError('Please choose a stronger password (at least 6 characters).');
      } else if (code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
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
    setIsLoading(true);
    setActiveAction(providerType);
    try {
      const provider = providerType === 'google' ? googleProvider : microsoftProvider;
      const cred = await signInWithPopup(auth, provider);
      await ensureUserProfileDocument(cred.user.uid, {
        email: cred.user.email,
        displayName: cred.user.displayName,
        photoURL: cred.user.photoURL,
      });
      onSuccess();
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setError('Popup was blocked by your browser. Please allow popups for this site and try again.');
      } else if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
        setDisabledProviderLabel(providerType === 'microsoft' ? 'Microsoft' : 'Google');
        setError(
          providerType === 'microsoft'
            ? 'Microsoft sign-in is not enabled in this Firebase project yet. Use Continue with Google, or enable Microsoft in Firebase Console.'
            : 'Google sign-in is currently unavailable. Please try again.'
        );
      } else if (code === 'auth/account-exists-with-different-credential') {
        setError('An account already exists with this email using a different sign-in method.');
      } else {
        setError(
          providerType === 'microsoft'
            ? 'Microsoft sign-in failed. Please try Continue with Google or enable Microsoft in Firebase Console.'
            : 'Google sign-in failed. Please try again.'
        );
      }
    } finally {
      setIsLoading(false);
      setActiveAction(null);
    }
  };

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
          {disabledProviderLabel && (
            <div className="flex flex-wrap items-center gap-2 pl-6">
              <button
                type="button"
                onClick={() => handleSocialSignIn('google')}
                disabled={isLoading}
                className="px-3 py-1.5 bg-[#1B4324] text-white rounded-full text-[11px] font-semibold hover:bg-[#14331B] transition-colors whitespace-nowrap"
              >
                Continue with Google
              </button>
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
        </motion.div>
      )}
    </AnimatePresence>
  );

  const renderWelcomeHero = (isDesktopPanel: boolean) => (
    <div className="relative flex flex-col justify-between min-h-screen lg:min-h-full w-full bg-gradient-to-b from-[#F9FBF7] via-[#F4F8F0] to-[#E6F1DD] overflow-hidden">
      {/* Top-left botanical leaves matching the mockup */}
      <CornerBotanicalLeaves
        side="left"
        className="absolute -top-2 -left-4 w-36 sm:w-44 lg:w-48 opacity-95 z-10"
      />

      {/* Soft sunlight ambient halo */}
      <div
        className="pointer-events-none absolute top-0 right-0 w-72 h-72 rounded-full bg-[#DCEFD0]/55 blur-3xl"
        aria-hidden="true"
      />

      {/* Brand Hero Copy */}
      <div className="relative z-20 flex flex-col items-center text-center px-6 pt-16 sm:pt-20 lg:pt-16 pb-6">
        <AgroBotLogoMark size="lg" />

        <h1 className="mt-6 text-[42px] sm:text-[48px] font-bold tracking-tight text-[#14371D] leading-none">
          AgroBot
        </h1>

        <p className="mt-3 text-lg sm:text-xl font-medium text-[#1F3A26]">
          Your AI Farming Assistant
        </p>

        {/* Botanical leaf divider */}
        <div className="mt-5 flex items-center justify-center gap-3 w-full max-w-[230px]" aria-hidden="true">
          <div className="h-[1.5px] flex-1 bg-gradient-to-r from-transparent to-[#88B86A]" />
          <Leaf className="w-4 h-4 text-[#4B8A38] fill-[#4B8A38]/85 shrink-0" />
          <div className="h-[1.5px] flex-1 bg-gradient-to-l from-transparent to-[#88B86A]" />
        </div>

        <p className="mt-4 text-base sm:text-lg font-medium text-[#1E3323] leading-snug max-w-[280px] text-balance">
          Smarter Farming for a Greener Tomorrow
        </p>
      </div>

      {/* Sunlit Farmland Illustration + Anchored CTA */}
      <div className="relative w-full mt-auto">
        <SunlitFarmlandIllustration className="w-full min-h-[270px] sm:min-h-[320px] lg:min-h-[340px]" />

        <div className="absolute inset-x-0 bottom-7 sm:bottom-9 px-6 flex justify-center z-20">
          <button
            type="button"
            onClick={() => {
              if (isDesktopPanel) {
                navigateTo('login');
                setTimeout(() => emailInputRef.current?.focus(), 60);
              } else {
                navigateTo('login');
              }
            }}
            className="w-full max-w-[320px] h-[52px] rounded-full bg-[#1B4324] hover:bg-[#14331B] active:scale-[0.99] text-white font-semibold text-base tracking-tight shadow-[0_12px_28px_-6px_rgba(14,42,20,0.6)] flex items-center justify-center gap-2.5 transition-all cursor-pointer whitespace-nowrap"
          >
            <span>Get Started</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  const renderFormStage = (currentView: Exclude<AuthView, 'welcome'>, showBackToWelcome: boolean) => (
    <div className="relative flex flex-col justify-between min-h-screen lg:min-h-full w-full bg-[#F8FAF6] overflow-hidden">
      {/* Top-right botanical leaf cluster matching screens 2 & 3 */}
      <CornerBotanicalLeaves
        side="right"
        className="absolute -top-2 -right-3 w-36 sm:w-44 opacity-95 z-10"
      />

      {/* Top bar with working back button */}
      <div className="relative z-20 flex items-center justify-between px-5 sm:px-8 pt-5 sm:pt-7">
        {currentView === 'login' && !showBackToWelcome ? (
          <div className="w-11 h-11" />
        ) : (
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
        )}

        {/* Quick desktop switcher */}
        <div className="hidden lg:flex items-center gap-1 p-1 rounded-full bg-[#EDF3EA] border border-[#D8E4D5]">
          <button
            type="button"
            onClick={() => navigateTo('login')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              currentView === 'login' || currentView === 'forgot'
                ? 'bg-[#1B4324] text-white'
                : 'text-[#314A37] hover:text-[#14371D]'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => navigateTo('register')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              currentView === 'register'
                ? 'bg-[#1B4324] text-white'
                : 'text-[#314A37] hover:text-[#14371D]'
            }`}
          >
            Register
          </button>
        </div>
      </div>

      {/* Main Form Card Content */}
      <div className="relative z-20 flex-1 flex flex-col justify-center px-6 sm:px-10 py-4">
        <div className="w-full max-w-[400px] mx-auto">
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
                    Login to your AgroBot account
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
                      onClick={() => navigateTo('forgot')}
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

                {/* OR Divider */}
                <div className="relative flex items-center py-1">
                  <div className="flex-1 border-t border-[#DCE4DA]" />
                  <span className="px-3 text-xs font-medium text-[#5B6C60]">OR</span>
                  <div className="flex-1 border-t border-[#DCE4DA]" />
                </div>

                {/* Social Sign-In Buttons */}
                <div className="space-y-3">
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
                </div>

                <p className="text-center text-sm text-[#354B3B] pt-1">
                  Don&apos;t have an account?{' '}
                  <button
                    type="button"
                    onClick={() => navigateTo('register')}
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
                  <p className="mt-1 text-[15px] text-[#354B3B]">
                    Join AgroBot and grow smarter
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
                      placeholder="Mobile Number"
                      aria-label="Mobile Number"
                      className={INPUT_FIELD}
                    />
                  </div>

                  <div className={INPUT_WRAPPER}>
                    <Lock className="w-[18px] h-[18px] text-[#324938] absolute left-4 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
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

                  <div className={INPUT_WRAPPER}>
                    <Lock className="w-[18px] h-[18px] text-[#324938] absolute left-4 pointer-events-none" />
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
                        <span>Register</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                {/* OR Divider */}
                <div className="relative flex items-center py-0.5">
                  <div className="flex-1 border-t border-[#DCE4DA]" />
                  <span className="px-3 text-xs font-medium text-[#5B6C60]">OR</span>
                  <div className="flex-1 border-t border-[#DCE4DA]" />
                </div>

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

                <p className="text-center text-sm text-[#354B3B] pt-0.5">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => navigateTo('login')}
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
                    onClick={() => navigateTo('login')}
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

      {/* Layered Rolling Green Hills + Sprout Footer */}
      <RollingHillsFooter className="relative z-10 mt-2 shrink-0" />
    </div>
  );

  return (
    <div className="h-full w-full overflow-y-auto bg-[#F8FAF6] selection:bg-emerald-100 selection:text-emerald-900">
      {/* Mobile Flow (< lg): Welcome -> Login -> Register -> Forgot */}
      <div className="lg:hidden min-h-full w-full">
        <AnimatePresence mode="wait">
          {mobileView === 'welcome' ? (
            <motion.div
              key="mobile-welcome"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2 }}
              className="min-h-screen w-full"
            >
              {renderWelcomeHero(false)}
            </motion.div>
          ) : (
            <motion.div
              key={`mobile-${mobileView}`}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2 }}
              className="min-h-screen w-full"
            >
              {renderFormStage(mobileView, true)}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Desktop Split Layout (lg+): Full-height Welcome Farmland Hero on Left + Interactive Auth Stage on Right */}
      <div className="hidden lg:grid lg:grid-cols-2 min-h-screen w-full">
        <div className="border-r border-[#DDE7D9] flex flex-col">
          {renderWelcomeHero(true)}
        </div>
        <div className="flex flex-col">
          {renderFormStage(desktopFormView, false)}
        </div>
      </div>
    </div>
  );
};
