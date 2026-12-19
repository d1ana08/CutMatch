from datetime import timedelta
from zoneinfo import ZoneInfo

from celery import shared_task

from django.db import transaction
from django.utils import timezone

from bookings.models import Booking

from .models import Notification, BookingReminder
from .services import notify


@transaction.atomic
def send_booking_reminder(booking_id):

    booking = (
        Booking.objects
        .select_for_update()
        .filter(
            id=booking_id,
            status=Booking.Status.CONFIRMED,
        )
        .first()
    )

    if booking is None:
        return False

    remaining = booking.start - timezone.now()

    if remaining <= timedelta(0):
        return False

    if remaining <= timedelta(hours=1):

        kind = BookingReminder.Kind.HOUR_1

    elif remaining <= timedelta(hours=24):

        kind = BookingReminder.Kind.HOURS_24

    else:
        return False

    reminder, created = BookingReminder.objects.get_or_create(
        booking=booking,
        kind=kind,
        scheduled_start=booking.start,
    )

    if not created:
        return False

    booking_time = timezone.localtime(
        booking.start,
        ZoneInfo("Asia/Bishkek")
    ).strftime("%d.%m.%Y в %H:%M")

    service_name = booking.service.name

    barber_name = booking.barber.display_name

    if kind == BookingReminder.Kind.HOURS_24:

        notify(
            booking.client_id,
            "Напоминание о записи",
            (
                f"У вас предстоящая запись "
                f"на услугу «{service_name}» "
                f"к мастеру {barber_name}. "
                f"Время: {booking_time}."
            ),
            Notification.Type.BOOKING,
            "/bookings",
        )

    elif kind == BookingReminder.Kind.HOUR_1:

        notify(
            booking.client_id,
            "Скоро ваша запись",
            (
                f"Ваша запись на услугу "
                f"«{service_name}» начнётся "
                f"менее чем через час. "
                f"Время: {booking_time}."
            ),
            Notification.Type.BOOKING,
            "/bookings",
        )

        barber_user_id = booking.barber.membership.user_id

        client_name = (
            booking.client.get_full_name()
            or booking.client.username
        )

        if barber_user_id != booking.client_id:

            notify(
                barber_user_id,
                "Скоро придёт клиент",
                (
                    f"Клиент {client_name} записан "
                    f"на услугу «{service_name}». "
                    f"Время: {booking_time}."
                ),
                Notification.Type.BOOKING,
                "/barber-dashboard",
            )

    return True


@shared_task
def send_booking_reminders():

    now = timezone.now()

    booking_ids = (
        Booking.objects
        .filter(
            status=Booking.Status.CONFIRMED,
            start__gt=now,
            start__lte=now + timedelta(hours=24),
        )
        .values_list("id", flat=True)
    )

    sent = 0

    for booking_id in booking_ids.iterator(chunk_size=500):

        if send_booking_reminder(booking_id):
            sent += 1

    return {
        "reminders_sent": sent
    }