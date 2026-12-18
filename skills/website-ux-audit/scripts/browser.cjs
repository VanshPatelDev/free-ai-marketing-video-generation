// A single isolated, unauthenticated page per run. Never reuse a personal browser profile.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright-core");
const { z } = require("zod");

const css = z.string().trim().min(1).max(400);
const masks = z.array(css).max(20).default([]);
const url = z.string().refine((s) => {
  try {
    const u = new URL(s);
    return (
      ["https:", "http:"].includes(u.protocol) && !u.username && !u.password
    );
  } catch {
    return false;
  }
}, "Use a trusted HTTP(S) URL without credentials.");
const autoMask =
  'input[type="password"],[autocomplete*="cc-" i],input[autocomplete="one-time-code" i],[data-private],[data-sensitive]';
const uniqueText = (s, n = 85) =>
  String(s || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, n);

function stop(message) {
  throw new Error(message);
}
function parse(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success)
    stop(
      r.error.issues
        .map((i) => i.path.join(".") + " • " + i.message)
        .join("\n"),
    );
  return r.data;
}
function load(input) {
  if (/^https?:\/\//i.test(input)) return { url: input };
  try {
    return JSON.parse(fs.readFileSync(input, "utf8"));
  } catch {
    stop("Provide a URL or a readable JSON plan.");
  }
}
async function produce(dir, fn) {
  const dest = path.resolve(dir);
  if (fs.existsSync(dest))
    stop("Output already exists. Choose a new directory.");
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = fs.mkdtempSync(dest + ".working-");
  try {
    await fn(tmp);
    if (fs.existsSync(dest))
      stop("Output appeared during capture. Refusing to replace it.");
    fs.renameSync(tmp, dest);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
async function launch() {
  let executablePath = process.env.CHROME_PATH;
  if (!executablePath && !fs.existsSync(chromium.executablePath())) {
    if (process.platform === "linux" && process.arch === "x64") {
      try {
        executablePath = await require("@sparticuz/chromium").executablePath();
      } catch {}
    }
  }
  if (!executablePath && !fs.existsSync(chromium.executablePath()))
    stop(
      "Install Chromium using playwright-core install chromium, or set CHROME_PATH.",
    );
  return chromium.launch({
    executablePath: executablePath || chromium.executablePath(),
    args: ["--disable-gpu"],
  });
}
async function ready(page, delay = 200) {
  await page.waitForLoadState("domcontentloaded");
  await page.evaluate(async () => {
    await Promise.race([
      document.fonts.ready,
      new Promise((r) => setTimeout(r, 1800)),
    ]);
  });
  if (delay) await page.waitForTimeout(delay);
}
async function visit(browser, plan, viewport) {
  const origin = new URL(plan.url).origin;
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    acceptDownloads: false,
    serviceWorkers: "block",
    reducedMotion: plan.motion === "full" ? "no-preference" : "reduce",
    locale: "en-CA",
    timezoneId: "America/Regina",
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  page.setDefaultNavigationTimeout(18000);
  const stats = { blocked: 0, errors: 0 };
  page.on("pageerror", () => stats.errors++);
  page.on("dialog", (d) => d.dismiss().catch(() => {}));
  ctx.on("page", (p) => {
    if (p !== page) p.close().catch(() => {});
  });
  await ctx.routeWebSocket("**/*", (ws) => ws.close().catch(() => {}));
  await ctx.route("**/*", (route) => {
    const req = route.request(),
      u = new URL(req.url());
    let main = false;
    if (req.isNavigationRequest()) {
      try {
        main = req.frame() === page.mainFrame();
      } catch {}
    }
    const allow =
      ["GET", "HEAD"].includes(req.method()) &&
      ["http:", "https:"].includes(u.protocol) &&
      (!req.isNavigationRequest() || (u.origin === origin && main));
    if (!allow) {
      stats.blocked++;
      return route.abort("blockedbyclient");
    }
    return route.continue();
  });
  await ctx.addInitScript(() => {
    document.addEventListener("submit", (e) => e.preventDefault(), true);
  });
  const response = await page.goto(plan.url, { waitUntil: "domcontentloaded" });
  if (new URL(page.url()).origin !== origin)
    stop("Use the final destination URL.");
  if (!response?.ok())
    stop("Page did not return a successful response. Check the exact URL.");
  if (plan.ready) await page.locator(plan.ready).waitFor({ state: "visible" });
  await ready(page, plan.settle);
  return { ctx, page, stats };
}
async function snapshot(page, extra, format = "png", keepAnimation = false) {
  const locators = [];
  for (const selector of extra) {
    const locator = page.locator("css=" + selector);
    if ((await locator.count()) === 0)
      stop("A required privacy selector matched nothing. No export was saved.");
    locators.push(locator);
  }
  return page.screenshot({
    type: format,
    ...(format === "jpeg" ? { quality: 85 } : {}),
    animations: keepAnimation ? "allow" : "disabled",
    caret: "hide",
    mask: [page.locator(autoMask), ...locators],
    maskColor: "#202334",
    timeout: 8000,
  });
}
const action = z
  .strictObject({
    op: z.enum(["show", "click", "hover", "fill", "select"]),
    target: css,
    value: z.string().max(160).optional(),
    expect: css.optional(),
  })
  .superRefine((a, c) => {
    if (["fill", "select"].includes(a.op) !== (a.value !== undefined))
      c.addIssue({
        code: "custom",
        message: "Provide value only for fill or select.",
      });
  });
async function locate(page, a, privacy) {
  const loc = page.locator("css=" + a.target);
  await loc.waitFor({ state: "visible" });
  if ((await loc.count()) !== 1)
    stop("Target must match a single visible element.");
  if (
    await loc.evaluate(
      (el, list) =>
        list.some((s) => el.closest(s) || el.control?.closest(s)) ||
        el.closest(
          "input[type=file],input[type=submit],input[type=image],button[type=submit],a[download]",
        ) !== null ||
        !!(
          el.closest("button")?.form && el.closest("button").type === "submit"
        ),
      [autoMask, ...privacy],
    )
  )
    stop("Private controls, form submissions and downloads are excluded.");
  await loc.scrollIntoViewIfNeeded();
  await page.waitForTimeout(90);
  const box = await loc.boundingBox();
  if (!box) stop("Target has no visible bounds.");
  return { loc, box };
}
async function execute(page, a, loc, settle) {
  const origin = new URL(page.url()).origin;
  if (a.op === "click") await loc.click();
  if (a.op === "hover") await loc.hover();
  if (a.op === "fill") await loc.fill(a.value);
  if (a.op === "select") {
    const selected = await loc.selectOption(a.value);
    if (!selected.includes(a.value)) stop("Option was not selected.");
  }
  if (new URL(page.url()).origin !== origin) stop("Unexpected navigation.");
  if (a.expect)
    await page.locator("css=" + a.expect).waitFor({ state: "visible" });
  await ready(page, settle);
}
module.exports = {
  fs,
  path,
  z,
  css,
  masks,
  url,
  autoMask,
  uniqueText,
  parse,
  stop,
  load,
  produce,
  launch,
  visit,
  ready,
  snapshot,
  action,
  locate,
  execute,
};
