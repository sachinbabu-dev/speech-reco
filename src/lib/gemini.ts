/**
 * Thin fetch wrapper around Gemini's REST API. Using fetch directly (instead
 * of the SDK) keeps this bundle-safe for the edge runtime.
 */

const DEFAULT_MODEL = "gemini-3.1-flash-lite";

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    finishReason?: string;
  }>;
  promptFeedback?: { blockReason?: string };
}

export interface TranslateArgs {
  text: string;
  sourceName: string;
  targetName: string;
  context?: string;
  signal?: AbortSignal;
}

export async function translate({
  text,
  sourceName,
  targetName,
  context,
  signal,
}: TranslateArgs): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new GeminiError(
      "GEMINI_API_KEY is not set. Add it to .env.local.",
      500,
    );
  }
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const systemPreamble = [
    `Translate from ${sourceName} to ${targetName}.`,
    "Preserve register and formality of the source. If casual, stay casual.",
    "Return ONLY the translation. No preamble, no notes, no quotes.",
  ].join(" ");

  const prompt = context
    ? `${systemPreamble}\n\nPrevious context (for continuity, do not translate):\n${context}\n\nTranslate:\n${text}`
    : `${systemPreamble}\n\nTranslate:\n${text}`;

  const body = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 512,
      candidateCount: 1,
    },
  };

  const res = await fetch(`${endpoint}?key=${apiKey}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new GeminiError(
      `Gemini API returned ${res.status}: ${errText.slice(0, 200)}`,
      res.status,
    );
  }

  const data = (await res.json()) as GeminiResponse;

  if (data.promptFeedback?.blockReason) {
    throw new GeminiError(
      `Blocked by Gemini safety filter: ${data.promptFeedback.blockReason}`,
      400,
    );
  }

  const translation = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? "")
    .join("")
    .trim();

  if (!translation) {
    throw new GeminiError("Gemini returned no translation", 502);
  }

  return translation;
}

export class GeminiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "GeminiError";
    this.status = status;
  }
}
