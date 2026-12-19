
import uuid
import time
import logging

from django.conf import settings

from django.db import connection


logger = logging.getLogger(
    "cutmatch.requests"
)


class QueryMonitor:

    def __init__(self):

        self.count = 0

        self.duration = 0.0

    def __call__(

        self,

        execute,

        sql,

        params,

        many,

        context,

    ):

        started_at = time.perf_counter()

        try:

            return execute(

                sql,

                params,

                many,

                context,

            )

        finally:

            self.count += 1

            self.duration += (

                time.perf_counter() - started_at

            ) * 1000


class SecurityHeadersMiddleware:

    def __init__(self, get_response):

        self.get_response = get_response

    def __call__(self, request):

        request_id = uuid.uuid4().hex

        request.request_id = request_id

        started_at = time.perf_counter()

        monitor = None

        if settings.DEBUG:

            monitor = QueryMonitor()

            with connection.execute_wrapper(monitor):

                response = self.get_response(request)

        else:

            response = self.get_response(request)

        duration = round(

            (
                time.perf_counter() - started_at
            ) * 1000,

            2,

        )

        response["X-Request-ID"] = request_id

        response["X-Content-Type-Options"] = (
            "nosniff"
        )

        response["X-Frame-Options"] = "DENY"

        response["Referrer-Policy"] = (
            "strict-origin-when-cross-origin"
        )

        response["Permissions-Policy"] = (

            "camera=(), "

            "microphone=(), "

            "geolocation=()"

        )

        is_api = request.path.startswith("/api/")

        if is_api:

            response["Cache-Control"] = (
                "no-store"
            )

        if monitor is not None and is_api:

            database_duration = round(
                monitor.duration,
                2
            )

            response["X-Response-Time"] = (
                f"{duration}ms"
            )

            response["X-SQL-Queries"] = (
                str(monitor.count)
            )

            response["X-SQL-Time"] = (
                f"{database_duration}ms"
            )

            response["Server-Timing"] = (

                f"app;dur={duration}, "

                f"db;dur={database_duration}"

            )

            logger.info(

                "request_id=%s method=%s "
                "status=%s duration_ms=%s "
                "sql_queries=%s sql_ms=%s",

                request_id,

                request.method,

                response.status_code,

                duration,

                monitor.count,

                database_duration,

            )

            if monitor.count > 30:

                logger.warning(

                    "High SQL query count. "
                    "request_id=%s queries=%s",

                    request_id,

                    monitor.count,

                )

        if response.status_code >= 500:

            logger.error(

                "request_id=%s method=%s "
                "status=%s duration_ms=%s",

                request_id,

                request.method,

                response.status_code,

                duration,

            )

        elif duration >= 1000:

            logger.warning(

                "Slow request. "
                "request_id=%s method=%s "
                "status=%s duration_ms=%s",

                request_id,

                request.method,

                response.status_code,

                duration,

            )

        return response
