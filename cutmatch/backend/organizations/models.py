
import uuid

from django.conf import settings
from django.db import models


class Organization(models.Model):

    class Type(models.TextChoices):
        PRIVATE = "private", "Частный мастер"
        BARBERSHOP = "barbershop", "Барбершоп"

    class Status(models.TextChoices):
        PENDING = "pending", "На модерации"
        ACTIVE = "active", "Активный"
        BLOCKED = "blocked", "Заблокирован"

    id = models.BigAutoField(primary_key=True)

    name = models.CharField(max_length=150)

    slug = models.SlugField(
        max_length=180,
        unique=True
    )

    type = models.CharField(
        max_length=20,
        choices=Type.choices
    )

    description = models.TextField(blank=True)

    city = models.CharField(
        max_length=100,
        default="Бишкек"
    )

    district = models.CharField(
        max_length=100,
        blank=True
    )

    address = models.CharField(max_length=255)

    phone = models.CharField(
        max_length=20,
        blank=True
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "city"]),
        ]

    def __str__(self):
        return self.name


class Membership(models.Model):

    class Role(models.TextChoices):
        OWNER = "owner", "Владелец"
        BARBER = "barber", "Мастер"

    id = models.BigAutoField(primary_key=True)

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="memberships"
    )

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="memberships"
    )

    role = models.CharField(
        max_length=20,
        choices=Role.choices
    )

    is_active = models.BooleanField(default=True)

    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "organization", "role"],
                name="unique_organization_membership"
            )
        ]

    def __str__(self):
        return (
            f"{self.user.email} - "
            f"{self.organization.name} - "
            f"{self.role}"
        )
