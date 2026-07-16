"use client";

import { LANGUAGES, type LanguageCode } from "@/lib/languages";

interface LanguagePairSelectorProps {
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  onSourceChange: (code: LanguageCode) => void;
  onTargetChange: (code: LanguageCode) => void;
  disabled?: boolean;
}

const CODES = Object.keys(LANGUAGES) as LanguageCode[];

export function LanguagePairSelector({
  sourceLang,
  targetLang,
  onSourceChange,
  onTargetChange,
  disabled = false,
}: LanguagePairSelectorProps) {
  const targetIsVerbFinal = LANGUAGES[targetLang].verbFinal ?? false;

  return (
    <div className="flex flex-col gap-1 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <LangSelect
          label="From"
          value={sourceLang}
          exclude={targetLang}
          disabled={disabled}
          onChange={onSourceChange}
        />
        <span className="text-zinc-400">→</span>
        <LangSelect
          label="To"
          value={targetLang}
          exclude={sourceLang}
          disabled={disabled}
          onChange={onTargetChange}
        />
      </div>
      {targetIsVerbFinal && (
        <span className="text-xs text-zinc-500">
          Verb-final target — expect higher wait-k and longer MT latency as
          the model waits for the verb before translating.
        </span>
      )}
    </div>
  );
}

function LangSelect({
  label,
  value,
  exclude,
  disabled,
  onChange,
}: {
  label: string;
  value: LanguageCode;
  exclude: LanguageCode;
  disabled: boolean;
  onChange: (code: LanguageCode) => void;
}) {
  return (
    <label className="flex items-center gap-1.5">
      <span className="text-xs text-zinc-500">{label}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as LanguageCode)}
        className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900"
      >
        {CODES.filter((c) => c !== exclude).map((c) => (
          <option key={c} value={c}>
            {LANGUAGES[c].name} · {LANGUAGES[c].nativeName}
          </option>
        ))}
      </select>
    </label>
  );
}
