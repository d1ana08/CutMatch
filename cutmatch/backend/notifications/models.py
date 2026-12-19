from django.conf import settings
from django.db import models


class Notification(models.Model):

    class Type(models.TextChoices):
        BOOKING = "booking", "Бронирование"
        INVITATION = "invitation", "Приглашение"
        ORGANIZATION = "organization", "Организация"
        REVIEW = "review", "Отзыв"
        SYSTEM = "system", "Системное уведомление"

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications"
    )

    type = models.CharField(
        max_length=30,
        choices=Type.choices,
        default=Type.SYSTEM
    )

    title = models.CharField(max_length=255)

    message = models.TextField()

    link = models.CharField(
        max_length=500,
        blank=True,
        default=""
    )

    is_read = models.BooleanField(default=False)

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    read_at = models.DateTimeField(
        null=True,
        blank=True
    )

    class Meta:
        ordering = ["-created_at", "-id"]

        indexes = [
            models.Index(
                fields=["recipient", "is_read"]
            ),
            models.Index(
                fields=["recipient", "-created_at"]
            ),
        ]

    def __str__(self):
        return f"{self.recipient_id}: {self.title}"


class BookingReminder(models.Model):

    class Kind(models.TextChoices):
        HOURS_24 = "24h", "За 24 часа"
        HOUR_1 = "1h", "За 1 час"
        OVERDUE = "overdue", "Просроченная запись"

    booking = models.ForeignKey(
        "bookings.Booking",
        on_delete=models.CASCADE,
        related_name="reminders"
    )

    kind = models.CharField(
        max_length=10,
        choices=Kind.choices
    )

    scheduled_start = models.DateTimeField()

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=[
                    "booking",
                    "kind",
                    "scheduled_start",
                ],
                name="unique_booking_reminder"
            )
        ]

    def __str__(self):
        return f"Booking #{self.booking_id}: {self.kind}"