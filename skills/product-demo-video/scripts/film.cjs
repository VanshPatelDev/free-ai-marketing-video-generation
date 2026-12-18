#!/usr/bin/env node
const { spawn } = require("node:child_process");
const { pipeline } = require("node:stream/promises");
const { fs, path, load, produce, stop } = require("./browser.cjs");
const { planFor, fromWeb, fromMovie, probe, bin } = require("./capture.cjs");
const { composer } = require("./compose.cjs");
function timeline(scenes, fps) {
  let total = 0;
  return scenes.map((shot) => {
    const start = total;
    total += Math.round(shot.seconds * fps);
    return { ...shot, start, end: total };
  });
}
function stamp(frame, fps) {
  return new Date(Math.round((frame / fps) * 1000)).toISOString().slice(11, 23);
}
function captions(list, fps) {
  const safe = (s) =>
    s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return (
    "WEBVTT\n\n" +
    list
      .map(
        (s) =>
          stamp(s.start, fps) +
          " --> " +
          stamp(s.end, fps) +
          "\n" +
          safe(s.caption) +
          "\n",
      )
      .join("\n")
  );
}
// Original electric piano bed and short, action-synchronised tap cues.
function score(file, list, fps) {
  const rate = 44100,
    n = Math.round((list.at(-1).end * rate) / fps),
    samples = new Float32Array(n);
  const chords = [
    [50, 57, 61, 64, 66],
    [45, 52, 59, 61, 64],
    [47, 54, 57, 62, 66],
    [43, 50, 57, 59, 62],
  ];
  function play(start, midi, volume, kind) {
    const base = Math.round(start * rate),
      len = Math.min(
        n - base,
        Math.round(rate * (kind === 2 ? 0.12 : kind === 1 ? 1.8 : 4.4)),
      );
    const omega = Math.PI * 2 * 440 * 2 ** ((midi - 69) / 12);
    for (let i = 0; i < len; i++) {
      const t = i / rate,
        x = t * omega;
      const env =
        kind === 2
          ? Math.exp(-t * 65)
          : kind === 1
            ? Math.exp(-t * 2.4) * Math.min(1, t * 110)
            : Math.min(1, t * 2, ((len - i) / rate) * 1.3);
      samples[base + i] +=
        volume *
        env *
        (Math.sin(x) + 0.23 * Math.sin(x * 2.004)) *
        Math.min(1, (len - i) / 1200);
    }
  }
  for (let k = 0; k * 4 < n / rate; k++) {
    const chord = chords[k % 4];
    chord.forEach((m, i) => play(4 * k, m, i ? 0.022 : 0.042, 0));
    [1, 3, 4, 2, 3, 2, 4].forEach((ix, j) =>
      play(4 * k + j * 0.5, chord[ix] + (j % 2 ? 12 : 0), 0.065, 1),
    );
  }
  for (const s of list)
    if (s.pointer && !["hover", "recording"].includes(s.kind))
      play(
        s.start / fps + Math.min(1.45, ((s.end - s.start) / fps) * 0.43),
        83,
        0.14,
        2,
      );
  const raw = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++)
    raw.writeInt16LE(
      Math.round(
        Math.tanh(samples[i]) *
          32767 *
          Math.min(1, i / 1500, ((n - i) / rate) * 1.25),
      ),
      2 * i,
    );
  fs.writeFileSync(file, raw);
}
async function encode(plan, list, dest, scratch) {
  const { frames, W, H } = composer(plan, list);
  const out = path.join(dest, "demo.mp4");
  const args = [
    "-nostdin",
    "-v",
    "error",
    "-f",
    "rawvideo",
    "-pix_fmt",
    "rgba",
    "-s",
    W + "x" + H,
    "-r",
    String(plan.fps),
    "-i",
    "pipe:0",
  ];
  if (plan.sound) {
    const audio = path.join(scratch, "music.pcm");
    score(audio, list, plan.fps);
    args.push(
      "-f",
      "s16le",
      "-ar",
      "44100",
      "-ac",
      "1",
      "-i",
      audio,
      "-c:a",
      "aac",
      "-b:a",
      "128k",
    );
  }
  args.push(
    "-c:v",
    "libx264",
    "-threads",
    "4",
    "-preset",
    "veryfast",
    "-crf",
    "17",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    out,
  );
  const enc = spawn("ffmpeg", args, { stdio: ["pipe", "ignore", "pipe"] });
  let log = "";
  enc.stderr.on("data", (buf) => {
    log = (log + buf).slice(-600);
  });
  const ended = new Promise((resolve, reject) => {
    enc.on("error", reject);
    enc.on("close", (code) =>
      code ? reject(Error("Encoder failed. " + log)) : resolve(),
    );
  });
  const results = await Promise.allSettled([
    pipeline(frames(dest), enc.stdin),
    ended,
  ]);
  for (const res of results.reverse())
    if (res.status === "rejected") throw res.reason;
  const info = probe(out),
    v = info.streams.find((s) => s.codec_type === "video");
  if (
    !v ||
    v.codec_name !== "h264" ||
    v.width !== W ||
    v.height !== H ||
    Number(v.nb_frames) !== list.at(-1).end
  )
    stop("Encoded frames did not match the timeline.");
  if (plan.sound && !info.streams.some((s) => s.codec_name === "aac"))
    stop("Missing soundtrack.");
  return {
    frames: Number(v.nb_frames),
    width: W,
    height: H,
    duration: Number(v.duration),
    fps: plan.fps,
    sound: plan.sound,
  };
}
async function run(input, folder, dir) {
  const plan = planFor(input);
  bin("ffmpeg", ["-version"]);
  bin("ffprobe", ["-version"]);
  await produce(dir, async (tmp) => {
    const scratch = path.join(tmp, ".frames");
    fs.mkdirSync(scratch);
    const { scenes, meta } = plan.file
      ? fromMovie(plan, folder, scratch)
      : await fromWeb(plan);
    const list = timeline(scenes, plan.fps);
    console.error(
      "Captured " +
        list.length +
        " scenes. Rendering " +
        list.at(-1).end +
        " frames.",
    );
    const output = await encode(plan, list, tmp, scratch);
    fs.rmSync(scratch, { recursive: true });
    fs.writeFileSync(path.join(tmp, "captions.vtt"), captions(list, plan.fps));
    const audit = {
      title: plan.title,
      motion: plan.motion,
      ...meta,
      output,
      scenes: list.map(
        ({
          name,
          start,
          end,
          kind,
          verified,
          pointer,
          at,
          caption,
          sequence,
          spot,
        }) => ({
          name,
          caption,
          start,
          end,
          kind,
          at,
          pointer,
          visibilityChecked: verified,
          intermediateFrames: sequence?.length,
          spotlight: spot,
        }),
      ),
    };
    fs.writeFileSync(
      path.join(tmp, "manifest.json"),
      JSON.stringify(audit, null, 2),
    );
    console.log(JSON.stringify(output));
  });
}
async function main() {
  const [arg, output] = process.argv.slice(2);
  if (arg === "--help" || !arg || !output) {
    if (arg !== "--help") process.exitCode = 2;
    return console.log(
      "Usage: node film.cjs URL_OR_PLAN.json NEW_DIRECTORY   |   node film.cjs --inspect URL_OR_PLAN.json",
    );
  }
  if (arg === "--inspect") {
    const plan = planFor(load(output));
    if (!plan.url) stop("Inspect requires a web plan.");
    console.log(JSON.stringify(await fromWeb(plan, true), null, 2));
    return;
  }
  await run(load(arg), path.dirname(path.resolve(arg)), output);
}
if (require.main === module)
  main().catch((e) => {
    console.error("Export stopped. " + e.message);
    process.exitCode = 1;
  });
module.exports = { run, timeline, captions };
