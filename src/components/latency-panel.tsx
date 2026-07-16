"use client";

import type { TranslationTimings } from "@/hooks/use-translation";

interface LatencyPanelProps {
  isTranslating: boolean;
  translationTimings: TranslationTimings | null;
  ttsStartMs: number | null;
}

export function LatencyPanel({
  isTranslating,
  translationTimings,
  ttsStartMs,
}: LatencyPanelProps) {
  const model = translationTimings?.modelMs;
  const total = translationTimings?.totalMs;
  const network =
    total != null && model != null ? Math.max(0, total - model) : null;
  const avg = translationTimings?.avgTotalMs;

  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <header className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">Latency</h2>
        <span className="text-xs text-zinc-500">
          {isTranslating ? "translating…" : "per-stage, latest sample"}
        </span>
      </header>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat
          label="MT · model"
          value={model}
          hint="Gemini generateContent"
        />
        <Stat
          label="MT · network"
          value={network}
          hint="edge route + fetch"
        />
        <Stat label="MT · total" value={total} hint="client round trip" />
        <Stat
          label="TTS · start"
          value={ttsStartMs}
          hint="speak() → onstart"
        />
      </div>
      <div className="mt-3 text-xs text-zinc-500">
        Rolling MT avg: {avg != null ? `${Math.round(avg)}ms` : "—"}
      </div>
    </section>
  );
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: number | null | undefined;
  hint: string;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs uppercase tracking-wide text-zinc-500">
        {label}
      </span>
      <span className="font-mono text-xl font-medium tabular-nums">
        {value != null ? Math.round(value) : "—"}
        {value != null && (
          <span className="ml-0.5 text-xs text-zinc-500">ms</span>
        )}
      </span>
      <span className="text-[10px] text-zinc-400">{hint}</span>
    </div>
  );
}
