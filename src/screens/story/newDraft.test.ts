import { describe, expect, it } from "vitest";
import { hasContent, type KeptDraft } from "./newDraft";
import type { Story } from "../../lib/story";

const blankStory = (): Story => ({
  pair: "", dir: null, status: "Taken", account: "Funded 100K", date: "2026-12-10", time: "09:00", session: "London",
  numbers: { entry: "", stop: "", target: "", exit: "", size: "" }, r: null, rByHand: false, charts: [], before: "", refl: "", suggested: false,
  setup: null, tags: [], mistakes: [], followed: null, headspace: null, voice: false, voiceLen: null, transcript: "",
  textbook: false, excluded: false, closeTime: null,
});

const draft = (change: Partial<KeptDraft["story"]> = {}, audio: Blob[] = []): KeptDraft => {
  const start = blankStory();
  return { key: "draft:t", story: { ...start, ...change }, start, kinds: {}, dateByHand: false, statusByHand: false, accountAuto: true, audio };
};

describe("a draft is what you changed (DESIGN.md › Saved draft)", () => {
  it("a story as it started is not a draft, whatever its date, time or account", () => {
    expect(hasContent(null)).toBe(false);
    expect(hasContent(draft())).toBe(false);
    expect(hasContent(draft({ date: "2026-12-01", time: "10:00", account: "Main account" }))).toBe(false);
  });
  it("a chart, a word, a detail or a recording makes it one", () => {
    expect(hasContent(draft({ charts: ["blob:x"] }))).toBe(true);
    expect(hasContent(draft({ before: "Waiting for the retest." }))).toBe(true);
    expect(hasContent(draft({ pair: "EURUSD" }))).toBe(true);
    expect(hasContent(draft({ status: "Watched" }))).toBe(true);
    expect(hasContent(draft({}, [new Blob(["a"])]))).toBe(true);
  });
});
