const test = require("node:test");
const assert = require("node:assert/strict");
const os = require("node:os");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const http = require("node:http");
const { once } = require("node:events");
const { loadImage, createCanvas } = require("@napi-rs/canvas");
const {
  planFor,
  fromWeb,
  fromMovie,
  bin,
} = require("../skills/product-demo-video/scripts/capture.cjs");
const {
  run: film,
  timeline,
  captions,
} = require("../skills/product-demo-video/scripts/film.cjs");
const { fit } = require("../skills/product-demo-video/scripts/compose.cjs");
const { run: audit } = require("../skills/website-ux-audit/scripts/audit.cjs");
const web = require("../skills/product-demo-video/scripts/browser.cjs");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "capture-test-"));
const requestLog = [];
const root = path.resolve(__dirname, "..");
const sample = fs.readFileSync(path.join(root, "examples/split.html"));
const broken =
  '<!doctype html><html lang="en"><title>QA</title><style>body{margin:0}#box{height:60px;width:220px;background:red}button{height:44px;width:70px}@media(max-width:500px){h1{min-width:610px}}</style><main><div id="box" data-private>Hidden secret string</div><h1>Example</h1><button id="bad"></button><a href="#gone">Missing</a><form><button id="submit">Send</button></form><button id="wait" onpointerdown="timer=setTimeout(()=>this.dataset.done=1,260)" onpointerup="clearTimeout(timer)">Hold</button></main><script>fetch("/mutation",{method:"POST"}).catch(()=>{})</script></html>';
const server = http.createServer((req, res) => {
  requestLog.push(req.method);
  res.setHeader("content-type", "text/html; charset=utf-8");
  if (req.url === "/fragments") {
    res.end(`<!doctype html><html lang="en"><title>Links</title><main>
      <a href="#top">Top</a><a href="#ok%20link">OK</a><a name="ok link"></a>
      <a href="/fragments#gone">Missing</a><a href="/other#gone">External page</a>
      <input name="control" aria-label="Test"><a href="#control">Missing anchor</a>
      <p><button style="height:14px;width:14px;padding:0">x</button></p></main></html>`);
    return;
  }
  if (req.url === "/error") res.statusCode = 503;
  res.end(req.url === "/" ? sample : broken);
});
let url;
test.before(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  url = "http://127.0.0.1:" + server.address().port + "/";
});
test.after(() => {
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});
const shot = { name: "Test", seconds: 1.8, caption: "A < B & C" };
const example = require("../examples/film.json");
async function pixel(input, x, y) {
  const image = await loadImage(input);
  const ctx = createCanvas(image.width, image.height).getContext("2d");
  ctx.drawImage(image, 0, 0);
  return [...ctx.getImageData(x, y, 1, 1).data];
}
test("each personal package ships the same browser safeguards", () => {
  assert.equal(
    fs.readFileSync(
      require.resolve("../skills/product-demo-video/scripts/browser.cjs"),
      "utf8",
    ),
    fs.readFileSync(
      require.resolve("../skills/website-ux-audit/scripts/browser.cjs"),
      "utf8",
    ),
  );
});
test("reject unsupported actions, invalid crops, credentials and long plans", () => {
  for (const data of [
    { url: "https://person:pass@localhost" },
    { url: "file:///a" },
    { url, unknown: true },
    {
      url,
      shots: [{ ...shot, action: { op: "click", target: "a", value: "x" } }],
    },
    {
      url,
      shots: [
        {
          ...shot,
          action: { op: "drag", target: "input", from: [0, 0], to: [1, 1] },
        },
      ],
    },
    {
      file: "f.mp4",
      title: "Title",
      crop: [0.8, 0, 0.6, 1],
      shots: [{ ...shot, at: 0 }],
    },
    { url, shots: Array(7).fill({ ...shot, seconds: 15 }) },
  ])
    assert.throws(() => planFor(data));
});
test("frame rounding has no caption gaps and escapes cue markup", () => {
  const list = timeline([shot, shot], 24);
  assert.equal(list[0].end, 43);
  assert.equal(list[1].start, 43);
  const cues = captions(list, 24);
  assert.equal(cues.split("00:00:01.792").length, 3);
  assert.match(cues, /A &lt; B &amp; C/);
});
test("zoom keeps pointer and content registered across the frame", () => {
  for (const x of [0, 0.2, 0.76, 1])
    for (const y of [0, 0.3, 1]) {
      const g = fit(1440, 720, 2.35, [x, y]);
      assert.ok(Math.abs(g.left + g.w * x - g.x - g.width * x) < 1e-6);
      assert.ok(Math.abs(g.top + g.h * y - g.y - g.height * y) < 1e-6);
    }
});
test("refuse clobbering and remove partial exports", async () => {
  const dest = path.join(tmp, "unsafe");
  await assert.rejects(
    web.produce(tmp, async () => {}),
    /exists/,
  );
  await assert.rejects(
    web.produce(dest, async (d) => {
      fs.writeFileSync(path.join(d, "raw"), "private");
      throw Error("abort");
    }),
    /abort/,
  );
  assert.equal(fs.readdirSync(tmp).length, 0);
});
test("inspector finds labelled controls without field contents", async () => {
  const result = await fromWeb(planFor({ url, settle: 60 }), true);
  assert.ok(
    result.some((i) => i.target === "#amount" && i.text === "Bill after tax"),
  );
  assert.ok(result.some((i) => i.target === "#tip"));
  assert.ok(!JSON.stringify(result).includes("86.42"));
});
test("privacy selectors fail closed, submissions are refused and blocked methods never hit the server", async () => {
  const b = await web.launch();
  try {
    const { page, stats } = await web.visit(
      b,
      { url: url + "broken", settle: 120 },
      { width: 600, height: 500 },
    );
    await assert.rejects(web.snapshot(page, [".missing"]), /privacy/);
    await assert.rejects(
      web.locate(page, { target: "#submit" }, []),
      /excluded/,
    );
    await assert.rejects(web.locate(page, { target: "#box" }, []), /excluded/);
    assert.deepEqual(
      await pixel(await web.snapshot(page, []), 150, 30),
      [32, 35, 52, 255],
    );
    assert.ok(stats.blocked > 0);
    assert.ok(!requestLog.includes("POST"));
    await assert.rejects(
      web.visit(b, { url: url + "error" }, { width: 600, height: 500 }),
      /successful response/,
    );
  } finally {
    await b.close();
  }
});
test("real slider drag changes cents, samples motion, and preserves discrete states", async () => {
  const result = await fromWeb(planFor({ ...example, url, settle: 100 }));
  const [people, drag, toggle, save] = result.scenes;
  assert.ok(people.sequence.length > 1, "Missing CSS slide");
  assert.equal(drag.sequence.length, 29);
  assert.ok(drag.sequence[0].position[0] < drag.sequence.at(-1).position[0]);
  assert.notDeepEqual(drag.first, drag.last);
  assert.ok(
    toggle.spot && toggle.sequence.length > 1 && save.sequence.length > 1,
  );
  assert.ok(result.scenes.every((s) => s.verified));
});
test("real pointer hold fires the page timer and checks its result", async () => {
  const { scenes } = await fromWeb(
    planFor({
      url: url + "broken",
      settle: 40,
      shots: [
        {
          ...shot,
          seconds: 3,
          action: {
            op: "hold",
            target: "#wait",
            ms: 550,
            expect: "#wait[data-done='1']",
          },
        },
      ],
    }),
  );
  assert.ok(scenes[0].sequence.length >= 11);
  assert.ok(scenes[0].verified);
});
test("offline report groups evidence, filters, supports keyboard tabs and exports text", async () => {
  const folder = path.join(tmp, "report");
  await audit(
    {
      url: url + "broken",
      title: "<img src=x onerror=alert(1)>",
      settle: 80,
      views: [
        [1024, 700],
        [390, 844],
      ],
    },
    folder,
  );
  const report = JSON.parse(fs.readFileSync(path.join(folder, "audit.json")));
  const [desktop, mobile] = report.states;
  assert.ok(!desktop.issues.some((r) => r.id === "horizontal-overflow"));
  for (const rule of ["button-name", "horizontal-overflow", "missing-anchor"])
    assert.ok(
      mobile.issues.some((r) => r.id === rule),
      rule,
    );
  assert.ok(mobile.issues.some((i) => Number.isInteger(i.proof)));
  assert.ok(!JSON.stringify(report).includes("Hidden secret"));
  const b = await web.launch();
  try {
    const page = await b.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(3000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(folder, "index.html")).href);
    await page.getByRole("tab").first().press("ArrowRight");
    assert.equal(await page.locator("#panel1").isVisible(), true);
    assert.equal(await page.locator("h1 img").count(), 0);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      390,
    );
    await page.getByRole("searchbox").fill("missing-anchor");
    assert.equal(await page.locator("details:visible").count(), 1);
    const [dl] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("#export").click(),
    ]);
    assert.match(fs.readFileSync(await dl.path(), "utf8"), /missing-anchor/);
    await page.locator("#clear").click({ delay: 900 });
    assert.equal(await page.getByRole("searchbox").inputValue(), "");
    await page.locator("#panel1 .pick > button").click();
    await page.locator("#panel1 [value=review]").click();
    assert.equal(
      await page.locator("details[data-level=critical]:visible").count(),
      0,
    );
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
});
test("FFmpeg recording path redacts pixels and rejects truncated input", async () => {
  const source = path.join(tmp, "clip.mp4");
  bin("ffmpeg", [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "color=c=red:s=640x360:r=24:d=2",
    "-c:v",
    "libx264",
    "-threads",
    "2",
    source,
  ]);
  const plan = planFor({
    file: "clip.mp4",
    title: "Test",
    redact: [[0, 0, 0.5, 1]],
    shots: [{ ...shot, at: 0 }],
  });
  const { scenes } = fromMovie(plan, tmp, tmp);
  const f = scenes[0].frames[2];
  assert.ok((await pixel(f, 230, 220))[0] < 40);
  assert.ok((await pixel(f, 990, 220))[0] > 200);
  plan.shots[0].at = 1;
  assert.throws(() => fromMovie(plan, tmp, tmp));
});
test("complete export validates H.264 frames, optional silent mode, sidecars and no raw files", async () => {
  const dir = path.join(tmp, "film");
  await film(
    {
      url,
      title: "Check",
      resolution: 720,
      settle: 80,
      sound: false,
      motion: "reduced",
      shots: [
        {
          ...shot,
          action: {
            op: "fill",
            target: "#amount",
            value: "59.51",
            expect: "#total[data-cents='6844']",
          },
        },
      ],
    },
    tmp,
    dir,
  );
  const file = fs.readFileSync(path.join(dir, "manifest.json"), "utf8");
  assert.ok(!file.includes("59.51") && !file.includes(url));
  assert.equal(JSON.parse(file).output.frames, 43);
  assert.deepEqual(fs.readdirSync(dir).sort(), [
    "captions.vtt",
    "demo.mp4",
    "manifest.json",
    "poster.jpg",
  ]);
});

test("fractional scenes cannot accumulate timing error", () => {
  for (const fps of [24, 30]) {
    const list = timeline(Array(10).fill({ ...shot, seconds: 1.82 }), fps);
    assert.equal(list.at(-1).end, Math.round(18.2 * fps));
    list.forEach((s, i) => assert.equal(s.start, Math.round(1.82 * i * fps)));
  }
});

test("portrait video uses upright dimensions and masks after rotation", async () => {
  const dir = fs.mkdtempSync(path.join(tmp, "phone-"));
  const clip = path.join(dir, "phone.mp4");
  const input = path.join(root, "docs/split-check.mp4");
  const recent =
    Number(bin("ffmpeg", ["-version"]).match(/version (?:n)?(\d+)/)?.[1]) >= 6;
  bin("ffmpeg", [
    "-loglevel",
    "error",
    ...(recent ? ["-display_rotation:v:0", "90"] : []),
    "-i",
    input,
    "-c",
    "copy",
    ...(recent ? [] : ["-metadata:s:v:0", "rotate=90"]),
    clip,
  ]);
  const { scenes, meta } = fromMovie(
    planFor({
      file: clip,
      title: "Phone",
      shots: [{ ...shot, at: 0 }],
      redact: [[0, 0, 0.5, 1]],
    }),
    dir,
    dir,
  );
  assert.equal(Math.abs(meta.sourceRotation), 90);
  const image = await loadImage(scenes[0].frames[0]);
  assert.deepEqual([image.width, image.height], [450, 800]);
  assert.ok((await pixel(scenes[0].frames[0], 50, 400))[0] < 40);
  assert.ok((await pixel(scenes[0].frames[0], 400, 400))[0] > 140);
});

test("a shot check cannot hide a failed show action expectation", async () => {
  await assert.rejects(
    fromWeb(
      planFor({
        url,
        settle: 0,
        shots: [
          {
            ...shot,
            action: { op: "show", target: "#amount", expect: "#absent" },
            expect: "#total",
          },
        ],
      }),
    ),
    /Shot 1 could not be captured/,
  );
});

test("review actual same-page fragments and small buttons inside paragraphs", async () => {
  const dir = path.join(tmp, "fragments");
  await audit(
    {
      url: url + "fragments",
      views: [[390, 844]],
      evidenceLimit: 0,
      settle: 0,
    },
    dir,
  );
  const { issues } = JSON.parse(fs.readFileSync(path.join(dir, "audit.json")))
    .states[0];
  const anchors = issues.filter((f) => f.id === "missing-anchor");
  assert.equal(anchors.length, 2);
  assert.ok(
    issues.some((f) => f.id === "target-size" && f.selector.includes("button")),
  );
});

test("example renders exactly 15 seconds and matches published caption timings", () => {
  const plan = planFor(example);
  const list = timeline(plan.shots, plan.fps);
  assert.equal(list.at(-1).end, 15 * plan.fps);
  assert.equal(
    captions(list, plan.fps).trim(),
    fs.readFileSync(path.join(root, "docs/split-check.vtt"), "utf8").trim(),
  );
});
