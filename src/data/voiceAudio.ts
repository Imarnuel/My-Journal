// Voice note recordings of the real journal, kept in the browser's database apart from the journal data
// (one record per story, so the journal itself stays small). Settings › Voice notes › Keep recordings off
// means none are kept. DESIGN.md › Real app.
import { idbStorage, keysWith } from "./persist";

const PREFIX = "voice:";
const key = (id: string) => `${PREFIX}${id}`;

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

/** The story's recordings, in order: a note added later (Add to note) is kept after the first. */
export async function saveVoiceAudio(id: string, clips: Blob | Blob[]): Promise<void> {
  try {
    const urls = await Promise.all((Array.isArray(clips) ? clips : [clips]).map(toDataUrl));
    // One record per story: the clips' data URLs, one per line (a data URL has no line breaks).
    await idbStorage.setItem(key(id), urls.join("\n"));
  } catch {
    /* storage full or blocked: the notes are saved, only the recording isn't */
  }
}

/** Keep one more clip after the story's recordings (Add to note). */
export async function addVoiceAudio(id: string, blob: Blob): Promise<void> {
  try {
    const have = await loadVoiceAudio(id);
    await idbStorage.setItem(key(id), [...have, await toDataUrl(blob)].join("\n"));
  } catch {
    /* storage full or blocked: the notes are saved, only the recording isn't */
  }
}

/** The story's recordings as playable URLs, in order (none kept: empty). */
export async function loadVoiceAudio(id: string): Promise<string[]> {
  try {
    const v = await idbStorage.getItem(key(id));
    return typeof v === "string" ? v.split("\n").filter((u) => u.startsWith("data:")) : [];
  } catch {
    return [];
  }
}

export async function removeVoiceAudio(id: string): Promise<void> {
  try {
    await idbStorage.removeItem(key(id));
  } catch {
    /* nothing to remove */
  }
}

/**
 * Remove every kept recording whose story isn't kept (DESIGN.md › Real app): run when the journal opens, so a
 * deleted story's recording goes once its Undo can no longer bring it back (an Undo never outlives the visit).
 */
export async function sweepVoiceAudio(isKept: (id: string) => boolean): Promise<number> {
  const gone = (await keysWith(PREFIX)).filter((k) => !isKept(k.slice(PREFIX.length)));
  await Promise.all(gone.map((k) => idbStorage.removeItem(k)));
  return gone.length;
}
