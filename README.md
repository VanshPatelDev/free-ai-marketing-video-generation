# 🎬 Free AI Marketing Video Generation

Turn a website or screen recording into a short marketing video with captions. Show customers how to use a feature, introduce a new product, or make a vertical clip for social media.

**Free to run on your computer.** No API key required. ChatGPT and Claude have their own plans and limits.

## Install

Copy this into [ChatGPT](https://chatgpt.com/) or [Claude](https://claude.ai/new).

```
https://github.com/VanshPatelDev/free-ai-marketing-video-generation

install skill
```

If asked, choose [product-demo-video](skills/product-demo-video/SKILL.md). Check that it appears in your skills list. If your chat can’t install from a link, follow the [manual setup steps](docs/guide.md#use-with-an-ai-agent) or [run it on your computer](docs/guide.md).

## 🎥 Make your first video

1. **Pick one task.** For example, show how to save a search and find it again.
2. **Share the source.** Paste a link to a site you have permission to test, or attach a screen recording if your chat accepts video. If the page needs a login, record it yourself and remove private details first.
3. **Describe the video.** Tell the assistant who it’s for, what to show, how long it should be and where you’ll post it.
4. **Check the result.** Watch it once with the sound off. Can you read each caption, follow the action and see that it worked?

Here’s one way to ask.

> Make a 15-second video for new users. Show how to save a search, then open the saved list so they can see it there. Use short captions and no music.

## 📱 Choose a format

| Where it’s going | What to send | What to ask for |
| --- | --- | --- |
| Website or presentation | A test page or wide recording | A landscape video with captions and optional music |
| Reels, Shorts or TikTok | A portrait screen recording | A silent 9:16 video at 720 × 1280 |
| Help centre | A recording of one task | A step-by-step video with a pause on the final result |

You can use up to **18 scenes** and **90 seconds** per video. The editor removes the recording’s original audio. Captions explain the actions on screen.

## ⚙️ How it works

**The assistant plans the shots.** It uses your instructions and the material you share to choose the steps and write captions.

**The tools capture or edit the action.** For a website, Playwright opens the page in a fresh browser and captures what changes as it follows the steps. The video can highlight clicks, drags and results. For a recording, the editor keeps the parts you choose.

**FFmpeg puts the clips together.** You get an **MP4** to share and a **VTT** file with timed captions. The full editor also saves a cover image and a list of scene timings.

If the chat can see your material but can’t export a video, ask for the shot list and captions. On your computer, you can [edit a recording](docs/guide.md#edit-a-recording-with-python) or [capture a website](docs/guide.md#use-your-app).

## 🔍 Want to check the website first?

The optional [website checker](skills/website-ux-audit/SKILL.md) looks for small buttons, content that spills off the screen and links that miss their target. Give it a test page and ask it to check the same task at phone and desktop sizes. With browser access, it can produce a report with screenshots and suggested fixes. A screenshot alone supports a visual review.

## 🧰 More help

[Video settings](skills/product-demo-video/references/plan.md) · [Animation techniques](docs/design.md) · [Report a bug](https://github.com/VanshPatelDev/free-ai-marketing-video-generation/issues/new)

When reporting a problem, include what you tried, what you expected and what happened. Leave out passwords, customer data and private recordings.
