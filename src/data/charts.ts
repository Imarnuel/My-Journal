// Chart images are kept apart from the journal record (the owner, 2026-12-10: "the app feels very slow").
// They used to be saved inside it as text (data URLs), so every change, down to one letter typed in a note,
// wrote every screenshot again: about 14 MB for 60 trades with two charts each. Now each image is saved once,
// as its own record ("chart:<id>"), and the journal keeps only a short reference ("img:<id>"). In the app a
// chart is an object URL (blob:), the same one for the whole visit. DESIGN.md › Speed.
import { createJSONStorage, type PersistStorage, type StorageValue } from "zustand/middleware";
import type { Entry } from "../lib/types";
import { idbStorage, rawGet, rawKeys, rawPut, rawRemove, toDataUrl } from "./persist";

const PREFIX = "chart:";
const REF = "img:";

/** object URL -> its saved id, and back. */
const idOf = new Map<string, string>();
const urlOf = new Map<string, string>();
/** Images being saved now (url -> its id, or null if it couldn't be saved apart). */
const saving = new Map<string, Promise<string | null>>();

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** Save one image apart, once. Null: it couldn't be (no IndexedDB), so it stays inside the journal. */
function saveApart(url: string): Promise<string | null> {
  const known = idOf.get(url);
  if (known) return Promise.resolve(known);
  let p = saving.get(url);
  if (!p) {
    p = (async () => {
      try {
        const blob = await (await fetch(url)).blob();
        const id = newId();
        await rawPut(PREFIX + id, blob);
        idOf.set(url, id);
        urlOf.set(id, url);
        return id;
      } catch {
        return null;
      } finally {
        saving.delete(url);
      }
    })();
    saving.set(url, p);
  }
  return p;
}

const isUpload = (k: string) => k.startsWith("blob:") || k.startsWith("data:");

/** The journal as saved: each uploaded chart as its reference. */
async function dehydrate(entries: Entry[]): Promise<Entry[]> {
  return Promise.all(
    entries.map(async (e) => {
      if (!e.chartList?.some(isUpload)) return e;
      const list = await Promise.all(
        e.chartList.map(async (k) => {
          if (!isUpload(k)) return k;
          const id = await saveApart(k);
          if (id) return REF + id;
          return k.startsWith("blob:") ? toDataUrl(k) : k; // no IndexedDB: inside the journal, as before
        }),
      );
      return { ...e, chartList: list };
    }),
  );
}

/** Data URL -> object URL (a journal saved before charts were kept apart; the next save moves them out). */
async function fromDataUrl(d: string): Promise<string> {
  try {
    return URL.createObjectURL(await (await fetch(d)).blob());
  } catch {
    return d;
  }
}

let movedOut = false;
/** True once, when the journal opened still had charts inside it (they are moved out by the next save). */
export const hadInlineCharts = () => movedOut;

/** The journal as used: each reference becomes its image's object URL. A missing image is left out. */
async function hydrate(entries: Entry[]): Promise<Entry[]> {
  return Promise.all(
    entries.map(async (e) => {
      if (!e.chartList?.some((k) => k.startsWith(REF) || k.startsWith("data:"))) return e;
      const list: string[] = [];
      for (const k of e.chartList) {
        if (k.startsWith("data:")) {
          movedOut = true;
          list.push(await fromDataUrl(k));
          continue;
        }
        if (!k.startsWith(REF)) {
          list.push(k);
          continue;
        }
        const id = k.slice(REF.length);
        let url = urlOf.get(id);
        if (!url) {
          const blob = await rawGet(PREFIX + id).catch(() => undefined);
          if (!(blob instanceof Blob)) continue;
          url = URL.createObjectURL(blob);
          urlOf.set(id, url);
          idOf.set(url, id);
        }
        list.push(url);
      }
      return { ...e, chartList: list };
    }),
  );
}

/**
 * Remove saved images no entry refers to (a chart removed, or its story deleted): run when the journal opens,
 * so an Undo during the visit can always bring a chart back. Like recordings (voiceAudio.ts).
 */
async function sweep(saved: Entry[]) {
  const used = new Set(saved.flatMap((e) => (e.chartList ?? []).filter((k) => k.startsWith(REF)).map((k) => PREFIX + k.slice(REF.length))));
  const keys = await rawKeys(PREFIX).catch(() => [] as string[]);
  await Promise.all(keys.filter((k) => !used.has(k)).map((k) => rawRemove(k).catch(() => undefined)));
}

type Saved = { entries?: Entry[] } & Record<string, unknown>;
const json = createJSONStorage<Saved>(() => idbStorage)!;

/**
 * The journal's storage: charts apart, everything else as before. Writes go one at a time and only the latest
 * is written, so a burst of typing is one small write and an older one never lands after a newer one.
 */
export function journalStorage<S>(): PersistStorage<S> {
  let latest: { name: string; value: StorageValue<Saved> } | null = null;
  let running: Promise<void> | null = null;
  const drain = async () => {
    while (latest) {
      const { name, value } = latest;
      latest = null;
      const entries = value.state.entries ? await dehydrate(value.state.entries) : undefined;
      await json.setItem(name, { ...value, state: entries ? { ...value.state, entries } : value.state });
    }
    running = null;
  };
  return {
    getItem: async (name) => {
      const v = await json.getItem(name);
      if (!v || !v.state.entries) return v as StorageValue<S> | null;
      void sweep(v.state.entries);
      return { ...v, state: { ...v.state, entries: await hydrate(v.state.entries) } } as StorageValue<S>;
    },
    setItem: (name, value) => {
      latest = { name, value: value as unknown as StorageValue<Saved> };
      return (running ??= drain());
    },
    removeItem: (name) => json.removeItem(name),
  };
}
