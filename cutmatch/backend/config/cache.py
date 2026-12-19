
import os

from django.core.exceptions import ImproperlyConfigured


def get_cache_config(debug=True):

    engine = os.getenv(
        "CACHE_ENGINE",
        "locmem"
    ).strip().lower()

    prefix = os.getenv(
        "CACHE_KEY_PREFIX",
        "cutmatch"
    )

    default_timeout = int(
        os.getenv("CACHE_DEFAULT_TIMEOUT", "300")
    )

    catalog_timeout = int(
        os.getenv("CACHE_CATALOG_TIMEOUT", "60")
    )

    if engine == "locmem":

        if not debug:
            raise ImproperlyConfigured(
                "Redis is required in production."
            )

        return {
            "default": {
                "BACKEND": (
                    "django.core.cache.backends."
                    "locmem.LocMemCache"
                ),
                "LOCATION": "cutmatch-default",
                "KEY_PREFIX": prefix,
                "TIMEOUT": default_timeout,
                "OPTIONS": {
                    "MAX_ENTRIES": 5000,
                },
            },

            "catalog": {
                "BACKEND": (
                    "django.core.cache.backends."
                    "locmem.LocMemCache"
                ),
                "LOCATION": "cutmatch-catalog",
                "KEY_PREFIX": prefix,
                "TIMEOUT": catalog_timeout,
                "OPTIONS": {
                    "MAX_ENTRIES": 2000,
                },
            },
        }

    if engine == "redis":

        return {
            "default": {
                "BACKEND": (
                    "django.core.cache.backends."
                    "redis.RedisCache"
                ),
                "LOCATION": os.getenv(
                    "REDIS_URL",
                    "redis://127.0.0.1:6380/0"
                ),
                "KEY_PREFIX": prefix,
                "TIMEOUT": default_timeout,
                "OPTIONS": {
                    "socket_connect_timeout": 3,
                    "socket_timeout": 3,
                },
            },

            "catalog": {
                "BACKEND": (
                    "django.core.cache.backends."
                    "redis.RedisCache"
                ),
                "LOCATION": os.getenv(
                    "REDIS_CATALOG_URL",
                    "redis://127.0.0.1:6380/1"
                ),
                "KEY_PREFIX": prefix,
                "TIMEOUT": catalog_timeout,
                "OPTIONS": {
                    "socket_connect_timeout": 3,
                    "socket_timeout": 3,
                },
            },
        }

    raise ImproperlyConfigured(
        f"Unsupported cache engine: {engine}"
    )
