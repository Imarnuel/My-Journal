// A new story left without saving is a draft (DESIGN.md › Saved draft; the owner, 2026-12-10: "whenever I try
// creating a new log and I exit without saving, don't you think it should save as a draft?").
import { expect, test } from "@playwright/test";

const draftRow = (page: import("@playwright/test").Page) => page.locator("li.kdraft");

test("a new story left unsaved is a Draft row at the top of the Trade log, and survives a reload", async ({ page }) => {
  await page.goto("/new");
  await page.locator("#nB").fill("Waiting for the retest of the London high.");
  await page.getByRole("link", { name: "Trade log" }).first().click();
  await expect(page).toHaveURL(/\/log$/);
  const row = draftRow(page);
  await expect(row).toHaveCount(1);
  await expect(page.locator("li.kjrow").first()).toHaveClass(/kdraft/);
  await expect(row).toContainText("GBPUSD");
  await expect(row).toContainText("Draft");
  // Never counted: the entries line is unchanged.
  await expect(page.getByText("135 entries")).toBeVisible();

  // Closing the app keeps it (the saved draft is written in the background: give it a moment).
  await page.waitForTimeout(300);
  await page.reload();
  await expect(draftRow(page)).toHaveCount(1);

  // A click opens it where you left off.
  await draftRow(page).click();
  await expect(page).toHaveURL(/\/new$/);
  await expect(page.locator("#nB")).toHaveValue("Waiting for the retest of the London high.");
});

test("a story with nothing changed isn't a draft", async ({ page }) => {
  await page.goto("/new");
  await page.getByRole("link", { name: "Trade log" }).first().click();
  await expect(page).toHaveURL(/\/log$/);
  await expect(draftRow(page)).toHaveCount(0);
});

test("Cancel discards the draft at once, with Undo", async ({ page }) => {
  await page.goto("/new");
  await page.locator("#nB").fill("Not taking this one.");
  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(page).toHaveURL(/\/log$/);
  await expect(page.getByText("Draft discarded")).toBeVisible();
  await expect(draftRow(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(draftRow(page)).toHaveCount(1);
  await draftRow(page).click();
  await expect(page.locator("#nB")).toHaveValue("Not taking this one.");
});

test("Delete from the Draft row's menu, with Undo; Save story ends the draft", async ({ page }) => {
  await page.goto("/new");
  await page.locator("#nB").fill("A plan for later.");
  await page.getByRole("link", { name: "Trade log" }).first().click();
  await draftRow(page).getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menu", { name: "Draft actions" }).getByRole("menuitem", { name: "Delete" }).click();
  await expect(page.getByText("Draft discarded")).toBeVisible();
  await expect(draftRow(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(draftRow(page)).toHaveCount(1);

  await page.getByRole("link", { name: "New chart story" }).first().click();
  await expect(page.locator("#nB")).toHaveValue("A plan for later.");
  await page.getByRole("button", { name: "Save story" }).click();
  await expect(page).toHaveURL(/\/log$/);
  await expect(draftRow(page)).toHaveCount(0);
  await expect(page.getByText("136 entries")).toBeVisible();
});

test("Grid view shows the draft as the first card", async ({ page }) => {
  await page.goto("/new");
  await page.locator("#nB").fill("Grid draft.");
  await page.getByRole("link", { name: "Trade log" }).first().click();
  await page.getByRole("button", { name: "Grid view" }).click();
  await expect(page.locator("li.tcard").first()).toHaveClass(/kdraft/);
  await expect(page.locator("li.tcard").first()).toContainText("Draft");
});

test("leaving a new story with something in it says \"Saved as a draft\"; a blank one, Add account or New setup don't", async ({ page }) => {
  await page.goto("/new");
  await page.getByRole("link", { name: "Trade log" }).first().click();
  await expect(page).toHaveURL(/\/log$/);
  await page.waitForTimeout(200);
  await expect(page.getByText("Saved as a draft")).toHaveCount(0);

  await page.getByRole("link", { name: "New chart story" }).first().click();
  await page.locator("#nB").fill("Took the retest.");
  await page.getByRole("button", { name: "Setup" }).click();
  await page.getByRole("link", { name: "New setup" }).click();
  await expect(page).toHaveURL(/\/playbook\/new/);
  await page.waitForTimeout(200);
  await expect(page.getByText("Saved as a draft")).toHaveCount(0);

  await page.getByRole("link", { name: "Trade log" }).first().click();
  await page.getByRole("link", { name: "New chart story" }).first().click();
  await expect(page.locator("#nB")).toHaveValue("Took the retest.");
  await page.getByRole("link", { name: "Trade log" }).first().click();
  await expect(page.getByText("Saved as a draft")).toBeVisible();
  await expect(page.locator("li.kdraft")).toHaveCount(1);
});

