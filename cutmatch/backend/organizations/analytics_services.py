
from datetime import datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.db.models import (
    Count,
    Sum,
    Q,
)

from django.db.models.functions import TruncDate

from bookings.models import Booking


BISHKEK_TZ = ZoneInfo("Asia/Bishkek")


def money(value):

    return str(
        Decimal(value or 0).quantize(
            Decimal("0.01")
        )
    )


def percentage(value, total):

    if not total:
        return 0

    return round(value / total * 100, 2)


def get_business_analytics(
    organization,
    date_from,
    date_to
):

    start = datetime.combine(
        date_from,
        time.min,
        tzinfo=BISHKEK_TZ
    )

    end = datetime.combine(
        date_to + timedelta(days=1),
        time.min,
        tzinfo=BISHKEK_TZ
    )

    bookings = Booking.objects.filter(

        barber__membership__organization=organization,

        start__gte=start,

        start__lt=end,

    )

    completed = bookings.filter(
        status="completed"
    )


    # ======================================
    # Общая статистика
    # ======================================

    totals = bookings.aggregate(

        total=Count("id"),

        confirmed=Count(
            "id",
            filter=Q(status="confirmed")
        ),

        in_progress=Count(
            "id",
            filter=Q(status="in_progress")
        ),

        completed=Count(
            "id",
            filter=Q(status="completed")
        ),

        cancelled=Count(
            "id",
            filter=Q(status="cancelled")
        ),

        no_show=Count(
            "id",
            filter=Q(status="no_show")
        ),

        turnover=Sum(
            "price",
            filter=Q(status="completed")
        ),

        unique_clients=Count(

            "client_id",

            distinct=True,

            filter=Q(status="completed")

        ),

    )

    turnover = totals["turnover"] or Decimal("0")

    completed_count = totals["completed"]

    total_count = totals["total"]

    average_check = (

        turnover / completed_count

        if completed_count

        else Decimal("0")

    )


    # ======================================
    # Повторные клиенты
    # ======================================

    repeat_clients = (

        completed.order_by()

        .values("client_id")

        .annotate(
            visits=Count("id")
        )

        .filter(
            visits__gte=2
        )

        .count()

    )


    # ======================================
    # Популярные услуги
    # ======================================

    popular_services = (

        completed.order_by()

        .values(
            "service_id",
            "service__name"
        )

        .annotate(

            bookings_count=Count("id"),

            turnover=Sum("price"),

        )

        .order_by(
            "-bookings_count",
            "service_id"
        )[:10]

    )

    services_data = [

        {

            "id": item["service_id"],

            "name": item["service__name"],

            "bookings_count": item["bookings_count"],

            "turnover": money(
                item["turnover"]
            ),

            "share": percentage(

                item["bookings_count"],

                completed_count,

            ),

        }

        for item in popular_services

    ]


    # ======================================
    # Статистика мастеров
    # ======================================

    barber_statistics = (

        bookings.order_by()

        .values(

            "barber_id",

            "barber__display_name",

        )

        .annotate(

            total=Count("id"),

            completed=Count(
                "id",
                filter=Q(status="completed")
            ),

            cancelled=Count(
                "id",
                filter=Q(status="cancelled")
            ),

            no_show=Count(
                "id",
                filter=Q(status="no_show")
            ),

            clients=Count(

                "client_id",

                distinct=True,

                filter=Q(status="completed")

            ),

            turnover=Sum(

                "price",

                filter=Q(status="completed")

            ),

            completed_minutes=Sum(

                "duration",

                filter=Q(status="completed")

            ),

        )

        .order_by(
            "-completed",
            "barber_id"
        )

    )

    barbers_data = []

    for item in barber_statistics:

        barber_turnover = (
            item["turnover"] or Decimal("0")
        )

        barber_completed = item["completed"]

        barber_average = (

            barber_turnover / barber_completed

            if barber_completed

            else Decimal("0")

        )

        barbers_data.append({

            "id": item["barber_id"],

            "name": item["barber__display_name"],

            "total": item["total"],

            "completed": barber_completed,

            "cancelled": item["cancelled"],

            "no_show": item["no_show"],

            "clients": item["clients"],

            "turnover": money(barber_turnover),

            "average_check": money(barber_average),

            "completed_minutes": (
                item["completed_minutes"] or 0
            ),

            "completion_rate": percentage(

                barber_completed,

                item["total"],

            ),

        })


    # ======================================
    # Динамика по дням
    # ======================================

    daily_rows = (

        bookings.annotate(

            day=TruncDate(

                "start",

                tzinfo=BISHKEK_TZ

            )

        )

        .order_by()

        .values("day")

        .annotate(

            bookings_count=Count("id"),

            completed=Count(

                "id",

                filter=Q(status="completed")

            ),

            cancelled=Count(

                "id",

                filter=Q(status="cancelled")

            ),

            turnover=Sum(

                "price",

                filter=Q(status="completed")

            ),

        )

        .order_by("day")

    )

    daily_map = {

        item["day"]: item

        for item in daily_rows

    }

    daily_data = []

    current_date = date_from

    while current_date <= date_to:

        item = daily_map.get(
            current_date,
            {}
        )

        daily_data.append({

            "date": current_date.isoformat(),

            "bookings_count": item.get(
                "bookings_count", 0
            ),

            "completed": item.get(
                "completed", 0
            ),

            "cancelled": item.get(
                "cancelled", 0
            ),

            "turnover": money(
                item.get("turnover")
            ),

        })

        current_date += timedelta(days=1)


    # ======================================
    # Итоговый ответ
    # ======================================

    return {

        "organization": {

            "id": organization.id,

            "name": organization.name,

        },

        "period": {

            "date_from": date_from.isoformat(),

            "date_to": date_to.isoformat(),

            "days": (
                date_to - date_from
            ).days + 1,

        },

        "summary": {

            "total_bookings": total_count,

            "confirmed": totals["confirmed"],

            "in_progress": totals["in_progress"],

            "completed": completed_count,

            "cancelled": totals["cancelled"],

            "no_show": totals["no_show"],

            "turnover": money(turnover),

            "average_check": money(average_check),

            "unique_clients": totals["unique_clients"],

            "repeat_clients": repeat_clients,

            "repeat_rate": percentage(

                repeat_clients,

                totals["unique_clients"],

            ),

            "cancellation_rate": percentage(

                totals["cancelled"],

                total_count,

            ),

            "completion_rate": percentage(

                completed_count,

                total_count,

            ),

        },

        "daily": daily_data,

        "popular_services": services_data,

        "barbers": barbers_data,

    }
