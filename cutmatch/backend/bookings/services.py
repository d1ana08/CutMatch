from datetime import datetime, timedelta

from django.db import transaction, IntegrityError
from django.utils import timezone

from rest_framework.exceptions import (
    APIException,
    ValidationError,
    PermissionDenied,
)

from catalog.models import BarberService
from organizations.models import Organization, Membership
from schedules.models import Schedule, TimeOff

from .models import Booking, BookingSlot, BookingAudit


class BookingConflict(APIException):
    status_code = 409
    default_detail = "Это время уже занято. Выберите другое."


STEP = timedelta(minutes=15)


def validate_service(barber, service):

    organization = barber.membership.organization

    valid = (
        barber.is_active
        and barber.membership.is_active
        and barber.membership.role == Membership.Role.BARBER
        and organization.status == Organization.Status.ACTIVE
        and service.is_active
        and service.organization_id == organization.id
        and 15 <= service.duration <= 480
        and service.duration % 15 == 0
        and BarberService.objects.filter(
            barber=barber,
            service=service
        ).exists()
    )

    if not valid:
        raise ValidationError(
            "Мастер или услуга недоступны."
        )


def working_period(barber, day):

    schedule = Schedule.objects.filter(
        barber=barber,
        weekday=day.weekday(),
        is_working=True
    ).first()

    if not schedule:
        return None

    start = timezone.make_aware(
        datetime.combine(day, schedule.start_time)
    )

    end = timezone.make_aware(
        datetime.combine(day, schedule.end_time)
    )

    return start, end


def validate_interval(barber, start, duration):

    start = timezone.localtime(start)

    if (
        start.minute % 15 != 0
        or start.second != 0
        or start.microsecond != 0
    ):
        raise ValidationError(
            "Выберите время с шагом 15 минут."
        )

    if start <= timezone.now():
        raise ValidationError(
            "Нельзя записаться на прошедшее время."
        )

    if start > timezone.now() + timedelta(days=90):
        raise ValidationError(
            "Запись доступна на 90 дней вперёд."
        )

    end = start + timedelta(minutes=duration)

    period = working_period(barber, start.date())

    if not period or start < period[0] or end > period[1]:
        raise ValidationError(
            "Время вне рабочего графика."
        )

    if TimeOff.objects.filter(
        barber=barber,
        start__lt=end,
        end__gt=start
    ).exists():
        raise ValidationError(
            "У мастера перерыв или выходной."
        )

    return end


def reserve_slots(booking):

    slots = []

    current = booking.start

    while current < booking.end:

        slots.append(
            BookingSlot(
                booking=booking,
                barber=booking.barber,
                start=current
            )
        )

        current += STEP

    BookingSlot.objects.bulk_create(slots)


def available_times(barber, service, day):

    validate_service(barber, service)

    period = working_period(barber, day)

    if not period:
        return []

    current, closing = period

    while current.minute % 15 or current.second or current.microsecond:
        current = current.replace(
            second=0,
            microsecond=0
        ) + timedelta(minutes=1)

    duration = timedelta(minutes=service.duration)

    result = []

    while current + duration <= closing:

        end = current + duration

        try:
            validate_interval(
                barber,
                current,
                service.duration
            )

            occupied = BookingSlot.objects.filter(
                barber=barber,
                start__gte=current,
                start__lt=end
            ).exists()

            if not occupied:
                result.append(current.isoformat())

        except ValidationError:
            pass

        current += STEP

    return result


def create_booking(user, barber, service, start):

    try:
        with transaction.atomic():

            validate_service(barber, service)

            end = validate_interval(
                barber,
                start,
                service.duration
            )

            booking = Booking.objects.create(
                client=user,
                organization=barber.membership.organization,
                barber=barber,
                service=service,
                start=start,
                end=end,
                price=service.price,
                duration=service.duration,
            )

            reserve_slots(booking)

            BookingAudit.objects.create(
                booking=booking,
                actor=user,
                action="created"
            )

            return booking

    except IntegrityError:
        raise BookingConflict()


def cancel_booking(user, booking_id):

    with transaction.atomic():

        booking = Booking.objects.select_for_update().get(
            pk=booking_id
        )

        if booking.client_id != user.id:
            raise PermissionDenied()

        if (
            booking.status != Booking.Status.CONFIRMED
            or booking.start <= timezone.now()
        ):
            raise ValidationError(
                "Эту запись нельзя отменить."
            )

        updated = Booking.objects.filter(
            pk=booking.pk,
            status=Booking.Status.CONFIRMED,
            start__gt=timezone.now()
        ).update(
            status=Booking.Status.CANCELLED
        )

        if not updated:
            raise BookingConflict()

        booking.slots.all().delete()

        BookingAudit.objects.create(
            booking=booking,
            actor=user,
            action="cancelled"
        )


def reschedule_booking(user, booking_id, new_start):

    try:
        with transaction.atomic():

            booking = Booking.objects.select_for_update().get(
                pk=booking_id
            )

            if booking.client_id != user.id:
                raise PermissionDenied()

            if (
                booking.status != Booking.Status.CONFIRMED
                or booking.start <= timezone.now()
            ):
                raise ValidationError(
                    "Эту запись нельзя перенести."
                )

            validate_service(
                booking.barber,
                booking.service
            )

            new_end = validate_interval(
                booking.barber,
                new_start,
                booking.duration
            )

            updated = Booking.objects.filter(
                pk=booking.pk,
                status=Booking.Status.CONFIRMED,
                start=booking.start
            ).update(
                start=new_start,
                end=new_end
            )

            if not updated:
                raise BookingConflict()

            booking.slots.all().delete()

            booking.start = new_start
            booking.end = new_end

            reserve_slots(booking)

            BookingAudit.objects.create(
                booking=booking,
                actor=user,
                action="rescheduled"
            )

            return booking

    except IntegrityError:
        raise BookingConflict()