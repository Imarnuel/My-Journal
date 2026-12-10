// Kept recordings (DESIGN.md › Real app): only the written notes are kept by default; recordings of deleted
// stories go when the journal opens; the recordings kept before 2026-11-21 are cleared once.
import { beforeEach, describe, expect, it, vi } from "vitest";

const saved = new Map<string, string>();
vi.mock("./persist", () => ({
  idbStorage: {
    getItem: async (k: string) => saved.get(k) ?? null,
    setItem: async (k: string, v: string) => void saved.set(k, v),
    removeItem: async (k: string) => void saved.delete(k),
  },
  keysWith: async (p: string) => [...saved.keys()].filter((k) => k.startsWith(p)),
  persistOptions: {},
  toDataUrl: async (u: string) => u,
}));

const { sweepVoiceAudio, addVoiceAudio, loadVoiceAudio } = await import("./voiceAudio");
const { migrateData } = await import("./store");

beforeEach(() => {
  saved.clear();
  saved.set("voice:e1", "data:audio/webm;base64,AAAA");
  saved.set("voice:e2", "data:audio/webm;base64,BBBB");
  saved.set("journal:main", "{}");
});

describe("kept recordings", () => {
  it("a deleted story's recording goes when the journal opens; the others and the journal stay", async () => {
    expect(await sweepVoiceAudio((id) => id === "e1")).toBe(1);
    expect([...saved.keys()].sort()).toEqual(["journal:main", "voice:e1"]);
  });
  it("the upgrade to version 3 clears every recording once; later versions don't", async () => {
    await migrateData({ entries: [] }, 3);
    expect(saved.has("voice:e1")).toBe(true);
    await migrateData({ entries: [] }, 2);
    expect([...saved.keys()]).toEqual(["journal:main"]);
  });
  it("Add to note keeps each clip after the ones before; an older single recording still loads", async () => {
    expect(await loadVoiceAudio("e1")).toEqual(["data:audio/webm;base64,AAAA"]);
    // Node has no FileReader: a stand-in that reads a blob as a data URL.
    vi.stubGlobal("FileReader", class {
      result: string | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      error = null;
      readAsDataURL(b: Blob) {
        void b.arrayBuffer().then((buf) => ((this.result = `data:${b.type};base64,${Buffer.from(buf).toString("base64")}`), this.onload?.()));
      }
    });
    await addVoiceAudio("e1", new Blob(["x"], { type: "audio/webm" }));
    const clips = await loadVoiceAudio("e1");
    expect(clips).toHaveLength(2);
    expect(clips[0]).toBe("data:audio/webm;base64,AAAA");
    expect(clips[1]).toMatch(/^data:audio\/webm;base64,/);
    expect(await loadVoiceAudio("none")).toEqual([]);
    vi.unstubAllGlobals();
  });
});
