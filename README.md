# AI Product Demo Video Generator

Turn a working website into a captioned product demo video and audit the same workflow for usability and accessibility. Two independent AI agent skills use Playwright, Motion, FFmpeg and axe-core. Everything runs locally without a model API key.

![Dragging the tip slider and rounding up a real bill](docs/split-check.webp)

*Excerpt from a 15-second walkthrough of [Split Check](examples/split.html). A 20% tip brings the bill to $103.70. Adding 30 cents lets four people pay exactly $26 each.*

## Run the example

Use Node.js 22.17 or later, npm, FFmpeg with libx264, and ffprobe. The locked packages include a Chromium fallback on Linux x64. On other platforms run `npx playwright-core install chromium` after installation or set `CHROME_PATH` to a compatible executable.

```sh
git clone https://github.com/VanshUofR/ai-product-demo-video-generator.git
cd ai-product-demo-video-generator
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
| [Product demo video](skills/product-demo-video/SKILL.md) | Copy the [film plan](examples/film.json). Add selectors and result checks. See the [capture guide](skills/product-demo-video/references/plan.md) for existing recordings, crops and masks. |
| [Website UX audit](skills/website-ux-audit/SKILL.md) | Copy the [audit plan](examples/audit.json). Specify the task and [viewports](skills/website-ux-audit/references/plan.md) to test. |

## Use with an AI agent

For a client supporting [Agent Skills](https://agentskills.io/specification), add either complete folder under `skills/` to the client's skill directory. Each has its own instructions, reference, scripts and locked dependencies. The root npm installation covers both for CLI use.

> Use $product-demo-video to film the bill calculator. Show a group of four, change the tip, round the total and verify the exact split.

> Use $website-ux-audit on my staging site at desktop and phone widths. Give me evidence, fixes and retest steps for the most important findings.

The agent chooses the story or reviews the results. The tools capture the real interface and produce the artifacts.

## Capture and audit limits

- Ordinary web interactions use before and after screenshots with a composited pointer. Enable `animate` to sample finite native effects. Drags pair pointer positions with browser images. Holds use a timed mouse press. See [motion design](docs/design.md).
- A local recording supplies continuous motion. The editor crops, masks and cuts footage. It removes source audio and can generate a local instrumental track. A ring highlights a region without simulating another click.
- A visibility check confirms only the requested on-screen result. It cannot verify an external booking or payment.
- The audit runs selected axe-core WCAG A and AA rules on the main document. It also checks overflow, missing fragments, tab order and small controls. Each viewport gets a fresh browser context. Only the planned end state is measured.
- An incomplete check requires human review. Automated results cannot certify compliance. Retest the task with a keyboard, zoom, a screen reader and real devices.

## Privacy and reliability

Use authorized sites, trusted local recordings and disposable data. Never pass credentials or personal profiles. The browser restricts requests and disables service workers and WebSockets. This can change site behavior. Third-party assets can load and GET requests may have side effects. Keep execution isolated. Do not expose these tools as an unrestricted URL service.

A missing required mask stops export. Automated masks cannot identify all private data. Static video masks cannot track movement. Inspect screenshots, frames, titles, selectors and manifests before sharing.

Films are limited to 18 scenes and 90 seconds. Leave disk space for temporary frames. The [integration tests](tests/workflows.test.cjs) run Chromium and FFmpeg against local fixtures, including failed requests, redaction and incomplete footage.

The calculator, preview and generated soundtrack come from this project.
