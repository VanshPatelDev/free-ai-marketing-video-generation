# Run the tools on your computer

[Back to installation](../README.md#install)

## Run the example

Use Node.js 22.17 or later, npm, FFmpeg with libx264, and ffprobe. The locked packages include a Chromium fallback on Linux x64. On other platforms run `npx playwright-core install chromium` after installation or set `CHROME_PATH` to a compatible executable.

```sh
git clone https://github.com/VanshPatelDev/free-ai-marketing-video-generation.git
cd free-ai-marketing-video-generation
npm ci --ignore-scripts
npm test
npm run demo
```

The demo serves only the calculator on a temporary loopback port. It audits two viewport widths, films four interactions and closes the server. Open the calculator directly to try the cent-by-cent split and save one bill in browser storage.

| File under `out/example/` | What you get |
| --- | --- |
| `film/demo.mp4` | A 1920 × 1080 H.264 walkthrough with captions and audio |
| `film/poster.jpg` | A still from the opening scene |
| `film/captions.vtt` | WebVTT cues synchronized to frame boundaries |
| `film/manifest.json` | Scene times in frames, interaction types and visibility checks |
| `audit/index.html` | An offline report with evidence, filters and text export |
| `audit/audit.json` | Findings and selectors for each viewport |

Choose a new directory for each run. For example, use `npm run demo -- out/second-take`.

## Use your app

Start a trusted development server. Replace the example URL with its final address. A bare URL creates a heading tour. A JSON plan specifies interactions, captions and visible results. The included plans expect the calculator at the example address.

```sh
npm run film -- --inspect http://127.0.0.1:4173/
npm run film -- http://127.0.0.1:4173/ out/overview
npm run film -- examples/film.json out/walkthrough
npm run audit -- examples/audit.json out/review
```

| Workflow | Start here |
| --- | --- |
| [Product demo video](../skills/product-demo-video/SKILL.md) | Copy the [film plan](../examples/film.json). Add selectors and result checks. See the [capture guide](../skills/product-demo-video/references/plan.md) for existing recordings, crops and masks. |
| [Website UX audit](../skills/website-ux-audit/SKILL.md) | Copy the [audit plan](../examples/audit.json). Specify the task and [viewports](../skills/website-ux-audit/references/plan.md) to test. |

## Edit a recording with Python

For a silent edit with captions, use Python 3.9+, FFmpeg with libx264 and ffprobe. This path works without Node, a browser or a model key. Use only recordings you have already checked for private information. See [the JSON example](../skills/product-demo-video/references/plan.md#lightweight-recording) for the two required fields.

```sh
python3 skills/product-demo-video/scripts/recording.py plan.json out/my-cut
```

Add `"layout": "vertical"` to the top level of the recording plan for 720 × 1280. Use a portrait input and short captions. The [phone example](phone-demo.mp4) uses the narrow layout of the included calculator, with tap markers. Landscape is the default. The editor saves `demo.mp4` and `captions.vtt`. If FFmpeg lacks the subtitles filter, switch on the subtitle track in your player. For masks, a soundtrack or a moving pointer, use the full workflow with the appropriate source.

## Use with an AI agent

For ChatGPT or Claude, start with the [install prompt](../README.md#install). If your app allows file uploads for reusable skills, download and extract [the project](https://github.com/VanshPatelDev/free-ai-marketing-video-generation/archive/refs/heads/main.zip). Review the code, then compress just one folder from `skills/` so the ZIP contains that folder and its `SKILL.md`, scripts and references. Repeat for the second skill.

- In [ChatGPT](https://help.openai.com/en/articles/20001066-skills-in-chatgpt), look for **Plugins → Skills → Add → Upload from your computer**. Use the file format your workspace accepts.
- In [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude), enable code execution and file creation for scripts, then choose **Plugins → Add → Upload plugin**. Older layouts may show **Customize → Skills**.

For a client supporting [Agent Skills](https://agentskills.io/specification), add either complete folder under `skills/` to the client's skill directory. Each has its own instructions, reference, scripts and locked dependencies. The root npm installation covers both for CLI use.

> Use $product-demo-video to turn my screen recording into a captioned marketing video.

> Use $website-ux-audit on my staging site at desktop and phone widths. Give me evidence, fixes and retest steps for the most important findings.

The agent chooses the story or reviews the results. The tools capture the real interface and produce the artifacts.

In [Claude Code](https://code.claude.com/docs/en/skills), copy a skill folder into `.claude/skills/` in your project and invoke it with `/product-demo-video` or `/website-ux-audit`. Codex accepts the same folders under `.agents/skills/` and the prompts above.

## Capture and audit limits

- Ordinary web interactions use before and after screenshots with a composited pointer. Enable `animate` to sample finite native effects. Drags pair pointer positions with browser images. Holds use a timed mouse press. See [motion design](design.md).
- A local recording supplies continuous motion. The editor crops, masks and cuts footage. It removes source audio and can generate a local instrumental track. A ring highlights a region without simulating another click.
- A visibility check confirms only the requested on-screen result. It cannot verify an external booking or payment.
- The audit runs selected axe-core WCAG A and AA rules on the main document. It also checks overflow, missing fragments, tab order and small controls. Each viewport gets a fresh browser context. Only the planned end state is measured.
- An incomplete check requires human review. Automated results cannot certify compliance. Retest the task with a keyboard, zoom, a screen reader and real devices.

## Privacy and reliability

Use authorized sites, trusted local recordings and disposable data. Never pass credentials or personal profiles. The browser restricts requests and disables service workers and WebSockets. This can change site behavior. Third-party assets can load and GET requests may have side effects. Keep execution isolated. Do not expose these tools as an unrestricted URL service.

A missing required mask stops export. Automated masks cannot identify all private data. Static video masks cannot track movement. Inspect screenshots, frames, titles, selectors and manifests before sharing.

Films are limited to 18 scenes and 90 seconds. Leave disk space for temporary frames. The [integration tests](../tests/workflows.test.cjs) run Chromium and FFmpeg against local fixtures, including failed requests, redaction and incomplete footage.

The calculator, preview and generated soundtrack come from this project.

## Sample output

[![Split Check demo. The tip moves to 20% and rounding the bill makes each share exactly $26.](split-check.webp)](https://github.com/VanshPatelDev/free-ai-marketing-video-generation/raw/refs/heads/main/docs/split-check.mp4)

Four friends split dinner. A 20% tip brings the total to **$103.70**. Tap **Round up** to add 30 cents and everyone pays **$26**.

| Try the real output | What you'll see |
| --- | --- |
| [🖥️ Desktop video · 15s](https://github.com/VanshPatelDev/free-ai-marketing-video-generation/raw/refs/heads/main/docs/split-check.mp4) · [Captions](split-check.vtt) | Cursor, drag, zoom, music and the saved split |
| [📱 Vertical video · 10s](https://github.com/VanshPatelDev/free-ai-marketing-video-generation/raw/refs/heads/main/docs/phone-demo.mp4) · [Captions](phone-demo.vtt) | The same calculator on a narrow screen, with silent captions |
| [🔍 Website report](website-audit.png) | A real check at phone and desktop sizes, including what still needs a human review |
