import { chromium } from "playwright";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
const executable =
  process.env.HOME +
  "/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const browser = await chromium.launch({
  executablePath: existsSync(executable) ? executable : undefined,
});
const base = process.argv.includes("--live")
  ? "https://ahmedsamirsaid.github.io/job-tracker/"
  : "http://127.0.0.1:4173/";
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(10000);
  p.on("pageerror", console.error);
  await p.goto(base + "#jobs");
  await p.waitForSelector(".lead");
  console.log(await p.innerText(".feedmeta"), await p.innerText("#leadCount"));
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 390));
  await p.fill("#leadFilters [name=place]", "Egypt");
  assert((await p.locator(".lead").count()) > 0);
  await p.selectOption("[name=arrangement]", "Remote");
  assert.match(await p.locator(".lead").first().innerText(), /Remote/);
  await p.fill("#leadFilters [name=place]", "");
  await p.selectOption("[name=arrangement]", "On-site");
  assert.match(await p.locator(".lead").first().innerText(), /On-site/);
  if (!(await p.locator("#leadFilters [name=member]").count())) {
    await p.goto(base);
    await p.click("#blank");
    await p.click("[data-act=page1]");
    await p.waitForSelector(".lead");
  }
  await p.selectOption("#leadFilters [name=member]", "1");
  await p.locator(".lead button").first().click();
  assert.equal(await p.inputValue("dialog [name=owner]"), "1");
  assert.match(await p.inputValue("dialog [name=url]"), /^https:/);
  const role = await p.inputValue("dialog [name=role]");
  await p.click("dialog .primary");
  await p.waitForSelector(".tracked");
  await p.click("[data-act=page0]");
  assert.equal(await p.locator("article h3").first().innerText(), role);
  console.log("Mobile, filters, posting and tracking passed.");
} finally {
  await browser.close();
}
