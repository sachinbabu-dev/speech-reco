"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useSpeechRecognition,
  type RecognitionResult,
} from "@/hooks/use-speech-recognition";
import { useDemoPlayer } from "@/hooks/use-demo-player";
import { useSpeechSynthesis } from "@/hooks/use-speech-synthesis";
import { useTranslation } from "@/hooks/use-translation";
import { DEMO_SCRIPT } from "@/lib/demo-script";
import { LANGUAGES, type LanguageCode } from "@/lib/languages";
import { LocalAgreement } from "@/lib/stabilizer";
import { LanguagePairSelector } from "./language-pair-selector";
import { LatencyPanel } from "./latency-panel";

const SENTENCE_END = /[.!?。！？]\s*$/;

export function TranslatorApp() {
  const [sourceLang, setSourceLang] = useState<LanguageCode>("en");
  const [targetLang, setTargetLang] = useState<LanguageCode>("es");
  const [ttsEnabled, setTtsEnabled] = useState(true);

  const stabilizerRef = useRef(new LocalAgreement());
  const [committed, setCommitted] = useState<string[]>([]);
  const [pending, setPending] = useState<string[]>([]);

  const resetTranscript = useCallback(() => {
    stabilizerRef.current.reset();
    setCommitted([]);
    setPending([]);
  }, []);

  // Any accumulated tokens are in the previous source language — wipe them.
  const handleSourceChange = useCallback(
    (code: LanguageCode) => {
      setSourceLang(code);
      resetTranscript();
    },
    [resetTranscript],
  );

  const handleResult = useCallback((result: RecognitionResult) => {
    const stab = stabilizerRef.current;
    if (result.isFinal) {
      const nextCommitted = stab.flush(result.transcript);
      setCommitted(nextCommitted);
      setPending([]);
    } else {
      const { committed: c, pending: p } = stab.update(result.transcript);
      setCommitted(c);
      setPending(p);
    }
  }, []);

  const { status, supported, error, start, stop } = useSpeechRecognition({
    lang: LANGUAGES[sourceLang].bcp47,
    onResult: handleResult,
  });

  const { playing: demoPlaying, play: playDemo, stop: stopDemo } = useDemoPlayer({
    script: DEMO_SCRIPT,
    onFrame: handleResult,
  });

  const committedText = useMemo(() => committed.join(" "), [committed]);
  const {
    translation,
    isTranslating,
    error: translationError,
    timings,
  } = useTranslation({ committedText, sourceLang, targetLang });

  const {
    supported: ttsSupported,
    speaking,
    voice,
    lastStartLatencyMs,
    speak,
    cancel: cancelSpeech,
  } = useSpeechSynthesis({
    lang: LANGUAGES[targetLang].bcp47,
    enabled: ttsEnabled,
  });

  // Speak translation as sentences finalize. Force when the source-side
  // committed text just ended a sentence and we're not still translating.
  useEffect(() => {
    if (!translation) return;
    const force =
      SENTENCE_END.test(committedText) &&
      pending.length === 0 &&
      !isTranslating;
    speak(translation, { force });
  }, [translation, committedText, pending.length, isTranslating, speak]);

  const listening = status === "listening";

  const handleClear = () => {
    if (demoPlaying) stopDemo();
    resetTranscript();
    cancelSpeech();
  };

  const handleDemoClick = () => {
    if (demoPlaying) {
      stopDemo();
      return;
    }
    if (listening) stop();
    resetTranscript();
    cancelSpeech();
    // English source is required to make the script's translation sensible.
    if (sourceLang !== "en") setSourceLang("en");
    playDemo();
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-8">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={listening ? stop : start}
          disabled={!supported || status === "denied" || demoPlaying}
          title={!supported ? "This browser has no Web Speech API" : undefined}
          className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            listening
              ? "bg-red-600 text-white hover:bg-red-500"
              : "bg-zinc-900 text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              listening ? "animate-pulse bg-white" : "bg-zinc-400"
            }`}
          />
          {listening ? "Stop" : "Start listening"}
        </button>
        <button
          type="button"
          onClick={handleDemoClick}
          disabled={listening}
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            demoPlaying
              ? "border-amber-500 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200"
              : "border-zinc-300 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          }`}
        >
          {demoPlaying ? "Stop demo" : "Play scripted demo"}
        </button>
        <button
          type="button"
          onClick={handleClear}
          disabled={
            committed.length === 0 && pending.length === 0 && !demoPlaying
          }
          className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          Clear
        </button>
        <StatusPill status={status} />

        <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          <input
            type="checkbox"
            checked={ttsEnabled}
            onChange={(e) => setTtsEnabled(e.target.checked)}
            className="h-4 w-4 rounded border-zinc-300"
          />
          Speak
          {ttsEnabled && !ttsSupported && (
            <span className="text-xs text-amber-600">(unavailable)</span>
          )}
          {ttsEnabled && ttsSupported && !voice && (
            <span className="text-xs text-zinc-500">(no voice)</span>
          )}
          {speaking && (
            <span className="ml-1 h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
          )}
        </label>

        <div className="ml-auto">
          <LanguagePairSelector
            sourceLang={sourceLang}
            targetLang={targetLang}
            onSourceChange={handleSourceChange}
            onTargetChange={setTargetLang}
            disabled={listening}
          />
        </div>
      </div>

      {error && <ErrorBanner>{error}</ErrorBanner>}
      {translationError && <ErrorBanner>Translation: {translationError}</ErrorBanner>}

      {!supported && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          This browser has no Web Speech API (try Chrome or Edge for live mic
          input). Use{" "}
          <button
            type="button"
            onClick={handleDemoClick}
            className="underline underline-offset-2 hover:text-amber-950 dark:hover:text-amber-100"
          >
            Play scripted demo
          </button>{" "}
          to exercise the same pipeline with a pre-recorded transcript.
        </div>
      )}

      <section className="flex flex-col gap-2">
        <header className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold">
            Source · {LANGUAGES[sourceLang].name}
          </h2>
          <span className="text-xs text-zinc-500">
            <span className="text-zinc-900 dark:text-zinc-100">solid</span> =
            committed · <span className="opacity-40">dim</span> = pending
          </span>
        </header>
        <div className="min-h-40 rounded-lg border border-zinc-200 bg-white p-4 text-lg leading-relaxed dark:border-zinc-800 dark:bg-zinc-900">
          {committed.length === 0 && pending.length === 0 && (
            <span className="text-zinc-400">Say something…</span>
          )}
          {committed.length > 0 && (
            <span className="text-zinc-900 dark:text-zinc-100">
              {committed.join(" ")}
            </span>
          )}
          {pending.length > 0 && (
            <>
              {committed.length > 0 && " "}
              <span className="text-zinc-500 opacity-40">
                {pending.join(" ")}
              </span>
            </>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <header className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold">
            Target · {LANGUAGES[targetLang].name}
          </h2>
          <TimingsReadout
            isTranslating={isTranslating}
            timings={timings}
          />
        </header>
        <div className="min-h-40 rounded-lg border border-zinc-200 bg-white p-4 text-lg leading-relaxed dark:border-zinc-800 dark:bg-zinc-900">
          {!translation && !isTranslating && (
            <span className="text-zinc-400">Waiting for committed source…</span>
          )}
          {translation && (
            <span
              className={`text-zinc-900 dark:text-zinc-100 ${
                isTranslating ? "opacity-60" : ""
              }`}
            >
              {translation}
            </span>
          )}
        </div>
      </section>

      <LatencyPanel
        isTranslating={isTranslating}
        translationTimings={timings}
        ttsStartMs={ttsEnabled ? lastStartLatencyMs : null}
      />
    </div>
  );
}

function TimingsReadout({
  isTranslating,
  timings,
}: {
  isTranslating: boolean;
  timings: {
    totalMs: number;
    modelMs: number;
    avgTotalMs: number;
  } | null;
}) {
  if (!timings) {
    return (
      <span className="text-xs text-zinc-500">
        {isTranslating ? "translating…" : "no requests yet"}
      </span>
    );
  }
  return (
    <span className="font-mono text-xs text-zinc-500">
      {isTranslating && <span className="mr-2 text-amber-600">●</span>}
      last {Math.round(timings.totalMs)}ms
      <span className="text-zinc-400"> (model {Math.round(timings.modelMs)}ms)</span>
      <span className="ml-2 text-zinc-400">
        avg {Math.round(timings.avgTotalMs)}ms
      </span>
    </span>
  );
}

function ErrorBanner({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
      {children}
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const label =
    {
      idle: "idle",
      listening: "listening",
      denied: "mic denied",
      unsupported: "no Web Speech API",
      error: "error",
    }[status] ?? status;
  return (
    <span className="rounded-full border border-zinc-200 px-2 py-0.5 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
      {label}
    </span>
  );
}
