const {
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
  launch,
  visit,
  snapshot,
  action,
  locate,
  execute,
} = require("./browser.cjs");
const { spawnSync } = require("node:child_process");

const { gesture, perform } = require("./gestures.cjs");
const unit = z.number().min(0).max(1),
  point = z.tuple([unit, unit]);
const rect = z
  .tuple([unit, unit, unit, unit])
  .refine(
    ([x, y, w, h]) => x + w <= 1.000001 && y + h <= 1.000001 && w > 0 && h > 0,
    "Use x, y, width, height within the image, as fractions.",
  );
const header = z
  .string()
  .trim()
  .min(1)
  .max(46)
  .regex(/^[^\r\n]+$/);
const label = {
  name: header,
  caption: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[^\r\n]+$/),
  seconds: z.number().min(1.8).max(15).default(4),
  zoom: z.number().min(1).max(2.4).default(1.08),
  focus: point.optional(),
};
const base = {
  motion: z.enum(["full", "reduced"]).default("full"),
  title: header.optional(),
  resolution: z.union([z.literal(720), z.literal(1080)]).default(1080),
  fps: z.union([z.literal(24), z.literal(30)]).default(24),
  sound: z.boolean().default(true),
  accent: z
    .string()
    .regex(/^#[a-f0-9]{6}$/i)
    .default("#3855EC"),
};
const web = z.strictObject({
  ...base,
  url,
  ready: css.optional(),
  masks,
  settle: z.number().int().min(0).max(4000).default(500),
  setup: z.array(action).max(8).default([]),
  shots: z
    .array(
      z.strictObject({
        ...label,
        action: action.or(gesture).optional(),
        animate: z.boolean().default(false),
        spotlight: css.optional(),
        expect: css.optional(),
      }),
    )
    .min(1)
    .max(18)
    .optional(),
});
const movie = z.strictObject({
  ...base,
  title: header,
  file: z.string().min(1),
  crop: rect.default([0, 0, 1, 1]),
  redact: z.array(rect).max(24).default([]),
  shots: z
    .array(
      z.strictObject({
        ...label,
        at: z.number().min(0),
        pointer: point.optional(),
      }),
    )
    .min(1)
    .max(18),
});
function planFor(input) {
  const plan = parse(
    input && Object.hasOwn(input, "file") ? movie : web,
    input,
  );
  if (plan.shots?.reduce((n, x) => n + x.seconds, 0) > 90 + 1e-9)
    stop("Use 90 seconds of footage or less.");
  return plan;
}
// Quantize boundaries once. Rounding individual durations accumulates drift.
function timeline(scenes, fps) {
  let elapsed = 0,
    end = 0;
  return scenes.map((shot) => {
    const start = end;
    elapsed += shot.seconds;
    end = Math.round(elapsed * fps);
    return { ...shot, start, end };
  });
}
function bin(command, args) {
  const r = spawnSync(command, args, { encoding: "utf8", timeout: 120000 });
  if (r.error)
    stop(command + " failed. Check that it is on PATH. " + r.error.message);
  if (r.status !== 0) stop(command + " failed. " + r.stderr.slice(-500));
  return r.stdout;
}
function probe(file) {
  return JSON.parse(
    bin("ffprobe", [
      "-v",
      "error",
      "-protocol_whitelist",
      "file,pipe",
      "-show_entries",
      "stream=codec_name,codec_type,width,height,nb_frames,duration:stream_side_data=rotation:format=duration",
      "-of",
      "json",
      file,
    ]),
  );
}
function fromMovie(plan, folder, tmp) {
  const file = path.resolve(folder, plan.file);
  if (!fs.statSync(file).isFile()) stop("Use a local recording.");
  const info = probe(file),
    src = info.streams.find((x) => x.codec_type === "video");
  if (!src || !Number.isFinite(Number(info.format.duration)))
    stop("Input needs a finite video stream.");
  // FFmpeg autorotates before filtering. Use the same axes for crop and
  // privacy masks that the viewer sees on a phone.
  const rotation =
    src.side_data_list?.find((s) => s.rotation != null)?.rotation ?? 0;
  if (!Number.isFinite(rotation) || rotation % 90 !== 0)
    stop("Normalize the recording to an upright orientation before masking.");
  const quarterTurn = Math.abs(rotation) % 180 === 90;
  const W = quarterTurn ? src.height : src.width,
    H = quarterTurn ? src.width : src.height,
    even = (x) => Math.floor(x / 2) * 2;
  const [left, top, width, height] = plan.crop.map((v, i) =>
    even(v * (i % 2 ? H : W)),
  );
  if (width < 120 || height < 100) stop("The visible area is too small.");
  const filter = ["crop=" + [width, height, left, top].join(":")];
  for (const [x, y, w, h] of plan.redact)
    filter.push(
      "drawbox=x=" +
        Math.floor(x * width) +
        ":y=" +
        Math.floor(y * height) +
        ":w=" +
        Math.ceil(w * width + 1) +
        ":h=" +
        Math.ceil(h * height + 1) +
        ":color=0x17202b:t=fill",
    );
  filter.push(
    "fps=" + plan.fps,
    "scale=1280:800:force_original_aspect_ratio=decrease:force_divisible_by=2",
    "setsar=1",
  );
  const scenes = timeline(plan.shots, plan.fps).map((shot, i) => {
    if (shot.at + shot.seconds > Number(info.format.duration) + 0.001)
      stop("Shot " + (i + 1) + " extends past the recording.");
    const count = shot.end - shot.start;
    const dir = path.join(tmp, "cut-" + i);
    fs.mkdirSync(dir);
    bin("ffmpeg", [
      "-nostdin",
      "-loglevel",
      "error",
      "-protocol_whitelist",
      "file,pipe",
      "-ss",
      String(shot.at),
      "-t",
      String(shot.seconds),
      "-i",
      file,
      "-map",
      "0:v:0",
      "-an",
      "-vf",
      filter.join(","),
      "-frames:v",
      String(count),
      "-q:v",
      "2",
      path.join(dir, "%04d.jpg"),
    ]);
    const frames = fs
      .readdirSync(dir)
      .sort()
      .map((n) => path.join(dir, n));
    if (frames.length < count - 1 || !frames.length)
      stop("Truncated clip " + (i + 1));
    return { ...shot, frames, kind: "recording", verified: false };
  });
  return {
    scenes,
    meta: {
      mode: "recording",
      sourceAudio: "removed",
      sourceRotation: rotation,
      maskCount: plan.redact.length,
    },
  };
}
const screen = { width: 1440, height: 720 };
async function inspect(page, masks) {
  return page.evaluate(
    (selectors) => {
      const hide = (s) =>
        selectors.some((x) => s.closest(x) || s.querySelector(x));
      function pick(el) {
        const chain = [];
        let n = el;
        while (n && n !== document.body) {
          if (
            n.id &&
            !/[@]/.test(n.id) &&
            document.querySelectorAll("#" + CSS.escape(n.id)).length === 1
          ) {
            chain.unshift("#" + CSS.escape(n.id));
            break;
          }
          chain.unshift(
            n.localName +
              ":nth-child(" +
              ([...n.parentNode.children].indexOf(n) + 1) +
              ")",
          );
          n = n.parentElement;
        }
        return chain.join(" > ");
      }
      const rows = [
        ...document.querySelectorAll(
          "h1,h2,h3,button,a[href],input,textarea,select,[role=button]",
        ),
      ]
        .filter((el) => {
          const box = el.getBoundingClientRect();
          return (
            box.width &&
            box.height &&
            !hide(el) &&
            !Array.from(el.labels || []).some(hide) &&
            getComputedStyle(el).visibility === "visible"
          );
        })
        .map((el) => ({
          role: el.localName,
          text: (
            el.getAttribute("aria-label") ||
            el.labels?.[0]?.innerText ||
            (el.matches("select,textarea,input") ? "" : el.innerText) ||
            ""
          )
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 80),
          target: pick(el),
          top: Math.round(el.getBoundingClientRect().top + scrollY),
        }))
        .filter((x) => x.text && !/[@]|https?:|[0-9]{7}/.test(x.text));
      return rows.slice(0, 80);
    },
    [autoMask, ...masks],
  );
}
function overview(headings, title) {
  const chosen = [];
  for (const h of headings) {
    if (
      !["h1", "h2"].includes(h.role) ||
      chosen.some((v) => Math.abs(v.top - h.top) < 360)
    )
      continue;
    chosen.push(h);
    if (chosen.length >= 5) break;
  }
  if (!chosen.length)
    return [{ name: "Overview", caption: title, seconds: 4, zoom: 1.06 }];
  return chosen.map((h, i) => ({
    name: "Section " + String(i + 1).padStart(2, "0"),
    caption: h.text,
    seconds: 4,
    zoom: 1.055,
    action: { op: "show", target: h.target },
  }));
}
async function fromWeb(plan, onlyInspect = false) {
  const browser = await launch();
  try {
    const { page, stats } = await visit(browser, plan, screen);
    for (const a of plan.setup) {
      const { loc } = await locate(page, a, plan.masks);
      await execute(page, a, loc, plan.settle);
    }
    const rows = await inspect(page, plan.masks);
    if (onlyInspect) return rows;
    plan.title ??=
      uniqueText(await page.title(), 46) ||
      new URL(plan.url).hostname.slice(0, 46);
    const shots = plan.shots || overview(rows, plan.title);
    const scenes = [];
    for (const [index, shot] of shots.entries()) {
      try {
        const a = shot.action;
        let pointer,
          first,
          box,
          sequence = [],
          spot;
        if (a) {
          const hit = await locate(page, a, plan.masks);
          box = hit.box;
          if (a.op === "show") {
            await hit.loc.evaluate((e) =>
              e.scrollIntoView({ behavior: "instant", block: "center" }),
            );
            await page.waitForTimeout(plan.settle);
            box = await hit.loc.boundingBox();
          } else {
            if (a.op === "click") await hit.loc.click({ trial: true });
            box = await hit.loc.boundingBox();
            if (a.op === "hold" && shot.seconds < a.ms / 1000 + 1.85)
              stop("Extend the shot to include the hold and its result.");
            ({ pointer, first, sequence } = await perform(
              page,
              hit.loc,
              box,
              a,
              shot,
              plan,
              screen,
            ));
          }
        }
        const expectations = new Set([a?.expect, shot.expect].filter(Boolean));
        for (const selector of expectations)
          await page.locator("css=" + selector).waitFor({ state: "visible" });
        if (shot.spotlight) {
          const result = page.locator("css=" + shot.spotlight);
          await result.waitFor({ state: "visible" });
          const b = await result.boundingBox();
          if (
            !b ||
            b.x < 0 ||
            b.y < 0 ||
            b.x + b.width > screen.width ||
            b.y + b.height > screen.height
          )
            stop("Spotlight must fit within the viewport.");
          spot = [
            b.x / screen.width,
            b.y / screen.height,
            b.width / screen.width,
            b.height / screen.height,
          ];
        }
        const last = await snapshot(page, plan.masks);
        scenes.push({
          ...shot,
          first,
          sequence,
          spot,
          last,
          pointer,
          box,
          kind: a?.op || "hold",
          verified: expectations.size > 0,
        });
      } catch (e) {
        stop(
          "Shot " +
            (index + 1) +
            " could not be captured. " +
            e.message.split("\n")[0],
        );
      }
    }
    return {
      scenes,
      meta: {
        mode: "browser",
        browser: browser.version(),
        ...stats,
        screen,
        maskCount: plan.masks.length,
      },
    };
  } finally {
    await browser.close();
  }
}
module.exports = {
  timeline,
  planFor,
  probe,
  bin,
  fromMovie,
  fromWeb,
  overview,
};
