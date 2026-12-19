from django.db import models

from django.core.validators import (
    MinValueValidator,
    MaxValueValidator,
)

from bookings.models import Booking


class Review(models.Model):

    booking = models.OneToOneField(
        Booking,
        on_delete=models.PROTECT,
        related_name="review"
    )

    rating = models.PositiveSmallIntegerField(
        validators=[
            MinValueValidator(1),
            MaxValueValidator(5),
        ]
    )

    comment = models.TextField(
        max_length=2000,
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    rating__gte=1,
                    rating__lte=5
                ),
                name="valid_review_rating"
            )
        ]

    def __str__(self):
        return f"{self.rating}/5"