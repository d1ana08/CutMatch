from django.db import models
from django.core.exceptions import ValidationError

from catalog.models import BarberProfile


class Schedule(models.Model):

    class Weekday(models.IntegerChoices):
        MONDAY = 0, "Понедельник"
        TUESDAY = 1, "Вторник"
        WEDNESDAY = 2, "Среда"
        THURSDAY = 3, "Четверг"
        FRIDAY = 4, "Пятница"
        SATURDAY = 5, "Суббота"
        SUNDAY = 6, "Воскресенье"

    barber = models.ForeignKey(
        BarberProfile,
        on_delete=models.CASCADE,
        related_name="schedules"
    )

    weekday = models.PositiveSmallIntegerField(
        choices=Weekday.choices
    )

    start_time = models.TimeField()

    end_time = models.TimeField()

    is_working = models.BooleanField(default=True)

    class Meta:

        models.Index(
            fields=["barber", "weekday", "is_working"],
            name="cm_schedule_barber_day",
        ),

        constraints = [
            models.UniqueConstraint(
                fields=["barber", "weekday"],
                name="unique_barber_weekday"
            ),
            models.CheckConstraint(
                condition=models.Q(
                    end_time__gt=models.F("start_time")
                ),
                name="valid_schedule_time"
            ),
        ]

    def __str__(self):
        return (
            f"{self.barber} - "
            f"{self.get_weekday_display()}"
        )


class TimeOff(models.Model):

    barber = models.ForeignKey(
        BarberProfile,
        on_delete=models.CASCADE,
        related_name="time_off"
    )

    start = models.DateTimeField()

    end = models.DateTimeField()

    reason = models.CharField(
        max_length=255,
        blank=True
    )

    class Meta:


        models.Index(
            fields=["barber", "start"],
            name="cm_timeoff_barber_start",
        ),


        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    end__gt=models.F("start")
                ),
                name="valid_time_off"
            )
        ]