"use client";

import { useEffect, useRef, useState } from "react";
import type { LanguageCode } from "@/lib/languages";

export interface TranslationTimings {
  /** Round trip from POST to response, measured client-side. */
  totalMs: number;
  /** Server-reported time spent inside the Gemini call. */
  modelMs: number;
  /** Rolling average of totalMs over the last N samples. */
  avgTotalMs: number;
}

export interface UseTranslationOptions {
  committedText: string;
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  /** ms to wait after a committed-text change before POSTing. */
  debounceMs?: number;
}

export interface UseTranslationReturn {
  translation: string;
  isTranslating: boolean;
  error: string | null;
  timings: TranslationTimings | null;
}

const ROLLING_WINDOW = 8;

export function useTranslation({
  committedText,
  sourceLang,
  targetLang,
  debounceMs = 250,
}: UseTranslationOptions): UseTranslationReturn {
  const [translation, setTranslation] = useState("");
  const [isTranslating, setIsTranslating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timings, setTimings] = useState<TranslationTimings | null>(null);

  const lastRequestedRef = useRef("");
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const samplesRef = useRef<number[]>([]);

  // Reset target lane when source/target language changes.
  useEffect(() => {
    setTranslation("");
    lastRequestedRef.current = "";
    samplesRef.current = [];
    setTimings(null);
  }, [sourceLang, targetLang]);

  useEffect(() => {
    const text = committedText.trim();

    if (timerRef.current) clearTimeout(timerRef.current);

    if (!text) {
      setTranslation("");
      setIsTranslating(false);
      return;
    }
    if (text === lastRequestedRef.current) {
      return; // no new committed content since last request
    }
    if (sourceLang === targetLang) {
      setTranslation(text);
      return;
    }

    timerRef.current = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      lastRequestedRef.current = text;
      setIsTranslating(true);
      setError(null);

      const started = performance.now();
      try {
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text, sourceLang, targetLang }),
          signal: controller.signal,
        });
        const totalMs = performance.now() - started;

        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(err.error ?? `HTTP ${res.status}`);
        }

        const data = (await res.json()) as {
          translation: string;
          latencyMs: number;
        };
        setTranslation(data.translation);

        samplesRef.current.push(totalMs);
        if (samplesRef.current.length > ROLLING_WINDOW) samplesRef.current.shift();
        const avgTotalMs =
          samplesRef.current.reduce((a, b) => a + b, 0) /
          samplesRef.current.length;

        setTimings({ totalMs, modelMs: data.latencyMs, avgTotalMs });
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setError((err as Error).message);
      } finally {
        setIsTranslating(false);
      }
    }, debounceMs);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [committedText, sourceLang, targetLang, debounceMs]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  return { translation, isTranslating, error, timings };
}
