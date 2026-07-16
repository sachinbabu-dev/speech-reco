"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RecognitionResult } from "@/hooks/use-speech-recognition";
import type { DemoFrame } from "@/lib/demo-script";

export interface UseDemoPlayerOptions {
  script: DemoFrame[];
  onFrame: (result: RecognitionResult) => void;
  onDone?: () => void;
}

export interface UseDemoPlayerReturn {
  playing: boolean;
  play: () => void;
  stop: () => void;
}

export function useDemoPlayer({
  script,
  onFrame,
  onDone,
}: UseDemoPlayerOptions): UseDemoPlayerReturn {
  const [playing, setPlaying] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelledRef = useRef(false);
  const onFrameRef = useRef(onFrame);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onFrameRef.current = onFrame;
  }, [onFrame]);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const stop = useCallback(() => {
    cancelledRef.current = true;
    clearTimer();
    setPlaying(false);
  }, []);

  const play = useCallback(() => {
    cancelledRef.current = false;
    setPlaying(true);

    let i = 0;
    const scheduleNext = () => {
      if (cancelledRef.current) return;
      if (i >= script.length) {
        setPlaying(false);
        onDoneRef.current?.();
        return;
      }
      const frame = script[i++];
      timerRef.current = setTimeout(() => {
        if (cancelledRef.current) return;
        onFrameRef.current({
          transcript: frame.transcript,
          isFinal: frame.isFinal,
        });
        scheduleNext();
      }, frame.delayMs);
    };
    scheduleNext();
  }, [script]);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      clearTimer();
    };
  }, []);

  return { playing, play, stop };
}
