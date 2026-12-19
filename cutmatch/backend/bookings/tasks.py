from datetime import timedelta

from celery import shared_task

from django.db import transaction
from django.utils import timezone

from .models import Booking

from notifications.models import (
    Notification,
    BookingReminder,
)

from notifications.services import notify


OPEN_STATUSES = [
    Booking.Status.CONFIRMED,
    Booking.Status.IN_PROGRESS,
]


@transaction.atomic
def notify_overdue_booking(booking_id):

    now = timezone.now()

    booking = (
        Booking.objects
        .select_for_update()
        .filter(
            id=booking_id,
            status__in=OPEN_STATUSES,
            end__lte=now - timedelta(minutes=15),
            end__gte=now - timedelta(hours=24),
        )
        .first()
    )

    if booking is None:
        return False

    reminder, created = (
        BookingReminder.objects.get_or_create(
            booking=booking,
            kind=BookingReminder.Kind.OVERDUE,
            scheduled_start=booking.start,
        )
    )

    if not created:
        return False

    client_name = (
        booking.client.get_full_name()
        or booking.client.username
    )

    notify(
        booking.barber.membership.user_id,

        "Необходимо обновить запись",

        (
            f"Запись #{booking.id} клиента "
            f"{client_name} уже закончилась. "
            f"Обновите статус бронирования."
        ),

        Notification.Type.BOOKING,

        "/barber-dashboard",
    )

    return True


@shared_task
def check_overdue_bookings():

    now = timezone.now()

    booking_ids = (
        Booking.objects
        .filter(
            status__in=OPEN_STATUSES,
            end__lte=now - timedelta(minutes=15),
            end__gte=now - timedelta(hours=24),
        )
        .values_list("id", flat=True)
    )

    notified = 0

    for booking_id in booking_ids.iterator(chunk_size=500):

        if notify_overdue_booking(booking_id):
            notified += 1

    return {
        "overdue_notifications": notified
    }