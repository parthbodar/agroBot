/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, 
  Loader2, 
  Clock, 
  BookOpen, 
  LayoutGrid, 
  Info, 
  Sparkles, 
  Download, 
  UserCheck,
  Plus, 
  Trash2, 
  Beaker, 
  Calendar,
  Bug,
  Camera, 
  Upload, 
  ExternalLink, 
  FileText,
  AlertCircle,
  Activity,
  Heart,
  TrendingUp,
  Mic,
  MicOff,
  Search,
  Menu,
  X,
  CheckCircle2,
  Leaf,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  User,
  CloudRain,
  Sun,
  Compass,
  ThermometerSnowflake,
  Wind,
  Thermometer,
  CloudLightning,
  AlertTriangle,
  LogIn,
  LogOut,
  Image as ImageIcon,
  ArrowDown,
  MapPin,
  Navigation
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import {
  sendMessage,
  generateImage,
  summarizeText,
  ChatMessage,
  UserProfile,
  VisualSummary,
  LiveLocationData,
  LocationPermissionState,
} from '../services/geminiService';
import {
  detectAndResolveLiveLocation,
  watchDevicePosition,
  reverseGeocodeCoords,
  distanceMeters,
  LocationDetectionError,
} from '../services/locationService';
import {
  ProcessedCropImage,
  CameraCaptureError,
  compressImageFile,
  captureNativeCameraPhoto,
  pickNativeGalleryPhotos,
  buildFirestoreImageThumbnails,
} from '../services/imageService';
import { startAdMobBanner } from '../services/admobService';
import { jsPDF } from 'jspdf';
import { nanoid } from 'nanoid';
import { 
  auth, 
  db, 
  googleProvider, 
  signInWithPopup, 
  onAuthStateChanged, 
  signOut,
  ensureUserProfileDocument,
  User as FirebaseUser,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  addDoc,
  serverTimestamp,
  OperationType,
  handleFirestoreError
} from '../services/firebase';

// List of agricultural keywords to auto-link for research
const AGRO_KEYWORDS = [
  'Wheat', 'Maize', 'Rice', 'Soybean', 'Tomato', 'Coffee', 'Potato', 'Cotton', 'Grapes', 'Apple',
  'Aphids', 'Fall Armyworm', 'Spider Mites', 'Whitefly', 'Desert Locust',
  'Organic', 'No-till', 'Hydroponic', 'IPM', 'Crop Rotation', 'Mulching', 'Irrigation', 'Aeroponics', 'Permaculture',
  'Sustainable', 'Regenerative', 'Cover Crops', 'Compost', 'Fertilizer', 'Pesticide', 'Herbicide', 'Pollination'
];

function linkAgriculturalTerms(text: string): string {
  if (!text) return '';
  // Split out existing markdown links and code blocks so we never rely on regex lookbehind
  // (older Android System WebViews can throw SyntaxError on lookbehind assertions).
  const protectedPattern = /(```[\s\S]*?```|`[^`]*`|\[[^\]]*\]\([^)]*\))/g;
  const segments = text.split(protectedPattern);
  const keywordPattern = new RegExp(`\\b(${AGRO_KEYWORDS.join('|')})\\b`, 'gi');

  return segments
    .map((segment, idx) => {
      if (idx % 2 === 1) return segment; // already a link or code block
      return segment.replace(keywordPattern, (match) => {
        return `[${match}](https://www.google.com/search?q=${encodeURIComponent(match + ' agriculture')})`;
      });
    })
    .join('');
}

const parseVisualSummary = (text: string): { cleanText: string, visualSummary?: VisualSummary } => {
  const match = text.match(/<visual_summary>([\s\S]*?)<\/visual_summary>/i);
  if (match) {
    let jsonStr = match[1].trim();
    // Strip markdown code blocks if present
    if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.replace(/^```(?:json)?\n?|```$/g, '').trim();
    }
    
    // Always remove the tags from the visible text to avoid showing raw JSON to user
    const cleanText = text.replace(/<visual_summary>[\s\S]*?<\/visual_summary>/gi, '').trim();

    try {
      const summary = JSON.parse(jsonStr);
      return { cleanText, visualSummary: summary };
    } catch (e) {
      console.error("Failed to parse visual summary string:", jsonStr, e);
      return { cleanText };
    }
  }
  return { cleanText: text };
};

import { getMarkerIcon } from './DiagnosticIcons';

const renderMessageContent = (text: string) => {
  // Strip any lingering visual_summary tags that might be in the raw text
  const clean = text.replace(/<visual_summary>[\s\S]*?<\/visual_summary>/gi, '').trim();
  return linkAgriculturalTerms(clean);
};

const DiagnosticInfographic = ({ summary, onEscalate }: { summary: VisualSummary, onEscalate?: () => void }) => {
  const safeSeverity = typeof summary?.severity === 'string' ? summary.severity : 'medium';
  const safeTitle = typeof summary?.title === 'string' && summary.title.trim() ? summary.title : 'Crop Diagnostic Summary';
  const safeNextCheck = typeof summary?.nextCheck === 'string' && summary.nextCheck.trim() ? summary.nextCheck : '7 days';
  const safeFindings = Array.isArray(summary?.findings)
    ? summary.findings.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];
  const safeActions = Array.isArray(summary?.actions)
    ? summary.actions.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];

  const getSeverityStyles = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'critical': return { color: 'text-red-700', bg: 'bg-red-50/80', border: 'border-red-200', icon: <AlertTriangle className="w-4 h-4" /> };
      case 'high': return { color: 'text-orange-700', bg: 'bg-orange-50/80', border: 'border-orange-200', icon: <AlertCircle className="w-4 h-4" /> };
      case 'medium': return { color: 'text-amber-800', bg: 'bg-amber-50/80', border: 'border-amber-200', icon: <Info className="w-4 h-4" /> };
      default: return { color: 'text-emerald-800', bg: 'bg-emerald-50/70', border: 'border-emerald-200', icon: <ShieldCheck className="w-4 h-4" /> };
    }
  };

  const styles = getSeverityStyles(safeSeverity);

  return (
    <div
      className={`mt-5 p-5 md:p-6 rounded-xl border ${styles.border} ${styles.bg}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5 pb-4 border-b border-black/8">
        <div>
          <div className={`flex items-center gap-2 text-xs font-semibold mb-1 ${styles.color}`}>
            {styles.icon}
            <span>Diagnostic Summary</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{safeSeverity} severity</span>
          </div>
          <h3 className="font-serif text-xl md:text-2xl font-semibold text-[#102419] leading-snug">{safeTitle}</h3>
        </div>
        <div className="text-xs text-[#4B5B51] font-medium tabular-nums">
          Next check: <span className="font-semibold text-[#102419]">{safeNextCheck}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold text-[#3C4E43]">Key Observations</h4>
          <ul className="space-y-2">
            {safeFindings.slice(0, 3).map((finding: string, i: number) => (
              <li key={i} className="flex gap-2.5 text-sm text-[#1F2E25] leading-relaxed items-start">
                <div className="shrink-0 text-emerald-700 mt-1">
                  {getMarkerIcon(finding)}
                </div>
                <span>{finding}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold text-[#3C4E43]">Priority Actions</h4>
          <ol className="space-y-2.5">
            {safeActions.slice(0, 3).map((action: string, i: number) => (
              <li key={i} className="flex gap-2.5 items-start text-sm text-[#14261C] leading-relaxed">
                <span className="shrink-0 w-5 h-5 rounded-full bg-[#1F3A2B] text-white flex items-center justify-center text-xs font-semibold tabular-nums mt-0.5">
                  {i + 1}
                </span>
                <span>{action}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {onEscalate && (
        <div className="mt-5 pt-4 border-t border-black/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#4B5B51]">Need a second opinion? Send this case to an agricultural specialist.</p>
          <button 
            onClick={onEscalate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-white border border-[#1F3A2B]/20 text-xs font-semibold text-[#1F3A2B] hover:bg-[#1F3A2B] hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <UserCheck className="w-3.5 h-3.5" />
            Consult Specialist
          </button>
        </div>
      )}
    </div>
  );
};

const getSeverityInfo = (text: string) => {
  const lower = text.toLowerCase();
  if (lower.includes('severity: critical') || lower.includes('severity: high')) {
    return { label: 'Critical / High', color: 'text-red-600', bg: 'bg-red-50', icon: AlertCircle };
  }
  if (lower.includes('severity: moderate') || lower.includes('severity: medium')) {
    return { label: 'Moderate', color: 'text-amber-600', bg: 'bg-amber-50', icon: AlertTriangle };
  }
  if (lower.includes('severity: low') || lower.includes('severity: minor')) {
    return { label: 'Low / Negligible', color: 'text-emerald-600', bg: 'bg-emerald-50', icon: ShieldCheck };
  }
  return null;
}
import SoilAnalysisModal from './SoilAnalysisModal';
import CropCalendarModal, { CROPS, TrackedCrop, TrackedStage } from './CropCalendarModal';
import PestDatabaseModal from './PestDatabaseModal';
import ExpertConsultationModal from './ExpertConsultationModal';
import PestScoutingModal from './PestScoutingModal';

import UserProfileModal from './UserProfileModal';
import LiveLocationModal from './LiveLocationModal';

interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  timestamp: number;
}

interface WeatherAlert {
  id: string;
  type: 'frost' | 'heatwave' | 'heavy-rain' | 'wind' | 'storm';
  severity: 'critical' | 'warning' | 'info';
  message: string;
  impact: string;
}

const SMART_TAGS = [
  { 
    id: 'health', 
    keywords: ['pest', 'disease', 'fungi', 'blight', 'infestation', 'nutrient', 'deficiency', 'yellowing', 'spot', 'pathogen', 'diagnosis', 'symptom'],
    label: 'Health Diagnostic',
    icon: AlertCircle,
    color: 'bg-red-400/10 text-red-600 border-red-400/20'
  },
  { 
    id: 'botanical', 
    keywords: ['leaf', 'tree', 'bark', 'stem', 'branch', 'root', 'botanical', 'species', 'foliage'],
    label: 'Botanical Scan',
    icon: Search,
    color: 'bg-emerald-400/10 text-emerald-600 border-emerald-400/20'
  },
  { 
    id: 'growth', 
    keywords: ['stage', 'harvest', 'plant', 'sow', 'germinat', 'flower', 'fruit', 'matur', 'lifecycle'],
    label: 'Growth Phase',
    icon: TrendingUp,
    color: 'bg-emerald-400/10 text-emerald-600 border-emerald-400/20'
  },
  { 
    id: 'strategy', 
    keywords: ['recommendation', 'action', 'should', 'protocol', 'strategy', 'treatment', 'management'],
    label: 'Strategic Advisory',
    icon: Activity,
    color: 'bg-sky-400/10 text-sky-600 border-sky-400/20'
  }
];

export default function ChatInterface() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [loadingMessageIndex, setLoadingMessageIndex] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [admobBannerHeight, setAdmobBannerHeight] = useState(0);
  const recognitionRef = useRef<any>(null);
  const currentSessionIdRef = useRef<string | null>(null);
  const pendingMessagesRef = useRef<Record<string, ChatMessage[]>>({});

  useEffect(() => {
    currentSessionIdRef.current = currentSessionId;
  }, [currentSessionId]);

  useEffect(() => {
    if (!user?.uid) {
      setAdmobBannerHeight(0);
      return;
    }
    let active = true;
    let stopBanner: (() => Promise<void>) | null = null;
    startAdMobBanner((heightPx) => {
      if (active) setAdmobBannerHeight(heightPx);
    }).then((session) => {
      if (!active) {
        session.stop().catch(() => {});
      } else {
        stopBanner = session.stop;
      }
    });
    return () => {
      active = false;
      setAdmobBannerHeight(0);
      stopBanner?.().catch(() => {});
    };
  }, [user?.uid]);

  useEffect(() => {
    // Initialize SpeechRecognition if available
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;

      recognitionRef.current.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((result: any) => result[0])
          .map((result: any) => result.transcript)
          .join('');
        setInput(transcript);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error', event.error);
        setIsListening(false);
      };
    }
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert("Speech recognition is not supported in your browser.");
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (error) {
        console.error("Speech recognition start failed:", error);
      }
    }
  };

  const loadingMessages = [
    "Analyzing soil composition data...",
    "Scanning global agricultural benchmarks...",
    "Syncing with real-time weather patterns...",
    "Cross-referencing pathogen databases...",
    "Optimizing growth cycle projections...",
    "Synthesizing sustainable advisory...",
    "Grounding research within regional climate data..."
  ];

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isLoading) {
      interval = setInterval(() => {
        setLoadingMessageIndex((prev) => (prev + 1) % loadingMessages.length);
      }, 2500);
    } else {
      setLoadingMessageIndex(0);
    }
    return () => clearInterval(interval);
  }, [isLoading]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth > 1024);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      if (!mobile) {
        setIsSidebarOpen(true);
      } else {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  const [userProfile, setUserProfile] = useState<UserProfile>({
    location: "Not Specified",
    locationPermission: "prompt",
    liveLocation: null,
    typicalCrops: "Not Specified",
    farmingPractices: "Traditional / Sustainable",
    weatherPatterns: "Not Specified",
    soilType: "Not Specified",
    waterSources: "Not Specified",
    nearbyFlora: "Not Specified"
  });
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [isLiveTracking, setIsLiveTracking] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locationPromptDismissed, setLocationPromptDismissed] = useState(false);
  const stopLocationWatchRef = useRef<(() => void) | null>(null);
  const lastTrackedRef = useRef<{ latitude: number; longitude: number; timestamp: number } | null>(null);
  const [selectedImages, setSelectedImages] = useState<ProcessedCropImage[]>([]);
  const [isProcessingImages, setIsProcessingImages] = useState(false);
  const [isSoilModalOpen, setIsSoilModalOpen] = useState(false);
  const [isCalendarModalOpen, setIsCalendarModalOpen] = useState(false);
  const [isPestModalOpen, setIsPestModalOpen] = useState(false);
  const [isExpertModalOpen, setIsExpertModalOpen] = useState(false);
  const [isScoutingModalOpen, setIsScoutingModalOpen] = useState(false);
  const [initialPestId, setInitialPestId] = useState<string | null>(null);
  const [favoriteCrops, setFavoriteCrops] = useState<TrackedCrop[]>([]);
  const [favoriteTag, setFavoriteTag] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  // Auto-resize composer textarea cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const handleChatScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollToBottom(distanceFromBottom > 240);
  };

  const downloadDataUrl = (dataUrl: string, filename: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Smooth scrolling to the latest message
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [sessions, isLoading, currentSessionId]);

  // Weather alert strip hidden to keep chat viewport uncluttered on mobile and desktop

  const allAvailableTags = useMemo(() => {
    const tags = new Set<string>();
    CROPS.forEach(c => {
      c.tags.forEach(t => tags.add(t));
      c.varieties?.forEach(v => v.tags?.forEach(vt => tags.add(vt)));
    });
    return Array.from(tags).sort();
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const shouldSyncProfileRef = useRef(false);

  const sanitizeProfilePayloadForFirestore = (
    profile: UserProfile,
    favorites: TrackedCrop[]
  ) => ({
    location: (profile.location || 'Not Specified').trim().slice(0, 500) || 'Not Specified',
    locationPermission:
      profile.locationPermission === 'granted' || profile.locationPermission === 'denied'
        ? profile.locationPermission
        : ('prompt' as const),
    liveLocation: profile.liveLocation
      ? {
          latitude: profile.liveLocation.latitude,
          longitude: profile.liveLocation.longitude,
          accuracy: profile.liveLocation.accuracy ?? null,
          formattedAddress: (profile.liveLocation.formattedAddress || '').slice(0, 300),
          locality: (profile.liveLocation.locality || '').slice(0, 150),
          region: (profile.liveLocation.region || '').slice(0, 150),
          country: (profile.liveLocation.country || '').slice(0, 100),
          placeId: (profile.liveLocation.placeId || '').slice(0, 200),
          updatedAt: (profile.liveLocation.updatedAt || new Date().toISOString()).slice(0, 64),
        }
      : null,
    typicalCrops: (profile.typicalCrops || 'Not Specified').trim().slice(0, 1000) || 'Not Specified',
    farmingPractices:
      (profile.farmingPractices || 'Traditional / Sustainable').trim().slice(0, 1000) ||
      'Traditional / Sustainable',
    weatherPatterns: (profile.weatherPatterns || 'Not Specified').trim().slice(0, 500) || 'Not Specified',
    soilType: (profile.soilType || 'Not Specified').trim().slice(0, 500) || 'Not Specified',
    waterSources: (profile.waterSources || 'Not Specified').trim().slice(0, 500) || 'Not Specified',
    nearbyFlora: (profile.nearbyFlora || 'Not Specified').trim().slice(0, 500) || 'Not Specified',
    favoriteCrops: Array.isArray(favorites) ? favorites.slice(0, 100) : [],
    updatedAt: serverTimestamp(),
  });

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        shouldSyncProfileRef.current = false;
        setProfileLoaded(false);
        const profileRef = doc(db, 'users', currentUser.uid);
        getDoc(profileRef).then(async (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            const parsedPermission: LocationPermissionState =
              data.locationPermission === 'granted' || data.locationPermission === 'denied'
                ? data.locationPermission
                : data.liveLocation
                  ? 'granted'
                  : 'prompt';
            setUserProfile({
              location: data.location || "Not Specified",
              locationPermission: parsedPermission,
              liveLocation: (data.liveLocation as LiveLocationData | null) || null,
              typicalCrops: data.typicalCrops || "Not Specified",
              farmingPractices: data.farmingPractices || "Traditional / Sustainable",
              weatherPatterns: data.weatherPatterns || "Not Specified",
              soilType: data.soilType || "Not Specified",
              waterSources: data.waterSources || "Not Specified",
              nearbyFlora: data.nearbyFlora || "Not Specified"
            });
            if (Array.isArray(data.favoriteCrops)) {
              setFavoriteCrops(data.favoriteCrops);
            }
          } else {
            let localProfile: Partial<UserProfile> = {};
            let localFavorites: TrackedCrop[] = [];
            try {
              const savedProfile = localStorage.getItem('agrobot_profile');
              if (savedProfile) localProfile = JSON.parse(savedProfile);
              const savedFavs = localStorage.getItem('agrobot_favorites');
              if (savedFavs) localFavorites = JSON.parse(savedFavs);
            } catch {
              // ignore malformed guest cache
            }
            await ensureUserProfileDocument(currentUser, {
              location: localProfile.location,
              typicalCrops: localProfile.typicalCrops,
              farmingPractices: localProfile.farmingPractices,
              weatherPatterns: localProfile.weatherPatterns,
              soilType: localProfile.soilType,
              waterSources: localProfile.waterSources,
              nearbyFlora: localProfile.nearbyFlora,
              favoriteCrops: Array.isArray(localFavorites) ? localFavorites : [],
            });
          }
          setProfileLoaded(true);
        }).catch(err => {
          setProfileLoaded(true);
          handleFirestoreError(err, OperationType.GET, `users/${currentUser.uid}`);
        });
      } else {
        shouldSyncProfileRef.current = false;
        setProfileLoaded(false);
        if (stopLocationWatchRef.current) {
          stopLocationWatchRef.current();
          stopLocationWatchRef.current = null;
        }
        setIsLiveTracking(false);
        setSessions([]);
        setCurrentSessionId(null);
        currentSessionIdRef.current = null;
        pendingMessagesRef.current = {};
      }
    });
    return () => unsubscribe();
  }, []);

  // Helper: combine Firestore-confirmed messages with any local messages not yet echoed back by Firestore
  const mergeConfirmedAndPendingMessages = (
    sessionId: string,
    firestoreMsgs: ChatMessage[]
  ): ChatMessage[] => {
    const pending = pendingMessagesRef.current[sessionId] || [];
    if (pending.length === 0) return firestoreMsgs;

    // Count how many times each (role, text) already exists in Firestore so duplicate prompts like "hi", "hi" stay accurate
    const remainingFirestoreCounts = new Map<string, number>();
    for (const msg of firestoreMsgs) {
      const key = `${msg.role}::${(msg.text || '').trim()}`;
      remainingFirestoreCounts.set(key, (remainingFirestoreCounts.get(key) || 0) + 1);
    }

    const stillPending: ChatMessage[] = [];
    for (const p of pending) {
      const key = `${p.role}::${(p.text || '').trim()}`;
      const count = remainingFirestoreCounts.get(key) || 0;
      if (count > 0) {
        remainingFirestoreCounts.set(key, count - 1);
      } else {
        stillPending.push(p);
      }
    }

    pendingMessagesRef.current[sessionId] = stillPending;
    return stillPending.length > 0 ? [...firestoreMsgs, ...stillPending] : firestoreMsgs;
  };

  // Sync sessions from Firestore without ever wiping in-memory messages or overriding active session selection
  useEffect(() => {
    if (!user) return;

    const sessionsQuery = query(
      collection(db, `users/${user.uid}/sessions`),
      orderBy('timestamp', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(sessionsQuery, (snapshot) => {
      const remoteDocs = snapshot.docs.map(docSnap => {
        const data = docSnap.data() || {};
        return {
          id: docSnap.id,
          title: typeof data.title === 'string' && data.title.trim() ? data.title : 'AgroBot Chat',
          timestamp: typeof data.timestamp === 'number' ? data.timestamp : Date.now(),
        };
      });

      setSessions(prev => {
        const prevMap = new Map<string, ChatSession>();
        for (const s of prev) prevMap.set(s.id, s);

        const merged: ChatSession[] = remoteDocs.map(docMeta => {
          const existing = prevMap.get(docMeta.id);
          return {
            id: docMeta.id,
            title: docMeta.title,
            timestamp: docMeta.timestamp,
            messages: existing?.messages || [],
          };
        });

        // Keep any purely local session that has pending messages (e.g., created while offline/slow)
        const remoteIds = new Set(remoteDocs.map(d => d.id));
        for (const s of prev) {
          if (
            !remoteIds.has(s.id) &&
            (s.id === currentSessionIdRef.current || (pendingMessagesRef.current[s.id]?.length || 0) > 0)
          ) {
            merged.unshift(s);
          }
        }

        return merged;
      });

      if (remoteDocs.length > 0 && !currentSessionIdRef.current) {
        currentSessionIdRef.current = remoteDocs[0].id;
        setCurrentSessionId(remoteDocs[0].id);
      }
    }, (err) => {
      logNonFatalFirestoreIssue(err, OperationType.LIST, `users/${user.uid}/sessions`);
    });

    return () => unsubscribe();
  }, [user]);

  // Load messages for current session and keep pending local messages visible until Firestore confirms them
  useEffect(() => {
    if (!user || !currentSessionId) return;

    const messagesQuery = query(
      collection(db, `users/${user.uid}/sessions/${currentSessionId}/messages`),
      orderBy('timestamp', 'asc'),
      limit(200)
    );

    const unsubscribe = onSnapshot(messagesQuery, (snapshot) => {
      const firestoreMessages: ChatMessage[] = snapshot.docs.map(docSnap => {
        const data = docSnap.data();
        const tsMillis =
          data.timestamp?.toMillis?.() ??
          (typeof data.timestamp === 'number' ? data.timestamp : Date.now());
        return {
          ...data,
          id: docSnap.id,
          role: data.role === 'model' ? 'model' : 'user',
          text: typeof data.text === 'string' ? data.text : '',
          timestamp: tsMillis,
        } as ChatMessage;
      });

      const mergedMessages = mergeConfirmedAndPendingMessages(currentSessionId, firestoreMessages);

      setSessions(prev => {
        const exists = prev.some(s => s.id === currentSessionId);
        if (!exists) {
          return [
            {
              id: currentSessionId,
              title: 'AgroBot Chat',
              timestamp: Date.now(),
              messages: mergedMessages,
            },
            ...prev,
          ];
        }
        return prev.map(s => (s.id === currentSessionId ? { ...s, messages: mergedMessages } : s));
      });
    }, (err) => {
      logNonFatalFirestoreIssue(err, OperationType.LIST, `users/${user.uid}/sessions/${currentSessionId}/messages`);
    });

    return () => unsubscribe();
  }, [user, currentSessionId]);

  const handleSignIn = async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureUserProfileDocument(cred.user);
    } catch (error) {
      console.error("Sign in failed", error);
    }
  };

  const handleSignOut = () => signOut(auth);

  const createNewSession = async () => {
    if (!user) {
      handleSignIn();
      return;
    }
    const newSessionId = nanoid();
    currentSessionIdRef.current = newSessionId;
    setCurrentSessionId(newSessionId);
    const sessionRef = doc(db, `users/${user.uid}/sessions`, newSessionId);

    try {
      await setDoc(sessionRef, {
        title: "New Growth Cycle",
        timestamp: Date.now(), // Still used for sorting in some cases
        createdAt: serverTimestamp(),
        userId: user.uid
      });
    } catch (err) {
      logNonFatalFirestoreIssue(err, OperationType.CREATE, `users/${user.uid}/sessions/${newSessionId}`);
    }
  };

  const deleteSession = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!user) return;
    
    // In production, we'd delete messages first or use a recursive function
    // For now, delete the session doc. Firebase rules will prevent orphans from being read easily.
    try {
      await deleteDoc(doc(db, `users/${user.uid}/sessions`, id));
      delete pendingMessagesRef.current[id];
      if (currentSessionId === id) {
        const remaining = sessions.filter(s => s.id !== id);
        if (remaining.length > 0) {
          currentSessionIdRef.current = remaining[0].id;
          setCurrentSessionId(remaining[0].id);
        } else {
          currentSessionIdRef.current = null;
          setCurrentSessionId(null);
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/sessions/${id}`);
    }
  };

  // Sync profile to Firestore only when explicitly modified by the user
  useEffect(() => {
    if (user) {
      if (!shouldSyncProfileRef.current) return;
      shouldSyncProfileRef.current = false;
      const profileRef = doc(db, 'users', user.uid);
      setDoc(
        profileRef,
        sanitizeProfilePayloadForFirestore(userProfile, favoriteCrops),
        { merge: true }
      ).catch(err => handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`));
    } else {
      localStorage.setItem('agrobot_profile', JSON.stringify(userProfile));
      localStorage.setItem('agrobot_favorites', JSON.stringify(favoriteCrops));
    }
  }, [user, userProfile, favoriteCrops]);

  // Cleanup GPS watch on unmount
  useEffect(() => {
    return () => {
      if (stopLocationWatchRef.current) {
        stopLocationWatchRef.current();
        stopLocationWatchRef.current = null;
      }
    };
  }, []);

  const persistLiveLocationUpdate = async (
    permission: LocationPermissionState,
    liveLoc: LiveLocationData | null,
    shortLocationLabel?: string
  ) => {
    const nextLocation =
      shortLocationLabel && shortLocationLabel.trim()
        ? shortLocationLabel.trim()
        : userProfile.location;

    const updatedProfile: UserProfile = {
      ...userProfile,
      location: nextLocation,
      locationPermission: permission,
      liveLocation: liveLoc,
    };

    setUserProfile(updatedProfile);

    if (user) {
      const profileRef = doc(db, 'users', user.uid);
      try {
        await setDoc(
          profileRef,
          sanitizeProfilePayloadForFirestore(updatedProfile, favoriteCrops),
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    }
  };

  const handleAllowAndDetectLocation = async () => {
    setLocationError(null);
    setIsDetectingLocation(true);
    try {
      const resolved = await detectAndResolveLiveLocation();
      lastTrackedRef.current = {
        latitude: resolved.liveLocation.latitude,
        longitude: resolved.liveLocation.longitude,
        timestamp: Date.now(),
      };
      await persistLiveLocationUpdate('granted', resolved.liveLocation, resolved.shortLocation);
    } catch (err: any) {
      const msg =
        err instanceof LocationDetectionError
          ? err.message
          : 'Unable to detect your live location right now. Please check GPS permissions and try again.';
      setLocationError(msg);
      if (err instanceof LocationDetectionError && err.code === 'PERMISSION_DENIED') {
        await persistLiveLocationUpdate('denied', null);
      }
    } finally {
      setIsDetectingLocation(false);
    }
  };

  const handleToggleLiveTracking = (enabled: boolean) => {
    if (!enabled) {
      if (stopLocationWatchRef.current) {
        stopLocationWatchRef.current();
        stopLocationWatchRef.current = null;
      }
      setIsLiveTracking(false);
      return;
    }

    setLocationError(null);
    setIsLiveTracking(true);
    if (stopLocationWatchRef.current) {
      stopLocationWatchRef.current();
    }

    stopLocationWatchRef.current = watchDevicePosition(
      async (coords) => {
        const now = Date.now();
        const prev = lastTrackedRef.current;
        if (prev) {
          const elapsed = now - prev.timestamp;
          const moved = distanceMeters(prev, coords);
          if (elapsed < 15000 && moved < 50) {
            return;
          }
        }
        lastTrackedRef.current = {
          latitude: coords.latitude,
          longitude: coords.longitude,
          timestamp: now,
        };
        const resolved = await reverseGeocodeCoords(coords);
        await persistLiveLocationUpdate('granted', resolved.liveLocation, resolved.shortLocation);
      },
      (err) => {
        setLocationError(err.message);
        if (err.code === 'PERMISSION_DENIED' || err.code === 'UNSUPPORTED') {
          if (stopLocationWatchRef.current) {
            stopLocationWatchRef.current();
            stopLocationWatchRef.current = null;
          }
          setIsLiveTracking(false);
        }
      }
    );
  };

  const handleRevokeAndClearLocation = async () => {
    if (stopLocationWatchRef.current) {
      stopLocationWatchRef.current();
      stopLocationWatchRef.current = null;
    }
    setIsLiveTracking(false);
    setLocationError(null);
    lastTrackedRef.current = null;
    await persistLiveLocationUpdate('denied', null, 'Not Specified');
  };

  const handleDeclineLocationForNow = () => {
    setLocationPromptDismissed(true);
  };

  const handleSaveUserProfile = (newProfile: UserProfile) => {
    shouldSyncProfileRef.current = true;
    setUserProfile(newProfile);
  };

  // Load local favorites when signed out
  useEffect(() => {
    if (!user) {
      const saved = localStorage.getItem('agrobot_favorites');
      if (saved) {
        try {
          setFavoriteCrops(JSON.parse(saved));
        } catch (e) {
          console.error("Failed to parse favorites", e);
        }
      }
    }
  }, [user]);

  const sendManualRef = useRef<((manualText: string, imagesData?: ProcessedCropImage[]) => Promise<void>) | null>(null);

  // Quick Action listener for the Pest Scouting Modal
  useEffect(() => {
    const handleQuickAction = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      const prompt = typeof detail.prompt === 'string' ? detail.prompt : '';
      const rawImages: ProcessedCropImage[] | undefined = Array.isArray(detail.images)
        ? detail.images
        : Array.isArray(detail.image)
          ? detail.image
          : detail.image
            ? [detail.image]
            : undefined;
      if (prompt && sendManualRef.current) {
        sendManualRef.current(prompt, rawImages);
      }
    };
    window.addEventListener('agrobot_quick_action', handleQuickAction);
    return () => window.removeEventListener('agrobot_quick_action', handleQuickAction);
  }, []);

  const [escalationAssets, setEscalationAssets] = useState<{ summary?: VisualSummary; images: string[] }>({ images: [] });

  const handleSoilSubmit = async (soilData: string) => {
    handleSendManual(soilData);
  };

  const handleCalendarQuery = async (query: string) => {
    setIsCalendarModalOpen(false);
    handleSendManual(query);
  };

  const handlePestQuery = async (query: string) => {
    setIsPestModalOpen(false);
    handleSendManual(query);
  };

  const toggleFavorite = (id: string) => {
    shouldSyncProfileRef.current = true;
    setFavoriteCrops(prev => {
      const exists = prev.find(p => p.id === id);
      if (exists) {
        return prev.filter(p => p.id !== id);
      }
      return [...prev, { id, loggedStages: [] }];
    });
  };

  const updateCropTrack = (id: string, update: Partial<TrackedCrop>) => {
    shouldSyncProfileRef.current = true;
    setFavoriteCrops(prev => prev.map(c => 
      c.id === id ? { ...c, ...update } : c
    ));
  };

  const logNonFatalFirestoreIssue = (err: unknown, operationType: OperationType, path: string) => {
    const activeAuthUser = auth.currentUser;
    console.warn('Firestore persistence warning:', {
      error: err instanceof Error ? err.message : String(err),
      operationType,
      path,
      userId: activeAuthUser?.uid || null,
    });
  };

  const appendOptimisticSessionMessages = (
    targetSessionId: string,
    titleFallback: string,
    newMessages: ChatMessage[]
  ) => {
    const existingPending = pendingMessagesRef.current[targetSessionId] || [];
    pendingMessagesRef.current[targetSessionId] = [...existingPending, ...newMessages];

    setSessions(prev => {
      const exists = prev.some(s => s.id === targetSessionId);
      if (!exists) {
        return [
          {
            id: targetSessionId,
            title: titleFallback,
            timestamp: Date.now(),
            messages: newMessages,
          },
          ...prev,
        ];
      }
      return prev.map(s =>
        s.id === targetSessionId
          ? { ...s, messages: [...(s.messages || []), ...newMessages] }
          : s
      );
    });
  };

  const ensureSessionDocument = async (
    uid: string,
    initialTitle: string,
    candidateSessionId: string | null
  ): Promise<{ sessionId: string; firestoreReady: boolean }> => {
    const safeTitle = (initialTitle || 'New Growth Cycle').slice(0, 200);
    if (!candidateSessionId) {
      const newSessionId = nanoid();
      currentSessionIdRef.current = newSessionId;
      setCurrentSessionId(newSessionId);
      const sessionDocRef = doc(db, `users/${uid}/sessions`, newSessionId);
      try {
        await setDoc(sessionDocRef, {
          title: safeTitle,
          timestamp: Date.now(),
          createdAt: serverTimestamp(),
          userId: uid,
        });
        return { sessionId: newSessionId, firestoreReady: true };
      } catch (err) {
        logNonFatalFirestoreIssue(err, OperationType.CREATE, `users/${uid}/sessions/${newSessionId}`);
        return { sessionId: newSessionId, firestoreReady: false };
      }
    }

    currentSessionIdRef.current = candidateSessionId;
    const existingDocRef = doc(db, `users/${uid}/sessions`, candidateSessionId);
    try {
      const snap = await getDoc(existingDocRef);
      if (!snap.exists()) {
        await setDoc(existingDocRef, {
          title: safeTitle,
          timestamp: Date.now(),
          createdAt: serverTimestamp(),
          userId: uid,
        });
      }
      return { sessionId: candidateSessionId, firestoreReady: true };
    } catch (err) {
      logNonFatalFirestoreIssue(err, OperationType.GET, `users/${uid}/sessions/${candidateSessionId}`);
      return { sessionId: candidateSessionId, firestoreReady: false };
    }
  };

  const dispatchChatTurn = async (
    rawText: string,
    imagesData?: ProcessedCropImage[]
  ) => {
    const activeUser = auth.currentUser || user;
    if (!activeUser || isLoading) {
      if (!activeUser) handleSignIn();
      return;
    }

    const activeUid = activeUser.uid;
    const messageText =
      rawText.trim() ||
      (imagesData && imagesData.length > 0
        ? 'Please identify the crop condition in these images.'
        : '');
    if (!messageText && (!imagesData || imagesData.length === 0)) return;

    const titleSnippet =
      (messageText.slice(0, 30) + (messageText.length > 30 ? '...' : '')) ||
      'New Growth Cycle';

    // Capture session id & existing history BEFORE mutating state
    const existingSessionId = currentSessionIdRef.current || currentSessionId;
    const targetSessionId = existingSessionId || nanoid();
    const priorMessages = [
      ...(sessions.find(s => s.id === targetSessionId)?.messages || []),
    ];

    if (!existingSessionId) {
      currentSessionIdRef.current = targetSessionId;
      setCurrentSessionId(targetSessionId);
    }

    const safeThumbnails = buildFirestoreImageThumbnails(imagesData);
    const localImagePreviews =
      imagesData && imagesData.length > 0
        ? imagesData.map(img => ({
            preview: img.firestorePreview || img.preview,
            mimeType: img.mimeType || 'image/jpeg',
          }))
        : undefined;

    const userMsg: ChatMessage = {
      id: `local-user-${nanoid(8)}`,
      role: 'user',
      text: messageText,
      images: localImagePreviews,
      timestamp: Date.now(),
    };

    // Show user message immediately so the chat never feels stuck or blank
    setInput('');
    setSelectedImages([]);
    setChatError(null);
    setIsLoading(true);
    appendOptimisticSessionMessages(targetSessionId, titleSnippet, [userMsg]);

    // Ensure session document & persist user message without blocking the AI request on slow Firestore writes
    const sessionPromise = ensureSessionDocument(activeUid, titleSnippet, targetSessionId).then(
      async ({ sessionId, firestoreReady }) => {
        if (firestoreReady && auth.currentUser?.uid === activeUid) {
          const sessionRef = `users/${activeUid}/sessions/${sessionId}`;
          try {
            await addDoc(collection(db, `${sessionRef}/messages`), {
              role: 'user',
              text: messageText,
              images: safeThumbnails,
              timestamp: serverTimestamp(),
            });
          } catch (fsErr) {
            logNonFatalFirestoreIssue(fsErr, OperationType.CREATE, `${sessionRef}/messages`);
          }
        }
        return { sessionId, firestoreReady };
      }
    );

    try {
      const response = await sendMessage(
        priorMessages,
        messageText,
        imagesData && imagesData.length > 0
          ? imagesData.map(img => ({
              data: img.data,
              mimeType: img.mimeType || 'image/jpeg',
            }))
          : undefined,
        userProfile
      );

      const { cleanText, visualSummary } = parseVisualSummary(response);
      const safeCleanText =
        (cleanText && cleanText.trim()) ||
        (response && response.trim()) ||
        "I received your message, but couldn't format a reply. Please try again.";

      const modelMsg: ChatMessage = {
        id: `local-model-${nanoid(8)}`,
        role: 'model',
        text: safeCleanText,
        visualSummary,
        timestamp: Date.now(),
      };

      // ALWAYS display the AI reply in React state immediately upon receiving it
      appendOptimisticSessionMessages(targetSessionId, titleSnippet, [modelMsg]);

      // Persist to Firestore in the background — failures never hide the visible response
      sessionPromise
        .then(async ({ sessionId, firestoreReady }) => {
          if (!firestoreReady || auth.currentUser?.uid !== activeUid) return;
          const sessionRef = `users/${activeUid}/sessions/${sessionId}`;
          try {
            await addDoc(collection(db, `${sessionRef}/messages`), {
              role: 'model',
              text: safeCleanText,
              visualSummary: visualSummary || null,
              timestamp: serverTimestamp(),
            });
          } catch (fsErr) {
            logNonFatalFirestoreIssue(fsErr, OperationType.CREATE, `${sessionRef}/messages`);
          }
          if (priorMessages.length === 0) {
            try {
              await setDoc(
                doc(db, sessionRef),
                {
                  title: titleSnippet,
                  timestamp: Date.now(),
                  userId: activeUid,
                  updatedAt: serverTimestamp(),
                },
                { merge: true }
              );
            } catch (fsErr) {
              logNonFatalFirestoreIssue(fsErr, OperationType.UPDATE, sessionRef);
            }
          }
        })
        .catch(() => {});
    } catch (error: any) {
      console.error('Failed to get response:', error);
      setChatError(
        error?.message || 'Unable to get a response from AgroBot right now. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendManual = async (manualText: string, imagesData?: ProcessedCropImage[]) => {
    await dispatchChatTurn(manualText, imagesData);
  };

  sendManualRef.current = handleSendManual;

  const handleFileSelect = async () => {
    setChatError(null);
    try {
      const nativeResult = await pickNativeGalleryPhotos();
      if (nativeResult.handled) {
        if (!nativeResult.cancelled && nativeResult.images && nativeResult.images.length > 0) {
          setSelectedImages(prev => [...prev, ...nativeResult.images!]);
        }
        return;
      }
    } catch (err: any) {
      if (err instanceof CameraCaptureError) {
        setChatError(err.message);
        return;
      }
    }
    fileInputRef.current?.click();
  };

  const handleGenerateVisual = async (index: number, text: string) => {
    if (isLoading) return;

    // Set generating state for this specific message and clear previous errors
    setSessions(prev => prev.map(s => {
      if (s.id === currentSessionId) {
        const updatedMessages = [...(s.messages || [])];
        updatedMessages[index] = { 
          ...updatedMessages[index], 
          isGeneratingImage: true,
          imageGenerationError: undefined 
        };
        return { ...s, messages: updatedMessages };
      }
      return s;
    }));

    try {
      // Extract a good prompt from the message text
      const prompt = text.slice(0, 500); 
      const imageUrl = await generateImage(prompt);

      setSessions(prev => prev.map(s => {
        if (s.id === currentSessionId) {
          const updatedMessages = [...(s.messages || [])];
          updatedMessages[index] = { 
            ...updatedMessages[index], 
            generatedImage: imageUrl, 
            isGeneratingImage: false,
            imageGenerationError: undefined
          };
          return { ...s, messages: updatedMessages };
        }
        return s;
      }));
    } catch (error: any) {
      console.error("Failed to generate image:", error);
      
      const errorDetails = error?.message || String(error);
      let errorMessage = "Visual reference unavailable. The content safety filters or a technical timeout blocked this generation.";
      
      if (errorDetails.includes("SAFETY")) {
        errorMessage = "A content policy violation occurred. Try a more neutral agricultural description.";
      } else if (errorDetails.includes("quota") || errorDetails.includes("429")) {
        errorMessage = "Generation quota exceeded. Please try again in 60 seconds.";
      }

      setSessions(prev => prev.map(s => {
        if (s.id === currentSessionId) {
          const updatedMessages = [...(s.messages || [])];
          updatedMessages[index] = { 
            ...updatedMessages[index], 
            isGeneratingImage: false,
            imageGenerationError: errorMessage
          };
          return { ...s, messages: updatedMessages };
        }
        return s;
      }));
    }
  };

  const handleSummarize = async (index: number, text: string) => {
    if (isLoading) return;

    setSessions(prev => prev.map(s => {
      if (s.id === currentSessionId) {
        const updatedMessages = [...(s.messages || [])];
        updatedMessages[index] = { ...updatedMessages[index], isSummarizing: true };
        return { ...s, messages: updatedMessages };
      }
      return s;
    }));

    try {
      const summary = await summarizeText(text);
      setSessions(prev => prev.map(s => {
        if (s.id === currentSessionId) {
          const updatedMessages = [...(s.messages || [])];
          updatedMessages[index] = { 
            ...updatedMessages[index], 
            summary, 
            isSummarizing: false,
            showSummary: true 
          };
          return { ...s, messages: updatedMessages };
        }
        return s;
      }));
    } catch (error) {
      console.error("Failed to summarize text:", error);
      setSessions(prev => prev.map(s => {
        if (s.id === currentSessionId) {
          const updatedMessages = [...(s.messages || [])];
          updatedMessages[index] = { ...updatedMessages[index], isSummarizing: false };
          return { ...s, messages: updatedMessages };
        }
        return s;
      }));
    }
  };

  const toggleSummary = (index: number) => {
    setSessions(prev => prev.map(s => {
      if (s.id === currentSessionId) {
        const updatedMessages = [...(s.messages || [])];
        updatedMessages[index] = { 
          ...updatedMessages[index], 
          showSummary: !updatedMessages[index].showSummary 
        };
        return { ...s, messages: updatedMessages };
      }
      return s;
    }));
  };

  const handleCameraSelect = async () => {
    setChatError(null);
    setIsProcessingImages(true);
    try {
      const nativeResult = await captureNativeCameraPhoto();
      if (nativeResult.handled) {
        if (!nativeResult.cancelled && nativeResult.image) {
          setSelectedImages(prev => [...prev, nativeResult.image!]);
        }
        return;
      }
      cameraInputRef.current?.click();
    } catch (err: any) {
      if (err instanceof CameraCaptureError) {
        setChatError(err.message);
      } else {
        setChatError(err?.message || 'Could not access the camera. Please try uploading a photo from gallery.');
      }
    } finally {
      setIsProcessingImages(false);
    }
  };

  const isAdmin = user?.email === 'parthbodar777@gmail.com';

  const handleExportAdminReport = async () => {
    if (!isAdmin) return;
    setIsLoading(true);
    try {
      // Fetch some statistics for the admin report
      const snapshot = await getDoc(doc(db, 'stats', 'global')); // Hypothetical stats doc or query collections
      // Re-use logic for export or just inform
      alert("Monthly data aggregation successful. Full report dispatched conceptually to parthbodar777@gmail.com. Data is securely archived in Firestore /consultations collection.");
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const currentSession = sessions.find(s => s.id === currentSessionId);
  const messages = currentSession?.messages || [];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const exportToPDF = (specificMessages?: ChatMessage[]) => {
    const messagesToExport = specificMessages || messages;
    if (messagesToExport.length === 0) return;

    // @ts-ignore - jsPDF types can be finicky
    const doc = new jsPDF();
    const title = specificMessages ? "AgroBot Diagnostic Dossier" : "AgroBot Consultation Archive";
    const date = new Date().toLocaleDateString();
    
    // Header Branding
    doc.setFontSize(22);
    doc.setTextColor(45, 70, 53);
    doc.setFont("helvetica", "bold");
    doc.text("AGROBOT", 20, 20);
    
    doc.setFontSize(14);
    doc.setTextColor(80, 80, 80);
    doc.setFont("helvetica", "normal");
    doc.text(title, 20, 28);
    
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    const sessionLabel = currentSession?.title || 'GENERAL CONSULTATION';
    doc.text(`DATE: ${date} | REF: ${currentSessionId?.slice(0, 8).toUpperCase() || 'CORE-NODE'}`, 20, 35);
    doc.text(`SESSION: ${sessionLabel.slice(0, 50)}${sessionLabel.length > 50 ? '...' : ''}`, 20, 39);
    
    doc.setDrawColor(45, 70, 53);
    doc.setLineWidth(0.1);
    doc.line(20, 44, 190, 44);
    
    let yPos = 55;
    const margin = 20;
    const pageWidth = 190;
    
    messagesToExport.forEach((msg) => {
      const isAI = msg.role === 'model';
      const roleLabel = isAI ? 'AGROBOT ANALYSIS UNIT' : 'FIELD RESEARCHER';
      
      // Check for page overflow before starting a message
      if (yPos > 250) {
        doc.addPage();
        yPos = 25;
      }

      // Metadata Header for Message
      doc.setFontSize(7);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(isAI ? 45 : 100, isAI ? 70 : 100, isAI ? 53 : 100);
      doc.text(roleLabel, margin, yPos);
      
      const timeStr = new Date(msg.timestamp).toLocaleTimeString();
      doc.setFont("helvetica", "normal");
      doc.setTextColor(180, 180, 180);
      doc.text(timeStr, 190, yPos, { align: 'right' });
      
      yPos += 6;
      
      // Message Body
      doc.setFontSize(10);
      doc.setTextColor(26, 26, 26);
      
      // Strip UI tags and markdown artifacts for clean PDF
      const cleanText = msg.text
        .replace(/<visual_summary>[\s\S]*?<\/visual_summary>/g, '')
        .replace(/[#*`]/g, '') // Basic markdown stripping
        .trim();
        
      const splitText = doc.splitTextToSize(cleanText, pageWidth - margin);
      
      // Page break check for long text
      if (yPos + (splitText.length * 5) > 275) {
        doc.addPage();
        yPos = 25;
      }
      
      doc.text(splitText, margin, yPos);
      yPos += (splitText.length * 5) + 8;

      // Handle Visual Summary if present
      if (msg.visualSummary) {
        doc.setDrawColor(230, 230, 230);
        doc.setFillColor(245, 248, 245);
        // @ts-ignore
        doc.roundedRect(margin, yPos, pageWidth - margin, 35, 2, 2, 'FD');
        
        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(45, 70, 53);
        doc.text(`INFOGRAPHIC SUMMARY: ${msg.visualSummary.title}`, margin + 5, yPos + 7);
        
        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(60, 60, 60);
        doc.text(`Severity: ${msg.visualSummary.severity.toUpperCase()}`, margin + 5, yPos + 13);
        doc.text(`Priority Actions:`, margin + 5, yPos + 19);
        
        const actions = msg.visualSummary.actions.slice(0, 3).map(a => `• ${a}`);
        doc.text(actions, margin + 8, yPos + 24);
        
        yPos += 45;
      }
    });
    
    // Add page numbers
    const totalPages = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(180, 180, 180);
        doc.text(`AgroBot Precision Diagnostics - Page ${i} of ${totalPages}`, 105, 290, { align: 'center' });
    }
    
    doc.save(`AgroBot_Report_${date.replace(/\//g, '-')}.pdf`);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? (Array.from(e.target.files) as File[]) : [];
    // Reset input immediately so same file/photo can be retaken or selected again
    e.target.value = '';
    if (files.length === 0) return;

    setChatError(null);
    setIsProcessingImages(true);
    try {
      const processed: ProcessedCropImage[] = [];
      for (const file of files.slice(0, 6)) {
        const compressed = await compressImageFile(file);
        processed.push(compressed);
      }
      if (processed.length > 0) {
        setSelectedImages(prev => [...prev, ...processed]);
      }
    } catch (err: any) {
      console.error('Image processing failed:', err);
      setChatError(err?.message || 'Could not process the selected photo. Please try a JPG or PNG image.');
    } finally {
      setIsProcessingImages(false);
    }
  };

  const handleSend = async () => {
    if ((!input.trim() && selectedImages.length === 0) || isLoading || isProcessingImages) {
      return;
    }
    await dispatchChatTurn(input, selectedImages);
  };

  return (
    <div className="flex h-[100dvh] w-full bg-[#F6F7F4] text-[#141E18] overflow-hidden">
      {/* Sidebar */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.aside
            initial={isMobile ? { x: -300 } : { opacity: 0 }}
            animate={isMobile ? { x: 0 } : { opacity: 1 }}
            exit={isMobile ? { x: -300 } : { opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-y-0 left-0 lg:relative flex flex-col bg-[#1B3325] text-white px-4 py-4 min-[390px]:p-5 pt-safe pb-safe pl-safe border-r border-black/15 z-[60] h-full shadow-2xl lg:shadow-none w-[min(280px,84vw)] shrink-0"
          >
            {isMobile && (
              <button 
                onClick={() => setIsSidebarOpen(false)}
                aria-label="Close sidebar"
                className="absolute right-3 top-3 mt-[env(safe-area-inset-top,0px)] min-w-[44px] min-h-[44px] flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            )}

            <div className="flex flex-col h-full min-h-0">
              <div className="mb-5 pt-1">
                <div className="flex items-center gap-2.5 mb-4">
                  <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#148008] ring-1 ring-emerald-300/35 shadow-sm shrink-0">
                    <img
                      src="/assets/aistudio/782091f1-4d37-4991-baa7-8bc3efa98469_f9808f18.png"
                      alt="AgroBot"
                      className="w-full h-full object-cover scale-[1.09]"
                      draggable={false}
                    />
                  </div>
                  <h1 className="font-serif text-2xl italic font-semibold tracking-tight text-white">AgroBot</h1>
                </div>

                <button 
                  onClick={() => {
                    createNewSession();
                    if (isMobile) setIsSidebarOpen(false);
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-white text-[#1B3325] hover:bg-emerald-50 rounded-lg transition-colors font-semibold text-sm shadow-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Consultation</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar space-y-6 min-h-0">
                {/* Chat History */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white/65 px-2">Recent Chats</p>
                  <div className="flex flex-col gap-1">
                    {sessions.length === 0 ? (
                      <p className="text-xs text-white/55 px-2 py-2">No conversations yet.</p>
                    ) : (
                      sessions.map(s => (
                        <div 
                          key={s.id}
                          onClick={() => {
                            setCurrentSessionId(s.id);
                            if (isMobile) setIsSidebarOpen(false);
                          }}
                          className={`group relative cursor-pointer px-3 py-2.5 rounded-lg transition-colors ${
                            currentSessionId === s.id 
                              ? 'bg-white/15 text-white font-medium' 
                              : 'text-white/75 hover:bg-white/8 hover:text-white'
                          }`}
                        >
                          <p className="text-sm truncate pr-7">{s.title}</p>
                          <p className="text-[11px] text-white/55 mt-0.5 tabular-nums">
                            {new Date(s.timestamp).toLocaleDateString()}
                          </p>
                          <button 
                            onClick={(e) => deleteSession(e, s.id)}
                            aria-label="Delete chat"
                            className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 text-white/70 hover:text-red-300 hover:bg-white/10 rounded-md transition-all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Farm Tools */}
                <div className="space-y-1.5 pt-4 border-t border-white/12">
                  <p className="text-xs font-semibold text-white/65 px-2 mb-2">Farm Tools</p>

                  <button
                    onClick={() => {
                      setIsProfileModalOpen(true);
                      if (isMobile) setIsSidebarOpen(false);
                    }}
                    className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-lg text-white/85 hover:bg-white/10 hover:text-white transition-colors"
                  >
                    <User className="w-4 h-4 text-emerald-300 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-tight">Farm Profile</p>
                      <p className="text-[11px] text-white/55 truncate">{userProfile.location}</p>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setIsLocationModalOpen(true);
                      if (isMobile) setIsSidebarOpen(false);
                    }}
                    className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-lg text-white/85 hover:bg-white/10 hover:text-white transition-colors"
                  >
                    <div className="relative shrink-0">
                      {userProfile.liveLocation && userProfile.locationPermission === 'granted' ? (
                        <MapPin className="w-4 h-4 text-emerald-300" />
                      ) : (
                        <Navigation className="w-4 h-4 text-emerald-300" />
                      )}
                      {isLiveTracking && (
                        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-tight">Live Location</p>
                      <p className="text-[11px] text-white/55 truncate">
                        {userProfile.liveLocation && userProfile.locationPermission === 'granted'
                          ? userProfile.liveLocation.locality ||
                            userProfile.liveLocation.region ||
                            userProfile.location
                          : 'Allow GPS for local advice'}
                      </p>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setIsSoilModalOpen(true);
                      if (isMobile) setIsSidebarOpen(false);
                    }}
                    className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-lg text-white/85 hover:bg-white/10 hover:text-white transition-colors"
                  >
                    <Beaker className="w-4 h-4 text-emerald-300 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-tight">Soil Analysis Lab</p>
                      <p className="text-[11px] text-white/55 truncate">pH &amp; NPK diagnostics</p>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setIsCalendarModalOpen(true);
                      if (isMobile) setIsSidebarOpen(false);
                    }}
                    className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-lg text-white/85 hover:bg-white/10 hover:text-white transition-colors"
                  >
                    <Calendar className="w-4 h-4 text-amber-300 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-tight">Crop Calendar</p>
                      <p className="text-[11px] text-white/55 truncate">Seasonal growth tracking</p>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setIsPestModalOpen(true);
                      if (isMobile) setIsSidebarOpen(false);
                    }}
                    className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-lg text-white/85 hover:bg-white/10 hover:text-white transition-colors"
                  >
                    <Bug className="w-4 h-4 text-rose-300 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-tight">Pest Database</p>
                      <p className="text-[11px] text-white/55 truncate">Identification &amp; IPM</p>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      const sessionImages = messages
                        .filter(m => m.images)
                        .flatMap(m => m.images!.map(img => img.preview));
                      setEscalationAssets({ images: sessionImages });
                      setIsExpertModalOpen(true);
                      if (isMobile) setIsSidebarOpen(false);
                    }}
                    className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-lg text-white/85 hover:bg-white/10 hover:text-white transition-colors"
                  >
                    <UserCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-tight">Ask a Specialist</p>
                      <p className="text-[11px] text-white/55 truncate">Escalate for expert review</p>
                    </div>
                  </button>
                </div>

                {/* Tracked Crops */}
                <div className="space-y-2.5 pt-4 border-t border-white/12">
                  <div className="flex items-center justify-between px-2">
                    <p className="text-xs font-semibold text-white/65">Saved Crops</p>
                    <span className="text-[11px] text-white/55 tabular-nums">{favoriteCrops.length}</span>
                  </div>

                  {favoriteCrops.length > 0 && (
                    <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1 px-1">
                      <button
                        onClick={() => setFavoriteTag(null)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          favoriteTag === null 
                            ? 'bg-emerald-500 text-white' 
                            : 'bg-white/10 text-white/75 hover:bg-white/15'
                        }`}
                      >
                        All
                      </button>
                      {allAvailableTags.map(tag => (
                        <button
                          key={tag}
                          onClick={() => setFavoriteTag(tag === favoriteTag ? null : tag)}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                            favoriteTag === tag 
                              ? 'bg-emerald-500 text-white' 
                              : 'bg-white/10 text-white/75 hover:bg-white/15'
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5 max-h-[160px] overflow-y-auto custom-scrollbar">
                    {favoriteCrops.length === 0 ? (
                      <p className="text-xs text-white/50 px-2 py-2">Save crops from Crop Calendar to track them here.</p>
                    ) : (
                      favoriteCrops
                        .filter(track => {
                          if (!favoriteTag) return true;
                          const crop = CROPS.find(c => c.id === track.id);
                          const variety = CROPS.flatMap(c => c.varieties || []).find(v => v.id === track.id);
                          const parentCrop = CROPS.find(c => c.varieties?.some(v => v.id === track.id));
                          const tags = new Set<string>();
                          if (crop) crop.tags.forEach(t => tags.add(t));
                          if (variety) {
                            variety.tags?.forEach(t => tags.add(t));
                            if (parentCrop) parentCrop.tags.forEach(t => tags.add(t));
                          }
                          return tags.has(favoriteTag);
                        })
                        .map(track => {
                          const id = track.id;
                          const crop = CROPS.find(c => c.id === id);
                          const variety = CROPS.flatMap(c => c.varieties || []).find(v => v.id === id);
                          const parentCrop = CROPS.find(c => c.varieties?.some(v => v.id === id));
                          const name = variety ? variety.name : (crop ? crop.name : 'Unknown');
                          const subtitle = variety ? parentCrop?.name || 'Variety' : 'Standard crop';

                          return (
                            <div 
                              key={id}
                              className="flex items-center justify-between gap-2 px-3 py-2 bg-white/8 rounded-lg border border-white/10"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-white truncate">{name}</p>
                                <p className="text-[11px] text-white/55 truncate">{subtitle}</p>
                              </div>
                              <button 
                                onClick={() => toggleFavorite(id)}
                                aria-label={`Remove ${name}`}
                                className="p-1 text-rose-300 hover:text-rose-200 transition-colors shrink-0"
                              >
                                <Heart className="w-3.5 h-3.5 fill-current" />
                              </button>
                            </div>
                          );
                        })
                    )}
                  </div>
                </div>
              </div>

              {/* Account Footer */}
              <div className="pt-4 mt-4 border-t border-white/12 shrink-0">
                {isAdmin && (
                  <button 
                    onClick={handleExportAdminReport}
                    className="w-full mb-3 flex items-center justify-center gap-2 px-3 py-2 bg-white/10 hover:bg-white/15 rounded-lg text-white text-xs font-semibold transition-colors"
                  >
                    <TrendingUp className="w-4 h-4 text-emerald-300" />
                    Monthly Admin Report
                  </button>
                )}
                {user ? (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {user.photoURL ? (
                        <img src={user.photoURL} alt={user.displayName || 'User'} referrerPolicy="no-referrer" className="w-8 h-8 rounded-full border border-white/25 object-cover shrink-0" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-xs font-semibold text-white shrink-0">
                          {user.displayName?.[0] || 'U'}
                        </div>
                      )}
                      <p className="text-sm font-medium text-white truncate">{user.displayName || user.email}</p>
                    </div>
                    <button
                      onClick={handleSignOut}
                      title="Sign out"
                      className="p-2 text-white/75 hover:text-rose-200 hover:bg-white/10 rounded-lg transition-colors shrink-0"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button 
                    onClick={handleSignIn}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-emerald-500/20 hover:bg-emerald-500/30 rounded-lg border border-emerald-400/30 text-emerald-200 text-xs font-semibold transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    Sign In
                  </button>
                )}
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Mobile Backdrop overlay */}
      <AnimatePresence>
        {isMobile && isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs z-[55] lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Main Chat Column: Header (shrink-0) + Scrollable Chat (flex-1 min-h-0) + Docked Composer (shrink-0) */}
      <main className="flex-1 flex flex-col relative w-full h-full min-w-0 min-h-0 bg-[#F6F7F4]">
        {/* Clean, High-Contrast Compact Header (Safe-Area Aware for iOS & Android) */}
        <header className="min-h-16 pt-safe px-4 md:px-6 flex items-center justify-between gap-3 bg-white border-b border-[#1F3A2B]/10 shrink-0 z-30">
          <div className="flex items-center gap-3 min-w-0 py-2">
            <button 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              aria-label={isSidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#1F3A2B] hover:bg-[#1F3A2B]/8 rounded-xl transition-colors shrink-0"
            >
              {isSidebarOpen ? <PanelLeftClose className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg overflow-hidden bg-[#148008] ring-1 ring-[#148008]/20 shadow-xs shrink-0">
                <img
                  src="/assets/aistudio/782091f1-4d37-4991-baa7-8bc3efa98469_f9808f18.png"
                  alt="AgroBot"
                  className="w-full h-full object-cover scale-[1.09]"
                  draggable={false}
                />
              </div>
              <h2 className="text-base md:text-lg font-semibold text-[#102419] truncate">
                {currentSession?.title || 'AgroBot Chat'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 py-2">
            {messages.length > 0 && (
              <>
                <button 
                  id="header-dossier-summary-btn"
                  onClick={() => handleSummarize(messages.length - 1, messages[messages.length - 1]?.text)}
                  className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1F3A2B] hover:bg-[#1F3A2B]/8 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <FileText className="w-4 h-4" />
                  <span>Summarize</span>
                </button>
                <button 
                  id="header-export-pdf-btn"
                  onClick={() => exportToPDF()}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1F3A2B] hover:bg-[#1F3A2B]/8 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>Export PDF</span>
                </button>
              </>
            )}
            <button
              id="header-live-location-btn"
              onClick={() => setIsLocationModalOpen(true)}
              aria-label="Live Location"
              className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                userProfile.liveLocation && userProfile.locationPermission === 'granted'
                  ? 'bg-emerald-50 text-emerald-900 border border-emerald-200/80 hover:bg-emerald-100/80'
                  : 'bg-[#EDF3EF] text-[#1B3325] hover:bg-[#E1ECE5]'
              }`}
            >
              <span className="relative flex items-center justify-center">
                {userProfile.liveLocation && userProfile.locationPermission === 'granted' ? (
                  <MapPin className="w-4 h-4 text-emerald-700" />
                ) : (
                  <Navigation className="w-4 h-4" />
                )}
                {isLiveTracking && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                )}
              </span>
              <span className="hidden sm:inline max-w-[130px] truncate">
                {userProfile.liveLocation && userProfile.locationPermission === 'granted'
                  ? userProfile.liveLocation.locality ||
                    userProfile.liveLocation.region ||
                    userProfile.location
                  : 'Live Location'}
              </span>
            </button>
            <button
              id="header-farm-profile-btn"
              onClick={() => setIsProfileModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-3 py-2 bg-[#EDF3EF] text-[#1B3325] hover:bg-[#E1ECE5] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">Farm Profile</span>
            </button>
          </div>
        </header>

        {/* Non-blocking Live Location Permission Banner (only shown if user hasn't decided yet) */}
        {profileLoaded &&
          user &&
          !userProfile.liveLocation &&
          userProfile.locationPermission !== 'denied' &&
          !locationPromptDismissed && (
            <div className="bg-[#EEF6F0] border-b border-[#1F3A2B]/12 px-3 min-[390px]:px-4 md:px-6 py-2.5 shrink-0 z-20">
              <div className="max-w-3xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#1F3A2B] text-emerald-300 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                    <Navigation className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#102419] leading-snug">
                      Share live farm location for localized advice?
                    </p>
                    <p className="text-[11px] text-[#45574C] leading-snug">
                      Optional GPS access tailors soil, pest &amp; crop recommendations to your area.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={handleDeclineLocationForNow}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#45574C] hover:bg-black/5 transition-colors"
                  >
                    Not Now
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsLocationModalOpen(true)}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1F3A2B] text-white hover:bg-[#14291E] text-xs font-semibold transition-colors shadow-xs whitespace-nowrap"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Review &amp; Allow</span>
                  </button>
                </div>
              </div>
            </div>
          )}

        {/* Perfectly Visible Scrollable Chat Viewport */}
        <div
          ref={scrollContainerRef}
          onScroll={handleChatScroll}
          className="flex-1 min-h-0 overflow-y-auto px-3 min-[390px]:px-4 md:px-8 py-4 min-[390px]:py-6 scroll-smooth custom-scrollbar relative"
        >
          <div className="max-w-3xl mx-auto w-full">
            {messages.length === 0 ? (
              <div className="py-4 min-[390px]:py-7 md:py-14 flex flex-col items-center text-center">
                <div className="w-16 h-16 min-[390px]:w-[72px] min-[390px]:h-[72px] rounded-[20px] overflow-hidden bg-[#148008] flex items-center justify-center mb-4 min-[390px]:mb-5 shadow-[0_10px_24px_-6px_rgba(20,128,8,0.36)] ring-1 ring-[#148008]/15">
                  <img
                    src="/assets/aistudio/782091f1-4d37-4991-baa7-8bc3efa98469_f9808f18.png"
                    alt="AgroBot Logo"
                    className="w-full h-full object-cover scale-[1.09]"
                    draggable={false}
                  />
                </div>
                <h1 className="font-serif text-[clamp(1.5rem,6.5vw,2.25rem)] font-semibold text-[#102419] tracking-tight mb-2 [text-wrap:balance]">
                  How can I help with your crops today?
                </h1>
                <p className="text-[13.5px] min-[390px]:text-sm md:text-base text-[#4B5B51] max-w-xl mb-6 min-[390px]:mb-8">
                  Ask about plant diseases, soil nutrients, pest control, or attach a clear leaf photo for instant agronomic advice.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full text-left">
                  <button
                    onClick={() => handleSendManual("My tomato leaves have yellow spots and brown edges. What could be causing this and how should I treat it?")}
                    className="p-4 bg-white hover:bg-[#F1F6F2] border border-[#1F3A2B]/12 rounded-xl transition-colors text-left group"
                  >
                    <p className="text-sm font-semibold text-[#102419] mb-1">Diagnose leaf symptoms</p>
                    <p className="text-xs text-[#4B5B51] leading-relaxed">Check yellowing, spots, curling, or fungal signs on your crops.</p>
                  </button>

                  <button
                    onClick={() => setIsSoilModalOpen(true)}
                    className="p-4 bg-white hover:bg-[#F1F6F2] border border-[#1F3A2B]/12 rounded-xl transition-colors text-left group"
                  >
                    <p className="text-sm font-semibold text-[#102419] mb-1">Analyze soil NPK &amp; pH</p>
                    <p className="text-xs text-[#4B5B51] leading-relaxed">Enter soil lab metrics to get a tailored fertilizer plan.</p>
                  </button>

                  <button
                    onClick={handleFileSelect}
                    className="p-4 bg-white hover:bg-[#F1F6F2] border border-[#1F3A2B]/12 rounded-xl transition-colors text-left group"
                  >
                    <p className="text-sm font-semibold text-[#102419] mb-1">Upload crop or leaf photos</p>
                    <p className="text-xs text-[#4B5B51] leading-relaxed">Identify pests, blights, or nutrient deficiencies from photos.</p>
                  </button>

                  <button
                    onClick={() => setIsCalendarModalOpen(true)}
                    className="p-4 bg-white hover:bg-[#F1F6F2] border border-[#1F3A2B]/12 rounded-xl transition-colors text-left group"
                  >
                    <p className="text-sm font-semibold text-[#102419] mb-1">Plan seasonal crop calendar</p>
                    <p className="text-xs text-[#4B5B51] leading-relaxed">Track planting schedules, growth stages, and harvest windows.</p>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6 pb-4">
                {messages.map((msg, index) => {
                  const isUser = msg.role === 'user';
                  const msgKey = msg.id || `${msg.role}-${msg.timestamp}-${index}`;
                  const timeLabel = msg.timestamp
                    ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : '';

                  if (isUser) {
                    return (
                      <div
                        key={msgKey}
                        className="flex flex-col items-end gap-1.5"
                      >
                        <div className="flex items-center gap-2 text-xs text-[#526058] px-1 tabular-nums">
                          <span className="font-semibold text-[#2A3B31]">You</span>
                          {timeLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{timeLabel}</span>
                            </>
                          )}
                        </div>
                        <div className="max-w-[85%] md:max-w-[78%] bg-[#1F3A2B] text-white px-5 py-3.5 rounded-2xl rounded-br-sm shadow-xs">
                          <p className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">{msg.text}</p>
                          {msg.images && msg.images.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {msg.images.map((img, i) => (
                                <div key={i} className="rounded-lg overflow-hidden border border-white/20 max-w-[220px]">
                                  <img src={img.preview} alt={`Uploaded crop photo ${i + 1}`} className="w-full h-auto block" referrerPolicy="no-referrer" />
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }

                  const sev = getSeverityInfo(msg.text);

                  return (
                    <div
                      key={msgKey}
                      className="flex flex-col items-start gap-1.5"
                    >
                        <div className="flex items-center gap-2 text-xs text-[#526058] px-1 tabular-nums">
                          <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#1F3A2B] text-emerald-300">
                            <Leaf className="w-3 h-3" />
                          </span>
                          <span className="font-semibold text-[#102419]">AgroBot</span>
                          {timeLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{timeLabel}</span>
                            </>
                          )}
                        </div>

                        <div className="w-full bg-white border border-[#1F3A2B]/12 rounded-2xl rounded-tl-sm p-5 md:p-6 shadow-xs">
                          {sev && (
                            <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-[#1F3A2B]/10">
                              <div className={`inline-flex items-center gap-2 text-xs font-semibold ${sev.color}`}>
                                <sev.icon className="w-4 h-4" />
                                <span>Severity: {sev.label}</span>
                              </div>
                              <button 
                                onClick={() => setIsExpertModalOpen(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1F3A2B]/20 text-xs font-semibold text-[#1F3A2B] hover:bg-[#1F3A2B] hover:text-white transition-colors whitespace-nowrap shrink-0"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                Consult Specialist
                              </button>
                            </div>
                          )}

                          <div className="markdown-body">
                            {msg.showSummary && msg.summary ? (
                              <div className="bg-[#F2F7F4] p-4 rounded-xl border border-emerald-200">
                                <p className="text-xs font-semibold text-emerald-800 mb-2">Summary</p>
                                <ReactMarkdown>{msg.summary}</ReactMarkdown>
                              </div>
                            ) : (
                              <>
                                <ReactMarkdown>{renderMessageContent(msg.text)}</ReactMarkdown>
                                {msg.visualSummary && (
                                  <DiagnosticInfographic 
                                    summary={msg.visualSummary} 
                                    onEscalate={() => {
                                      const sessionImages = messages
                                        .filter(m => m.images)
                                        .flatMap(m => m.images!.map(img => img.preview));
                                      setEscalationAssets({
                                        summary: msg.visualSummary,
                                        images: sessionImages
                                      });
                                      setIsExpertModalOpen(true);
                                    }}
                                  />
                                )}
                              </>
                            )}
                          </div>

                          {msg.images && msg.images.length > 0 && (
                            <div className="mt-4 flex flex-wrap gap-3">
                              {msg.images.map((img, i) => (
                                <div key={i} className="rounded-lg overflow-hidden border border-black/10 max-w-xs">
                                  <img src={img.preview} alt={`Attachment ${i + 1}`} className="w-full h-auto block" referrerPolicy="no-referrer" />
                                </div>
                              ))}
                            </div>
                          )}

                          {msg.generatedImage && (
                            <div className="mt-5 rounded-xl overflow-hidden border border-[#1F3A2B]/12 max-w-md bg-[#F9FAF8]">
                              <img src={msg.generatedImage} alt="Generated botanical illustration" className="w-full h-auto block" referrerPolicy="no-referrer" />
                              <div className="px-3.5 py-2.5 flex items-center justify-between border-t border-[#1F3A2B]/10">
                                <span className="text-xs text-[#4B5B51] font-medium">Visual reference</span>
                                <button
                                  onClick={() => downloadDataUrl(msg.generatedImage!, `agrobot-visual-${index + 1}.jpg`)}
                                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F3A2B] hover:underline"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  Download
                                </button>
                              </div>
                            </div>
                          )}

                          {msg.imageGenerationError && (
                            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="flex items-start gap-2.5 text-xs text-red-800">
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                                <span>{msg.imageGenerationError}</span>
                              </div>
                              <button 
                                onClick={() => handleGenerateVisual(index, msg.text)}
                                className="px-3 py-1.5 bg-red-600 text-white text-xs font-semibold rounded-lg hover:bg-red-700 transition-colors whitespace-nowrap shrink-0"
                              >
                                Retry
                              </button>
                            </div>
                          )}

                          {/* Clean Functional Action Bar */}
                          <div className="mt-5 pt-3.5 border-t border-[#1F3A2B]/10 flex flex-wrap items-center gap-2">
                            <button 
                              onClick={() => handleGenerateVisual(index, msg.text)}
                              disabled={msg.isGeneratingImage || !!msg.generatedImage}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                                msg.generatedImage 
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 cursor-default' 
                                  : msg.isGeneratingImage
                                    ? 'bg-[#F2F6F3] text-[#1F3A2B] border-[#1F3A2B]/15 cursor-wait'
                                    : 'bg-[#F7F9F7] text-[#1F3A2B] border-[#1F3A2B]/15 hover:bg-[#EBF2ED]'
                              }`}
                            >
                              {msg.isGeneratingImage ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Generating visual...</span>
                                </>
                              ) : (
                                <>
                                  <ImageIcon className="w-3.5 h-3.5" />
                                  <span>{msg.generatedImage ? 'Visual Attached' : 'Visual Reference'}</span>
                                </>
                              )}
                            </button>

                            {msg.text.length >= 200 && (
                              <button 
                                onClick={() => msg.summary ? toggleSummary(index) : handleSummarize(index, msg.text)}
                                disabled={msg.isSummarizing}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                                  msg.summary && msg.showSummary
                                    ? 'bg-[#1F3A2B] text-white border-[#1F3A2B]'
                                    : 'bg-[#F7F9F7] text-[#1F3A2B] border-[#1F3A2B]/15 hover:bg-[#EBF2ED]'
                                }`}
                              >
                                {msg.isSummarizing ? (
                                  <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    <span>Summarizing...</span>
                                  </>
                                ) : (
                                  <>
                                    <FileText className="w-3.5 h-3.5" />
                                    <span>{msg.summary ? (msg.showSummary ? 'Show Full Answer' : 'Show Summary') : 'Summarize'}</span>
                                  </>
                                )}
                              </button>
                            )}

                            <button 
                              onClick={() => exportToPDF([msg])}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F7F9F7] text-[#1F3A2B] border border-[#1F3A2B]/15 hover:bg-[#EBF2ED] transition-colors whitespace-nowrap"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Download PDF</span>
                            </button>

                            <button 
                              onClick={() => {
                                const lastUserMsg = messages.slice(0, index + 1).reverse().find(m => m.role === 'user');
                                if (lastUserMsg) {
                                  window.open(`https://www.google.com/search?q=${encodeURIComponent(lastUserMsg.text + " agricultural guide")}`, '_blank');
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#3C4E43] hover:text-[#102419] hover:bg-[#F0F3F1] transition-colors whitespace-nowrap ml-auto"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Search Guides</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}

            {isLoading && (
              <motion.div 
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col items-start gap-1.5 mt-4 pb-4"
              >
                <div className="flex items-center gap-2 text-xs text-[#526058] px-1">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#1F3A2B] text-emerald-300">
                    <Leaf className="w-3 h-3" />
                  </span>
                  <span className="font-semibold text-[#102419]">AgroBot</span>
                </div>
                <div className="bg-white border border-[#1F3A2B]/12 rounded-2xl rounded-tl-sm px-5 py-4 shadow-xs flex items-center gap-3 text-sm text-[#35463B]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#1F3A2B] shrink-0" />
                  <AnimatePresence mode="wait">
                    <motion.span 
                      key={loadingMessageIndex}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18 }}
                    >
                      {loadingMessages[loadingMessageIndex]}
                    </motion.span>
                  </AnimatePresence>
                </div>
              </motion.div>
            )}

            <div ref={messagesEndRef} className="h-2" />
          </div>
        </div>

        {/* Floating Jump-to-Latest Button (only when scrolled up) */}
        <AnimatePresence>
          {showScrollToBottom && messages.length > 0 && (
            <motion.button
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              onClick={scrollToBottom}
              className="absolute bottom-24 right-6 z-30 inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1F3A2B] text-white text-xs font-semibold rounded-full shadow-lg hover:bg-[#162C20] transition-colors"
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>Latest</span>
            </motion.button>
          )}
        </AnimatePresence>

        {/* Clean Docked Input Composer (Never Overlaps Messages, Safe-Area Aware) */}
        <div className="shrink-0 bg-[#F6F7F4] border-t border-[#1F3A2B]/10 px-4 md:px-6 pt-3 pb-3 pb-safe z-20">
          <div className="max-w-3xl mx-auto w-full">
            {chatError && (
              <div
                role="alert"
                className="mb-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs flex items-start justify-between gap-2.5"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed break-words">{chatError}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setChatError(null)}
                  aria-label="Dismiss error"
                  className="p-1 rounded-md hover:bg-red-100 text-red-700 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            {isProcessingImages && (
              <div className="mb-2.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-900 text-xs flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700 shrink-0" />
                <span>Preparing photo for crop diagnosis...</span>
              </div>
            )}
            <AnimatePresence>
              {selectedImages.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  className="mb-3 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    {selectedImages.map((img, idx) => (
                      <div key={idx} className="relative group">
                        <img
                          src={img.preview}
                          alt={`Selected crop photo ${idx + 1}`}
                          className="h-16 w-16 object-cover rounded-lg border border-[#1F3A2B]/25"
                        />
                        <button 
                          onClick={() => setSelectedImages(prev => prev.filter((_, i) => i !== idx))}
                          aria-label="Remove image"
                          className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-[#102419] text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors shadow-sm"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={handleFileSelect}
                      className="h-16 w-16 border border-dashed border-[#1F3A2B]/30 rounded-lg flex flex-col items-center justify-center gap-0.5 text-[#1F3A2B] hover:bg-[#F2F6F3] transition-colors text-[11px] font-medium"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        const prompt = "Please perform a comprehensive health diagnostic on these leaf/tree images. Identify symptoms, suspect pathogens or diseases, estimate severity, and provide detailed mitigation protocols.";
                        handleSendManual(prompt, selectedImages);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1F3A2B] text-white text-xs font-semibold rounded-lg hover:bg-[#152A1F] transition-colors"
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <span>Diagnose Health</span>
                    </button>
                    <button
                      onClick={() => {
                        const prompt = "Please identify the plant species in these images, their variety if possible, and assess current growth stage.";
                        handleSendManual(prompt, selectedImages);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#EDF3EF] text-[#1F3A2B] text-xs font-semibold rounded-lg hover:bg-[#E1ECE5] transition-colors"
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Identify Plant</span>
                    </button>
                    <button
                      onClick={() => {
                        const prompt = "Please identify any pests in these images and describe diagnostic markers (webbing, stippling, color shift). Provide IPM recommendations.";
                        handleSendManual(prompt, selectedImages);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-900 border border-amber-200 text-xs font-semibold rounded-lg hover:bg-amber-100 transition-colors"
                    >
                      <Bug className="w-3.5 h-3.5" />
                      <span>Identify Pests</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex flex-col sm:flex-row sm:items-end gap-1.5 sm:gap-2 bg-white border-2 border-[#1B4324]/45 hover:border-[#1B4324]/75 focus-within:border-[#15803D] focus-within:ring-4 focus-within:ring-[#15803D]/18 shadow-[0_4px_16px_rgba(27,67,36,0.08)] hover:shadow-[0_6px_20px_rgba(27,67,36,0.12)] focus-within:shadow-[0_8px_24px_rgba(21,128,61,0.16)] rounded-[22px] p-2 transition-all duration-200">
              <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" multiple />
              <input type="file" ref={cameraInputRef} onChange={handleFileChange} className="hidden" accept="image/*" capture="environment" multiple />

              <textarea
                ref={textareaRef}
                value={input}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about crop diseases, soil nutrients, pests..."
                className="w-full sm:flex-1 sm:order-2 bg-transparent border-none outline-none focus:outline-none focus-visible:outline-none focus:ring-0 text-[#102419] placeholder:text-[#5B6B61] text-[16px] sm:text-[15px] leading-6 py-1.5 px-2.5 sm:px-1.5 resize-none min-h-[40px] max-h-[140px] custom-scrollbar"
                rows={1}
              />

              <div className="flex items-center justify-between sm:contents">
                <div className="flex items-center gap-0.5 sm:gap-1 sm:order-1 pb-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleFileSelect}
                    title="Upload images"
                    aria-label="Upload images"
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#364A3E] hover:text-[#102419] hover:bg-[#1F3A2B]/8 rounded-xl transition-colors"
                  >
                    <Upload className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCameraSelect}
                    title="Take photo"
                    aria-label="Take photo"
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#364A3E] hover:text-[#102419] hover:bg-[#1F3A2B]/8 rounded-xl transition-colors"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={toggleListening}
                    title={isListening ? 'Stop voice input' : 'Voice input'}
                    aria-label={isListening ? 'Stop voice input' : 'Voice input'}
                    className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl transition-colors ${
                      isListening
                        ? 'bg-red-100 text-red-700'
                        : 'text-[#364A3E] hover:text-[#102419] hover:bg-[#1F3A2B]/8'
                    }`}
                  >
                    {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSend}
                  disabled={(!input.trim() && selectedImages.length === 0) || isLoading || isProcessingImages}
                  className={`sm:order-3 inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-xl text-sm font-semibold transition-colors shrink-0 whitespace-nowrap ${
                    input.trim() || selectedImages.length > 0
                      ? 'bg-[#1F3A2B] text-white hover:bg-[#14291E] shadow-xs'
                      : 'bg-[#1F3A2B]/12 text-[#5B6B61] cursor-not-allowed'
                  }`}
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>Send</span>
                      <Send className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
        {admobBannerHeight > 0 && (
          <div
            aria-hidden="true"
            className={`shrink-0 bg-[#F6F7F4] ${
              admobBannerHeight >= 80
                ? 'h-24'
                : admobBannerHeight >= 56
                  ? 'h-[60px]'
                  : 'h-[52px]'
            }`}
          />
        )}
      </main>

      <SoilAnalysisModal 
        isOpen={isSoilModalOpen} 
        onClose={() => setIsSoilModalOpen(false)} 
        onSubmit={handleSoilSubmit}
        defaultLocation={userProfile.location !== 'Not Specified' ? userProfile.location : ''}
      />

      <CropCalendarModal 
        isOpen={isCalendarModalOpen} 
        onClose={() => setIsCalendarModalOpen(false)}
        onQueryCrop={handleCalendarQuery}
        favorites={favoriteCrops}
        onToggleFavorite={toggleFavorite}
        onUpdateTrack={updateCropTrack}
      />

      <PestDatabaseModal
        isOpen={isPestModalOpen}
        onClose={() => {
          setIsPestModalOpen(false);
          setInitialPestId(null);
        }}
        onSelectPest={handlePestQuery}
        initialPestId={initialPestId}
      />

      <UserProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        profile={userProfile}
        onSave={handleSaveUserProfile}
        onOpenLiveLocation={() => setIsLocationModalOpen(true)}
      />

      <LiveLocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        locationPermission={userProfile.locationPermission || 'prompt'}
        liveLocation={userProfile.liveLocation ?? null}
        savedLocationLabel={userProfile.location !== 'Not Specified' ? userProfile.location : ''}
        isDetecting={isDetectingLocation}
        isLiveTracking={isLiveTracking}
        errorMessage={locationError}
        onAllowAndDetect={handleAllowAndDetectLocation}
        onToggleLiveTracking={handleToggleLiveTracking}
        onRevokeAndClear={handleRevokeAndClearLocation}
        onDeclineForNow={handleDeclineLocationForNow}
      />

      <ExpertConsultationModal
        isOpen={isExpertModalOpen}
        onClose={() => {
          setIsExpertModalOpen(false);
          setEscalationAssets({ images: [] });
        }}
        sessionTitle={currentSession?.title || "Agricultural Consultation"}
        sessionHistory={messages.map(m => `[${m.role.toUpperCase()}] ${m.text}`).join('\n\n')}
        attachedImages={escalationAssets.images}
        diagnosticSummary={escalationAssets.summary}
        defaultLocation={userProfile.location !== 'Not Specified' ? userProfile.location : ''}
      />

      <PestScoutingModal
        isOpen={isScoutingModalOpen}
        onClose={() => setIsScoutingModalOpen(false)}
        userProfile={userProfile}
        onOpenDatabaseEntry={(pestId) => {
          setIsScoutingModalOpen(false);
          setInitialPestId(pestId);
          setIsPestModalOpen(true);
        }}
      />
    </div>
  );
}

