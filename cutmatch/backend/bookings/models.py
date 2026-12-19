import uuid

from django.conf import settings
from django.db import models

from catalog.models import BarberProfile, Service
from organizations.models import Organization


class Booking(models.Model):

    class Status(models.TextChoices):
        CONFIRMED = "confirmed", "Подтверждено"
        IN_PROGRESS = "in_progress", "В процессе"
        COMPLETED = "completed", "Завершено"
        CANCELLED = "cancelled", "Отменено"
        NO_SHOW = "no_show", "Клиент не пришёл"

    id = models.BigAutoField(primary_key=True)

    client = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="bookings"
    )

    organization = models.ForeignKey(
        Organization,
        on_delete=models.PROTECT,
        related_name="bookings"
    )

    barber = models.ForeignKey(
        BarberProfile,
        on_delete=models.PROTECT,
        related_name="bookings"
    )

    service = models.ForeignKey(
        Service,
        on_delete=models.PROTECT
    )

    start = models.DateTimeField()

    end = models.DateTimeField()

    price = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    duration = models.PositiveIntegerField()

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.CONFIRMED
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-start"]

        indexes = [
            models.Index(
                fields=["barber", "status", "start"],
                name="cm_book_barber_status_start",
            ),
            models.Index(
                fields=["client", "-start"],
                name="cm_book_client_start",
            ),
            models.Index(
                fields=["status", "start"],
                name="cm_book_status_start",
            ),
        ]

        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    end__gt=models.F("start")
                ),
                name="valid_booking_time"
            )
        ]

    def __str__(self):
        return f"{self.barber} - {self.start}"


class BookingSlot(models.Model):

    booking = models.ForeignKey(
        Booking,
        on_delete=models.CASCADE,
        related_name="slots"
    )

    barber = models.ForeignKey(
        BarberProfile,
        on_delete=models.PROTECT
    )

    start = models.DateTimeField()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["barber", "start"],
                name="unique_booking_slot"
            )
        ]


class BookingAudit(models.Model):

    booking = models.ForeignKey(
        Booking,
        on_delete=models.PROTECT,
        related_name="audit_logs"
    )

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT
    )

    action = models.CharField(max_length=50)

    created_at = models.DateTimeField(auto_now_add=True)