
from django.conf import settings
from django.db import models

from organizations.models import Organization


class Invitation(models.Model):

    class Status(models.TextChoices):

        PENDING = "pending", "Ожидает ответа"
        ACCEPTED = "accepted", "Принято"
        REJECTED = "rejected", "Отклонено"
        CANCELLED = "cancelled", "Отменено"

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="invitations"
    )

    invited_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="sent_invitations"
    )

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="received_invitations"
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    responded_at = models.DateTimeField(
        null=True,
        blank=True
    )

    class Meta:

        ordering = ["-created_at", "-id"]

        constraints = [

            models.UniqueConstraint(
                fields=[
                    "organization",
                    "recipient",
                ],
                condition=models.Q(status="pending"),
                name="unique_pending_invitation"
            )

        ]

    def __str__(self):

        return (
            f"{self.organization.name} - "
            f"{self.recipient.email}"
        )
