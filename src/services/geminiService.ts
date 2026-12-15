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

export function resolveApiUrl(path: string): string {
  const configuredBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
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
      "Cannot reach the AgroBot AI server. Make sure your phone is online, your app backend is published publicly, and VITE_API_BASE_URL is configured in your GitHub build secrets."
    );
  }

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    if (response.status === 401 || response.status === 403 || !data) {
      throw new Error(
        `AgroBot AI server returned status ${response.status}. Publish your AgroBot app publicly (or set VITE_API_BASE_URL in GitHub Secrets to your public backend URL) and rebuild the APK.`
      );
    }
    const message =
      (data && typeof data.error === "string" && data.error) ||
      `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  if (!data) {
    throw new Error(
      "AgroBot AI server returned an unexpected response (possibly a login page). Publish your backend publicly and set VITE_API_BASE_URL in GitHub Secrets."
    );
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
