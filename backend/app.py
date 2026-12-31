import os
import re
import shutil
import subprocess
import tempfile
import threading
import urllib.request
from urllib.parse import quote, urlparse

import yt_dlp
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse
from starlette.background import BackgroundTask

app = FastAPI(title="Simah Downloader API")


def _write_cookie_env(env_name):
    raw = os.environ.get(env_name)
    if not raw or not raw.strip():
        return None
    fd, path = tempfile.mkstemp(prefix=f"{env_name.lower()}_", suffix=".txt")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(raw)
    return path


_COOKIE_FILES = {
    "youtube": _write_cookie_env("YT_COOKIES"),
    "instagram": _write_cookie_env("IG_COOKIES") or _write_cookie_env("YT_COOKIES"),
    "facebook": _write_cookie_env("FB_COOKIES") or _write_cookie_env("YT_COOKIES"),
    "tiktok": _write_cookie_env("TT_COOKIES") or _write_cookie_env("YT_COOKIES"),
    "default": _write_cookie_env("YT_COOKIES"),
}

_POT_READY = False


def _start_pot():
    global _POT_READY
    try:
        base = "/tmp/bgutil-ytdlp-pot-provider"
        if not os.path.isdir(base):
            subprocess.run(
                ["git", "clone", "--depth", "1", "https://github.com/Brainicism/bgutil-ytdlp-pot-provider.git", base],
                check=True,
                timeout=300,
            )
        srv = os.path.join(base, "server")
        if not os.path.isdir(os.path.join(srv, "build")):
            subprocess.run(["npm", "ci"], cwd=srv, check=True, timeout=600)
            subprocess.run(["npx", "tsc"], cwd=srv, check=True, timeout=300)
        subprocess.Popen(["node", "build/main.js", "--port", "4416"], cwd=srv)
        _POT_READY = True
        print("POT provider started", flush=True)
    except Exception as e:
        print("POT provider failed:", e, flush=True)


# Enable POT provider only when explicitly requested (saves RAM on free 512MB hosts like Render)
if os.environ.get("ENABLE_POT", "0") == "1" or os.environ.get("SPACE_ID"):
    threading.Thread(target=_start_pot, daemon=True).start()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

_BROWSER_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36"
)


def _detect_platform(url):
    host = (urlparse(url or "").hostname or "").lower()
    if any(d in host for d in ("youtube.com", "youtu.be")):
        return "youtube"
    if "instagram.com" in host or "instagr.am" in host:
        return "instagram"
    if any(d in host for d in ("facebook.com", "fb.watch", "fb.com")):
        return "facebook"
    if "tiktok.com" in host:
        return "tiktok"
    if any(d in host for d in ("x.com", "twitter.com")):
        return "twitter"
    if "soundcloud.com" in host:
        return "soundcloud"
    if "pinterest." in host or host == "pin.it" or host.endswith(".pin.it"):
        return "pinterest"
    return "default"


def _resolve_redirect(url):
    """Expand short share links such as facebook.com/share/r/... or fb.watch/..."""
    for method in ("HEAD", "GET"):
        try:
            req = urllib.request.Request(url, method=method, headers={"User-Agent": _BROWSER_UA})
            with urllib.request.urlopen(req, timeout=10) as resp:
                return resp.geturl() or url
        except Exception:
            continue
    return url


def yt_id(url):
    m = re.search(r"(?:v=|youtu\.be/|shorts/|embed/)([A-Za-z0-9_-]{11})", url or "")
    return m.group(1) if m else None


def srt_ts(s):
    ms = int(round((s - int(s)) * 1000))
    s = int(s)
    return f"{s // 3600:02d}:{(s % 3600) // 60:02d}:{s % 60:02d},{ms:03d}"


def _build_opts(base_opts, platform="default", player_clients=None):
    opts = dict(base_opts)
    opts.setdefault("http_headers", {"User-Agent": _BROWSER_UA})
    cookie_file = _COOKIE_FILES.get(platform) or _COOKIE_FILES.get("default")
    if cookie_file:
        opts["cookiefile"] = cookie_file

    ext_args = {}
    if platform == "youtube":
        if player_clients:
            ext_args["youtube"] = {"player_client": player_clients}
        if _POT_READY:
            ext_args["youtubepot-bgutilhttp"] = {"base_url": "http://127.0.0.1:4416"}
    if ext_args:
        opts["extractor_args"] = ext_args
    return opts


def _is_real_video_format(fmt):
    vcodec = (fmt.get("vcodec") or "").lower()
    ext = (fmt.get("ext") or "").lower()
    protocol = (fmt.get("protocol") or "").lower()
    height = fmt.get("height") or 0
    if vcodec in ("", "none"):
        return False
    if ext in ("mhtml", "jpg", "jpeg", "png", "webp"):
        return False
    if protocol == "mhtml":
        return False
    return height >= 144


def _is_real_audio_format(fmt):
    acodec = (fmt.get("acodec") or "").lower()
    return acodec not in ("", "none")


_YT_CLIENT_STRATEGIES = [
    None,
    ["tv_embedded", "web"],
    ["android_vr", "android"],
    ["ios", "mweb"],
]


def _extract_with_fallback(url, base_opts, download=False):
    platform = _detect_platform(url)
    if platform == "facebook" and any(x in url for x in ("/share/", "fb.watch")):
        url = _resolve_redirect(url)
    elif platform == "pinterest" and "pin.it" in (urlparse(url or "").hostname or "").lower():
        url = _resolve_redirect(url)

    strategies = _YT_CLIENT_STRATEGIES if platform == "youtube" else [None]
    last_err = None

    for clients in strategies:
        try:
            opts = _build_opts(base_opts, platform=platform, player_clients=clients)
            with yt_dlp.YoutubeDL(opts) as ydl:
                # Never pass process=False — Facebook Reels & other extractors require full processing
                info = ydl.extract_info(url, download=download)
                if info and info.get("entries"):
                    info = next((e for e in info["entries"] if e), info)
                if download:
                    return info
                formats = info.get("formats") or []
                if formats and any(_is_real_video_format(f) or _is_real_audio_format(f) for f in formats):
                    return info
                if info.get("url"):
                    return info
                last_err = RuntimeError("No playable video/audio formats returned (storyboard only)")
        except Exception as e:
            last_err = e
    raise last_err or RuntimeError("تعذر استخراج الوسائط من هذا الرابط")


@app.get("/")
@app.get("/api/health")
def root():
    return {
        "ok": True,
        "service": "Simah Downloader API",
        "yt_dlp_version": getattr(yt_dlp.version, "__version__", "unknown"),
        "pot_ready": _POT_READY,
        "cookies": {k: bool(v) for k, v in _COOKIE_FILES.items() if k != "default"},
        "endpoints": ["/api/analyze", "/api/download", "/api/transcript"],
    }


@app.get("/api/analyze")
def analyze(url: str = Query(...)):
    try:
        info = _extract_with_fallback(
            url,
            {"quiet": True, "no_warnings": True, "skip_download": True},
            download=False,
        )
    except Exception as e:
        raise HTTPException(400, f"تعذر تحليل الرابط: {e}")

    formats = info.get("formats") or []
    heights = sorted({f["height"] for f in formats if _is_real_video_format(f)}, reverse=True)
    quals = [h for h in heights if h in (2160, 1440, 1080, 720, 480, 360, 240)] or heights[:4]
    has_audio = any(_is_real_audio_format(f) for f in formats)
    return {
        "title": info.get("title") or "Simah_Media",
        "uploader": info.get("uploader") or info.get("channel"),
        "duration": info.get("duration"),
        "thumbnail": info.get("thumbnail"),
        "extractor": info.get("extractor_key") or "Web",
        "type": "audio" if (not heights and has_audio) else "video",
        "qualities": quals,
        "has_transcript": bool(yt_id(url)),
    }


@app.get("/api/download")
def download(url: str = Query(...), mode: str = "video", quality: int = 1080):
    tmp = tempfile.mkdtemp(prefix="simah_dl_")
    opts = {
        "quiet": True,
        "no_warnings": True,
        "outtmpl": os.path.join(tmp, "%(title).60s.%(ext)s"),
    }
    if mode == "audio":
        opts.update(
            format="bestaudio/best",
            postprocessors=[
                {"key": "FFmpegExtractAudio", "preferredcodec": "mp3", "preferredquality": "192"}
            ],
        )
    else:
        opts.update(
            format=f"bestvideo[height<={quality}][vcodec!=none]+bestaudio/best[height<={quality}][vcodec!=none]/best[vcodec!=none]/best",
            merge_output_format="mp4",
        )
    try:
        _extract_with_fallback(url, opts, download=True)
    except Exception as e:
        shutil.rmtree(tmp, ignore_errors=True)
        raise HTTPException(400, f"فشل التحميل: {e}")

    files = [os.path.join(tmp, f) for f in os.listdir(tmp)]
    if not files:
        shutil.rmtree(tmp, ignore_errors=True)
        raise HTTPException(500, "لم يتم إنشاء الملف")
    path = max(files, key=os.path.getsize)
    name = os.path.basename(path)
    return FileResponse(
        path,
        media_type="audio/mpeg" if mode == "audio" else "video/mp4",
        filename=name,
        headers={
            "Content-Disposition": f"attachment; filename*=UTF-8''{quote(name)}",
            "Access-Control-Expose-Headers": "Content-Disposition",
        },
        background=BackgroundTask(shutil.rmtree, tmp, ignore_errors=True),
    )


@app.get("/api/transcript")
def transcript(url: str = Query(...), fmt: str = "txt", lang: str = "ar,en"):
    vid = yt_id(url)
    if not vid:
        raise HTTPException(400, "الترجمة المباشرة متاحة حالياً لروابط يوتيوب فقط")
    from youtube_transcript_api import YouTubeTranscriptApi

    try:
        data = YouTubeTranscriptApi().fetch(
            vid, languages=[l.strip() for l in lang.split(",") if l.strip()]
        )
    except Exception as e:
        raise HTTPException(404, f"لا توجد ترجمة متاحة لهذا الفيديو: {e}")
    rows = [(s.start, s.start + s.duration, s.text) for s in data]
    if fmt == "srt":
        body = "\n\n".join(
            f"{i + 1}\n{srt_ts(a)} --> {srt_ts(b)}\n{t}" for i, (a, b, t) in enumerate(rows)
        )
    elif fmt == "md":
        body = f"# Transcript ({vid})\n\n" + "\n".join(f"- `{srt_ts(a)}` {t}" for a, b, t in rows)
    else:
        body = "\n".join(t for a, b, t in rows)
    ext = fmt if fmt in ("txt", "srt", "md") else "txt"
    return PlainTextResponse(
        body,
        headers={
            "Content-Disposition": f"attachment; filename=transcript_{vid}.{ext}",
            "Access-Control-Expose-Headers": "Content-Disposition",
        },
    )


# Optional Hugging Face Spaces Gradio wrapper (skipped automatically on Render / Docker)
if __name__ == "__main__":
    if os.environ.get("SPACE_ID"):
        import time
        import gradio as gr

        with gr.Blocks(title="Simah Downloader") as demo:
            gr.Markdown("# Simah Downloader API")
            gr.Markdown("API is running on `/api/analyze`, `/api/download`, `/api/transcript`.")

        demo.launch(server_name="0.0.0.0", server_port=int(os.environ.get("PORT", "7860")), prevent_thread_lock=True, ssr_mode=False)
        demo.app.include_router(app.router)
        routes = demo.app.router.routes
        api = [r for r in routes if getattr(r, "path", "").startswith("/api/")]
        for r in api:
            routes.remove(r)
        demo.app.router.routes = api + routes
        while True:
            time.sleep(3600)
    else:
        import uvicorn

        uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", "10000")))
