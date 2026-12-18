const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "demo recording "));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const script = path.resolve(
    __dirname,
    "../skills/product-demo-video/scripts/recording.py",
  );
  fs.copyFileSync(
    path.resolve(__dirname, "../docs/split-check.mp4"),
    path.join(root, "source.mp4"),
  );
  const plan = {
    file: "source.mp4",
    shots: [
      { at: 8, seconds: 2, caption: "Round the total." },
      { at: 1, seconds: 2, caption: "Start with four friends." },
    ],
  };
  function render() {
    fs.writeFileSync(path.join(root, "plan.json"), JSON.stringify(plan));
    return execFileSync(
      process.platform === "win32" ? "python" : "python3",
      [script, "plan.json", "result"],
      { cwd: root, encoding: "utf8", stdio: "pipe" },
    );
  }
  return { plan, render, out: path.join(root, "result") };
}

test("portable editor cuts a real recording in plan order and removes the soundtrack", (t) => {
  const { render, out } = fixture(t);
  assert.match(render(), /720p H.264, no audio/);
  const movie = path.join(out, "demo.mp4");
  const probe = JSON.parse(
    execFileSync("ffprobe", [
      "-v",
      "error",
      "-of",
      "json",
      "-show_entries",
      "stream=codec_name,codec_type,height,width:format=duration",
      movie,
    ]),
  );
  const video = probe.streams.find((s) => s.codec_type === "video");
  assert.deepEqual(
    [video.codec_name, video.width, video.height],
    ["h264", 1280, 720],
  );
  assert.equal(
    probe.streams.some((s) => s.codec_type === "audio"),
    false,
  );
  assert.ok(Math.abs(Number(probe.format.duration) - 4) < 0.08);
  const captions = fs
    .readFileSync(path.join(out, "captions.vtt"), "utf8")
    .replaceAll("\r", "");
  assert.equal(
    captions,
    [
      "WEBVTT",
      "",
      "00:00:00.000 --> 00:00:02.000",
      "Round the total.",
      "",
      "00:00:02.000 --> 00:00:04.000",
      "Start with four friends.",
      "",
      "",
    ].join("\n"),
  );
  const before = fs.readFileSync(movie);
  assert.throws(render, /Choose a new output folder/);
  assert.deepEqual(fs.readFileSync(movie), before);
});

test("portable editor refuses ignored privacy settings and missing footage", (t) => {
  const { plan, render, out } = fixture(t);
  plan.redact = [[0, 0, 1, 1]];
  assert.throws(render, /Pre-redact/);
  delete plan.redact;
  plan.shots[0].at = 14;
  assert.throws(render, /within the recording/);
  assert.equal(fs.existsSync(out), false);
});

test("vertical edits align fractional cuts and subtitles on the same 24 fps timeline", (t) => {
  const { plan, render, out } = fixture(t);
  plan.layout = "vertical";
  plan.shots = Array.from({ length: 6 }, (_, i) => ({
    at: i * 2,
    seconds: 1.82,
    caption: "Step " + (i + 1),
  }));
  render();
  const video = JSON.parse(
    execFileSync("ffprobe", [
      "-v",
      "error",
      "-of",
      "json",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=width,height,nb_frames",
      path.join(out, "demo.mp4"),
    ]),
  ).streams[0];
  assert.deepEqual(
    [video.width, video.height, Number(video.nb_frames)],
    [720, 1280, 262],
  );
  const vtt = fs.readFileSync(path.join(out, "captions.vtt"), "utf8");
  assert.match(vtt, /00:00:09\.083 --> 00:00:10\.917/);
});

test("portable editor rejects unknown output shapes and oversized portrait captions", (t) => {
  const { plan, render, out } = fixture(t);
  plan.layout = "square";
  assert.throws(render, /landscape or vertical/);
  plan.layout = "vertical";
  plan.shots[0].caption = "a".repeat(53);
  assert.throws(render, /52 characters/);
  assert.equal(fs.existsSync(out), false);
});
