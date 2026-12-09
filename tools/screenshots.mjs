/* Capture responsive day/night evidence and optionally exercise the public site flows.
   Run a static HTTP server in the project root, then:
   node tools/screenshots.mjs --base http://127.0.0.1:8000/ --verify
   The dev-only browser runtime can be installed in .work or selected with --browser-path. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const project = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { values } = parseArgs({
  options: {
    base: { type: "string", default: "http://127.0.0.1:8000/" },
    output: { type: "string", default: join(project, "docs", "screens") },
    "browser-path": { type: "string" },
    "software-webgl": { type: "boolean" },
    verify: { type: "boolean" },
    "verify-only": { type: "boolean" },
    help: { type: "boolean", short: "h" },
  },
});
if (values.help) {
  console.log(
    "node tools/screenshots.mjs [--base http://127.0.0.1:8000/] [--output docs/screens]\n" +
      "  --verify       Run user-flow assertions after capturing the screenshot matrix.\n" +
      "  --verify-only  Run assertions without creating screenshots.\n" +
      "  --browser-path Use an existing Chromium or Chrome executable.\n" +
      "  --software-webgl  Use Chromium's software renderer for the 3D scene.",
  );
  process.exit(0);
}
const base = new URL(values.base.endsWith("/") ? values.base : values.base + "/");
assert(
  ["http:", "https:"].includes(base.protocol),
  "Use a static HTTP server for import maps and modules.",
);
const tmp = join(project, ".work", "browser-tmp");
await mkdir(tmp, { recursive: true });
Object.assign(process.env, { TEMP: tmp, TMP: tmp, TMPDIR: tmp });
process.env.PLAYWRIGHT_BROWSERS_PATH ||= join(project, ".work", "playwright-browsers");
// Allow the caller to use a pre-installed Playwright package when working offline.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.MIKKAUO_PLAYWRIGHT || "playwright");
const output = resolve(values.output);
const viewports = [
  { width: 375, height: 812, mobile: true },
  { width: 768, height: 1024, mobile: false },
  { width: 1440, height: 900, mobile: false },
];
const day = "day",
  night = "night";

function launch({ webgl = true } = {}) {
  const args = [];
  if (!webgl) args.push("--disable-gpu", "--disable-webgl");
  else if (values["software-webgl"]) args.push("--use-angle=swiftshader", "--enable-unsafe-swiftshader");
  return chromium.launch({ executablePath: values["browser-path"], args });
}
async function context(browser, { width, height, mobile }, reducedMotion = "reduce") {
  return browser.newContext({
    viewport: { width, height },
    hasTouch: mobile,
    isMobile: mobile,
    deviceScaleFactor: 1,
    reducedMotion,
    locale: "zh-CN",
  });
}
function listen(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push("page: " + error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push("console: " + message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400 && new URL(response.url()).origin === base.origin) {
      errors.push(`HTTP ${response.status()}: ${new URL(response.url()).pathname}`);
    }
  });
  return errors;
}
async function route(page, name) {
  const response = await page.goto(new URL(name + ".html", base).href, {
    waitUntil: "domcontentloaded",
  });
  assert(response?.ok(), "Could not open " + name);
  assert.match(await page.title(), /三日鱼の屋/);
  if (name === "tour") await ready(page);
}
function ready(page) {
  return page.waitForFunction(
    () =>
      document.documentElement.dataset.tourReady === "true" && typeof window.roomAPI?.go === "function",
  );
}
async function chapter(page) {
  await page.locator('[data-reader-action="contents"]').click();
  const third = page.locator("#reader-contents button").nth(2);
  const name = (await third.textContent()).trim();
  assert(name, "Missing third chapter");
  await third.click();
  await page.waitForFunction(
    (expected) => document.querySelector("[data-reader-chapter]").textContent === expected,
    name,
  );
  return name;
}
async function setEdition(page, edition) {
  await page.waitForFunction((expected) => document.body.dataset.world === expected, edition);
  await page.locator(".edition-transition").waitFor({ state: "detached" });
}
async function goTo(page, station) {
  const toggle = page.locator("#floor-toggle");
  if ((await toggle.isVisible()) && (await toggle.getAttribute("aria-expanded")) !== "true")
    await toggle.click();
  await page.locator(`[data-go="${station}"]`).click();
  await page.waitForFunction((expected) => window.roomAPI?.current === expected, station);
}
async function enter(page) {
  await page.locator("#enter").click();
  await page.waitForFunction(() => window.roomAPI?.inside && window.roomAPI.current === "hall");
}
async function seal(page) {
  const form = page.locator("[data-commission]");
  await form.locator('[name="code"]').fill("风雨路验收");
  await form.locator('[name="summary"]').fill("核对跨页保存与委托档案。");
  await form.locator('[name="clues"]').fill("手冲吧台旁的挂钟。");
  await form.locator('button[type="submit"]').click();
  await form.getByText(/已封存火漆印章/).waitFor();
}
async function assertCase(page) {
  const form = page.locator("[data-commission]");
  const count = form.locator("summary");
  await count.waitFor();
  assert.equal((await count.textContent()).trim(), "已封存的委托 1 份");
  await count.click();
  await form.getByText(/风雨路验收/).waitFor();
}
async function verify(browser) {
  const session = await context(browser, viewports[2], "no-preference");
  try {
    const page = await session.newPage();
    const errors = listen(page);
    await route(page, "index");
    await setEdition(page, day);
    await page.locator("#cover-title").waitFor();
    assert.equal((await page.locator("#cover-title").textContent()).trim(), "三日鱼の屋");
    for (const minute of [37, 38, 39]) {
      await page.locator("[data-clock]").click();
      assert.equal((await page.locator("[data-clock] b").textContent()).trim(), "16:" + minute);
    }
    await setEdition(page, night);
    await page.reload({ waitUntil: "domcontentloaded" });
    await setEdition(page, night);
    await seal(page);
    await page.reload({ waitUntil: "domcontentloaded" });
    await setEdition(page, night);
    await assertCase(page);

    const book = page.locator(".book-feature [data-read=novel]").last();
    await book.click();
    const reader = page.locator("#reading-room[open]");
    await reader.waitFor();
    const name = await chapter(page);
    const text = await page.evaluate(() => {
      const rendered = [...document.querySelectorAll(".reader-paragraph")].map((p) => p.textContent);
      const source = window.STORY.blocks.filter((block) => block.p).map((block) => block.p);
      return { rendered, source };
    });
    assert.deepEqual(text.rendered, text.source, "Rendered novel differs from the original text");
    await page.keyboard.press("Escape");
    await reader.waitFor({ state: "hidden" });
    assert(
      await book.evaluate((element) => element === document.activeElement),
      "Reader did not restore focus",
    );
    await book.click();
    await reader.getByText(`从「${name}」继续读？`, { exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await reader.waitFor({ state: "hidden" });

    await page.locator(".cover-actions a[href='tour.html']").click();
    await ready(page);
    await setEdition(page, night);
    assert.match(page.url(), /\/tour(?:\.html)?(?:[?#].*)?$/);
    const cat = page.locator('#spots [data-id="cat"]');
    await cat.waitFor();
    for (let i = 0; i < 3; i++) await cat.click();
    await setEdition(page, day);
    await page.locator("[data-world-toggle]").click();
    await setEdition(page, night);
    await enter(page);
    await goTo(page, "staff");
    await assertCase(page);
    await goTo(page, "journal");
    await page.locator('[data-book="novel"]').click();
    await reader.waitFor();
    await reader.getByText(`从「${name}」继续读？`, { exact: true }).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "PASS clock, refresh, cross-page night state, cat, shared commission, original text, reader resume.",
    );
  } finally {
    await session.close();
  }
  const noGpu = await launch({ webgl: false });
  try {
    const session = await context(noGpu, viewports[0]);
    const page = await session.newPage();
    const errors = listen(page);
    await route(page, "tour");
    assert(await page.evaluate(() => window.roomAPI.isFlat), "No-WebGL mode did not use illustrations");
    await enter(page);
    await page.locator("#still").waitFor();
    await page.waitForFunction(() => document.querySelector("#still").naturalWidth > 0);
    await goTo(page, "bay");
    const still = await page.locator("#still").getAttribute("src");
    assert.match(still, /tour-bay\.(webp|avif)$/);
    await goTo(page, "journal");
    await page.locator('[data-book="novel"]').click();
    await page.locator("#reading-room[open]").waitFor();
    assert.deepEqual(errors, []);
    console.log("PASS no-WebGL entry, photograph, mobile floor plan and reader.");
  } finally {
    await noGpu.close();
  }
}
async function capture(browser) {
  await mkdir(output, { recursive: true });
  for (const viewport of viewports) {
    for (const edition of [day, night]) {
      const session = await context(browser, viewport);
      if (edition === night)
        await session.addInitScript(() => {
          localStorage.setItem(
            "mikkauo.world.v1",
            JSON.stringify({
              world: "night",
              unlocked: true,
              discovered: ["clock"],
            }),
          );
        });
      try {
        const page = await session.newPage();
        const errors = listen(page);
        for (const name of ["index", "tour"]) {
          await route(page, name);
          await setEdition(page, edition);
          if (name === "tour") await enter(page);
          else {
            await page.locator("#cake-stage").scrollIntoViewIfNeeded();
            await page.waitForFunction(() => !!document.querySelector("#cake-list button"));
          }
          const broken = await page.evaluate(async () => {
            window.scrollTo({ top: 0, left: 0, behavior: "instant" });
            const imgs = [...document.images].filter((img) => img.getClientRects().length > 0);
            for (const img of imgs) img.loading = "eager";
            await Promise.allSettled(imgs.map((img) => img.decode()));
            await document.fonts.ready;
            return imgs
              .filter((img) => img.complete && !img.naturalWidth)
              .map((img) => img.currentSrc || img.src);
          });
          assert.deepEqual(broken, [], "A visible image failed to load");
          const width = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
          assert(width[0] <= width[1] + 1, "Unexpected horizontal scrolling on " + name);
          const path = join(output, `${name}-${edition}-${viewport.width}x${viewport.height}.png`);
          await page.screenshot({ path, fullPage: true, animations: "disabled" });
          console.log(path);
        }
        assert.deepEqual(errors, []);
      } finally {
        await session.close();
      }
    }
  }
}
const browser = await launch();
try {
  if (!values["verify-only"]) await capture(browser);
  if (values.verify || values["verify-only"]) await verify(browser);
} finally {
  await browser.close();
}
