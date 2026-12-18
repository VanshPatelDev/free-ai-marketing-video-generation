# Film plan

Pass a web URL for an automatic heading tour, or supply JSON for a curated film. All labels are plain text. Unknown keys and existing output paths fail. Resolution is 720 or 1080, fps is 24 or 30. A maximum of 18 shots and 90 seconds applies. Each shot lasts 1.8–15 seconds. The default soundtrack is synthesized locally. Set sound to false for silence. Set motion to reduced for a fixed camera, restrained pointer and fades. Original video may contain motion.

```json
{
  "title": "Split Check",
  "url": "http://127.0.0.1:4173/",
  "ready": "#total",
  "accent": "#00684d",
  "shots": [
    {"name":"Group size","seconds":3.5,"caption":"Split the bill four ways.","action":{"op":"click","target":"#four","expect":"#four[aria-pressed=true]"},"animate":true},
    {"name":"Tip","seconds":4.6,"caption":"Adjust the tip to 20%.","action":{"op":"drag","target":"#tip","from":[0.5,0.5],"to":[0.655,0.5],"expect":"#total[data-cents='10370']"},"spotlight":"#total"}
  ]
}
```

Web captures use a fresh 1440 × 720 Chromium viewport. Supply masks as an array of CSS selectors, each required in every captured state. Password and credit card fields with matching autocomplete tags plus data-private and data-sensitive elements get default masks. Inspect all outputs. This is not a personal information detector.

Choose unique CSS selectors. Use setup for up to eight preparation steps. Ordinary actions accept show, click, hover, fill or select with target and optional expect. Only fill and select require value. A shot can also use expect for a visible end condition. Check a changed attribute or result, not a control already on screen. Use settle for 0–4000 ms of settling. Zoom ranges from 1 to 2.4. Focus is [x,y] in viewport fractions.

Shot-only gestures require expect. Drag from and to are fractions of one element's bounding box. Hold uses ms from 350 to 2000 and needs at least ms/1000 + 1.85 seconds. Reserve timing margin. The browser samples drag pixels and positions together. A hold can overshoot by one screenshot. For ordinary actions animate samples finite native CSS and Web Animations up to 850 ms. Use only on test pages where pausing effects is acceptable. Spotlight is one fully visible CSS target after the action. Normal web cuts otherwise use before and after screenshots with a rendered pointer. For continuous or canvas motion, use a recording.

```json
{
  "title":"Workspace tour",
  "file":"walkthrough.mp4",
  "crop":[0,0.1,1,0.9],
  "redact":[[0.8,0,0.2,0.1]],
  "shots":[{"at":2,"seconds":4,"name":"Overview","caption":"Review the controls.","pointer":[0.4,0.6]}]
}
```

Use a trusted local, video with finite duration. Quarter-turn rotation metadata is applied before cropping. Set every crop and mask using the upright view, then check actual output frames. File is relative to the plan. The crop is [left,top,width,height] in source fractions. Rectangles for opaque redaction, focus and ring coordinates use the cropped frame. at is a source time in seconds. Source audio is discarded. Static masks do not track movement. Avoid insecure footage entirely if a mask cannot cover it throughout. Do not represent a highlight as proof of submission.

## Lightweight recording

Use this path when an uploaded recording is safe to share and the full Node renderer cannot run. It needs Python 3.9+, FFmpeg with libx264 and ffprobe. It uses no network and installs no packages. Check the source, rights, duration and cuts first. Never use this mode when redaction, cropping, or hidden account details need attention.

Save a JSON file next to the recording. Use the fields below. Optionally add a top-level `"layout": "vertical"` for a 720 × 1280 social clip from portrait footage. Use 52 characters or fewer per vertical caption. Landscape is the default. Times are in seconds. Each shot is 1.8 to 15 seconds long. Use short captions without line breaks, braces or backslashes. Write captions in a language supported by the available fonts. Leave out a shot if its text would repeat an existing caption.

```json
{
  "file": "walkthrough.mp4",
  "shots": [
    {"at": 1, "seconds": 3, "caption": "Choose a group size."},
    {"at": 5, "seconds": 4, "caption": "Check what each person pays."}
  ]
}
```

Run `python3 "$S/recording.py" plan.json new-output` where `S` is the folder holding the script. This is a silent 24 fps edit of the original footage. It adds a caption area below the video. If the subtitles filter is unavailable, the MP4 includes a selectable caption track. Check playback, visible text and timing. Deliver demo.mp4 and captions.vtt. Never promise generated cursor movement, music or an automatic live browser tour in this mode.
