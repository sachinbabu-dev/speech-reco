import { NextResponse } from "next/server";
import { GeminiError, translate } from "@/lib/gemini";
import { LANGUAGES, type LanguageCode } from "@/lib/languages";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "edge";

interface TranslateRequest {
  text: string;
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  context?: string;
}

export async function POST(req: Request) {
  const clientIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "anonymous";

  // Gemini free tier is 15 RPM per key. Split across users conservatively.
  const limit = rateLimit(clientIp, { capacity: 10, windowMs: 60_000 });
  if (!limit.ok) {
    return NextResponse.json(
      {
        error: "Rate limit exceeded — demo quota is shared across all users.",
        retryAfterMs: limit.retryAfterMs,
      },
      {
        status: 429,
        headers: { "retry-after": Math.ceil(limit.retryAfterMs / 1000).toString() },
      },
    );
  }

  let body: TranslateRequest;
  try {
    body = (await req.json()) as TranslateRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { text, sourceLang, targetLang, context } = body;

  if (!text || typeof text !== "string" || text.length > 2000) {
    return NextResponse.json(
      { error: "text must be a non-empty string ≤ 2000 chars" },
      { status: 400 },
    );
  }
  if (!LANGUAGES[sourceLang] || !LANGUAGES[targetLang]) {
    return NextResponse.json({ error: "Unknown language code" }, { status: 400 });
  }
  if (sourceLang === targetLang) {
    return NextResponse.json({ translation: text, latencyMs: 0 });
  }

  const started = Date.now();
  try {
    const translation = await translate({
      text,
      sourceName: LANGUAGES[sourceLang].name,
      targetName: LANGUAGES[targetLang].name,
      context: context?.slice(-1500),
    });
    return NextResponse.json({ translation, latencyMs: Date.now() - started });
  } catch (err) {
    if (err instanceof GeminiError) {
      // 429 from Google means the whole demo hit its quota — surface it clearly.
      if (err.status === 429) {
        return NextResponse.json(
          {
            error:
              "Demo quota reached (Gemini free tier). Try again in a minute.",
          },
          { status: 503 },
        );
      }
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("translate route: unexpected error", err);
    return NextResponse.json(
      { error: "Unexpected translation error" },
      { status: 500 },
    );
  }
}
