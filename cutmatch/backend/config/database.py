
import os

from pathlib import Path

from django.core.exceptions import ImproperlyConfigured


def get_database_config(base_dir, debug=True):

    base_dir = Path(base_dir)

    engine = os.getenv(
        "DB_ENGINE",
        "sqlite"
    ).strip().lower()

    # ==============================
    # SQLite
    # ==============================

    if engine == "sqlite":

        if not debug:

            raise ImproperlyConfigured(
                "SQLite is disabled in production."
            )

        return {

            "default": {

                "ENGINE": "django.db.backends.sqlite3",

                "NAME": base_dir / "db.sqlite3",

                "OPTIONS": {

                    "timeout": 20,

                },

            }

        }

    # ==============================
    # PostgreSQL
    # ==============================

    if engine in ("postgresql", "postgres"):

        database_name = os.getenv(
            "DB_NAME", ""
        )

        database_user = os.getenv(
            "DB_USER", ""
        )

        database_password = os.getenv(
            "DB_PASSWORD", ""
        )

        database_host = os.getenv(
            "DB_HOST", "127.0.0.1"
        )

        database_port = os.getenv(
            "DB_PORT", "5432"
        )

        ssl_mode = os.getenv(
            "DB_SSLMODE", "prefer"
        )

        if not all([
            database_name,
            database_user,
            database_password,
        ]):

            raise ImproperlyConfigured(

                "PostgreSQL requires DB_NAME, "
                "DB_USER and DB_PASSWORD."

            )

        try:

            connection_age = int(

                os.getenv(
                    "DB_CONN_MAX_AGE",
                    "60"
                )

            )

        except ValueError:

            raise ImproperlyConfigured(

                "Invalid DB_CONN_MAX_AGE."

            )

        return {

            "default": {

                "ENGINE": (
                    "django.db.backends.postgresql"
                ),

                "NAME": database_name,

                "USER": database_user,

                "PASSWORD": database_password,

                "HOST": database_host,

                "PORT": database_port,

                "CONN_MAX_AGE": connection_age,

                "CONN_HEALTH_CHECKS": True,

                "ATOMIC_REQUESTS": False,

                "OPTIONS": {

                    "connect_timeout": 10,

                    "sslmode": ssl_mode,

                    "application_name": "cutmatch",

                },

            }

        }

    raise ImproperlyConfigured(

        f"Unsupported database engine: {engine}"

    )
