
from datetime import datetime, timedelta

from zoneinfo import ZoneInfo

from django.utils import timezone


BISHKEK_TZ = ZoneInfo("Asia/Bishkek")

SLOT_MINUTES = 15


def local_datetime(day, value):

    return datetime.combine(
        day,
        value,
        tzinfo=BISHKEK_TZ
    )


def intervals_overlap(
    first_start,
    first_end,
    second_start,
    second_end
):

    return (
        first_start < second_end
        and first_end > second_start
    )


def ceil_to_slot(value):

    minute = value.minute

    remainder = minute % SLOT_MINUTES

    rounded = value.replace(
        second=0,
        microsecond=0
    )

    if remainder:

        rounded += timedelta(
            minutes=SLOT_MINUTES - remainder
        )

    elif value.second or value.microsecond:

        rounded += timedelta(
            minutes=SLOT_MINUTES
        )

    return rounded


def calculate_available_slots(
    day,
    schedules,
    time_offs,
    bookings,
    duration,
    requested_time=None
):

    now = timezone.now().astimezone(
        BISHKEK_TZ
    )

    service_duration = timedelta(
        minutes=duration
    )

    busy_intervals = [

        (booking.start, booking.end)

        for booking in bookings

    ]

    busy_intervals.extend(

        (time_off.start, time_off.end)

        for time_off in time_offs

    )

    available = set()

    for schedule in schedules:

        if not schedule.is_working:
            continue

        if schedule.weekday != day.weekday():
            continue

        work_start = local_datetime(
            day,
            schedule.start_time
        )

        work_end = local_datetime(
            day,
            schedule.end_time
        )

        if work_end <= work_start:
            continue

        earliest = max(
            work_start,
            now
        )

        if requested_time is not None:

            earliest = max(

                earliest,

                local_datetime(
                    day,
                    requested_time
                )

            )

        current = ceil_to_slot(
            earliest
        )

        while current + service_duration <= work_end:

            current_end = (
                current + service_duration
            )

            has_conflict = any(

                intervals_overlap(

                    current,

                    current_end,

                    busy_start,

                    busy_end

                )

                for busy_start, busy_end
                in busy_intervals

            )

            if not has_conflict:

                available.add(current)

            current += timedelta(
                minutes=SLOT_MINUTES
            )

    return sorted(available)
