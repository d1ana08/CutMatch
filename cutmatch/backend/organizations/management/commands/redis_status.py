
import time
import uuid

from django.core.cache import caches
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):

    help = "Check CutMatch cache connections"

    def handle(self, *args, **options):

        self.stdout.write("=" * 55)
        self.stdout.write("CUTMATCH CACHE STATUS")
        self.stdout.write("=" * 55)

        failed = False

        for alias in ["default", "catalog"]:

            key = f"healthcheck:{uuid.uuid4().hex}"
            value = uuid.uuid4().hex

            started_at = time.perf_counter()

            try:

                cache = caches[alias]

                cache.set(key, value, timeout=30)

                result = cache.get(key)

                cache.delete(key)

                duration = round(
                    (time.perf_counter() - started_at) * 1000,
                    2,
                )

                if result != value:
                    raise RuntimeError("Cache value mismatch")

                self.stdout.write("")
                self.stdout.write(f"Cache: {alias}")

                self.stdout.write(
                    f"Backend: {cache.__class__.__name__}"
                )

                self.stdout.write(
                    f"Response time: {duration} ms"
                )

                self.stdout.write(
                    self.style.SUCCESS("Status: CONNECTED")
                )

            except Exception as exc:

                failed = True

                self.stdout.write(
                    self.style.ERROR(
                        f"{alias}: UNAVAILABLE ({type(exc).__name__})"
                    )
                )

        self.stdout.write("=" * 55)

        if failed:
            raise CommandError("Cache connection failed")

        self.stdout.write(
            self.style.SUCCESS("All caches operational.")
        )
