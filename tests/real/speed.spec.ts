// Speed (DESIGN.md › Speed; the owner, 2026-12-10: "the app feels very slow"): chart images are kept apart from
// the journal record, so a change to a note never writes them again. A journal saved before, with its charts
// inside it, is moved out the first time it opens, and nothing is lost.
import { expect, test, type Page } from "@playwright/test";

const PNG = `data:image/png;base64,${Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64").toString("base64")}`;

const entry = (id: string, charts: string[]) => ({
  id, date: "2026-12-08", time: "09:45", pair: "GBPUSD", dir: "Short", status: "Taken", account: "Funded 100K", also: null,
  setup: "Unsorted", session: "London", followed: null, tags: [], mistakes: [], r: 2.1, charts: charts.length, chartKey: null,
  note: false, refl: "Waited for the close.", plan: null, mt5: null, excluded: false, textbook: false, chartList: charts,
});

const idb = <T,>(page: Page, fn: string) =>
  page.evaluate(
    (body) =>
      new Promise<T>((resolve) => {
        const r = indexedDB.open("journal-real", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("kv");
        r.onsuccess = () => new Function("db", "resolve", body)(r.result, resolve);
      }),
    fn,
  );

test("a journal saved with its charts inside moves them out on opening; typing then writes only the notes", async ({ page }) => {
  await page.goto("/manifest.webmanifest"); // same origin, without the app (it would save over the seeded journal)
  const old = { state: { entries: [entry("e1", [PNG, PNG + "#2"]), entry("e2", [PNG])], accounts: [{ name: "Funded 100K", kind: "Funded", archived: false }] }, version: 5 };
  await idb(page, `const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(${JSON.stringify(JSON.stringify(old))}, "journal:data"); t.oncomplete = () => resolve();`);
  await page.goto("/log");
  await expect(page.locator(".kjrow").first()).toBeVisible();
  await expect(page.locator('.kjrow img[src^="blob:"]').first()).toBeVisible();
  // Moved out: three images of their own, the journal keeps references.
  await expect
    .poll(() => idb<number>(page, `const k = db.transaction("kv").objectStore("kv").getAllKeys(); k.onsuccess = () => resolve(k.result.filter((x) => String(x).startsWith("chart:")).length);`))
    .toBe(3);
  const journal = () => idb<string>(page, `const g = db.transaction("kv").objectStore("kv").get("journal:data"); g.onsuccess = () => resolve(String(g.result));`);
  await expect.poll(journal).not.toContain("data:image");
  expect(await journal()).toMatch(/"img:[a-z0-9]+"/);
  // A fresh visit shows every chart again, and a note typed is saved with them still there.
  await page.goto("/story/e1");
  await expect(page.locator('img[src^="blob:"]')).not.toHaveCount(0);
  await page.locator("#nR").fill("Waited for the close. Calm.");
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.locator("#nR")).toHaveValue("Waited for the close. Calm.");
  await page.goto("/log");
  await expect(page.getByText("+1 chart")).toBeVisible();
});

test("a chart removed from a story is let go the next time the journal opens", async ({ page }) => {
  await page.goto("/manifest.webmanifest"); // same origin, without the app (it would save over the seeded journal)
  const old = { state: { entries: [entry("e1", [PNG])], accounts: [{ name: "Funded 100K", kind: "Funded", archived: false }] }, version: 5 };
  await idb(page, `const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(${JSON.stringify(JSON.stringify(old))}, "journal:data"); t.objectStore("kv").put(new Blob(["x"]), "chart:orphan"); t.oncomplete = () => resolve();`);
  await page.goto("/log");
  await expect(page.locator('.kjrow img[src^="blob:"]').first()).toBeVisible();
  const keys = () => idb<string[]>(page, `const k = db.transaction("kv").objectStore("kv").getAllKeys(); k.onsuccess = () => resolve(k.result.map(String).filter((x) => x.startsWith("chart:")));`);
  await expect.poll(async () => (await keys()).length).toBe(1);
  expect(await keys()).not.toContain("chart:orphan");
});
