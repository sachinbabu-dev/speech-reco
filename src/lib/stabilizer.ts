/**
 * LocalAgreement-2: only commit tokens that two consecutive interim
 * hypotheses agree on. See handoff doc for rationale.
 *
 * Web Speech API emits interim results that revise as more audio arrives.
 * Naively translating every interim causes the target lane to flicker and
 * triggers overlapping TTS. Agreement across two hypotheses implies the
 * prefix is stable enough to translate.
 */
export class LocalAgreement {
  private prev: string[] = [];
  private committed: string[] = [];

  update(hypothesis: string): { committed: string[]; pending: string[] } {
    const curr = tokenize(hypothesis);
    let i = this.committed.length;

    while (i < Math.min(this.prev.length, curr.length)) {
      if (this.prev[i] === curr[i]) {
        this.committed.push(curr[i]);
        i++;
      } else {
        break;
      }
    }

    this.prev = curr;
    return {
      committed: [...this.committed],
      pending: curr.slice(this.committed.length),
    };
  }

  /** Everything in a final ASR result is stable — commit the whole thing. */
  flush(finalText: string): string[] {
    this.committed = tokenize(finalText);
    this.prev = [...this.committed];
    return [...this.committed];
  }

  reset() {
    this.prev = [];
    this.committed = [];
  }

  getCommitted(): string[] {
    return [...this.committed];
  }
}

function tokenize(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}
