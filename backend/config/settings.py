"""
Django settings for the AI Human Hub backend.

All environment-specific values (secrets, database, hosts) come from
environment variables. Locally they are loaded from backend/.env.
"""

import os
from pathlib import Path

import dj_database_url
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
DEBUG = os.environ.get("DJANGO_DEBUG", "False") == "True"
ALLOWED_HOSTS = os.environ.get("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")

# Render sets this automatically to the service's public hostname.
RENDER_EXTERNAL_HOSTNAME = os.environ.get("RENDER_EXTERNAL_HOSTNAME")
if RENDER_EXTERNAL_HOSTNAME:
    ALLOWED_HOSTS.append(RENDER_EXTERNAL_HOSTNAME)

# Application definition

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "accounts",
    "core",
    "projects",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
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

# Database: PostgreSQL everywhere (Neon locally and in production, a service
# container in CI). The app refuses to start without DATABASE_URL.

DATABASES = {
    "default": dj_database_url.parse(
        os.environ["DATABASE_URL"],
        conn_max_age=600,
        conn_health_checks=True,
    )
}

# Password validation

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# Internationalization

LANGUAGE_CODE = "en-gb"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

# Static files (the Django Admin's CSS and JavaScript), served by WhiteNoise.
# `collectstatic` copies them into STATIC_ROOT during the build.

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

AUTH_USER_MODEL = "accounts.User"

# Django REST Framework: every endpoint requires authentication unless it
# explicitly opts out (see core.views.health).

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["accounts.authentication.ClerkAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    # Per-user limits for endpoints that spend our free AI quota.
    "DEFAULT_THROTTLE_RATES": {"transcription": "30/hour", "stories": "10/hour", "questions": "10/hour", "demo": "10/hour"},
}

# CORS: only the listed frontend origins may call the API from a browser.
# Never use CORS_ALLOW_ALL_ORIGINS.

CORS_ALLOWED_ORIGINS = os.environ.get(
    "CORS_ALLOWED_ORIGINS", "http://localhost:3000"
).split(",")

# Where clients use the app; invitation links open its /sign-up page (A1).
# Defaults to the first allowed origin that isn't localhost.
FRONTEND_URL = os.environ.get("FRONTEND_URL", "").strip().rstrip("/") or next(
    (o.strip().rstrip("/") for o in CORS_ALLOWED_ORIGINS if "localhost" not in o),
    CORS_ALLOWED_ORIGINS[0].strip().rstrip("/"),
)

# Clerk: the secret key verifies session tokens. Tokens are only accepted when
# they were issued to one of our own frontend origins (authorized parties).

CLERK_SECRET_KEY = os.environ["CLERK_SECRET_KEY"]
CLERK_AUTHORIZED_PARTIES = CORS_ALLOWED_ORIGINS

# Voice recordings (P1): uploads are held in memory only and never written to
# a temporary file on disk. Larger uploads are refused.

MAX_RECORDING_BYTES = 10 * 1024 * 1024
FILE_UPLOAD_HANDLERS = ["django.core.files.uploadhandler.MemoryFileUploadHandler"]
FILE_UPLOAD_MAX_MEMORY_SIZE = MAX_RECORDING_BYTES

# Speech-to-text providers (AI1, AI6). Optional, so tests and CI don't need
# them; each provider is used only when its keys are set. .strip() removes
# spaces or line breaks accidentally pasted into a hosting dashboard.

CLOUDFLARE_ACCOUNT_ID = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "").strip()
CLOUDFLARE_AI_TOKEN = os.environ.get("CLOUDFLARE_AI_TOKEN", "").strip()
GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "").strip()

# GitHub App that delivers approved stories to clients' private repos (A6, G1).
# Optional, so tests and CI don't need it. The private key is the App's PEM
# file, or the same file base64-encoded (easier to paste into a dashboard).

GITHUB_APP_ID = os.environ.get("GITHUB_APP_ID", "").strip()
GITHUB_APP_PRIVATE_KEY = os.environ.get("GITHUB_APP_PRIVATE_KEY", "").strip()
GITHUB_APP_SLUG = os.environ.get("GITHUB_APP_SLUG", "").strip()
# Signs the App's webhook deliveries (G4). Set the same value in the App's settings.
GITHUB_WEBHOOK_SECRET = os.environ.get("GITHUB_WEBHOOK_SECRET", "").strip()

# The language clients speak. Without it, speech-to-text guesses per recording
# and can mistake a short or quiet clip for another language (seen live:
# a few English words came back in Russian). An ISO 639-1 code, or "" to guess.
TRANSCRIPTION_LANGUAGE = os.environ.get("TRANSCRIPTION_LANGUAGE", "en").strip()

# P5: the team dashboard warns when the newest backup is older than this.
BACKUP_MAX_AGE_DAYS = 8

# N3: the scheduled job that finishes requests saved while the AI was busy
# sends this as a Bearer token. Unset means the endpoint is off.
AI_QUEUE_TOKEN = os.environ.get("AI_QUEUE_TOKEN", "").strip()

# Free daily AI limits shown on the dashboard (A7, N1). Groq reports its own
# limits in response headers, so only Workers AI's is set here.

WORKERS_AI_DAILY_NEURONS = int(os.environ.get("WORKERS_AI_DAILY_NEURONS", "10000"))
# Warn on the dashboard once this share of a daily limit is used.
AI_USAGE_WARNING_SHARE = 0.8

# How long a project is kept after it is sent to GitHub, or after it was last
# changed if it never got that far (P3). Deleted daily by
# `python manage.py delete_expired_projects`.

DATA_RETENTION_DAYS = int(os.environ.get("DATA_RETENTION_DAYS", "365"))

# Logging: send warnings and errors (including unhandled exceptions with their
# tracebacks) to the console, where Render's log viewer shows them. Without
# this, Django only emails errors to ADMINS when DEBUG is off.

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "WARNING"},
}

# HTTPS hardening, switched on in production with DJANGO_HTTPS_ONLY=True.
# Off locally and in tests, which use plain http://.

if os.environ.get("DJANGO_HTTPS_ONLY", "False") == "True":
    # Render terminates HTTPS and forwards requests with this header.
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = True
    # Render's health checks call the service directly over http.
    SECURE_REDIRECT_EXEMPT = [r"^api/health/$"]
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    # Tell browsers to use HTTPS only. Start at one hour; raise once stable.
    SECURE_HSTS_SECONDS = 3600
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True

# We deliberately don't request HSTS preloading: it is near-permanent and can't
# apply to a shared onrender.com subdomain.
SILENCED_SYSTEM_CHECKS = ["security.W021"]