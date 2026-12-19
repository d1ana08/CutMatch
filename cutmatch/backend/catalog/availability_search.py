
from collections import defaultdict

from datetime import datetime, time, timedelta

from zoneinfo import ZoneInfo

from django.utils import timezone

from bookings.models import Booking

from schedules.models import Schedule, TimeOff


BISHKEK_TZ = ZoneInfo("Asia/Bishkek")

SLOT_MINUTES = 15

SLOT_STEP = timedelta(
    minutes=SLOT_MINUTES
)

ACTIVE_BOOKING_STATUSES = [
    "confirmed",
    "in_progress",
]


def local_datetime(date, value):

    return datetime.combine(

        date,

        value,

        tzinfo=BISHKEK_TZ,

    )


def overlaps(start, end, intervals):

    return any(

        start < interval_end
        and end > interval_start

        for interval_start, interval_end in intervals

    )


def round_to_slot(value):

    rounded = value.replace(
        second=0,
        microsecond=0
    )

    remainder = rounded.minute % SLOT_MINUTES

    if remainder:

        rounded += timedelta(

            minutes=SLOT_MINUTES - remainder

        )

    if rounded < value:

        rounded += SLOT_STEP

    return rounded


def merge_intervals(intervals):

    intervals = sorted(

        (start, end)

        for start, end in intervals

        if start < end

    )

    merged = []

    for start, end in intervals:

        if not merged:

            merged.append((start, end))

            continue

        last_start, last_end = merged[-1]

        if start <= last_end:

            merged[-1] = (

                last_start,

                max(last_end, end),

            )

        else:

            merged.append((start, end))

    return merged


def load_day_data(barber_ids, date):

    schedules = defaultdict(list)

    busy_intervals = defaultdict(list)

    barber_ids = list(set(barber_ids))

    if not barber_ids:

        return schedules, busy_intervals

    day_start = local_datetime(
        date,
        time.min
    )

    day_end = day_start + timedelta(days=1)


    schedule_queryset = Schedule.objects.filter(

        barber_id__in=barber_ids,

        weekday=date.weekday(),

        is_working=True,

    ).values_list(

        "barber_id",

        "start_time",

        "end_time",

    )

    for barber_id, start, end in schedule_queryset.iterator(
        chunk_size=1000
    ):

        schedules[barber_id].append((

            local_datetime(date, start),

            local_datetime(date, end),

        ))


    bookings = Booking.objects.filter(

        barber_id__in=barber_ids,

        status__in=ACTIVE_BOOKING_STATUSES,

        start__lt=day_end,

        end__gt=day_start,

    ).values_list(

        "barber_id",

        "start",

        "end",

    )

    for barber_id, start, end in bookings.iterator(
        chunk_size=1000
    ):

        busy_intervals[barber_id].append((

            start.astimezone(BISHKEK_TZ),

            end.astimezone(BISHKEK_TZ),

        ))


    time_offs = TimeOff.objects.filter(

        barber_id__in=barber_ids,

        start__lt=day_end,

        end__gt=day_start,

    ).values_list(

        "barber_id",

        "start",

        "end",

    )

    for barber_id, start, end in time_offs.iterator(
        chunk_size=1000
    ):

        busy_intervals[barber_id].append((

            start.astimezone(BISHKEK_TZ),

            end.astimezone(BISHKEK_TZ),

        ))


    for barber_id, intervals in schedules.items():

        schedules[barber_id] = merge_intervals(
            intervals
        )

    for barber_id, intervals in busy_intervals.items():

        busy_intervals[barber_id] = merge_intervals(
            intervals
        )

    return schedules, busy_intervals


def find_available_slots(

    working_intervals,

    busy_intervals,

    duration,

    date,

    preferred_time=None,

    limit=6,

):

    if duration <= 0 or limit <= 0:

        return []

    if not working_intervals:

        return []

    duration_delta = timedelta(
        minutes=duration
    )

    now = timezone.now().astimezone(
        BISHKEK_TZ
    )

    earliest = now

    if preferred_time is not None:

        earliest = max(

            earliest,

            local_datetime(
                date,
                preferred_time
            ),

        )

    working = merge_intervals(
        working_intervals
    )

    busy = merge_intervals(
        busy_intervals
    )

    available = []

    busy_index = 0

    for work_start, work_end in working:

        current = round_to_slot(

            max(
                work_start,
                earliest
            )

        )

        while current + duration_delta <= work_end:

            while (

                busy_index < len(busy)

                and busy[busy_index][1] <= current

            ):

                busy_index += 1

            proposed_end = (
                current + duration_delta
            )

            if busy_index < len(busy):

                busy_start, busy_end = busy[busy_index]

                if (

                    current < busy_end

                    and proposed_end > busy_start

                ):

                    current = round_to_slot(
                        busy_end
                    )

                    continue

            available.append(current)

            if len(available) >= limit:

                return available

            current += SLOT_STEP

    return available
