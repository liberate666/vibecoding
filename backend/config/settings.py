import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def load_env_file(path):
    """读取本地 .env，已存在的环境变量优先。"""
    if not path.exists():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


load_env_file(BASE_DIR / ".env")

SECRET_KEY = "django-insecure-paper-letter-dev-key-change-me"
DEBUG = True
ALLOWED_HOSTS = ["127.0.0.1", "localhost"]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "api",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / "db.sqlite3",
    }
}

AUTH_PASSWORD_VALIDATORS = []

LANGUAGE_CODE = "zh-hans"
TIME_ZONE = "Asia/Shanghai"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# 前端开发时通过 Vite 代理访问同源 /api，无需额外跨域配置
SESSION_COOKIE_SAMESITE = "Lax"

# DeepSeek 大模型（OpenAI 兼容接口），Key 放在 backend/.env，不要提交
LLM_API_KEY = os.environ.get("LLM_API_KEY", "").strip()
LLM_BASE_URL = os.environ.get("LLM_BASE_URL", "https://api.deepseek.com").strip().rstrip("/")
LLM_MODEL = os.environ.get("LLM_MODEL", "deepseek-chat").strip()
LLM_TIMEOUT = int(os.environ.get("LLM_TIMEOUT", "25"))

# 语音合成：默认 edge-tts 神经音色「晓晓」，失败时用百度女声兜底
TTS_ENABLED = os.environ.get("TTS_ENABLED", "1").lower() not in ("0", "false", "off")
TTS_PROVIDER = os.environ.get("TTS_PROVIDER", "auto").strip().lower()
TTS_VOICE = os.environ.get("TTS_VOICE", "zh-CN-XiaoxiaoNeural").strip()
TTS_RATE = os.environ.get("TTS_RATE", "-5%").strip()
TTS_PITCH = os.environ.get("TTS_PITCH", "+0Hz").strip()
TTS_BAIDU_SPEED = int(os.environ.get("TTS_BAIDU_SPEED", "5"))
