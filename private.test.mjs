import { chromium } from "playwright";
import { existsSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
const path =
  process.env.HOME +
  "/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const browser = await chromium.launch({
  executablePath: existsSync(path) ? path : undefined,
});
try {
  const link = readFileSync(".env.link", "utf8").trim(),
    site = link.split("#")[0];
  const ctx = await browser.newContext();
  const live = process.argv.includes("--live");
  await ctx.route("**/*", async (route) => {
    const url = route.request().url().split("#")[0];
    if (!url.startsWith(site) || route.request().method() !== "GET")
      return route.abort();
    const name = url.slice(site.length) || "index.html";
    if (!/^(index.html|board.bin|assets\/[\w.-]+)$/.test(name))
      return route.abort();
    const path = "dist/" + name;
    if (!live) return route.fulfill({ path });
    const response = await route.fetch();
    assert.equal(response.status(), 200);
    assert.ok((await response.body()).equals(readFileSync(path)), name);
    return route.fulfill({ response });
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(6500);
  await p.goto(site);
  await p.waitForSelector("#unlock");
  assert.equal(await p.locator("article").count(), 0);
  await p.fill("#unlock input", "a".repeat(43));
  await p.click("#unlock button");
  await p.waitForSelector("#toast:not(:empty)");
  assert.equal(await p.locator("article").count(), 0);
  await p.goto(link);
  await p.locator("article").nth(39).waitFor({ state: "attached" });
  assert.ok(p.url() === site);
  for (const i of [0, 1])
    assert.equal(await p.locator(".c" + i + " article").count(), 20);
  await p.locator("article").first().dragTo(p.locator(".c2 .lanehead"));
  await p.waitForSelector(".c2 article");
  await p.goto(site);
  await p.waitForSelector(".c2 article");
  await p.goto(link);
  await p.waitForSelector(".c2 article");
  assert.equal(await p.locator("article").count(), 40);
  for (const i of ["0", "1"]) {
    await p.selectOption("#member", i);
    assert.equal(await p.locator("article").count(), 20);
  }
  const other = await browser.newContext();
  if (live) {
    const locked = await other.newPage();
    await locked.goto(site);
    await locked.waitForSelector("#unlock", { timeout: 6000 });
    assert.equal(await locked.locator("article").count(), 0);
  }
  console.log(
    "Unlock, wrong key, clean URL, counts and edit persistence passed",
    live ? "live" : "locally",
  );
} finally {
  await browser.close();
}
