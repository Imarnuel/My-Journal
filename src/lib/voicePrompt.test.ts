// Voice notes in the real journal: what Gemini is asked, how its answer is trusted, and the server function.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fillFromAnswer, planTag, voicePrompt, voiceSchema, type VoiceContext } from "./voicePrompt";
import handler from "../../netlify/edge-functions/voice-note.ts";
import { resetModelHealth } from "./geminiServer";

const ctx: VoiceContext = {
  setups: ["4H supply pullback", "London breakout"],
  tags: [
    { t: "Break of structure", k: "Good" },
    { t: "Moved stop", k: "Mistake" },
  ],
  headspaces: ["Calm", "Rushed"],
  language: "English",
};

const answer = {
  unclear: false,
  transcript: "Took the [[4H supply pullback]], waited for the [[break of structure]], felt [[calm]].",
  before: "Short from the 4H supply zone after a 15m break of structure.",
  reflection: "Waiting for the close kept it calm.",
  reflection_inferred: true,
  setup: "4h supply pullback",
  tags: [
    { tag: "break of structure", kind: "Neutral" },
    { tag: "news spike", kind: "Neutral" },
    { tag: "made up", kind: "Excellent" },
    { tag: "Break of structure", kind: "Good" },
  ],
  plan_followed: true,
  headspace: "calm",
};

describe("what Gemini is asked", () => {
  it("names the user's own setups, tags, headspaces and language", () => {
    const p = voicePrompt(ctx);
    expect(p).toContain("4H supply pullback, London breakout");
    expect(p).toContain("Moved stop (Mistake)");
    expect(p).toContain("in English");
  });
  it("asks for a tidied transcript, not a rewrite, and a reflection in the trader's own voice (the owner, 2026-11-29)", () => {
    const sc = voiceSchema(ctx) as { properties: Record<string, { description: string }> };
    expect(sc.properties.transcript.description).toMatch(/stutters/);
    expect(sc.properties.transcript.description).toMatch(/never summarise, shorten, reword or add/);
    expect(sc.properties.reflection.description).toMatch(/Stay close to their words/);
    expect(sc.properties.reflection.description).toMatch(/40 words at most/);
    expect(sc.properties.reflection.description).toMatch(/Not a rule or an instruction/);
    expect(voicePrompt(ctx)).toMatch(/never as a list of rules/);
  });
  it("an added note is told the notes so far and asked only for what is new (Add to note, the owner, 2026-12-10)", () => {
    expect(voicePrompt(ctx)).not.toContain("adds to an earlier note");
    const p = voicePrompt({ ...ctx, earlier: { before: "Long on the retest.", refl: "" } });
    expect(p).toContain("This note adds to an earlier note about the same trade.");
    expect(p).toContain("Before / during: Long on the retest.");
    expect(p).toContain("Reflection: (empty)");
    expect(p).toContain("only with what this note adds");
  });

  it("the answer's setup and headspace can only be from the user's lists, or null", () => {
    const sc = voiceSchema(ctx) as { properties: Record<string, { enum?: unknown[] }> };
    expect(sc.properties.setup.enum).toEqual(["4H supply pullback", "London breakout", null]);
    expect(sc.properties.headspace.enum).toEqual(["Calm", "Rushed", null]);
    expect((voiceSchema({ ...ctx, setups: [] }) as { properties: Record<string, { type: unknown }> }).properties.setup.type).toBe("null");
  });
});

describe("status and account from the note (the owner, 2026-11-29)", () => {
  const withAccts = { ...ctx, accounts: ["Main account", "Funded 100K"] };
  it("asks for them, the account only from the trader's own list", () => {
    const sc = voiceSchema(withAccts) as { properties: Record<string, { enum?: unknown[] }>; required: string[] };
    expect(sc.properties.status.enum).toEqual(["Taken", "Watched", "Not filled", null]);
    expect(sc.properties.account.enum).toEqual(["Main account", "Funded 100K", null]);
    expect(sc.required).toEqual(expect.arrayContaining(["status", "account"]));
    expect(voicePrompt(withAccts)).toContain("accounts: Main account, Funded 100K");
  });
  it("keeps the trader's spelling, and drops anything not on the lists", () => {
    expect(fillFromAnswer({ ...answer, status: "Watched", account: "funded 100k" }, withAccts, 30)).toMatchObject({ status: "Watched", account: "Funded 100K" });
    expect(fillFromAnswer({ ...answer, status: "Maybe", account: "Prop firm" }, withAccts, 30)).toMatchObject({ status: null, account: null });
  });
});

describe("how the answer is trusted", () => {
  it("maps onto the user's own spellings and kinds; drops tags without a valid kind; keeps the length", () => {
    const r = fillFromAnswer(answer, ctx, 84);
    expect(r).toMatchObject({
      ok: true,
      length: "1:24",
      setup: "4H supply pullback",
      headspace: "Calm",
      followed: true,
      suggested: true,
      tags: [
        { t: "Break of structure", k: "Good" },
        { t: "News spike", k: "Neutral" },
      ],
    });
  });
  it("anything off the lists becomes empty, never invented", () => {
    const r = fillFromAnswer({ ...answer, setup: "Asian sweep", headspace: "Euphoric", plan_followed: "yes" }, ctx, 10);
    expect(r).toMatchObject({ ok: true, setup: null, headspace: null, followed: null });
  });
  it("no understandable speech is the designed 'Couldn't make out your note'", () => {
    expect(fillFromAnswer({ ...answer, unclear: true }, ctx, 5)).toEqual({ ok: false, reason: "unclear" });
    expect(fillFromAnswer({}, ctx, 5)).toEqual({ ok: false, reason: "unclear" });
  });
  it("plan adherence is never a tag: it goes to Plan (the owner: 'Followed rules' was picked as a tag)", () => {
    const tags = [{ tag: "Followed rules", kind: "Good" }, { tag: "Retest", kind: "Good" }];
    const r = fillFromAnswer({ ...answer, tags, plan_followed: null }, ctx, 5);
    expect(r.ok && r.tags.map((t) => t.t)).toEqual(["Retest"]);
    expect(r.ok && r.followed).toBe(true);
    // What the model said about the plan itself wins over what a tag implied.
    const r2 = fillFromAnswer({ ...answer, tags: [{ tag: "Broke my rules", kind: "Mistake" }], plan_followed: true }, ctx, 5);
    expect(r2.ok && r2.tags).toEqual([]);
    expect(r2.ok && r2.followed).toBe(true);
  });
  it("tells plan tags from other tags", () => {
    for (const t of ["Followed rules", "Followed plan", "Stuck to the plan", "Rules followed", "On plan", "Followed my system", "Disciplined"]) expect(planTag(t), t).toBe(true);
    for (const t of ["Broke rules", "Didn't follow plan", "Off plan", "Ignored my rules", "Deviated from plan", "Undisciplined"]) expect(planTag(t), t).toBe(false);
    for (const t of ["Retest", "Moved stop", "Chased entry", "Break of structure", "Trend continuation", "Plan B entry"]) expect(planTag(t), t).toBe(null);
  });
  it("a reflection that was said is not marked Suggested", () => {
    const r = fillFromAnswer({ ...answer, reflection_inferred: false }, ctx, 5);
    expect(r.ok && r.suggested).toBe(false);
  });
});

describe("the server function", () => {
  const env: Record<string, string | undefined> = {};
  const post = (body: unknown) => new Request("https://x/api/voice-note", { method: "POST", body: JSON.stringify(body) });
  beforeEach(() => {
    resetModelHealth(); // each test starts with no memory of which model answered last
    (globalThis as unknown as { Netlify: unknown }).Netlify = { env: { get: (k: string) => env[k] } };
    env.Gemini_API_Key = "test-key";
    env.GEMINI_API_KEY = undefined;
    env.GEMINI_MODEL = undefined;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("says whether it is ready (a key is set), without revealing it", async () => {
    const r = await (await handler(new Request("https://x/api/voice-note"))).json();
    expect(r).toEqual({ ready: true });
    env.Gemini_API_Key = undefined;
    env.GEMINI_API_KEY = "eyJhbGciOi.netlify-ai-gateway-token"; // Netlify's own token: not a Google key
    expect(await (await handler(new Request("https://x/api/voice-note"))).json()).toEqual({ ready: false });
    env.GEMINI_API_KEY = "AIza-real-google-key";
    expect(await (await handler(new Request("https://x/api/voice-note"))).json()).toEqual({ ready: true });
  });

  it("sends the audio to Gemini's Interactions API with the key in a header and JSON output, then trusts nothing", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ status: "completed", steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify(answer) }] }] })),
    );
    vi.stubGlobal("fetch", fetchMock);
    const res = await handler(post({ audio: "AAAA", mime: "audio/mp4", seconds: 24, context: ctx }));
    const out = await res.json();
    expect(out).toMatchObject({ ok: true, setup: "4H supply pullback", length: "0:24" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/interactions");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key");
    const sent = JSON.parse(String(init.body));
    expect(sent.model).toBe("gemini-4-hydrogen");
    expect(sent.store).toBe(false);
    expect(sent.input[1]).toEqual({ type: "audio", data: "AAAA", mime_type: "audio/m4a" });
    expect(sent.response_format).toMatchObject({ type: "text", mime_type: "application/json" });
    expect(sent.generation_config).toEqual({ thinking_level: "low" }); // a short note: keep the wait short
    expect(String(init.body)).not.toContain("test-key");
  });

  it("forgives spaces and quotation marks pasted around the key", async () => {
    env.Gemini_API_Key = '  "AIza-test"\n';
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify(answer) }] }] })));
    vi.stubGlobal("fetch", fetchMock);
    await handler(post({ audio: "AAAA", mime: "audio/webm", seconds: 3, context: ctx }));
    expect(((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Record<string, string>)["x-goog-api-key"]).toBe("AIza-test");
  });

  it("a busy model hands over to the next free one; a real error doesn't", async () => {
    const busy = () => new Response(JSON.stringify({ error: { message: "high demand" } }), { status: 503 });
    const good = () => new Response(JSON.stringify({ steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify(answer) }] }] }));
    const fetchMock = vi.fn().mockResolvedValueOnce(busy()).mockResolvedValueOnce(good());
    vi.stubGlobal("fetch", fetchMock);
    const out = await (await handler(post({ audio: "AAAA", mime: "audio/webm", seconds: 3, context: ctx }))).json();
    expect(out).toMatchObject({ ok: true });
    const models = fetchMock.mock.calls.map((c) => JSON.parse(String((c as unknown as [string, RequestInit])[1].body)).model);
    expect(models).toEqual(["gemini-4-hydrogen", "gemini-3.8-flash"]);
    const second = JSON.parse(String((fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].body));
    expect(second.generation_config).toBeUndefined(); // thinking level is a Gemini 4 setting
    const bad = vi.fn(async () => new Response("bad request", { status: 400 }));
    vi.stubGlobal("fetch", bad);
    await handler(post({ audio: "AAAA", mime: "audio/webm", seconds: 3, context: ctx })).then((r) => r.json());
    expect(bad).toHaveBeenCalledTimes(1);
  });

  it("GEMINI_MODEL overrides the model", async () => {
    env.GEMINI_MODEL = "gemini-4-neon";
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify(answer) }] }] })));
    vi.stubGlobal("fetch", fetchMock);
    await handler(post({ audio: "AAAA", mime: "audio/webm;codecs=opus", seconds: 3, context: ctx }));
    const sent = JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body));
    expect(sent.model).toBe("gemini-4-neon");
    expect(sent.input[1].mime_type).toBe("audio/webm");
  });

  it("no key, a Gemini error or an unreadable answer is 'failed' (the recording is kept to try again)", async () => {
    env.Gemini_API_Key = undefined;
    expect(await (await handler(post({ audio: "A", mime: "audio/webm", seconds: 1, context: ctx }))).json()).toMatchObject({ ok: false, reason: "failed" });
    env.Gemini_API_Key = "k";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("quota", { status: 429 })));
    expect(await (await handler(post({ audio: "A", mime: "audio/webm", seconds: 1, context: ctx }))).json()).toMatchObject({ ok: false, reason: "failed" });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ steps: [{ type: "model_output", content: [{ type: "text", text: "not json" }] }] }))));
    expect(await (await handler(post({ audio: "A", mime: "audio/webm", seconds: 1, context: ctx }))).json()).toMatchObject({ ok: false, reason: "failed" });
  });
});
