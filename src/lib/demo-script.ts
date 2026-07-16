/**
 * Scripted ASR hypothesis stream — replayed frame-by-frame to exercise the
 * stabilizer, translation, and TTS pipeline without a mic.
 *
 * Includes realistic revision patterns (e.g. "the trick is to be" → "the
 * trick is to only") so the LocalAgreement stabilizer visibly does its job.
 */

export interface DemoFrame {
  transcript: string;
  isFinal: boolean;
  /** ms to wait before dispatching this frame. */
  delayMs: number;
}

export const DEMO_SCRIPT: DemoFrame[] = [
  // Sentence 1 — clean growth, no revisions.
  { transcript: "real", isFinal: false, delayMs: 400 },
  { transcript: "real time", isFinal: false, delayMs: 220 },
  { transcript: "real time speech", isFinal: false, delayMs: 240 },
  { transcript: "real time speech translation", isFinal: false, delayMs: 260 },
  {
    transcript: "real time speech translation is",
    isFinal: false,
    delayMs: 220,
  },
  {
    transcript: "real time speech translation is harder",
    isFinal: false,
    delayMs: 240,
  },
  {
    transcript: "real time speech translation is harder than",
    isFinal: false,
    delayMs: 200,
  },
  {
    transcript: "real time speech translation is harder than it",
    isFinal: false,
    delayMs: 200,
  },
  {
    transcript: "real time speech translation is harder than it looks",
    isFinal: false,
    delayMs: 240,
  },
  {
    transcript: "Real-time speech translation is harder than it looks.",
    isFinal: true,
    delayMs: 350,
  },

  // Sentence 2 — includes a mid-sentence revision that the stabilizer catches.
  { transcript: "the trick", isFinal: false, delayMs: 700 },
  { transcript: "the trick is", isFinal: false, delayMs: 220 },
  { transcript: "the trick is to", isFinal: false, delayMs: 200 },
  { transcript: "the trick is to be", isFinal: false, delayMs: 240 },
  // Revision: "be" gets swapped for "only" once the recognizer sees more audio.
  { transcript: "the trick is to only", isFinal: false, delayMs: 260 },
  { transcript: "the trick is to only commit", isFinal: false, delayMs: 240 },
  {
    transcript: "the trick is to only commit words",
    isFinal: false,
    delayMs: 220,
  },
  {
    transcript: "the trick is to only commit words that",
    isFinal: false,
    delayMs: 200,
  },
  {
    transcript: "the trick is to only commit words that agree",
    isFinal: false,
    delayMs: 260,
  },
  {
    transcript: "The trick is to only commit words that agree.",
    isFinal: true,
    delayMs: 380,
  },
];
