/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface VisualSummary {
  title: string;
  severity: "low" | "medium" | "high" | "critical";
  findings: string[];
  actions: string[];
  nextCheck: string;
}

export interface ChatMessage {
  role: "user" | "model";
  text: string;
  images?: {
    preview: string;
    mimeType: string;
  }[];
  generatedImage?: string; // base64 or URL
  isGeneratingImage?: boolean;
  imageGenerationError?: string;
  summary?: string;
  isSummarizing?: boolean;
  showSummary?: boolean;
  visualSummary?: VisualSummary;
  timestamp: number;
}

export type LocationPermissionState = "prompt" | "granted" | "denied";

export interface LiveLocationData {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  formattedAddress?: string;
  locality?: string;
  region?: string;
  country?: string;
  placeId?: string;
  updatedAt: string;
}

export interface UserProfile {
  location: string;
  locationPermission?: LocationPermissionState;
  liveLocation?: LiveLocationData | null;
  typicalCrops: string;
  farmingPractices: string;
  weatherPatterns?: string;
  soilType?: string;
  waterSources?: string;
  nearbyFlora?: string;
}

const DEFAULT_NATIVE_API_BASE =
  'https://ais-pre-qv2pckyj636cn5iic2kml3-787783873468.asia-southeast1.run.app';

const PLACEHOLDER_HOST_PATTERNS = [
  'your-agrobot',
  'your-deployed',
  'your-app.',
  'your-backend',
  'example.com',
  'example.org',
];

function isPlaceholderHostOrUrl(value: string): boolean {
  const lower = value.toLowerCase();
  return PLACEHOLDER_HOST_PATTERNS.some((pattern) => lower.includes(pattern));
}

function normalizeApiBase(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^['"`]+|['"`]+$/g, '')
    .trim()
    .replace(/\/api\/health\/?$/i, '')
    .replace(/\/api\/?$/i, '')
    .replace(/\/+$/, '');
  if (!cleaned) return '';

  // Reject env-var names / placeholders accidentally pasted into GitHub Secrets
  if (
    /^vite_/i.test(cleaned) ||
    /^[A-Z][A-Z0-9_]+$/.test(cleaned) ||
    /\s/.test(cleaned) ||
    isPlaceholderHostOrUrl(cleaned)
  ) {
    return '';
  }

  const candidate = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    const isLocalHost = host === 'localhost' || host === '127.0.0.1';
    if (!host || (!isLocalHost && !host.includes('.')) || isPlaceholderHostOrUrl(host)) {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
}

export function resolveApiUrl(path: string): string {
  const configuredBase = normalizeApiBase(import.meta.env.VITE_API_BASE_URL || '');
  if (configuredBase) {
    return `${configuredBase}${path}`;
  }
  const win = typeof window !== 'undefined' ? (window as any) : null;
  const isCapacitorNative =
    Boolean(win?.Capacitor?.isNativePlatform?.()) ||
    (typeof window !== 'undefined' &&
      (window.location.protocol === 'capacitor:' || window.location.protocol === 'ionic:'));

  if (isCapacitorNative) {
    return `${DEFAULT_NATIVE_API_BASE}${path}`;
  }
  return path;
}

function describeEndpointHint(fullUrl: string, isNetworkFailure = false): string {
  const rawConfigured = (import.meta.env.VITE_API_BASE_URL || '').trim();
  if (rawConfigured && !normalizeApiBase(rawConfigured)) {
    if (isPlaceholderHostOrUrl(rawConfigured)) {
      return `GitHub Secret VITE_API_BASE_URL is set to the example placeholder ("${rawConfigured.slice(0, 60)}"). Deploy AgroBot to a real public URL (via AI Studio Deploy/Publish or Render.com), verify /api/health returns {"status":"ok"}, update VITE_API_BASE_URL in GitHub Secrets with YOUR real URL, and rebuild the APK.`;
    }
    return `GitHub Secret VITE_API_BASE_URL was set to an invalid value ("${rawConfigured.slice(0, 60)}"). Replace VITE_API_BASE_URL in GitHub Secrets with your published AgroBot server https:// URL and rebuild the APK.`;
  }

  try {
    const parsed = new URL(
      fullUrl,
      typeof window !== 'undefined' ? window.location.origin : 'https://data-science-4f781.web.app'
    );
    const host = parsed.host;
    if (host.startsWith('ais-dev-') || host.startsWith('ais-pre-')) {
      return `The URL (${host}) is a private AI Studio preview that requires Google login. Publish/Deploy AgroBot to a public Cloud Run or Render URL and set that URL as VITE_API_BASE_URL in GitHub Secrets, then rebuild the APK.`;
    }
    if (host.includes('github.com') || host.includes('github.io')) {
      return `The URL (${host}) is a static GitHub page, not the Node.js AgroBot server. Deploy AgroBot to Cloud Run, Render, or Railway and set that public URL as VITE_API_BASE_URL.`;
    }
    if (host === 'localhost' || host.startsWith('localhost:') || host === 'data-science-4f781.web.app') {
      return `VITE_API_BASE_URL was missing or invalid when the APK was built. Add your public deployed backend URL as VITE_API_BASE_URL in GitHub Secrets and rebuild the APK.`;
    }
    if (isNetworkFailure) {
      return `Could not reach ${parsed.origin}. Check your phone internet connection and verify ${parsed.origin}/api/health opens cleanly in an incognito browser.`;
    }
    return `Server (${host}) returned a non-JSON page instead of the AgroBot API. Verify ${parsed.origin}/api/health returns {"status":"ok"} in an incognito browser, then rebuild the APK.`;
  } catch {
    return 'Check that VITE_API_BASE_URL in GitHub Secrets is a valid public https:// URL (without quotes) and rebuild the APK.';
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const fullUrl = resolveApiUrl(url);
  let response: Response;

  try {
    response = await fetch(fullUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      `Cannot connect to AgroBot AI server. ${describeEndpointHint(fullUrl, true)}`
    );
  }

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    if (response.status === 401 || response.status === 403 || !data) {
      throw new Error(
        `AgroBot server error (${response.status}). ${describeEndpointHint(fullUrl, false)}`
      );
    }
    const message =
      (data && typeof data.error === "string" && data.error) ||
      `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  if (!data) {
    throw new Error(describeEndpointHint(fullUrl, false));
  }

  return data as T;
}

export async function analyzeCropImages(
  imagesData: { data: string; mimeType: string }[],
  userProfile?: UserProfile
) {
  return postJson<any>("/api/gemini/analyze-crop-images", {
    imagesData,
    userProfile,
  });
}

export async function sendMessage(
  history: ChatMessage[],
  message: string,
  imagesData?: { data: string; mimeType: string }[],
  userProfile?: UserProfile
): Promise<string> {
  const payloadHistory = history.map((msg) => ({
    role: msg.role,
    text: msg.text,
    images: msg.images,
  }));

  const data = await postJson<{ text: string }>("/api/gemini/chat", {
    history: payloadHistory,
    message,
    imagesData,
    userProfile,
  });

  return data.text || "I'm sorry, I couldn't generate a response.";
}

export async function generateImage(text: string): Promise<string> {
  const data = await postJson<{ imageUrl: string }>("/api/gemini/generate-image", {
    text,
  });
  return data.imageUrl;
}

export async function summarizeText(text: string): Promise<string> {
  const data = await postJson<{ summary: string }>("/api/gemini/summarize", {
    text,
  });
  return data.summary || "Summary unavailable.";
}
