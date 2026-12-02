// The owner's real journal (DESIGN.md › Real app): it starts empty, on today's date, with no sample
// stand-ins. Runs against `vite --mode real` (the "real" project in playwright.config.ts).
import { expect, test } from "@playwright/test";

/** Today as the app writes it in facts: "Fri 20 Nov". */
const todayLabel = () => {
  const d = new Date();
  const wd = d.toLocaleDateString("en-GB", { weekday: "short" });
  const mon = d.toLocaleDateString("en-GB", { month: "short" });
  return `${wd} ${d.getDate()} ${mon}`;
};

test("the Trade log starts empty: Your log starts here", async ({ page }) => {
  await page.goto("/log");
  await expect(page.getByRole("heading", { name: "Your log starts here" })).toBeVisible();
  await expect(page.getByText("USDCHF")).toHaveCount(0);
  await expect(page.getByText(/MT5 synced/)).toHaveCount(0);
});

test("the Playbook starts with no setups", async ({ page }) => {
  await page.goto("/playbook");
  await expect(page.getByText("No setups yet")).toBeVisible();
  await expect(page.getByText("4H supply pullback")).toHaveCount(0);
});

test("New chart story starts blank, dated today, with no voice note to fake", async ({ page }) => {
  await page.goto("/new");
  await expect(page.locator("#main")).toBeVisible();
  await expect(page.getByText("GBPUSD")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Talk it through/ })).toHaveCount(0);
  await expect(page.getByText("Mon 16 Nov")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Trade" })).toContainText(todayLabel());
});

test("the real journal keeps its own saved data, apart from the sample one", async ({ page }) => {
  await page.goto("/log");
  await expect(page.getByRole("heading", { name: "Your log starts here" })).toBeVisible();
  const dbs = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
  expect(dbs).toContain("journal-real");
  expect(dbs).not.toContain("journal");
});

// ---- Approved wording for the empty real journal (DESIGN.md › Real app) ----------------------------

test("blank New chart story: asks for charts, nothing promised that the real app can't do", async ({ page }) => {
  await page.goto("/new");
  await expect(page.getByText("Drop the charts and add a note if you like.")).toBeVisible();
  await expect(page.getByText("Drop, paste or choose charts")).toBeVisible();
  await expect(page.getByText("Drag to reorder.")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add or paste another chart" })).toHaveCount(0);
  await expect(page.getByText("Tap anything to change")).toBeVisible();
  await expect(page.getByText(/From your note/)).toHaveCount(0);
  await expect(page.locator("#nB")).not.toHaveAttribute("placeholder", /.+/);
  const trade = page.getByRole("region", { name: "Trade" });
  await expect(trade.getByRole("button", { name: "Pair: not set" })).toContainText("Pair");
  // No account yet: the story's account chip under the title asks for one (DESIGN.md › Account on the story).
  await expect(page.getByRole("link", { name: "Account: not set" })).toContainText("Add account");
});

test("a new story starts on the account of your last story (DESIGN.md › Account on the story)", async ({ page }) => {
  await page.goto("/accounts");
  await expect(page.locator("#main")).toBeVisible();
  await page.evaluate(async () => {
    const url = performance.getEntriesByType("resource").map((e) => e.name).filter((n) => n.includes("/src/data/store.ts")).pop() ?? "/src/data/store.ts";
    const m = await import(/* @vite-ignore */ url);
    const st = m.useStore.getState();
    st.addAccount({ name: "Main account", type: "Live", source: "screenshots", practice: false, archived: false });
    st.addAccount({ name: "Goat Funded 100k", type: "Prop firm", source: "screenshots", practice: false, archived: false });
    const base = { also: null, status: "Taken", date: "2026-11-20", time: "10:00", session: "London", pair: "GBPUSD", dir: "Short", setup: "Unsorted", tags: [], mistakes: [], followed: null, charts: 0, chartKey: null, note: false, refl: null, plan: null, mt5: null, excluded: false, textbook: false, r: null };
    st.addEntry({ ...base, id: "e1", account: "Main account" });
    st.addEntry({ ...base, id: "e2", account: "Goat Funded 100k" });
  });
  await page.waitForTimeout(300);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Trade log" }).click();
  await page.getByRole("link", { name: "New chart story" }).first().click();
  await expect(page.getByRole("button", { name: "Account: Goat Funded 100k" })).toBeVisible();
});

test("a dropped screenshot dates a new story by its file time; a date set by hand stays", async ({ page }) => {
  await page.goto("/new");
  const drop = (iso: string) =>
    page.evaluate((t) => {
      const dt = new DataTransfer();
      dt.items.add(new File([new Uint8Array([137, 80, 78, 71])], "shot.png", { type: "image/png", lastModified: new Date(t).getTime() }));
      const target = document.querySelector("#main input[type=file]")!.closest("section")!; // the charts area
      target.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
    }, iso);
  await expect(page.getByText("Drop, paste or choose charts")).toBeVisible(); // the page has loaded
  await drop("2026-03-04T08:15:00");
  const trade = page.getByRole("region", { name: "Trade" });
  await expect(trade).toContainText("Wed 4 Mar, 08:15");
  // Set by hand, then another screenshot: the hand-set date stays.
  await trade.getByRole("button", { name: /^Date and time/ }).click();
  await page.getByRole("textbox", { name: "Date and time" }).fill("2026-03-05T14:30");
  await page.keyboard.press("Enter");
  await expect(trade).toContainText("Thu 5 Mar, 14:30");
  await drop("2026-03-01T09:00:00");
  await expect(trade).toContainText("Thu 5 Mar, 14:30");
});

test("Start with no account: step 1 is current, with Add account", async ({ page }) => {
  await page.goto("/start");
  const step1 = page.getByRole("listitem").filter({ hasText: "Connect an account" });
  await expect(step1).toHaveAttribute("aria-current", "step");
  await expect(step1).toContainText("Add the account you trade. MT5 is optional.");
  await step1.getByRole("link", { name: "Add account" }).click();
  await expect(page).toHaveURL(/\/accounts\/new$/);
});

test("Accounts with none: No accounts yet, without repeating the practice line", async ({ page }) => {
  await page.goto("/accounts");
  await expect(page.getByRole("heading", { name: "No accounts yet" })).toBeVisible();
  await expect(page.getByText("Add each account you trade. Practice accounts stay out of your numbers.")).toBeVisible();
  await expect(page.getByText(/Practice accounts never mix/)).toHaveCount(0);
});

test("adding an account from a new story keeps your progress and brings you back with it picked (the owner, 2026-12-02)", async ({ page }) => {
  await page.goto("/new");
  await page.locator("#nB").fill("Short from the 4H supply after the London open.");
  await page.getByRole("link", { name: "Account: not set" }).click();
  await expect(page).toHaveURL(/\/accounts\/new\?back=%2Fnew$/);
  await page.getByLabel("Name").fill("Goat Funded 100k");
  await page.getByLabel("Login").fill("12345678");
  await page.getByLabel("Server").fill("Goat-Server");
  await page.getByRole("link", { name: "Add account" }).click();
  await expect(page).toHaveURL(/\/new$/);
  await expect(page.locator("#nB")).toHaveValue("Short from the 4H supply after the London open.");
  await expect(page.getByRole("button", { name: "Account: Goat Funded 100k" })).toBeVisible();
  // Cancel lets the draft go: New chart story starts fresh again.
  await page.getByRole("link", { name: "Cancel" }).click();
  await page.goto("/new");
  await expect(page.locator("#nB")).toHaveValue("");
});

test("tags typed in, then Save story pressed straight away: the story saves with its tags (the owner, 2026-12-02)", async ({ page }) => {
  await page.goto("/new");
  await page.getByRole("group", { name: "Tags" }).click();
  for (const t of ["London open", "Retest"]) {
    await page.keyboard.type(t);
    await page.keyboard.press("Enter");
  }
  // The cursor is still in Tags: pressing Save must not move the button out from under the pointer.
  await page.getByRole("button", { name: "Save story" }).click();
  await expect(page).toHaveURL(/\/log$/);
  const saved = await page.evaluate(async () => {
    const url = performance.getEntriesByType("resource").map((e) => e.name).filter((n) => n.includes("/src/data/store.ts")).pop() ?? "/src/data/store.ts";
    const m = await import(/* @vite-ignore */ url);
    const st = m.useStore.getState();
    return { tags: st.entries.at(-1)?.tags, known: st.tags.some((t: { t: string }) => t.t === "London open") };
  });
  expect(saved).toEqual({ tags: ["London open", "Retest"], known: true });
});

test("leaving a new story and coming back resumes it; Save lets it go", async ({ page }) => {
  await page.goto("/new");
  await page.locator("#nB").fill("Waited for the retest.");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Dashboard" }).click();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Trade log" }).click();
  await page.getByRole("link", { name: "New chart story" }).first().click();
  await expect(page.locator("#nB")).toHaveValue("Waited for the retest.");
  await page.getByRole("button", { name: "Save story" }).click();
  await expect(page).toHaveURL(/\/log$/);
  await page.getByRole("link", { name: "New chart story" }).first().click();
  await expect(page.locator("#nB")).toHaveValue("");
});

test("MT5 waits for sync: no password asked, login and server kept, row says waiting", async ({ page }) => {
  await page.goto("/accounts/new");
  await page.getByLabel("Name").fill("Funded 100K");
  await expect(page.getByText("MT5 sync isn't built yet. Your login and server are kept, and trade numbers fill in once it is.")).toBeVisible();
  await expect(page.getByLabel("Investor password")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Test connection" })).toHaveCount(0);
  // Login and server are needed while MT5 is on.
  await page.getByRole("link", { name: "Add account" }).click();
  await expect(page.getByLabel("Login")).toBeFocused();
  await page.getByLabel("Login").fill("12345678");
  await page.getByLabel("Server").fill("FTMO-Server");
  await page.getByRole("link", { name: "Add account" }).click();
  await expect(page.getByRole("link", { name: /Funded 100K/ })).toContainText("MT5 · waiting for sync");
  await page.getByRole("link", { name: /Funded 100K/ }).click();
  await expect(page.getByText("Waiting for sync · FTMO-Server")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reconnect" })).toHaveCount(0);
});

test("Settings: no reminder the real app can't send", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Appearance" })).toBeVisible();
  await expect(page.getByText("One gentle reminder")).toHaveCount(0);
});

test("Dashboard with no trades: the counts only, nothing made up", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".kstat")).toBeVisible();
  await expect(page.locator(".kstat").getByText("Too few to rate")).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "R over time" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "By setup" })).toHaveCount(0);
  await expect(page.getByText(/^Best /)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Your numbers start after 5 trades" })).toHaveCount(0);
});

test.describe("Settings in New York", () => {
  test.use({ timezoneId: "America/New_York" });
  test("the time zone is detected; no voice settings or reminder promises yet", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("button", { name: /^Time zone: / })).toHaveAccessibleName("Time zone: New York (UTC−5)");
    await expect(page.getByRole("heading", { name: "Voice notes" })).toHaveCount(0);
    await expect(page.getByText("One reminder that day")).toHaveCount(0);
  });
});

test("a single chart just uploaded can be removed: the drop area returns", async ({ page }) => {
  await page.goto("/new");
  await expect(page.getByText("Drop, paste or choose charts")).toBeVisible();
  await page.locator('#main input[type="file"]').first().setInputFiles({ name: "chart.png", mimeType: "image/png", buffer: Buffer.from("89504e470d0a1a0a", "hex") });
  await expect(page.getByText("1 of 1")).toBeVisible();
  await page.getByRole("button", { name: "Remove first chart" }).click();
  await expect(page.getByText("Drop, paste or choose charts")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Chart removed" })).toBeVisible();
});

test("a new journal starts with starter tags and mistakes, each suggested in its own field", async ({ page }) => {
  await page.goto("/new");
  await page.locator("#taginput").click();
  await page.locator("#taginput").fill("re");
  await expect(page.getByRole("option", { name: "Retest" })).toBeVisible();
  await expect(page.getByRole("option", { name: "Revenge trade" })).toHaveCount(0); // a mistake, not a tag
  await page.keyboard.press("Escape");
  await page.locator("#mistakeinput").click();
  await page.locator("#mistakeinput").fill("re");
  await expect(page.getByRole("option", { name: "Revenge trade" })).toBeVisible();
  await page.goto("/settings");
  await expect(page.getByText("Tags (6)")).toBeVisible();
  await expect(page.getByText("Mistakes (6)")).toBeVisible();
});

test("trades with no account yet count on the Dashboard (DESIGN.md › Trades without an account)", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#main")).toBeVisible();
  await page.evaluate(async () => {
    const url = performance.getEntriesByType("resource").map((e) => e.name).filter((n) => n.includes("/src/data/store.ts")).pop() ?? "/src/data/store.ts";
    const m = await import(/* @vite-ignore */ url);
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const base = { account: "", also: null, status: "Taken", date: today, time: "10:00", session: "London", pair: "GBPUSD", dir: "Short", setup: "Unsorted", tags: [], mistakes: [], followed: true, charts: 1, chartKey: null, note: false, refl: null, plan: null, mt5: null, excluded: false, textbook: false };
    m.useStore.getState().addEntry({ ...base, id: "na1", r: 2.1 });
    m.useStore.getState().addEntry({ ...base, id: "na2", r: -1, time: "11:00", followed: false });
  });
  await page.waitForTimeout(500); // saved to the journal
  await page.goto("/"); // with trades, the Dashboard opens instead of Start
  const stats = page.locator(".kstat");
  await expect(stats).toContainText("+1.1R");
  await expect(stats.getByText("Trades taken").locator("xpath=../..")).toContainText("2");
  await expect(stats).toContainText("1 of 2 trades");
});
