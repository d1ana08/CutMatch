
import os

from pathlib import Path

from urllib.parse import urlparse

from dotenv import load_dotenv

from django.core.exceptions import ImproperlyConfigured


def env_bool(name, default=False):

    value = os.getenv(name)

    if value is None:
        return default

    value = value.strip().lower()

    if value in ("true", "1", "yes", "on"):
        return True

    if value in ("false", "0", "no", "off"):
        return False

    raise ImproperlyConfigured(
        f"Invalid boolean setting: {name}"
    )


def env_list(name, default=None):

    value = os.getenv(name)

    if value is None:
        return list(default or [])

    return [
        item.strip()
        for item in value.split(",")
        if item.strip()
    ]


def apply_security(settings):

    base_dir = Path(settings["BASE_DIR"])

    load_dotenv(
        base_dir / ".env",
        override=False
    )

    debug = env_bool(
        "DJANGO_DEBUG",
        True
    )

    secret_key = os.getenv(
        "DJANGO_SECRET_KEY",
        ""
    ).strip()

    if not secret_key:

        if not debug:

            raise ImproperlyConfigured(
                "DJANGO_SECRET_KEY is required."
            )

        secret_key = settings.get(
            "SECRET_KEY",
            ""
        )

    if not secret_key:

        raise ImproperlyConfigured(
            "SECRET_KEY is missing."
        )

    if not debug and (
        len(secret_key) < 50
        or secret_key.startswith("django-insecure-")
        or secret_key == "replace-with-your-secret-key"
    ):

        raise ImproperlyConfigured(
            "Production SECRET_KEY is insecure."
        )

    allowed_hosts = env_list(

        "DJANGO_ALLOWED_HOSTS",

        ["127.0.0.1", "localhost"]
        if debug else []

    )

    cors_origins = env_list(

        "DJANGO_CORS_ALLOWED_ORIGINS",

        ["http://127.0.0.1:3000"]
        if debug else []

    )

    csrf_origins = env_list(

        "DJANGO_CSRF_TRUSTED_ORIGINS",

        cors_origins

    )

    frontend_url = os.getenv(

        "FRONTEND_URL",

        "http://127.0.0.1:3000"

    ).rstrip("/")

    if not debug:

        if not allowed_hosts or "*" in allowed_hosts:

            raise ImproperlyConfigured(
                "Configure production ALLOWED_HOSTS."
            )

        for origin in [
            *cors_origins,
            *csrf_origins,
            frontend_url,
        ]:

            if (
                urlparse(origin).scheme != "https"
                or "*" in origin
            ):

                raise ImproperlyConfigured(
                    "Production origins must use HTTPS."
                )

    settings.update({

        # Environment

        "DEBUG": debug,

        "SECRET_KEY": secret_key,

        "ALLOWED_HOSTS": allowed_hosts,

        "FRONTEND_URL": frontend_url,


        # CORS

        "CORS_ALLOW_ALL_ORIGINS": False,

        "CORS_ALLOWED_ORIGINS": cors_origins,

        "CORS_ALLOW_CREDENTIALS": True,


        # CSRF

        "CSRF_TRUSTED_ORIGINS": csrf_origins,

        "CSRF_COOKIE_SECURE": not debug,

        "CSRF_COOKIE_SAMESITE": "Lax",

        "CSRF_COOKIE_HTTPONLY": False,


        # Sessions

        "SESSION_COOKIE_HTTPONLY": True,

        "SESSION_COOKIE_SECURE": not debug,

        "SESSION_COOKIE_SAMESITE": "Lax",

        "SESSION_COOKIE_AGE": 1209600,

        "SESSION_SAVE_EVERY_REQUEST": False,


        # HTTP Security

        "SECURE_CONTENT_TYPE_NOSNIFF": True,

        "X_FRAME_OPTIONS": "DENY",

        "SECURE_REFERRER_POLICY":
            "strict-origin-when-cross-origin",

        "SECURE_SSL_REDIRECT": not debug,

        "SECURE_HSTS_SECONDS": (
            int(
                os.getenv(
                    "DJANGO_HSTS_SECONDS",
                    "0"
                )
            )
            if not debug else 0
        ),

        "SECURE_HSTS_INCLUDE_SUBDOMAINS": False,

        "SECURE_HSTS_PRELOAD": False,


        # Request limits

        "DATA_UPLOAD_MAX_MEMORY_SIZE":
            10 * 1024 * 1024,

        "FILE_UPLOAD_MAX_MEMORY_SIZE":
            2 * 1024 * 1024,

        "DATA_UPLOAD_MAX_NUMBER_FIELDS":
            1000,

        "DATA_UPLOAD_MAX_NUMBER_FILES":
            10,


        # Password recovery

        "PASSWORD_RESET_TIMEOUT":
            1800,

    })

    # Trust reverse proxy only when configured.

    if env_bool("DJANGO_TRUST_PROXY", False):

        settings["SECURE_PROXY_SSL_HEADER"] = (

            "HTTP_X_FORWARDED_PROTO",

            "https",

        )

    else:

        settings["SECURE_PROXY_SSL_HEADER"] = None


    # Preserve existing DRF settings.

    rest_framework = dict(
        settings.get("REST_FRAMEWORK", {})
    )

    throttle_classes = list(

        rest_framework.get(

            "DEFAULT_THROTTLE_CLASSES",

            []

        )

    )

    for throttle in [

        "rest_framework.throttling.AnonRateThrottle",

        "rest_framework.throttling.UserRateThrottle",

    ]:

        if throttle not in throttle_classes:

            throttle_classes.append(throttle)

    rest_framework["DEFAULT_THROTTLE_CLASSES"] = (
        throttle_classes
    )

    throttle_rates = dict(

        rest_framework.get(

            "DEFAULT_THROTTLE_RATES",

            {}

        )

    )

    throttle_rates.setdefault(
        "anon", "120/minute"
    )

    throttle_rates.setdefault(
        "user", "300/minute"
    )

    throttle_rates.setdefault(
        "auth", "10/minute"
    )

    throttle_rates.setdefault(
        "report_export", "30/hour"
    )

    rest_framework["DEFAULT_THROTTLE_RATES"] = (
        throttle_rates
    )

    rest_framework["EXCEPTION_HANDLER"] = (
        "config.exceptions.custom_exception_handler"
    )

    settings["REST_FRAMEWORK"] = rest_framework


    # Custom security middleware.

    middleware = list(
        settings.get("MIDDLEWARE", [])
    )

    security_middleware = (
        "config.middleware.SecurityHeadersMiddleware"
    )

    if security_middleware not in middleware:

        middleware.insert(
            0,
            security_middleware
        )

    settings["MIDDLEWARE"] = middleware


    # Logging configuration.

    logs_dir = base_dir / "logs"

    logs_dir.mkdir(
        parents=True,
        exist_ok=True
    )

    settings["LOGGING"] = {

        "version": 1,

        "disable_existing_loggers": False,

        "formatters": {

            "standard": {

                "format": (
                    "[{asctime}] "
                    "{levelname} "
                    "{name}: {message}"
                ),

                "style": "{",

            },

        },

        "handlers": {

            "console": {

                "class": "logging.StreamHandler",

                "formatter": "standard",

            },

            "error_file": {

                "class":
                    "logging.handlers.RotatingFileHandler",

                "filename":
                    str(logs_dir / "errors.log"),

                "maxBytes":
                    5 * 1024 * 1024,

                "backupCount": 3,

                "encoding": "utf-8",

                "formatter": "standard",

                "level": "ERROR",

            },

        },

        "loggers": {

            "cutmatch": {

                "handlers": [
                    "console",
                    "error_file",
                ],

                "level": os.getenv(
                    "DJANGO_LOG_LEVEL",
                    "INFO"
                ),

                "propagate": False,

            },

        },

    }
