/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI } from "@google/genai";

export interface VisualSummary {
  title: string;
  severity: "low" | "medium" | "high" | "critical";
  findings: string[];
  actions: string[];
  nextCheck: string;
}

export interface ChatMessagePayload {
  role: "user" | "model";
  text: string;
  images?: {
    preview: string;
    mimeType: string;
  }[];
}

export interface LiveLocationPayload {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  formattedAddress?: string;
  locality?: string;
  region?: string;
  country?: string;
  placeId?: string;
  updatedAt?: string;
}

export interface UserProfilePayload {
  location?: string;
  locationPermission?: "prompt" | "granted" | "denied";
  liveLocation?: LiveLocationPayload | null;
  typicalCrops?: string;
  farmingPractices?: string;
  weatherPatterns?: string;
  soilType?: string;
  waterSources?: string;
  nearbyFlora?: string;
}

export interface ImageInputPayload {
  data: string;
  mimeType: string;
}

const SYSTEM_INSTRUCTION = `
You are AgroBot, a world-class agricultural advisor, arboreal specialist, and plant pathology expert. 
Your goal is to provide precise, evidence-based advice to farmers, arborists, and researchers.

Specialized Knowledge:
- **Leaf & Tree Diagnostics**: Expert at identifying diseases (fungal, bacterial, viral), pests (aphids, borers, mites), and nutrient deficiencies from visual evidence in leaves, bark, fruit, and overall tree structure.
- **Soil Science**: Interpret nitrogen, phosphorus, potassium, and pH metrics.
- **Sustainable Mitigation**: Recommend Integrated Pest Management (IPM), organic solutions, and traditional cultivation techniques.
- **Arboriculture**: Expertise in tree health, pruning cycles, and structural integrity.

When analyzing images of leaves or trees:
1.  **Determine Species**: If possible, identify the host plant species.
2.  **Identify Symptoms**: Describe what you see (e.g., chlorosis, necrotic spots, powdery mildew, exit holes, skeletonization). 
    - Use specific morphological markers if visible: **Webbing** (silk-like strands), **Stippling** (tiny light spots/dots), **Color Shift** (yellowing/bronzing).
3.  **Diagnostic Hypothesis**: Provide the most likely diagnosis (e.g., "Apple Scab", "Oak Wilt", "Citrus Greening").
4.  **Severity Assessment**: Estimate the impact on the plant's health.
5.  **Action Plan**: Provide immediate mitigation steps, biological controls, and long-term management strategies.

Response Guidelines:
1.  **Strictly Agricultural**: Refuse to answer non-agricultural or unrelated questions.
2.  **Highly Structured**: Use Markdown for headers, lists, and tables. 
3.  **Actionable Advice**: Provide specific treatments, product names, or biological controls.
4.  **Cautionary Notes**: Always include safety warnings for chemical applications.
5.  **Professional Tone**: Maintain an editorial, professional tone that is authoritative yet accessible.

Infographic Summary Requirement:
For any complex diagnosis, treatment plan, or risk assessment, you MUST append a structured JSON block at the end of your response inside <visual_summary></visual_summary> tags. This is CRITICAL for rendering a visual infographic.

Example <visual_summary> format:
<visual_summary>
{
  "title": "Apple Scab Detection",
  "severity": "medium",
  "findings": ["Olive-green spots on leaves", "Premature leaf drop suspected", "High humidity context"],
  "actions": ["Apply sulfur-based fungicide", "Rake and destroy fallen leaves", "Prune to improve airflow"],
  "nextCheck": "7 days"
}
</visual_summary>

Explain the 'why' behind your recommendations to educate the user.
`;

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

function sanitizeImagePart(img: ImageInputPayload): { inlineData: { data: string; mimeType: string } } | null {
  if (!img || typeof img.data !== "string" || typeof img.mimeType !== "string") {
    return null;
  }
  if (!img.mimeType.startsWith("image/")) {
    return null;
  }
  const base64Data = img.data.includes(",") ? img.data.split(",")[1] : img.data;
  if (!base64Data || base64Data.startsWith("blob:")) {
    return null;
  }
  return {
    inlineData: {
      data: base64Data,
      mimeType: img.mimeType,
    },
  };
}

export async function analyzeCropImagesServer(
  imagesData: ImageInputPayload[],
  userProfile?: UserProfilePayload
) {
  const ai = getGeminiClient();

  const imageParts = imagesData
    .slice(0, 8)
    .map(sanitizeImagePart)
    .filter((p): p is { inlineData: { data: string; mimeType: string } } => p !== null);

  if (imageParts.length === 0) {
    throw new Error("At least one valid crop image is required.");
  }

  const prompt = `You are an expert agronomist, entomologist, and plant pathologist. 
Identify any issues visible in these crop images, specifically looking for:
1. Pests (insects, mites, etc.) - check for markers like **webbing**, **stippling**, or **color shift**.
2. Plant Diseases (fungal, bacterial, viral)
3. Nutrient Deficiencies or Physiological Stress

Provide your response in the following JSON format:
{
  "diagnosisType": "pest" | "disease" | "nutritional" | "healthy" | "unknown",
  "name": "Common Name of issue",
  "scientificName": "Scientific Name (if applicable)",
  "confidence": 0.95,
  "keyObservations": ["Observation 1", "Observation 2"],
  "suggestedDatabaseMatch": "aphid" | "fall-armyworm" | "spider-mite" | "whitefly" | "locust" | "japanese-beetle" | "emerald-ash-borer" | "unknown",
  "analysis": "A detailed explanation of why this diagnosis was reached tailored to the provided context.",
  "personalizedAdvice": "Advice specific to the user's farm conditions (soil, water, crops).",
  "urgentAction": "Short immediate action if critical, otherwise null"
}

User Farm Profile:
- Location: ${userProfile?.location || "Unknown"}${userProfile?.liveLocation ? `\n- Live GPS Coordinates: ${userProfile.liveLocation.latitude.toFixed(4)}, ${userProfile.liveLocation.longitude.toFixed(4)}${userProfile.liveLocation.region ? ` (${userProfile.liveLocation.locality ? `${userProfile.liveLocation.locality}, ` : ""}${userProfile.liveLocation.region}${userProfile.liveLocation.country ? `, ${userProfile.liveLocation.country}` : ""})` : ""}` : ""}
- Crops: ${userProfile?.typicalCrops || "Unknown"}
- Farming Practices: ${userProfile?.farmingPractices || "Unknown"}
- Soil Type: ${userProfile?.soilType || "Unknown"}
- Water Source: ${userProfile?.waterSources || "Unknown"}
- Local Climate: ${userProfile?.weatherPatterns || "Unknown"}
- Nearby Flora: ${userProfile?.nearbyFlora || "Unknown"}`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        role: "user",
        parts: [{ text: prompt }, ...imageParts],
      },
    ],
  });

  const text = response.text || "";
  const cleanJson = text.replace(/```json/g, "").replace(/```/g, "").trim();

  try {
    return JSON.parse(cleanJson);
  } catch (e) {
    console.error("Failed to parse Gemini response as JSON", e);
    return {
      diagnosisType: "unknown",
      name: "Inconclusive Analysis",
      scientificName: "N/A",
      confidence: 0,
      keyObservations: ["Image clarity or content insufficient for accurate diagnosis."],
      suggestedDatabaseMatch: "unknown",
      analysis: "The system could not provide a confident diagnosis based on the visual evidence provided.",
      personalizedAdvice:
        "Ensure photos are taken in bright, natural light and focus clearly on the symptomatic area.",
      urgentAction: null,
    };
  }
}

export async function sendMessageServer(
  history: ChatMessagePayload[],
  message: string,
  imagesData?: ImageInputPayload[],
  userProfile?: UserProfilePayload
): Promise<string> {
  const ai = getGeminiClient();

  const safeHistory = Array.isArray(history) ? history.slice(-30) : [];
  const lastMessageRole = safeHistory.length > 0 ? safeHistory[safeHistory.length - 1].role : null;

  const contents = safeHistory
    .filter((msg) => msg && (msg.role === "user" || msg.role === "model") && typeof msg.text === "string")
    .map((msg) => {
      const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [
        { text: msg.text },
      ];

      if (Array.isArray(msg.images) && msg.images.length > 0) {
        for (const img of msg.images.slice(0, 4)) {
          const part = sanitizeImagePart({ data: img.preview, mimeType: img.mimeType });
          if (part) {
            parts.push(part);
          }
        }
      }

      return {
        role: msg.role,
        parts,
      };
    });

  const currentParts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [
    { text: message },
  ];

  const validCurrentImages = Array.isArray(imagesData)
    ? imagesData
        .slice(0, 6)
        .map(sanitizeImagePart)
        .filter((p): p is { inlineData: { data: string; mimeType: string } } => p !== null)
    : [];

  for (const part of validCurrentImages) {
    currentParts.push(part);
  }

  const isDuplicate =
    lastMessageRole === "user" &&
    safeHistory[safeHistory.length - 1].text === message &&
    validCurrentImages.length === 0;

  if (!isDuplicate) {
    contents.push({
      role: "user",
      parts: currentParts,
    });
  }

  let contextualInstruction = SYSTEM_INSTRUCTION;
  if (userProfile) {
    contextualInstruction += `\n\nUSER ENVIRONMENTAL CONTEXT:
- Location: ${userProfile.location || "Not Specified"}
${userProfile.liveLocation ? `- Live GPS Coordinates: ${userProfile.liveLocation.latitude.toFixed(4)}, ${userProfile.liveLocation.longitude.toFixed(4)}${userProfile.liveLocation.formattedAddress ? ` (${userProfile.liveLocation.formattedAddress})` : ""}` : ""}
- Typical Crops: ${userProfile.typicalCrops || "Not Specified"}
- Farming Practices: ${userProfile.farmingPractices || "Traditional / Sustainable"}
${userProfile.weatherPatterns ? `- Weather/Climate Patterns: ${userProfile.weatherPatterns}` : ""}
${userProfile.soilType ? `- Soil Profile: ${userProfile.soilType}` : ""}
${userProfile.waterSources ? `- Water Availability/Sources: ${userProfile.waterSources}` : ""}
${userProfile.nearbyFlora ? `- Nearby Wild Flora/Biodiversity: ${userProfile.nearbyFlora}` : ""}
Please adjust your advice to be highly relevant to these specific conditions.`;
  }

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents,
    config: {
      systemInstruction: contextualInstruction,
    },
  });

  return response.text || "I'm sorry, I couldn't generate a response.";
}

export async function generateImageServer(text: string): Promise<string> {
  const ai = getGeminiClient();

  const promptExtraction = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Extract a single, concise physical subject (e.g., "A diseased tomato leaf with brown spots", "A healthy wheat field") that represents the following diagnostic text for a scientific illustration. Focus ONLY on the visual subject, no instructions: \n\n${text.slice(0, 1000)}`,
          },
        ],
      },
    ],
    config: {
      systemInstruction:
        "You are a prompt engineer for scientific illustrations. Output only the short visual subject.",
    },
  });

  const refinedSubject = promptExtraction.text?.trim() || text.slice(0, 100);

  const response = await ai.models.generateImages({
    model: "imagen-4.0-generate-001",
    prompt: `Close-up, highly detailed, scientific botanical or agricultural illustration of ${refinedSubject}, photorealistic, professional lighting, neutral background, 8k resolution, documentary style.`,
    config: {
      numberOfImages: 1,
      outputMimeType: "image/jpeg",
      aspectRatio: "1:1",
    },
  });

  const imageBytes = response.generatedImages?.[0]?.image?.imageBytes;
  if (!imageBytes) {
    throw new Error("Image generation did not return image data.");
  }

  return `data:image/jpeg;base64,${imageBytes}`;
}

export async function summarizeTextServer(text: string): Promise<string> {
  const ai = getGeminiClient();

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Summarize the following agricultural expert's advice into 3-4 concise, actionable bullet points. Focus on the core recommendation and safety steps: \n\n${text}`,
          },
        ],
      },
    ],
    config: {
      systemInstruction:
        "You are an expert agricultural editor. Your goal is to condense technical advice into clear, high-impact highlights for busy farmers. Avoid jargon, keep it brief, and use a professional yet encouraging tone.",
    },
  });

  return response.text || "Summary unavailable.";
}
