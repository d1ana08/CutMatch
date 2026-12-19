
from uuid import uuid4

from django.conf import settings
from django.db import models


def image_upload_path(instance, filename):

    return (
        f"images/{instance.kind}/"
        f"{uuid4().hex}.webp"
    )


class MediaImage(models.Model):

    class Kind(models.TextChoices):

        AVATAR = "avatar", "Аватар"

        BARBER_PHOTO = "barber_photo", "Фото мастера"

        ORGANIZATION_LOGO = "organization_logo", "Логотип"

        PORTFOLIO = "portfolio", "Портфолио"

    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="uploaded_images"
    )

    kind = models.CharField(
        max_length=30,
        choices=Kind.choices
    )

    image = models.ImageField(
        upload_to=image_upload_path
    )

    barber = models.ForeignKey(
        "catalog.BarberProfile",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="media_images"
    )

    organization = models.ForeignKey(
        "organizations.Organization",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="media_images"
    )

    caption = models.CharField(
        max_length=255,
        blank=True,
        default=""
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    class Meta:

        ordering = ["-created_at", "-id"]

        indexes = [

            models.Index(
                fields=["uploaded_by", "kind"]
            ),

            models.Index(
                fields=["barber", "kind"]
            ),

            models.Index(
                fields=["organization", "kind"]
            ),

        ]

        constraints = [

            models.UniqueConstraint(
                fields=["uploaded_by"],
                condition=models.Q(kind="avatar"),
                name="unique_user_avatar"
            ),

            models.UniqueConstraint(
                fields=["barber"],
                condition=models.Q(kind="barber_photo"),
                name="unique_barber_photo"
            ),

            models.UniqueConstraint(
                fields=["organization"],
                condition=models.Q(kind="organization_logo"),
                name="unique_organization_logo"
            ),

            models.CheckConstraint(
                condition=(
                    models.Q(
                        kind="avatar",
                        barber__isnull=True,
                        organization__isnull=True
                    )
                    | models.Q(
                        kind__in=["barber_photo", "portfolio"],
                        barber__isnull=False,
                        organization__isnull=True
                    )
                    | models.Q(
                        kind="organization_logo",
                        barber__isnull=True,
                        organization__isnull=False
                    )
                ),
                name="valid_media_target"
            ),

        ]

    def __str__(self):

        return f"{self.kind} #{self.pk}"
