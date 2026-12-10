// A new chart story's draft, kept while the owner steps away (the owner, 2026-12-02: adding an account from the
// story "cleared the progress of what I was doing"). DESIGN.md › New story: your progress is kept.
//
// Kept in memory for the session: leaving New chart story (Add account, New setup, the sidebar) and coming back
// resumes it, charts, notes and details included. It goes on Save story or Cancel. Charts or a voice note still
// being read while the page is away fill the kept draft (chartReading.ts, voiceReading.ts), with the page's rules.
import type { TagKind } from "../../lib/types";
import type { Story } from "../../lib/story";

export type KeptDraft = {
  /** The draft's reading target ("draft:…"), so readings under way find it again. */
  key: string;
  story: Story;
  /** Kinds of tags or mistakes the note made up, added to the vocabulary on Save. */
  kinds: Record<string, TagKind>;
  dateByHand: boolean;
  statusByHand: boolean;
  accountAuto: boolean;
  /** The notes' recordings, in order, kept for Save when Keep recordings is on. */
  audio: Blob[];
};

let kept: KeptDraft | null = null;

export const keptDraft = (): KeptDraft | null => kept;

export function keepDraft(d: KeptDraft) {
  kept = d;
}

/** A change made while the page is away (a reading, or an account or setup just created for it). */
export function patchKeptDraft(key: string, change: (d: KeptDraft) => Partial<KeptDraft>) {
  if (kept && kept.key === key) kept = { ...kept, ...change(kept) };
}

/** Pick for the kept draft, whatever its key (Add account or New setup, opened from the story). */
export function pickForDraft(field: "account" | "setup", value: string) {
  if (!kept) return;
  kept = { ...kept, story: { ...kept.story, [field]: value }, ...(field === "account" ? { accountAuto: false } : {}) };
}

export function clearDraft(key?: string) {
  if (!key || kept?.key === key) kept = null;
}

/** Where a page opened from New chart story goes back to, from its `?back=` (only paths inside the app). */
export function backFrom(q: URLSearchParams): string | null {
  const b = q.get("back");
  return b && b.startsWith("/") && !b.startsWith("//") ? b : null;
}
