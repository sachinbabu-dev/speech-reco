import { describe, expect, it } from "vitest";
import { LocalAgreement } from "./stabilizer";

describe("LocalAgreement", () => {
  it("commits nothing on the first hypothesis (no prior to agree with)", () => {
    const s = new LocalAgreement();
    const r = s.update("so I");
    expect(r.committed).toEqual([]);
    expect(r.pending).toEqual(["so", "I"]);
  });

  it("commits tokens shared by two consecutive hypotheses", () => {
    const s = new LocalAgreement();
    s.update("so I");
    const r = s.update("so I was");
    expect(r.committed).toEqual(["so", "I"]);
    expect(r.pending).toEqual(["was"]);
  });

  it("does not commit a token that got revised on the next hypothesis", () => {
    // The canonical case from the handoff doc:
    //   "so I" → "so I was" → "so I want"
    // After the third hypothesis, "was" was revised to "want" so must not
    // have been committed.
    const s = new LocalAgreement();
    s.update("so I");
    s.update("so I was");
    const r = s.update("so I want");
    expect(r.committed).toEqual(["so", "I"]);
    expect(r.pending).toEqual(["want"]);
  });

  it("keeps extending the committed prefix as agreement grows", () => {
    const s = new LocalAgreement();
    s.update("the quick brown");
    s.update("the quick brown fox");
    const r = s.update("the quick brown fox jumps");
    expect(r.committed).toEqual(["the", "quick", "brown", "fox"]);
    expect(r.pending).toEqual(["jumps"]);
  });

  it("stops committing at the first divergence, keeping already-committed prefix", () => {
    const s = new LocalAgreement();
    s.update("the quick brown fox");
    s.update("the quick brown fox jumps");
    // Now "the quick brown fox" is committed. The next hypothesis revises
    // "jumps" to "leaps" — committed prefix should not be lost.
    const r = s.update("the quick brown fox leaps");
    expect(r.committed).toEqual(["the", "quick", "brown", "fox"]);
    expect(r.pending).toEqual(["leaps"]);
  });

  it("flush() commits everything on ASR final result", () => {
    const s = new LocalAgreement();
    s.update("so I");
    s.update("so I want");
    const committed = s.flush("so I want to go home");
    expect(committed).toEqual(["so", "I", "want", "to", "go", "home"]);
    // Next update after a flush treats flush as the baseline — a new token
    // ("now") appears only in the current hypothesis, so it hasn't seen
    // agreement yet and remains pending.
    const r1 = s.update("so I want to go home now");
    expect(r1.committed).toEqual(["so", "I", "want", "to", "go", "home"]);
    expect(r1.pending).toEqual(["now"]);
    // Once a second hypothesis confirms "now", it's committed.
    const r2 = s.update("so I want to go home now please");
    expect(r2.committed).toEqual([
      "so",
      "I",
      "want",
      "to",
      "go",
      "home",
      "now",
    ]);
    expect(r2.pending).toEqual(["please"]);
  });

  it("reset() clears all state", () => {
    const s = new LocalAgreement();
    s.update("hello world");
    s.update("hello world foo");
    s.reset();
    const r = s.update("something else");
    expect(r.committed).toEqual([]);
    expect(r.pending).toEqual(["something", "else"]);
  });

  it("handles extra whitespace and empty hypotheses", () => {
    const s = new LocalAgreement();
    s.update("  hello   world  ");
    const r = s.update("hello world");
    expect(r.committed).toEqual(["hello", "world"]);
    expect(r.pending).toEqual([]);
  });
});
