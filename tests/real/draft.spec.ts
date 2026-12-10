// The real journal's draft (DESIGN.md › Saved draft): a new story left unsaved keeps its charts on the device,
// so closing the app and opening it again brings the draft back, images included.
import { expect, test } from "@playwright/test";

const read = { ok: true, pair: "GBPUSD", dir: "Short", entry: "1.26840", stop: "1.27010", target: "1.26480", timeframe: "15m", unreadable: false };
const png = {
  name: "chart.png",
  mimeType: "image/png",
  // A 1 × 1 image, so it really draws.
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"),
};

test("a draft with a chart survives closing the app: the Draft row shows the chart, the story has it", async ({ page }) => {
  await page.route("**/api/voice-note", (r) => r.fulfill({ json: { ready: true } }));
  await page.route("**/api/chart-read", (r) => r.fulfill({ json: read }));
  await page.goto("/new");
  await expect(page.getByText("Drop, paste or choose charts")).toBeVisible();
  await page.locator('#main input[type="file"]').first().setInputFiles(png);
  await expect(page.getByRole("button", { name: /^Pair: GBPUSD/ })).toBeVisible();
  await page.getByRole("link", { name: "Trade log" }).first().click();
  await expect(page.locator("li.kdraft")).toContainText("GBPUSD");
  await page.waitForTimeout(500);

  await page.reload();
  const img = page.locator("li.kdraft img");
  await expect(img).toHaveAttribute("src", /^blob:/);
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1);
  // The journal is empty here: the draft is listed under "Your log starts here", and opens where you left off.
  await page.locator("li.kdraft").click();
  await expect(page).toHaveURL(/\/new$/);
  await expect(page.locator("#main img").first()).toHaveAttribute("src", /^blob:/);
});
