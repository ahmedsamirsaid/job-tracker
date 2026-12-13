import { chromium } from "playwright";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const path =
  process.env.HOME +
  "/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const browser = await chromium.launch({
  executablePath: existsSync(path) ? path : undefined,
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(3500);
  p.on("pageerror", console.error);
  p.on("dialog", (d) => d.accept());
  const click = (a) =>
    p
      .locator('[data-act="' + a + '"]')
      .first()
      .click();
  const count = () => p.locator("article").count();
  await p.goto("http://127.0.0.1:4173");
  await p.waitForTimeout(500);
  const initial = existsSync("Job tracker.xlsx") ? 40 : 0;
  assert.equal(await count(), initial);
  assert.equal(await p.inputValue("#member"), "");
  const before = await p.locator(".c2 article").count();
  if (initial) {
    await p.locator("article").first().dragTo(p.locator(".c2 .lanehead"));
    assert.equal(await p.locator(".c2 article").count(), before + 1);
  }
  await click("add");
  await p.fill("[name=role]", "Engineer");
  await p.fill("[name=company]", "Test");
  await p.click("dialog .primary");
  await p.reload();
  await p.waitForSelector("article");
  assert.equal(await count(), initial + 1);
  await p.setViewportSize({ width: 390, height: 844 });

  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 390));
  await click("page2");
  const resumes = await p.locator(".entry").count();
  await click("resume");
  await p.fill("[name=name]", "AI");
  await p.click("dialog .primary");
  assert.equal(await p.locator(".entry").count(), resumes + 1);
  await click("page0");
  if (existsSync("Job tracker.xlsx")) {
    await click("settings");
    await click("import");
    await p.setInputFiles("#file", "Job tracker.xlsx");
    await p.waitForTimeout(500);
    console.log(await p.locator(".error").allTextContents());
    assert.equal(await count(), 40);
    await p.selectOption("#member", "0");
    assert.equal(await count(), 20);
    await p.selectOption("#member", "1");
    assert.equal(await count(), 20);
    await click("list");
    await p.locator("article").first().click();
    assert.match(await p.inputValue("[name=url]"), /^https:/);
  }
  console.log("Browser checks passed");
} finally {
  await browser.close();
}
