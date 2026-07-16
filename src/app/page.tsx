import { TranslatorApp } from "@/components/translator-app";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-zinc-50 dark:bg-zinc-950">
      <header className="border-b border-zinc-200 dark:border-zinc-800">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-sm font-semibold tracking-tight">
              Live Speech Translation
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Browser ASR → Gemini Flash → TTS · with LocalAgreement-2 stabilization
            </p>
          </div>
          <a
            href="https://github.com"
            className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            source
          </a>
        </div>
      </header>
      <main className="flex flex-1 flex-col">
        <TranslatorApp />
      </main>
      <footer className="border-t border-zinc-200 px-6 py-3 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
        <div className="mx-auto max-w-5xl">
          Audio is transcribed by your browser via the Web Speech API, which
          sends audio to Google. Do not use with sensitive content.
        </div>
      </footer>
    </div>
  );
}
