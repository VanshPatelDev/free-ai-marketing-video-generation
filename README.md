# 🎬 Free AI Video Generation

**Turn a website or screen recording into a short video that shows people what to do.** A second tool checks where people might get stuck.

Free to run on your computer. No paid API key needed. ChatGPT and Claude have their own plans and limits.

## 🍿 See it in action

Four friends split a dinner bill. Watch the tip slider move to **20%**. The total comes to **$103.70**. One tap adds 30 cents so everyone pays **$26**.

[![A pointer drags the tip slider to 20% and turns on rounding in Split Check.](docs/split-check.webp)](docs/split-check.mp4)

**[▶ Download the full 15-second video with sound](https://github.com/VanshPatelDev/free-ai-video-generation/raw/refs/heads/main/docs/split-check.mp4)** · [Read the captions](docs/split-check.vtt) · [See the calculator code](examples/split.html)

The video tool used the real calculator, followed the clicks and drags, zoomed in on the result and added captions. You can give it your own app or recording.

<details>
<summary>🔍 See what the website checker found on the same calculator</summary>

We checked the page at phone and desktop sizes. The desktop report shows 23 rules passed. One check still needs a person to look at it. A report can help you spot problems, but people should try the page too.

![Split Check report with desktop and phone tabs, 23 rules passed and one inconclusive check on desktop.](docs/website-audit.png)

</details>

## 💬 What can I ask it to do?

A skill is a set of instructions and tools you can give an AI assistant. Pick one and try the matching message.

**🎥 Make a video** · Attach a screen recording with private details removed.

> Turn this recording into a 15-second demo. Keep the important steps, add short captions and show the final result.

**🔍 Check a website** · Attach a phone screenshot or share a test page you own.

> I want someone to use this page with one hand. What looks hard to tap? Show me the first three things you’d fix and why.

## 🧩 Use it in ChatGPT or Claude

1. [Download this project](https://github.com/VanshPatelDev/free-ai-video-generation/archive/refs/heads/main.zip), unzip it and open the **skills** folder.
2. Choose [product-demo-video](skills/product-demo-video/) or [website-ux-audit](skills/website-ux-audit/). Review the files before you install them.
3. Right-click **just that folder** and choose **Compress** or **Send to → Compressed (zipped) folder**. Keep `SKILL.md` and the other files together. Make a separate ZIP for each skill.
4. Follow the steps for your app below. Start a new chat, attach your example and try a message above.

| App | Where to add a skill |
| --- | --- |
| [ChatGPT](https://help.openai.com/en/articles/20001066-skills-in-chatgpt) | If your workspace allows uploads, open **Plugins → Skills → Add → Upload from your computer**. Select the skill in the format the uploader accepts. |
| [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude) | Enable code execution and file creation for running scripts. Open **Plugins → Add → Upload plugin** and select your skill ZIP. If you see **Customize**, use **Skills → + → Create skill → Upload a skill**. |

**Missing a menu or a tool?** Access depends on your account. A chat that can see the recording but can’t make a video can still give you a scene plan and captions. A screenshot lets the assistant review what’s visible. A full website check needs a browser.

## 💻 Try it for free on your computer

<details>
<summary>Run the example and get both files</summary>

Install [Node.js](https://nodejs.org/) 22.17 or newer with npm, [Git](https://git-scm.com/) and [FFmpeg](https://ffmpeg.org/download.html) with libx264 and ffprobe.

```sh
git clone https://github.com/VanshPatelDev/free-ai-video-generation.git
cd free-ai-video-generation
npm ci --ignore-scripts
```

On Windows, macOS or Linux outside x64, run `npx playwright-core install chromium` next. Then run the example.

```sh
npm run demo
```

- 🎞️ Open `out/example/film/demo.mp4` to watch the video.
- 📋 Open `out/example/audit/index.html` to explore the report.
- 🔁 To try again, use `npm run demo -- out/second-take` to keep the first copy.

</details>

[Use your own site or recording](docs/guide.md) · [How the animations work](docs/design.md) · [View automated tests](https://github.com/VanshPatelDev/free-ai-video-generation/actions/workflows/verify.yml)

🔒 Use a site you have permission to test. Remove private details before uploading anything. Watch the finished video and check the report before you share them.
