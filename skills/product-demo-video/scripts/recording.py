"""Cut an already sanitized local video when npm is unavailable. No pip packages."""

import html
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import tempfile


def run(command, directory=None):
    return subprocess.run(
        command, cwd=directory, check=True, timeout=180, stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True
    ).stdout


def stamp(ms):
    return f"00:{ms // 60000:02}:{ms // 1000 % 60:02}.{ms % 1000:03}"


def number(value):
    return type(value) in (int, float) and math.isfinite(value)


def plan_cuts(data, duration):
    """Reject unsupported settings. Never silently ignore an input crop or redaction."""
    if not isinstance(data, dict) or set(data) - {"layout"} != {"file", "shots"}:
        raise ValueError("Use file, shots and optional layout. Pre-redact the source before using this mode.")
    if data.get("layout", "landscape") not in ("landscape", "vertical"):
        raise ValueError("Choose landscape or vertical layout.")
    shots = data["shots"]
    if not isinstance(shots, list) or not 1 <= len(shots) <= 18:
        raise ValueError("Choose 1 to 18 shots.")
    elapsed, frames = 0.0, 0
    counts = []
    cues = ["WEBVTT", ""]
    for shot in shots:
        if not isinstance(shot, dict) or set(shot) != {"at", "seconds", "caption"}:
            raise ValueError("Each shot needs only at, seconds and caption.")
        start, length, caption = shot["at"], shot["seconds"], shot["caption"]
        if not (number(start) and number(length) and 0 <= start and 1.8 <= length <= 15
                and start + length <= duration + 0.0001):
            raise ValueError("Use 1.8 to 15 seconds within the recording for every shot.")
        if (not isinstance(caption, str) or not 1 <= len(caption.strip()) <= 100
                or not caption.isprintable() or any(x in caption for x in "{}\\")):
            raise ValueError("Use a short, plain, single-line caption.")
        elapsed += length
        if elapsed > 90 + 1e-9:
            raise ValueError("The film must fit in 90 seconds.")
        end = math.floor(elapsed * 24 + 0.5)
        counts.append(end - frames)
        cues.extend([f"{stamp(round(frames * 1000 / 24))} --> {stamp(round(end * 1000 / 24))}",
                     html.escape(caption.strip(), quote=False), ""])
        frames = end
    return "\n".join(cues) + "\n", counts


def probe(source):
    info = json.loads(run([
        "ffprobe", "-v", "error", "-protocol_whitelist", "file,pipe",
        "-show_entries", "stream=codec_type,codec_name,width,height,nb_frames:format=duration", "-of", "json", str(source)
    ]))
    duration = float(info.get("format", {}).get("duration", "nan"))
    streams = info.get("streams", [])
    if not math.isfinite(duration) or not any(s["codec_type"] == "video" for s in streams):
        raise ValueError("Use a video with a known duration.")
    return duration, streams


def export(plan, dest):
    if os.path.lexists(dest):
        raise ValueError("Choose a new output folder.")
    data = json.loads(plan.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or not isinstance(data.get("file"), str):
        raise ValueError("Provide a plan with a local file.")
    source = (plan.parent / data["file"]).resolve(strict=True)
    if not source.is_file() or source.suffix.lower() not in {".mp4", ".mov", ".webm", ".mkv"}:
        raise ValueError("Use a local MP4, MOV, WebM or MKV recording.")
    duration, _ = probe(source)
    vtt, counts = plan_cuts(data, duration)
    vertical = data.get("layout") == "vertical"
    w, h, band = (720, 1280, 250) if vertical else (1280, 720, 110)
    if vertical and any(len(shot["caption"]) > 52 for shot in data["shots"]):
        raise ValueError("Keep vertical captions to 52 characters or fewer.")
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as temp:
        work = Path(temp)
        ready = work / "export"
        ready.mkdir()
        (ready / "captions.vtt").write_text(vtt, encoding="utf-8")
        # Supply each cut as a separate seekable input so out-of-order cuts work.
        cmd = ["ffmpeg", "-nostdin", "-v", "error", "-xerror"]
        filters = []
        for i, shot in enumerate(data["shots"]):
            cmd.extend(["-protocol_whitelist", "file,pipe", "-ss", str(shot["at"]),
                        "-t", str(shot["seconds"]), "-threads", "1", "-i", str(source)])
            filters.append(f"[{i}:v:0]setpts=PTS-STARTPTS,fps=24:round=up,"
                           f"tpad=stop=1:stop_mode=clone,trim=end_frame={counts[i]},"
                           f"scale={w}:{h-band}:force_original_aspect_ratio=decrease:force_divisible_by=2,"
                           f"pad={w}:{h}:(ow-iw)/2:({h-band}-ih)/2:color=0x151F31,setsar=1[v{i}]")
        inputs = "".join(f"[v{i}]" for i in range(len(filters)))
        merge = inputs + f"concat=n={len(filters)}:v=1:a=0"
        # Fall back to a selectable subtitle track on builds without libass.
        burn = " subtitles " in run(["ffmpeg", "-hide_banner", "-filters"])
        if burn:
            size = 9 if vertical else 14
            merge += f",subtitles=filename=captions.vtt:force_style='FontSize={size},Bold=1,Outline=0,Shadow=0,MarginV={22 if vertical else 10}'"
        else:
            cmd.extend(["-protocol_whitelist", "file,pipe", "-i", "captions.vtt"])
        filters.append(merge + "[movie]")
        cmd.extend(["-filter_complex_threads", "1", "-filter_complex", ";".join(filters), "-map", "[movie]"])
        if not burn:
            cmd.extend(["-map", f"{len(data['shots'])}:s:0", "-c:s", "mov_text", "-disposition:s:0", "default"])
        cmd.extend(["-an", "-map_metadata", "-1", "-map_chapters", "-1", "-c:v", "libx264",
                    "-threads", "2", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p",
                    "-movflags", "+faststart", "demo.mp4"])
        run(cmd, ready)
        actual, streams = probe(ready / "demo.mp4")
        codecs = {s.get("codec_name") for s in streams}
        video = next(s for s in streams if s["codec_type"] == "video")
        if (abs(actual - sum(counts) / 24) > 0.045
                or (video["width"], video["height"]) != (w, h)
                or int(video.get("nb_frames", 0)) != sum(counts)
                or "h264" not in codecs or (not burn and "mov_text" not in codecs)
                or any(s["codec_type"] == "audio" for s in streams)):
            raise ValueError("Output failed verification.")
        if os.path.lexists(dest):
            raise ValueError("Output appeared during rendering. Choose a new folder.")
        ready.rename(dest)
        print(("720x1280" if vertical else "720p") + " H.264, no audio, captions " + ("burned in" if burn else "in a subtitle track"))


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Usage: python3 recording.py PLAN.json NEW_DIRECTORY")
    try:
        export(Path(sys.argv[1]).resolve(), Path(sys.argv[2]).absolute())
    except (TypeError, ValueError, OverflowError) as error:
        sys.exit(str(error))
    except (OSError, subprocess.SubprocessError):
        sys.exit("Check the input file, folder permissions, FFmpeg with libx264 and ffprobe.")
