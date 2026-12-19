
from django.conf import settings
from django.db import models


class Favorite(models.Model):

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="favorites"
    )

    barber = models.ForeignKey(
        "catalog.BarberProfile",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="favorites"
    )

    organization = models.ForeignKey(
        "organizations.Organization",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="favorites"
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    class Meta:

        ordering = ["-created_at", "-id"]

        constraints = [

            models.CheckConstraint(
                condition=(
                    models.Q(
                        barber__isnull=False,
                        organization__isnull=True
                    )
                    |
                    models.Q(
                        barber__isnull=True,
                        organization__isnull=False
                    )
                ),
                name="favorite_valid_target"
            ),

            models.UniqueConstraint(
                fields=["user", "barber"],
                condition=models.Q(
                    barber__isnull=False
                ),
                name="unique_user_favorite_barber"
            ),

            models.UniqueConstraint(
                fields=["user", "organization"],
                condition=models.Q(
                    organization__isnull=False
                ),
                name="unique_user_favorite_organization"
            ),

        ]

        indexes = [

            models.Index(
                fields=["user", "-created_at"]
            ),

        ]

    def __str__(self):

        if self.barber_id:

            return (
                f"User {self.user_id}: "
                f"Barber {self.barber_id}"
            )

        return (
            f"User {self.user_id}: "
            f"Organization {self.organization_id}"
        )
