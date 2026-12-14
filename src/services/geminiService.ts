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

export interface UserProfile {
  location: string;
  typicalCrops: string;
  farmingPractices: string;
  weatherPatterns?: string;
  soilType?: string;
  waterSources?: string;
  nearbyFlora?: string;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      (data && typeof data.error === "string" && data.error) ||
      `Request failed with status ${response.status}`;
    throw new Error(message);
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
