"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  SpeechRecognition,
  SpeechRecognitionErrorEvent,
  SpeechRecognitionEvent,
} from "@/lib/speech-recognition-types";

export type RecognitionStatus =
  | "idle"
  | "listening"
  | "denied"
  | "unsupported"
  | "error";

export interface RecognitionResult {
  transcript: string;
  isFinal: boolean;
}

export interface UseSpeechRecognitionOptions {
  lang: string;
  onResult?: (result: RecognitionResult) => void;
}

export interface UseSpeechRecognitionReturn {
  status: RecognitionStatus;
  supported: boolean;
  error: string | null;
  start: () => void;
  stop: () => void;
}

function getConstructor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

export function useSpeechRecognition({
  lang,
  onResult,
}: UseSpeechRecognitionOptions): UseSpeechRecognitionReturn {
  const [status, setStatus] = useState<RecognitionStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const shouldListenRef = useRef(false);
  const onResultRef = useRef(onResult);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const consecutiveRestartsRef = useRef(0);
  const lastRestartAtRef = useRef(0);

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  useEffect(() => {
    const Ctor = getConstructor();
    if (!Ctor) {
      setSupported(false);
      setStatus("unsupported");
      return;
    }

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = lang;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setStatus("listening");
      setError(null);
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      // Only emit the newest result — earlier ones already fired.
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const alternative = result[0];
        if (!alternative) continue;
        onResultRef.current?.({
          transcript: alternative.transcript,
          isFinal: result.isFinal,
        });
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (event.error === "no-speech" || event.error === "aborted") {
        // Benign — Chrome fires these constantly during quiet periods.
        return;
      }
      if (
        event.error === "not-allowed" ||
        event.error === "service-not-allowed"
      ) {
        shouldListenRef.current = false;
        setStatus("denied");
        setError("Microphone permission denied.");
        return;
      }
      setStatus("error");
      setError(event.message || event.error);
    };

    recognition.onend = () => {
      if (!shouldListenRef.current) {
        setStatus((s) => (s === "listening" ? "idle" : s));
        return;
      }
      // Guard against restart loops (e.g. permission was revoked mid-session
      // and every restart immediately fails).
      const now = Date.now();
      if (now - lastRestartAtRef.current < 1000) {
        consecutiveRestartsRef.current += 1;
      } else {
        consecutiveRestartsRef.current = 0;
      }
      lastRestartAtRef.current = now;

      if (consecutiveRestartsRef.current > 5) {
        shouldListenRef.current = false;
        setStatus("error");
        setError("Recognition kept dropping. Stopped auto-restart.");
        return;
      }

      restartTimerRef.current = setTimeout(() => {
        try {
          recognition.start();
        } catch {
          // start() throws if already started — safe to ignore.
        }
      }, 100);
    };

    recognitionRef.current = recognition;

    return () => {
      shouldListenRef.current = false;
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
      recognition.onstart = null;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    };
  }, [lang]);

  const start = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    shouldListenRef.current = true;
    consecutiveRestartsRef.current = 0;
    try {
      recognition.start();
    } catch {
      // Already started — no-op.
    }
  }, []);

  const stop = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    shouldListenRef.current = false;
    if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
    try {
      recognition.stop();
    } catch {
      // ignore
    }
  }, []);

  return { status, supported, error, start, stop };
}
