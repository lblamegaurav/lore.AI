import { GoogleGenAI } from "@google/genai";

let cachedClient: GoogleGenAI | null = null;

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "PASTE_GEMINI_API_KEY_HERE") {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please set it in .env.local and restart the server."
    );
  }

  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

export async function generateGeminiText(
  contents: string,
  timeoutMs = 25000
): Promise<string> {
  const ai = getGeminiClient();
  const model = getGeminiModel();

  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("Request timed out.")), timeoutMs)
  );

  const response = await Promise.race([
    ai.models.generateContent({ model, contents }),
    timeoutPromise,
  ]);

  const text = response?.text?.trim();
  if (!text) {
    throw new Error("Gemini returned an empty response. Please try again.");
  }
  return text;
}

export function formatGeminiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (lower.includes("api_key") || lower.includes("api key") || lower.includes("unauthorized") || lower.includes("401")) {
    return "Invalid or missing Gemini API key. Check GEMINI_API_KEY in .env.local.";
  }
  if (lower.includes("quota") || lower.includes("rate limit") || lower.includes("429")) {
    return "Gemini API rate limit or quota exceeded. Please wait a moment and try again.";
  }
  if (lower.includes("503") || lower.includes("unavailable") || lower.includes("high demand")) {
    return "Gemini is temporarily experiencing high demand. Please retry in a few seconds.";
  }
  if (lower.includes("timeout") || lower.includes("timed out") || lower.includes("aborted")) {
    return "Gemini API request timed out. Please try again.";
  }
  return msg;
}
