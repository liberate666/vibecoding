"""神经语音合成。

优先使用 edge-tts 的「晓晓」神经音色，温柔、接近真人；
当微软服务不可达或被限流时，自动切换到百度翻译的女声作为兜底，
避免退回到机械的系统音色。合成结果做进程内缓存。
"""
import asyncio
import hashlib
import importlib.util
import logging
import threading
import time
import urllib.parse
import urllib.request
from collections import OrderedDict

from django.conf import settings

logger = logging.getLogger(__name__)

_cache = OrderedDict()
_lock = threading.Lock()
MAX_CACHE = 40

# edge-tts 失败后短暂停用，避免每条回复都等超时
_edge_retry_after = 0.0
EDGE_COOLDOWN = 600


def _edge_installed():
    return importlib.util.find_spec("edge_tts") is not None


def is_available():
    if not settings.TTS_ENABLED:
        return False
    if settings.TTS_PROVIDER == "baidu":
        return True
    return _edge_installed() or settings.TTS_PROVIDER == "auto"


def _cache_key(text):
    raw = f"{settings.TTS_VOICE}|{settings.TTS_RATE}|{settings.TTS_PITCH}|{text}"
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()


async def _edge_stream(text):
    import edge_tts

    communicate = edge_tts.Communicate(
        text,
        settings.TTS_VOICE,
        rate=settings.TTS_RATE,
        pitch=settings.TTS_PITCH,
        connect_timeout=6,
        receive_timeout=20,
    )
    chunks = []
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            chunks.append(chunk["data"])
    return b"".join(chunks)


async def _edge_with_timeout(text):
    return await asyncio.wait_for(_edge_stream(text), timeout=22)


def _edge_synthesize(text):
    audio = asyncio.run(_edge_with_timeout(text))
    return audio or None


def _download_audio(url, referer):
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"
            ),
            "Referer": referer,
            "Accept": "*/*",
        },
    )
    with urllib.request.urlopen(request, timeout=10) as response:
        data = response.read()
        content_type = response.headers.get("Content-Type", "")
    if "audio" not in content_type or len(data) < 2000:
        logger.warning(
            "备用语音返回异常: type=%s, bytes=%s", content_type, len(data)
        )
        return None
    return data


def _baidu_synthesize(text):
    quoted = urllib.parse.quote(text)
    sources = [
        (
            f"https://fanyi.baidu.com/gettts?lan=zh&text={quoted}"
            f"&spd={settings.TTS_BAIDU_SPEED}&source=web",
            "https://fanyi.baidu.com/",
        ),
        (
            "https://tts.baidu.com/text2audio?tex="
            f"{quoted}&cuid=baike&lan=ZH&ctp=1&pdt=301&vol=9&rate=32&per=0",
            "https://baike.baidu.com/",
        ),
    ]
    for url, referer in sources:
        try:
            audio = _download_audio(url, referer)
        except Exception as exc:
            logger.warning("备用语音请求失败: %s", exc)
            audio = None
        if audio:
            return audio
    return None


def synthesize(text):
    if not is_available() or not text:
        return None

    key = _cache_key(text)
    with _lock:
        if key in _cache:
            _cache.move_to_end(key)
            return _cache[key]

    global _edge_retry_after
    audio = None
    use_edge = (
        settings.TTS_PROVIDER in ("auto", "edge")
        and _edge_installed()
        and time.time() >= _edge_retry_after
    )

    if use_edge:
        try:
            audio = _edge_synthesize(text)
        except Exception as exc:
            logger.warning("edge-tts 失败，切换备用音色: %s", exc)
            audio = None
        if audio:
            _edge_retry_after = 0.0
        else:
            _edge_retry_after = time.time() + EDGE_COOLDOWN

    if not audio and settings.TTS_PROVIDER in ("auto", "baidu"):
        try:
            audio = _baidu_synthesize(text)
        except Exception as exc:
            logger.warning("备用语音合成失败: %s", exc)
            audio = None

    if not audio:
        return None

    with _lock:
        _cache[key] = audio
        _cache.move_to_end(key)
        while len(_cache) > MAX_CACHE:
            _cache.popitem(last=False)
    return audio
