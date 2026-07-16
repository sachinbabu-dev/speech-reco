export type LanguageCode = "en" | "es" | "ja" | "de" | "fr";

export interface Language {
  code: LanguageCode;
  /** BCP-47 tag used by SpeechRecognition and SpeechSynthesis. */
  bcp47: string;
  /** English display name. */
  name: string;
  /** Full name in the target language itself (for the UI). */
  nativeName: string;
  /** Whether this language tends to put the verb late — matters for wait-k tradeoffs. */
  verbFinal?: boolean;
}

export const LANGUAGES: Record<LanguageCode, Language> = {
  en: { code: "en", bcp47: "en-US", name: "English", nativeName: "English" },
  es: { code: "es", bcp47: "es-ES", name: "Spanish", nativeName: "Español" },
  ja: {
    code: "ja",
    bcp47: "ja-JP",
    name: "Japanese",
    nativeName: "日本語",
    verbFinal: true,
  },
  de: {
    code: "de",
    bcp47: "de-DE",
    name: "German",
    nativeName: "Deutsch",
    verbFinal: true,
  },
  fr: { code: "fr", bcp47: "fr-FR", name: "French", nativeName: "Français" },
};

export function getLanguage(code: LanguageCode): Language {
  return LANGUAGES[code];
}
