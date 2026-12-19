import uuid

from django.db import models
from django.core.validators import (
    MinValueValidator,
    MaxValueValidator,
)

from organizations.models import (
    Organization,
    Membership,
)


class BarberProfile(models.Model):

    id = models.BigAutoField(primary_key=True)

    membership = models.OneToOneField(
        Membership,
        on_delete=models.PROTECT,
        related_name="barber_profile"
    )

    display_name = models.CharField(max_length=150)

    specialization = models.CharField(
        max_length=150,
        blank=True
    )

    description = models.TextField(blank=True)

    photo_url = models.URLField(blank=True)

    experience = models.PositiveIntegerField(default=0)

    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.display_name


class Service(models.Model):

    id = models.BigAutoField(primary_key=True)

    organization = models.ForeignKey(
        Organization,
        on_delete=models.PROTECT,
        related_name="services"
    )

    name = models.CharField(max_length=150)

    description = models.TextField(blank=True)

    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(0)]
    )

    duration = models.PositiveIntegerField(
        default=30,
        validators=[
            MinValueValidator(15),
            MaxValueValidator(480),
        ]
    )

    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.name


class BarberService(models.Model):

    barber = models.ForeignKey(
        BarberProfile,
        on_delete=models.CASCADE,
        related_name="barber_services"
    )

    service = models.ForeignKey(
        Service,
        on_delete=models.CASCADE,
        related_name="barber_services"
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["barber", "service"],
                name="unique_barber_service"
            )
        ]

    def __str__(self):
        return f"{self.barber} - {self.service}"