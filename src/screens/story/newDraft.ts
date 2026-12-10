// A new chart story's draft (DESIGN.md › New story: your progress is kept, and › Saved draft).
//
// Stepping away (Add account, New setup, the sidebar) and coming back resumes it, charts, notes and details
// included (the owner, 2026-12-02: adding an account from the story "cleared the progress of what I was doing").
// Since 2026-12-10 it is also saved on the device, so closing the app keeps it (the owner: "whenever I try creating
// a new log and I exit without saving, don't you think it should save as a draft?"), and it shows at the top of the
// Trade log as a Draft row. One draft only: drafts never pile up. A story with nothing in it yet isn't a draft:
// it is kept in memory for the visit (so Add account can pick into it) but never saved or shown.
//
// It goes on Save story, on Cancel and on Delete from its row (both with Undo). Charts or a voice note still being
// read while the page is away fill it (chartReading.ts, voiceReading.ts), with the page's rules.
//
// Saved as one small record ("newdraft") plus each chart image and recording once, apart ("newdraft:blob:<id>"),
// so typing in a note never writes the images again (DESIGN.md › Speed).
import { create } from "zustand";
import type { TagKind } from "../../lib/types";
import type { Story } from "../../lib/story";
import { rawGet, rawKeys, rawPut, rawRemove } from "../../data/persist";

export type KeptDraft = {
  /** The draft's reading target ("draft:…"), so readings under way find it again. */
  key: string;
  story: Story;
  /** The story as it started (the sample journal starts on a filled-in example). */
  start: Story;
  /** Kinds of tags or mistakes the note made up, added to the vocabulary on Save. */
  kinds: Record<string, TagKind>;
  dateByHand: boolean;
  statusByHand: boolean;
  accountAuto: boolean;
  /** The notes' recordings, in order, kept for Save when Keep recordings is on. */
  audio: Blob[];
};

/** The story as it started: a draft is only what you changed from it. */
const own = (s: Story) => {
  const { date: _d, time: _t, session: _s, account: _a, ...rest } = s;
  return JSON.stringify(rest);
};

/**
 * Anything worth coming back to: a chart, a word, a recording or a detail changed from how the story started.
 * The date, time and account it starts on don't count (they are filled in for you).
 */
export function hasContent(d: KeptDraft | null): boolean {
  if (!d) return false;
  return d.audio.length > 0 || own(d.story) !== own(d.start);
}

/** The draft the Trade log shows (null when there's none, or it has nothing in it yet). */
export const useSavedDraft = create<{ draft: KeptDraft | null }>(() => ({ draft: null }));

let kept: KeptDraft | null = null;
let loaded = false;

function set(d: KeptDraft | null) {
  kept = d;
  useSavedDraft.setState({ draft: hasContent(d) ? d : null });
  if (loaded) save();
}

export const keptDraft = (): KeptDraft | null => kept;

export function keepDraft(d: KeptDraft) {
  set(d);
}

/** A change made while the page is away (a reading, or an account or setup just created for it). */
export function patchKeptDraft(key: string, change: (d: KeptDraft) => Partial<KeptDraft>) {
  if (kept && kept.key === key) set({ ...kept, ...change(kept) });
}

/** Pick for the kept draft, whatever its key (Add account or New setup, opened from the story). */
export function pickForDraft(field: "account" | "setup", value: string) {
  if (!kept) return;
  set({ ...kept, story: { ...kept.story, [field]: value }, ...(field === "account" ? { accountAuto: false } : {}) });
}

export function clearDraft(key?: string) {
  if (!key || kept?.key === key) set(null);
}

/** Where a page opened from New chart story goes back to, from its `?back=` (only paths inside the app). */
export function backFrom(q: URLSearchParams): string | null {
  const b = q.get("back");
  return b && b.startsWith("/") && !b.startsWith("//") ? b : null;
}

// ---- Saving on the device ----

const REC = "newdraft";
const BLOB = "newdraft:blob:";
const REF = "ref:";

type Stored = Omit<KeptDraft, "audio"> & { audio: string[] };

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
/** Each image (by its object URL) and recording (by its Blob) saved once. */
const idOfUrl = new Map<string, string>();
const idOfBlob = new WeakMap<Blob, string>();

async function putBlob(blob: Blob): Promise<string> {
  const known = idOfBlob.get(blob);
  if (known) return known;
  const id = newId();
  await rawPut(BLOB + id, blob);
  idOfBlob.set(blob, id);
  return id;
}

async function chartRef(c: string): Promise<string> {
  if (!c.startsWith("blob:") && !c.startsWith("data:")) return c; // a sample drawing's key
  const known = idOfUrl.get(c);
  if (known) return REF + known;
  const id = await putBlob(await (await fetch(c)).blob());
  idOfUrl.set(c, id);
  return REF + id;
}

async function write(d: KeptDraft | null) {
  if (!hasContent(d)) {
    await rawRemove(REC);
    return;
  }
  const charts = await Promise.all(d!.story.charts.map(chartRef));
  const audio = await Promise.all(d!.audio.map((b) => putBlob(b).then((id) => REF + id)));
  const rec: Stored = { ...d!, story: { ...d!.story, charts }, audio };
  await rawPut(REC, rec);
}

// One write at a time, only the latest: a burst of typing is one small write, and an older one never lands last.
let pending = false;
let running: Promise<void> | null = null;
function save() {
  pending = true;
  running ??= (async () => {
    while (pending) {
      pending = false;
      await write(kept).catch(() => undefined); // no IndexedDB: the draft stays for the visit, as before
    }
    running = null;
  })();
}

/** Remove saved images and recordings the draft no longer uses (run when the app opens). */
async function sweep(rec: Stored | null) {
  const used = new Set(
    [...(rec?.story.charts ?? []), ...(rec?.audio ?? [])].filter((k) => k.startsWith(REF)).map((k) => BLOB + k.slice(REF.length)),
  );
  const keys = await rawKeys(BLOB).catch(() => [] as string[]);
  await Promise.all(keys.filter((k) => !used.has(k)).map((k) => rawRemove(k).catch(() => undefined)));
}

async function load() {
  const rec = (await rawGet(REC).catch(() => undefined)) as Stored | undefined;
  if (rec && rec.story && rec.start && Array.isArray(rec.story.charts)) {
    const charts: string[] = [];
    for (const c of rec.story.charts) {
      if (!c.startsWith(REF)) {
        charts.push(c);
        continue;
      }
      const id = c.slice(REF.length);
      const blob = await rawGet(BLOB + id).catch(() => undefined);
      if (!(blob instanceof Blob)) continue; // a missing image is left out
      const url = URL.createObjectURL(blob);
      idOfUrl.set(url, id);
      idOfBlob.set(blob, id);
      charts.push(url);
    }
    const audio: Blob[] = [];
    for (const a of rec.audio ?? []) {
      const id = a.slice(REF.length);
      const blob = await rawGet(BLOB + id).catch(() => undefined);
      if (!(blob instanceof Blob)) continue;
      idOfBlob.set(blob, id);
      audio.push(blob);
    }
    // A draft started during this visit (before the saved one was read) wins.
    if (!kept) set({ ...rec, story: { ...rec.story, charts }, audio });
  }
  void sweep(rec ?? null);
}

/** Resolves once the saved draft has been read (or there was none). The app renders after it (main.tsx). */
export const draftLoaded: Promise<void> = (typeof indexedDB === "undefined" ? Promise.resolve() : load().catch(() => undefined)).then(() => {
  loaded = true;
  if (kept) save();
});
