"""Configuração isolada. O usuário do processo precisa de uma pasta própria para SQLite."""

import os
from pathlib import Path
import re
import secrets

from django.core.exceptions import ImproperlyConfigured


def required(name):
    value = os.environ.get(name, "").strip()
    if not value:
        raise ImproperlyConfigured(f"Defina a variável {name}.")
    return value


TRILHA_TOKEN = required("TRILHA_TOKEN")
if not re.fullmatch(r"[A-Za-z0-9_-]{43,128}", TRILHA_TOKEN):
    raise ImproperlyConfigured("Gere TRILHA_TOKEN com secrets.token_urlsafe(32).")
db_file = Path(required("TRILHA_DB"))
if not db_file.is_absolute() or not db_file.parent.is_dir():
    raise ImproperlyConfigured("TRILHA_DB requer caminho absoluto e pasta existente.")
ALLOWED_HOSTS = [host.strip().lower() for host in required("TRILHA_HOST").split(",")]
if any(not re.fullmatch(r"[a-z0-9][a-z0-9.-]*", host) for host in ALLOWED_HOSTS):
    raise ImproperlyConfigured("Use nomes DNS ou IPv4 sem porta em TRILHA_HOST.")

# Sem sessões, cookies de login ou URLs assinadas compartilhadas entre processos.
SECRET_KEY = secrets.token_urlsafe(64)
DEBUG = False
ROOT_URLCONF = "trilha.urls"
WSGI_APPLICATION = "trilha.wsgi.application"
INSTALLED_APPS = ["trilha"]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
APPEND_SLASH = False
CSRF_COOKIE_SECURE = True
SESSION_COOKIE_SECURE = True
SECURE_REFERRER_POLICY = "no-referrer"
DATA_UPLOAD_MAX_MEMORY_SIZE = 2048
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": db_file,
        "OPTIONS": {"timeout": 5, "transaction_mode": "IMMEDIATE"},
    }
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
LANGUAGE_CODE = "pt-br"
TIME_ZONE = "America/Sao_Paulo"
USE_TZ = True
USE_I18N = False
