"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SENTENCE_TERMINATORS = /[.!?。！？]\s*$/;

export interface UseSpeechSynthesisOptions {
  /** BCP-47 tag, e.g. "es-ES" — used to pick a voice by lang prefix. */
  lang: string;
  /** If false, speak() is a no-op. */
  enabled: boolean;
  /** 0.5–2. Slight bump helps target lang keep pace with source. */
  rate?: number;
}

export interface UseSpeechSynthesisReturn {
  supported: boolean;
  speaking: boolean;
  voice: SpeechSynthesisVoice | null;
  /** ms from speak() call to onstart of the last utterance we queued. */
  lastStartLatencyMs: number | null;
  /**
   * Speak a chunk once it looks stable enough. `force` speaks immediately
   * regardless of sentence boundary — use on ASR final result.
   */
  speak: (text: string, opts?: { force?: boolean }) => void;
  cancel: () => void;
}

export function useSpeechSynthesis({
  lang,
  enabled,
  rate = 1.05,
}: UseSpeechSynthesisOptions): UseSpeechSynthesisReturn {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [lastStartLatencyMs, setLastStartLatencyMs] = useState<number | null>(
    null,
  );

  const lastSpokenRef = useRef("");

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSupported(false);
      return;
    }
    setSupported(true);

    // Voices load asynchronously in most browsers — getVoices() often returns
    // [] on first call and later fires onvoiceschanged.
    const pickVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      const langPrefix = lang.split("-")[0];
      const exact = voices.find((v) => v.lang === lang);
      const byPrefix = voices.find((v) => v.lang.startsWith(langPrefix));
      setVoice(exact ?? byPrefix ?? null);
    };
    pickVoice();
    window.speechSynthesis.onvoiceschanged = pickVoice;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [lang]);

  // Cancel any in-flight speech if we get disabled or unmounted.
  useEffect(() => {
    if (!enabled && supported) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  }, [enabled, supported]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speak = useCallback(
    (text: string, opts?: { force?: boolean }) => {
      if (!supported || !enabled) return;
      const trimmed = text.trim();
      if (!trimmed) return;

      // Only speak the NEW suffix, and only once it either hits a sentence
      // boundary or we're forced (ASR final).
      if (!trimmed.startsWith(lastSpokenRef.current)) {
        // Translation was rewritten from an earlier point — barge-in.
        window.speechSynthesis.cancel();
        lastSpokenRef.current = "";
      }
      const delta = trimmed.slice(lastSpokenRef.current.length).trim();
      if (!delta) return;

      const boundary = SENTENCE_TERMINATORS.test(delta);
      if (!boundary && !opts?.force) return;

      const utter = new SpeechSynthesisUtterance(delta);
      utter.lang = lang;
      utter.rate = rate;
      if (voice) utter.voice = voice;
      const queuedAt = performance.now();
      utter.onstart = () => {
        setSpeaking(true);
        setLastStartLatencyMs(performance.now() - queuedAt);
      };
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);

      window.speechSynthesis.speak(utter);
      lastSpokenRef.current = trimmed;
    },
    [supported, enabled, lang, rate, voice],
  );

  const cancel = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    lastSpokenRef.current = "";
    setSpeaking(false);
  }, [supported]);

  return { supported, speaking, voice, lastStartLatencyMs, speak, cancel };
}
