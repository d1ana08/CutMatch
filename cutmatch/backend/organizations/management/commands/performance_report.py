
import time

from django.apps import apps

from django.db import connection

from django.core.management.base import BaseCommand


PROJECT_APPS = [

    "users",

    "organizations",

    "catalog",

    "schedules",

    "bookings",

    "reviews",

    "invitations",

    "notifications",

    "mediafiles",

    "favorites",

]


class Command(BaseCommand):

    help = (
        "Read-only CutMatch database "
        "performance report"
    )

    def handle(self, *args, **options):

        started_at = time.perf_counter()

        self.stdout.write("")

        self.stdout.write(
            "=" * 70
        )

        self.stdout.write(
            self.style.SUCCESS(
                "CUTMATCH PERFORMANCE REPORT"
            )
        )

        self.stdout.write(
            "=" * 70
        )

        self.stdout.write(

            f"Database engine: {connection.vendor}"

        )

        total_rows = 0

        total_models = 0

        existing_tables = set(

            connection.introspection.table_names()

        )

        for app_label in PROJECT_APPS:

            try:

                app = apps.get_app_config(
                    app_label
                )

            except LookupError:

                continue

            self.stdout.write("")

            self.stdout.write(

                self.style.WARNING(
                    f"[{app_label.upper()}]"
                )

            )

            for model in app.get_models():

                table_name = model._meta.db_table

                if table_name not in existing_tables:

                    self.stdout.write(

                        f"{model.__name__}: "
                        f"table missing"

                    )

                    continue

                model_started = time.perf_counter()

                count = model._base_manager.count()

                elapsed = round(

                    (
                        time.perf_counter()
                        - model_started
                    ) * 1000,

                    2,

                )

                total_rows += count

                total_models += 1

                with connection.cursor() as cursor:

                    constraints = (

                        connection.introspection
                        .get_constraints(
                            cursor,
                            table_name
                        )

                    )

                indexes = [

                    (name, details)

                    for name, details
                    in constraints.items()

                    if details.get("index")

                ]

                self.stdout.write(

                    f"{model.__name__:<25} "

                    f"Rows: {count:<8} "

                    f"Indexes: {len(indexes):<4} "

                    f"Count: {elapsed} ms"

                )

                for name, details in indexes:

                    columns = ", ".join(

                        str(column)

                        for column in details.get(
                            "columns",
                            []
                        )

                    )

                    self.stdout.write(

                        f"    - {name}: "
                        f"{columns}"

                    )

        duration = round(

            (
                time.perf_counter() - started_at
            ) * 1000,

            2,

        )

        self.stdout.write("")

        self.stdout.write("=" * 70)

        self.stdout.write(
            f"Total models: {total_models}"
        )

        self.stdout.write(
            f"Total rows: {total_rows}"
        )

        self.stdout.write(
            f"Report duration: {duration} ms"
        )

        self.stdout.write(

            self.style.SUCCESS(
                "Report completed."
            )

        )

        self.stdout.write("=" * 70)

        self.stdout.write("")
