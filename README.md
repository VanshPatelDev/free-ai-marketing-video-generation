# 🎬 Free AI Marketing Video Generation

Turn a website or screen recording into a short product demo. Show the clicks, explain the result with captions and check what might confuse a first-time visitor.

**[Copy a prompt](#copy-a-prompt)** · [Watch the demo](#-see-it-in-action) · [Run it locally](docs/guide.md) · [Test results](https://github.com/VanshPatelDev/free-ai-marketing-video-generation/actions/workflows/verify.yml)

## 🍿 See it in action

[![Split Check demo. The tip moves to 20% and rounding the bill makes each share exactly $26.](docs/split-check.webp)](https://github.com/VanshPatelDev/free-ai-marketing-video-generation/raw/refs/heads/main/docs/split-check.mp4)

Four friends split dinner. A 20% tip brings the total to **$103.70**. Tap **Round up** to add 30 cents and everyone pays **$26**.

| Try the real output | What you'll see |
| --- | --- |
| [🖥️ Desktop video · 15s](https://github.com/VanshPatelDev/free-ai-marketing-video-generation/raw/refs/heads/main/docs/split-check.mp4) · [Captions](docs/split-check.vtt) | Cursor, drag, zoom, music and the saved split |
| [📱 Vertical video · 10s](https://github.com/VanshPatelDev/free-ai-marketing-video-generation/raw/refs/heads/main/docs/phone-demo.mp4) · [Captions](docs/phone-demo.vtt) | The same calculator on a narrow screen, with silent captions |
| [🔍 Website report](docs/website-audit.png) | A real check at phone and desktop sizes, including what still needs a human review |

## Copy a prompt

Open [ChatGPT](https://chatgpt.com/) or [Claude](https://claude.ai/new). Attach a recording or screenshot with private details removed. Use the copy button on any box below, paste it into your chat and send.

These prompts work as instructions on their own. Pasting one **doesn't install software**. If your chat can't view a recording, share a few screenshots instead. Exporting an MP4 needs video tools. The [local version](docs/guide.md) runs for free without an AI account or API key. Chat services have their own limits.

### 🎥 Make a product demo

```text
Use my attached screen recording to make a 15-second marketing demo.
If product-demo-video is available, use it. Show one problem, the
click or drag that solves it, and the visible result. Add short
captions and end with one useful next step. Use only real footage.
Do not invent clicks, testimonials or numbers. Remove the audio.
If you can render and verify it, give me the MP4 and captions.
Otherwise give me a shot list and captions based on what you can see.
If you cannot see the recording, ask me for screenshots first.
```

### 📱 Cut a vertical clip

```text
Make a silent 9:16 video from my phone recording, up to 12 seconds.
Use the vertical recording editor in product-demo-video if available.
Start with the outcome. Show how to repeat it in two or three steps.
Keep the controls visible and captions below the picture, under 52
characters each. Check the last frame and the caption timing.
Return a 720 × 1280 MP4 and a VTT caption file if you can export.
Otherwise give me the edit plan. Ask for images if you cannot see it.
```

### 🔍 Find the hard part of my website

```text
Use website-ux-audit if available. Look at my attached screenshot
or test page as a first-time visitor. What could stop someone from
finishing the main task? Give me up to three issues, where each one
appears, a specific fix and a way to test it. Check small buttons,
unclear labels and mobile layout. Only report what you can verify.
If you only saw a screenshot, label it a visual review.
```

<details>
<summary>🧩 Add the reusable skills to ChatGPT or Claude</summary>

Copy this into a chat that supports creating skills. Pick one skill per request. Review the files and permissions before enabling anything.

```text
Help me add product-demo-video from this public project.
https://github.com/VanshPatelDev/free-ai-marketing-video-generation
If I ask for website checks, choose website-ux-audit instead.
Read the selected skill and its scripts. Explain what files, network
access and tools it needs before running code. If you can create
a personal skill here, use the whole selected skill with its scripts
and references. Otherwise prepare a single-skill upload if possible
or tell me what this app supports. Do not claim it is installed
unless it appears in my skills. Never request my password.
```

For supported accounts, use [ChatGPT's skill uploader](https://help.openai.com/en/articles/20001066-skills-in-chatgpt) or [Claude's upload instructions](https://support.claude.com/en/articles/12512180-use-skills-in-claude). Availability depends on your app and workspace. [Manual setup and local commands](docs/guide.md#use-with-an-ai-agent)

</details>

## How it works

- **Website** · Playwright operates the page. The renderer pairs captured states with a pointer, highlights and captions. FFmpeg creates the video.
- **Recording** · The editor cuts your footage and removes the original sound. Use the lightweight editor for vertical clips. Use the full editor for masking and music.
- **Website check** · The checker runs selected axe-core rules and flags issues to review. People should still test the page with a keyboard and assistive technology.

[Explore the calculator](examples/split.html) · [Animation techniques](docs/design.md) · [Video settings](skills/product-demo-video/references/plan.md) · [Website checks](skills/website-ux-audit/references/plan.md)

🔒 Only use sites and footage you have permission to test. Use sample data. Check every frame and report before sharing.
