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
  id?: string;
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
  'https://agrobot-server-jan4.onrender.com';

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

function isPrivatePreviewHost(value: string): boolean {
  const lower = value.toLowerCase();
  return lower.includes('ais-dev-') || lower.includes('ais-pre-');
}

function isCapacitorNativeRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as any;
  return (
    Boolean(win?.Capacitor?.isNativePlatform?.()) ||
    window.location.protocol === 'capacitor:' ||
    window.location.protocol === 'ionic:'
  );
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

  // Reject env-var names / placeholders / private preview URLs accidentally pasted into GitHub Secrets
  if (
    /^vite_/i.test(cleaned) ||
    /^[A-Z][A-Z0-9_]+$/.test(cleaned) ||
    /\s/.test(cleaned) ||
    isPlaceholderHostOrUrl(cleaned) ||
    isPrivatePreviewHost(cleaned)
  ) {
    return '';
  }

  const candidate = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    const isLocalHost = host === 'localhost' || host === '127.0.0.1';
    if (
      !host ||
      (!isLocalHost && !host.includes('.')) ||
      isPlaceholderHostOrUrl(host) ||
      isPrivatePreviewHost(host) ||
      host.includes('github.com') ||
      host.includes('github.io')
    ) {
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
  if (isCapacitorNativeRuntime()) {
    return `${DEFAULT_NATIVE_API_BASE}${path}`;
  }
  return path;
}

let warmupPromise: Promise<void> | null = null;

/**
 * Gently wakes up the live backend server when the native app opens so
 * Render free-tier cold starts finish before the user sends their first message.
 */
export function warmupBackendServer(): void {
  if (typeof window === 'undefined' || !isCapacitorNativeRuntime()) return;
  if (warmupPromise) return;

  const healthUrl = resolveApiUrl('/api/health');
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 55000);

  warmupPromise = fetch(healthUrl, {
    method: 'GET',
    mode: 'cors',
    cache: 'no-store',
    signal: controller.signal,
  })
    .then(() => undefined)
    .catch(() => undefined)
    .finally(() => {
      window.clearTimeout(timer);
    });
}

function describeEndpointHint(fullUrl: string, isNetworkFailure = false): string {
  try {
    const parsed = new URL(
      fullUrl,
      typeof window !== 'undefined' ? window.location.origin : 'https://data-science-4f781.web.app'
    );
    const host = parsed.host;
    if (isNetworkFailure) {
      if (parsed.hostname.endsWith('.onrender.com')) {
        return `The AgroBot AI server is still waking up or unreachable right now. Check your phone internet connection and tap Send again in 10 seconds.`;
      }
      return `Could not reach ${parsed.origin}. Check your phone internet connection and verify ${parsed.origin}/api/health opens cleanly in an incognito browser.`;
    }
    if (host.startsWith('ais-dev-') || host.startsWith('ais-pre-')) {
      return `The URL (${host}) is a private preview server. Please try again in a moment or update your app.`;
    }
    return `Server (${host}) returned an unexpected response instead of the AgroBot API. Please wait a few seconds and try again.`;
  } catch {
    return 'Unable to reach the AgroBot AI server. Check your internet connection and try again.';
  }
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const fullUrl = resolveApiUrl(url);
  const requestInit: RequestInit = {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  };

  let response: Response;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      response = await fetchWithTimeout(fullUrl, requestInit, attempt === 0 ? 60000 : 45000);
      lastError = null;
      break;
    } catch (err) {
      lastError = err;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      }
    }
  }

  if (lastError !== null || !response!) {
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
